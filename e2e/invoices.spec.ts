import {
  type APIRequestContext,
  type Locator,
  type Page,
  expect,
} from "@playwright/test";

import type {
  InvoiceStatus,
  OrderInvoice,
  OrderInvoicePrint,
  VoidInvoiceDto,
} from "@/types/orders";

import { getJson } from "./catalogItems";
import { confirmDialog, openFromRow } from "./dialogs";
import { pollPrinter } from "./printer";
import { json } from "./staff";
import {
  type StoreOrder,
  listCookie,
  moveStoreOrder,
  openAllDay,
  placeCounterOrder,
  storeUrlOf,
} from "./storeOrders";
import { type StoreFixture, test as base } from "./stores";

type Scenario =
  | "issued"
  | "offline-allowance"
  | "rejected-allowance"
  | "rejected-issue"
  | "rejected-void"
  | "unprintable";

interface InvoicedOrder extends StoreOrder {
  store: StoreFixture;
}

// 付現 TWD 210 並交給客人的訂單；綠界怎麼回由 e2e/ecpayServer.mts 看 email 決定
const test = base.extend<{
  order: InvoicedOrder;
  scenario: Scenario;
}>({
  order: async ({ playwright, scenario, store, storeAdmin }, provide) => {
    await openAllDay(storeAdmin, store);
    const { menuItemId } = await listCookie(storeAdmin, store.slug, "105");
    const order = await placeCounterOrder(playwright, storeAdmin, store.slug, {
      email: `${scenario}-${store.slug}@invoice.test`,
      menuItemId,
    });
    await moveStoreOrder(
      storeAdmin,
      store.slug,
      order.id,
      "OrderProcessing",
      "OrderPickupAvailable",
      "OrderDelivered",
    );
    await expect
      .poll(
        async () =>
          (
            await getJson<{ invoice: { status: InvoiceStatus } }>(
              storeAdmin,
              `${storeUrlOf(store.slug)}/orders/${order.id}`,
            )
          ).invoice.status,
      )
      .toBe(scenario === "rejected-issue" ? "pending" : "issued");

    await provide({ ...order, store });
  },
  scenario: ["issued", { option: true }],
});

const openDetails = (page: Page, row: Locator) =>
  openFromRow(page, row, "View order details");

// 打開過明細代表按鈕都接上事件了，之後按一次就有反應
const openOrder = async (page: Page, { store }: InvoicedOrder) => {
  await page.goto(`/en/orders/list?organization=${store.slug}`);
  const row = page.getByRole("row").filter({ hasText: "Guest" });
  const details = await openDetails(page, row);
  await details.press("Escape");
  await expect(details).toBeHidden();

  return row;
};

const refundOne = async (page: Page, row: Locator) => {
  const dialog = await openFromRow(page, row, "Refund", /^Refund/);
  const choose = async (field: Locator, option: string) => {
    await field.click();
    await page.getByRole("option", { name: option, exact: true }).click();
  };
  await choose(dialog.getByRole("combobox").first(), "1");
  await choose(
    dialog.getByRole("combobox", { name: "Refund reason" }),
    "Wrong item served",
  );
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(
    dialog.getByText("Get the customer's agreement and check this box first."),
  ).toBeVisible();
  await dialog
    .getByRole("checkbox", {
      name: "The customer agreed to void this invoice or issue a credit note",
    })
    .check();
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog).toBeHidden();
};

const setUpPrinter = async (
  storeAdmin: APIRequestContext,
  { store }: InvoicedOrder,
) =>
  json<{ password: string; username: string }>(
    await storeAdmin.put(`${storeUrlOf(store.slug)}/invoice-printer`),
  );

const receiptsIn = (xml: string) => xml.match(/<ePOSPrint>/g) ?? [];

// https://playwright.dev/docs/dialogs#print-dialogs
const stubPrintDialog = (page: Page) =>
  page.addInitScript(() => {
    window.print = () => {
      window.dispatchEvent(new Event("afterprint"));
    };
  });

const printInBrowser = async (page: Page, print: () => Promise<void>) => {
  const posted = (path: RegExp) =>
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" && path.test(response.url()),
    );
  const [printed, confirmed] = await Promise.all([
    posted(/\/invoice\/print$/),
    posted(/\/print-jobs\/[^/]+\/confirmation$/),
    print(),
  ]);
  expect(confirmed.ok()).toBe(true);

  return ((await printed.json()) as OrderInvoicePrint).printHtml;
};

test.describe("when ECPay rejected the invoice at first", () => {
  test.use({ scenario: "rejected-issue" });

  test("issues the invoice from the order list", async ({ order, page }) => {
    const row = await openOrder(page, order);
    const issue = await openFromRow(page, row, "Issue invoice");
    await expect(
      issue.getByText(order.orderNumber, { exact: true }),
    ).toBeVisible();
    await confirmDialog(page, "Issue invoice");
    const issued = page.getByText(
      new RegExp(`^Invoice EE\\d{8} issued for order ${order.orderNumber}$`),
    );
    await expect(issued).toBeVisible();
    const [invoiceNumber] = /EE\d{8}/.exec(await issued.innerText()) ?? [];

    await expect(row.getByLabel("Issue invoice", { exact: true })).toBeHidden();
    const details = await openDetails(page, row);
    await expect(
      details.getByText(String(invoiceNumber), { exact: true }),
    ).toBeVisible();
    await expect(details.getByText("Issued", { exact: true })).toBeVisible();
  });
});

test("voids an invoice, reissues it with a tax ID and verifies it with ECPay", async ({
  order,
  page,
}) => {
  test.slow();

  const row = await openOrder(page, order);
  const voiding = await openFromRow(page, row, "Void invoice");
  const voidedNumber = await voiding.getByText(/^EE\d{8}$/).innerText();
  const field = (name: string) => voiding.getByRole("textbox", { name });
  const taxId = field("Business ID number");
  const companyName = field("Company name");
  const companyAddress = field("Company address");
  const confirm = voiding.getByRole("button", { name: "Confirm" });
  await field("Reason for voiding").fill("Wrong tax ID");
  await expect(taxId).toHaveCount(0);
  await confirm.click();
  await expect(
    voiding.getByText("Please select the replacement invoice."),
  ).toBeVisible();
  await voiding.getByRole("radio", { name: "Company invoice" }).check();
  await confirm.click();
  await expect(taxId).toHaveAttribute("aria-invalid", "true");

  await taxId.fill("22099131");
  await expect(companyName).toHaveValue("E2E Company");
  await expect(companyName).not.toBeEditable();
  await expect(companyAddress).toHaveValue("1 Registered Road");
  await expect(companyAddress).not.toBeEditable();

  await taxId.fill("12345675");
  await expect(
    voiding.getByText(/No company or business registration was found/),
  ).toBeVisible();
  await expect(companyName).toHaveValue("");
  await confirm.click();
  await expect(companyName).toHaveAttribute("aria-invalid", "true");
  await expect(companyAddress).toHaveAttribute("aria-invalid", "true");
  await companyName.fill("E2E School");
  await companyAddress.fill("2 Typed Road");
  await confirm.click();

  await expect(voiding.getByText(/Check these details/)).toBeVisible();
  for (const [name, value] of [
    ["Business ID number", "12345675"],
    ["Company name", "E2E School"],
    ["Company address", "2 Typed Road"],
  ])
    await expect(field(name)).toHaveValue(value);
  const reissue = voiding.getByRole("button", { name: "Void and reissue" });
  await reissue.click();
  await expect(
    voiding.getByText("Get the customer's agreement and check this box first."),
  ).toBeVisible();
  await voiding.getByRole("checkbox", { name: /The customer agreed/ }).check();
  await reissue.click();
  await expect(
    page.getByText(
      `The invoice for order ${order.orderNumber} has been voided`,
    ),
  ).toBeVisible();

  const details = await openDetails(page, await openOrder(page, order));
  for (const text of [
    "12345675",
    "E2E School",
    "2 Typed Road",
    "Voided invoices",
    "Customer agreed at",
  ])
    await expect(details.getByText(text, { exact: true })).toBeVisible();
  await expect(details.getByText("Wrong tax ID")).toBeVisible();
  const numbers = details.getByText(/^EE\d{8}$/);
  await expect(numbers).toHaveCount(2);
  await expect(numbers.first()).not.toHaveText(voidedNumber);
  await expect(numbers.last()).toHaveText(voidedNumber);

  await details.getByRole("button", { name: "Verify with ECPay" }).click();
  await expect(
    details.getByText("ECPay matches this system", { exact: true }),
  ).toBeVisible();
  await expect(
    details.getByText("Uploaded to the tax authority", { exact: true }),
  ).toBeVisible();
});

test("changes an issued invoice to every other invoice type", async ({
  order,
  page,
  storeAdmin,
}) => {
  test.setTimeout(180_000);

  const orderUrl = `${storeUrlOf(order.store.slug)}/orders/${order.id}`;
  const voidAs = async (data: Omit<VoidInvoiceDto, "buyerConsented">) =>
    json(
      await storeAdmin.post(`${orderUrl}/invoice/void`, {
        data: { ...data, buyerConsented: true },
      }),
    );
  const startVoiding = async (type: string) => {
    const voiding = await openFromRow(
      page,
      await openOrder(page, order),
      "Void invoice",
    );
    await voiding
      .getByRole("textbox", { name: "Reason for voiding" })
      .fill("Wrong buyer");
    await voiding.getByRole("radio", { name: type }).check();

    return voiding;
  };
  const chooseMethod = async (voiding: Locator, method: string) => {
    await voiding.getByRole("combobox", { name: "Invoice method" }).click();
    await page.getByRole("option", { name: method, exact: true }).click();
  };
  const review = async (voiding: Locator, values: string[]) => {
    await voiding.getByRole("button", { name: "Confirm" }).click();
    await expect(voiding.getByText(/Check these details/)).toBeVisible();
    const fields = voiding.getByRole("textbox");
    await expect(fields).toHaveCount(values.length);
    for (const [index, value] of values.entries())
      await expect(fields.nth(index)).toHaveValue(value);
    await voiding
      .getByRole("checkbox", { name: /The customer agreed/ })
      .check();
    await voiding.getByRole("button", { name: "Void and reissue" }).click();
    await expect(voiding).toBeHidden();
  };
  const expectInvoice = async (buyer: Partial<OrderInvoice>) =>
    expect(
      (await getJson<{ invoice: OrderInvoice }>(storeAdmin, orderUrl)).invoice,
    ).toMatchObject({
      carrierNum: null,
      carrierType: null,
      customerAddr: null,
      customerIdentifier: null,
      customerName: null,
      donateCode: null,
      status: "issued",
      ...buyer,
    });
  const respondWith = (url: string, body: () => object) =>
    page.route(url, (route) =>
      route.fulfill({
        headers: {
          "access-control-allow-credentials": "true",
          "access-control-allow-headers": "content-type",
          "access-control-allow-origin": new URL(page.url()).origin,
        },
        json: body(),
      }),
    );

  await test.step("starts from the company name the customer typed", async () => {
    await voidAs({
      invoice: {
        customerAddr: "2 Typed Road",
        customerIdentifier: "12345675",
        customerName: "E2E Shcool",
        type: "company",
      },
      reason: "Company",
    });
    const voiding = await startVoiding("Company invoice");
    const taxId = voiding.getByRole("textbox", { name: "Business ID number" });
    await expect(taxId).toHaveValue("12345675");
    await taxId.fill("04595257");
    await expect(
      voiding.getByRole("textbox", { name: "Company name" }),
    ).toHaveValue("E2E Shcool");
  });

  await test.step("drops the name that came from the wrong tax ID", async () => {
    await voidAs({
      invoice: {
        customerAddr: "1 Registered Road",
        customerIdentifier: "22099131",
        customerName: "E2E Company",
        type: "company",
      },
      reason: "Registered",
    });
    const voiding = await startVoiding("Company invoice");
    const name = voiding.getByRole("textbox", { name: "Company name" });
    await expect(name).toHaveValue("E2E Company");
    await expect(name).not.toBeEditable();
    await voiding
      .getByRole("textbox", { name: "Business ID number" })
      .fill("04595257");
    await expect(name).toBeEditable();
    await expect(name).toHaveValue("");
  });

  await test.step("to a mobile barcode that exists", async () => {
    let isExist = false;
    await respondWith("**/api/ecpay/check-barcode", () => ({ isExist }));
    const voiding = await startVoiding("Personal invoice");
    await voiding.getByRole("button", { name: "Confirm" }).click();
    await expect(
      voiding.getByText("Please select your invoice method."),
    ).toBeVisible();
    await chooseMethod(voiding, "Mobile barcode");
    const barcode = voiding.getByRole("textbox", { name: "Carrier number" });
    await barcode.fill("/ABC1234");
    await voiding.getByRole("button", { name: "Confirm" }).click();
    await expect(barcode).toHaveAttribute("aria-invalid", "true");
    isExist = true;
    await review(voiding, ["Personal invoice", "Mobile barcode", "/ABC1234"]);
    await expectInvoice({
      carrierNum: "/ABC1234",
      carrierType: "mobile",
      type: "personal",
    });
  });

  await test.step("to a donation", async () => {
    await respondWith("**/api/donate-codes", () => [
      { donateCode: "919", donateNm: "E2E Foundation" },
    ]);
    const voiding = await startVoiding("Donate invoice");
    await voiding.getByRole("combobox", { name: "Love code" }).fill("E2E");
    await page.getByRole("option", { name: /E2E Foundation/ }).click();
    await review(voiding, ["Donate invoice", "E2E Foundation 919"]);
    await expectInvoice({ donateCode: "919", type: "donate" });
  });

  await test.step("from a donation to a natural person certificate", async () => {
    const voiding = await startVoiding("Personal invoice");
    await expect(
      voiding.getByText(/The original invoice was donated/),
    ).toBeVisible();
    await chooseMethod(voiding, "Natural person certificate");
    await voiding
      .getByRole("textbox", { name: "Carrier number" })
      .fill("AB12345678901234");
    await review(voiding, [
      "Personal invoice",
      "Natural person certificate",
      "AB12345678901234",
    ]);
    await expectInvoice({
      carrierNum: "AB12345678901234",
      carrierType: "certificate",
      type: "personal",
    });
  });

  await test.step("to a paper invoice", async () => {
    const voiding = await startVoiding("Personal invoice");
    await chooseMethod(voiding, "Paper invoice");
    await review(voiding, ["Personal invoice", "Paper invoice"]);
    await expectInvoice({ type: "personal" });
  });
});

test.describe("when ECPay rejected voiding the invoice at first", () => {
  test.use({ scenario: "rejected-void" });

  test("voids the invoice of a refunded order without reissuing it", async ({
    order,
    page,
    storeAdmin,
  }) => {
    test.slow();

    await json(
      await storeAdmin.post(
        `${storeUrlOf(order.store.slug)}/orders/${order.id}/refunds`,
        { data: { buyerConsented: true, reasonCode: "customerCancelled" } },
      ),
    );
    const row = await openOrder(page, order);
    const failed = await openDetails(page, row);
    await expect(
      failed.getByText("Invoice failed", { exact: true }),
    ).toBeVisible();
    await failed.press("Escape");

    const voiding = await openFromRow(page, row, "Void invoice");
    await expect(
      voiding.getByText(/no replacement is issued for this order/),
    ).toBeVisible();
    await expect(
      voiding.getByRole("combobox", { name: "Replacement invoice" }),
    ).toHaveCount(0);
    await voiding
      .getByRole("textbox", { name: "Reason for voiding" })
      .fill("Order refunded");
    await voiding
      .getByRole("checkbox", {
        name: "The customer agreed to void this invoice",
      })
      .check();
    await confirmDialog(page, "Void invoice");
    await expect(
      page.getByText(
        `The invoice for order ${order.orderNumber} has been voided`,
      ),
    ).toBeVisible();

    const details = await openDetails(page, await openOrder(page, order));
    for (const text of ["Voided invoices", "Order refunded", "Invoice voided"])
      await expect(details.getByText(text, { exact: true })).toBeVisible();
  });
});

test.describe("when ECPay rejected the credit note at first", () => {
  test.use({ scenario: "rejected-allowance" });

  test("leaves the credit note of a partial refund to the automatic retry", async ({
    order,
    page,
  }) => {
    const row = await openOrder(page, order);
    await refundOne(page, row);
    await expect(
      page.getByText(
        `The invoice for order ${order.orderNumber} has not been processed yet. The system will retry automatically, so you don't need to do anything.`,
      ),
    ).toBeVisible();

    const details = await openDetails(page, row);
    for (const text of [
      "Partial refund",
      "Customer agreed at",
      "Invoice failed",
      "E2E rejected",
      "Next automatic retry",
    ])
      await expect(details.getByText(text).first()).toBeVisible();
    await expect(
      details.getByRole("button", { name: "Retry invoice" }),
    ).toHaveCount(0);
  });
});

test.describe("when ECPay cannot be reached for the credit note", () => {
  test.use({ scenario: "offline-allowance" });

  test("says the invoice will be retried without asking staff to act", async ({
    order,
    page,
  }) => {
    const row = await openOrder(page, order);
    await refundOne(page, row);
    await expect(
      page.getByText(
        `The invoice for order ${order.orderNumber} has not been processed yet. The system will retry automatically, so you don't need to do anything.`,
      ),
    ).toBeVisible();

    const details = await openDetails(page, row);
    await expect(
      details.getByText("Next automatic retry", { exact: true }),
    ).toBeVisible();
    await expect(
      details.getByRole("button", { name: "Retry invoice" }),
    ).toHaveCount(0);
  });
});

test("prints the original once in the browser, then copies until it is reset", async ({
  order,
  page,
}) => {
  test.slow();

  await stubPrintDialog(page);
  const row = await openOrder(page, order);
  const print = row
    .getByLabel("Print invoice", { exact: true })
    .getByRole("button");
  expect(await printInBrowser(page, () => print.click())).toContain("original");

  const copy = "Print invoice copy (original already printed)";
  await openFromRow(page, row, copy);
  expect(await printInBrowser(page, () => confirmDialog(page, copy))).toContain(
    "reprint",
  );

  const reset = await openFromRow(page, row, "Reset to not printed");
  await reset
    .getByRole("textbox", { name: "Reason for resetting" })
    .fill("Printer jammed");
  await confirmDialog(page, "Reset to not printed");
  await expect(
    page.getByText(
      `Invoice for order ${order.orderNumber} reset to not printed`,
    ),
  ).toBeVisible();
  expect(await printInBrowser(page, () => print.click())).toContain("original");
});

test("confirms what the invoice printer did when it stopped reporting", async ({
  order,
  page,
  storeAdmin,
}) => {
  test.slow();

  const printer = await setUpPrinter(storeAdmin, order);
  // 印表機拿了工作卻沒回報，下一次來拉時才知道結果不明
  const printWithoutReporting = async () => {
    const receipts = await pollPrinter(printer);
    expect(await pollPrinter(printer)).toBe("");

    return receipts;
  };
  const answer = async (row: Locator, result: string) => {
    const dialog = await openFromRow(page, row, "Confirm invoice print result");
    await dialog.getByRole("radio", { name: result }).check();
    await confirmDialog(page, "Confirm invoice print result");
  };

  expect(receiptsIn(await printWithoutReporting())).toHaveLength(1);
  await answer(
    await openOrder(page, order),
    "No barcodes were printed; print the original again",
  );
  await expect(
    page.getByText(
      `Sent the original invoice for order ${order.orderNumber} to the invoice printer again`,
    ),
  ).toBeVisible();

  const original = await printWithoutReporting();
  expect(receiptsIn(original)).toHaveLength(1);
  expect(original).not.toContain("補印");
  const row = await openOrder(page, order);
  await answer(row, "Barcodes were printed (even partially)");
  await expect(
    page.getByText(
      `Marked the invoice for order ${order.orderNumber} as printed`,
    ),
  ).toBeVisible();

  const copy = "Print invoice copy (original already printed)";
  await openFromRow(page, row, copy);
  await confirmDialog(page, copy);
  await expect(
    page.getByText(
      `Sent the invoice for order ${order.orderNumber} to the invoice printer`,
    ),
  ).toBeVisible();
  expect(await pollPrinter(printer)).toContain("補印");
});

test.describe("when ECPay has no barcodes for the invoice", () => {
  test.use({ scenario: "unprintable" });

  test("cancels a print that the invoice printer can't start", async ({
    order,
    page,
    storeAdmin,
  }) => {
    const printer = await setUpPrinter(storeAdmin, order);
    expect(await pollPrinter(printer)).toBe("");

    const row = await openOrder(page, order);
    await expect(
      row.getByLabel("The invoice is waiting for the printer", {
        exact: true,
      }),
    ).toBeVisible();
    await row
      .getByLabel("Cancel queued invoice print", { exact: true })
      .click();
    await expect(
      page.getByText(
        `Cancelled the queued invoice print for order ${order.orderNumber}`,
      ),
    ).toBeVisible();
    await expect(
      row.getByLabel("Print invoice", { exact: true }),
    ).toBeVisible();
    await expect(
      row.getByLabel("Cancel queued invoice print", { exact: true }),
    ).toBeHidden();
  });
});
