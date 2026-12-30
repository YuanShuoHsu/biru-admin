import { type Locator, type Page, expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import type {
  Partner,
  PartnerCommissionPlan,
  PartnerSettlement,
} from "@/types/partners";

import { registerCustomer } from "./accounts";
import { storageStateOf } from "./auth";
import { confirmDialog, openFromRow, openRowDialog, rowOf } from "./dialogs";
import { createCashOrder, moveOrderTo } from "./orders";
import { json, today } from "./staff";

const API_URL = process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";
const PARTNERS_URL = `${API_URL}/api/partners`;
const PLANS_URL = `${API_URL}/api/partner-commission-plans`;
const SETTLEMENTS_URL = `${API_URL}/api/partner-settlements`;

test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

const openCreateDialog = async (page: Page, title: string) => {
  const dialog = page.getByRole("dialog", { name: title });
  // 水合前按下去不會有反應
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page.getByRole("button", { name: title }).click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();

  return dialog;
};

const download = async (page: Page, button: Locator) => {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    button.click(),
  ]);

  // 檔頭有 BOM
  return (await readFile(await file.path(), "utf8"))
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
};

test("sets up a partner with a commission plan and replaces its code", async ({
  page,
}) => {
  test.slow();

  const id = randomUUID().slice(0, 8).toUpperCase();
  const planName = `E2E plan ${id}`;
  const partnerName = `E2E partner ${id}`;
  const code = `E2E-${id}`;
  const newCode = `${code}-B`;
  const treatCode = `TREAT${id}`;
  const findPlan = async () => {
    const response = await page.request.get(PLANS_URL);

    return ((await response.json()) as PartnerCommissionPlan[]).find(
      ({ name }) => name === planName,
    );
  };
  const findPartner = async () => {
    const response = await page.request.get(PARTNERS_URL);

    return ((await response.json()) as Partner[]).find(
      ({ name }) => name === partnerName,
    );
  };

  await test.step("create a commission plan", async () => {
    await page.goto("/en/partners/plans");
    const dialog = await openCreateDialog(page, "Create commission plan");
    await dialog.getByRole("textbox", { name: "Name" }).fill(planName);
    const commission = dialog.getByRole("textbox", { name: /^Commission/ });
    await commission.fill("150");
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(commission).toHaveAttribute("aria-invalid", "true");
    await commission.fill("10");
    await dialog
      .getByRole("textbox", { name: /^New customer commission/ })
      .fill("15.5");
    await confirmDialog(page, "Create commission plan");

    await expect(rowOf(page, planName)).toContainText("10% of net sales");
    await expect.poll(findPlan).toMatchObject({
      commissionType: "percentage",
      commissionValue: "10.00",
      newCustomerCommissionValue: "15.50",
    });
  });

  await test.step("create a partner", async () => {
    await page.goto("/en/partners/list");
    const dialog = await openCreateDialog(page, "Create partner");
    await dialog.getByRole("textbox", { name: "Name" }).fill(partnerName);
    await dialog.getByRole("combobox", { name: "Commission plan" }).click();
    await page.getByRole("option", { name: planName }).click();
    await dialog.getByRole("combobox", { name: "Payee type" }).click();
    await page.getByRole("option", { name: "Company" }).click();
    await expect(
      dialog.getByRole("switch", {
        name: "Exempt from NHI supplementary premium",
      }),
    ).toHaveCount(0);
    await confirmDialog(page, "Create partner");

    await expect(rowOf(page, partnerName)).toContainText("Company");
    expect(await findPartner()).toMatchObject({ payeeType: "company" });
    await rowOf(page, partnerName)
      .getByRole("link", { name: "Manage codes" })
      .click();
  });

  await test.step("add a code", async () => {
    const dialog = await openCreateDialog(page, "Create partner code");
    await expect(
      dialog.getByRole("textbox", { name: "Per-user usage limit" }),
    ).toHaveCount(0);
    await expect(dialog.getByRole("switch", { name: "Public" })).toHaveCount(0);
    await dialog.getByRole("textbox", { name: "Code" }).fill(code);
    await dialog.getByRole("textbox", { name: "Discount value" }).fill("30");
    await dialog.getByRole("switch", { name: "First purchase only" }).check();
    await confirmDialog(page, "Create partner code");

    await expect(rowOf(page, code)).toBeVisible();
    expect((await findPartner())?.codes).toMatchObject([
      { code, disabledAt: null, newCustomerOnly: true, perUserLimit: 1 },
    ]);
  });

  await test.step("edit the code", async () => {
    const dialog = await openRowDialog(page, code, "Edit partner code");
    await dialog
      .getByRole("textbox", { name: "Total usage limit" })
      .fill("100");
    await confirmDialog(page, "Edit partner code");

    await expect
      .poll(async () => (await findPartner())?.codes)
      .toMatchObject([{ code, newCustomerOnly: true, totalLimit: 100 }]);
  });

  await test.step("copy the claim link", async () => {
    await page.evaluate(() => {
      navigator.clipboard.writeText = async (text) => {
        document.body.dataset.copied = text;
      };
    });
    await rowOf(page, code)
      .getByRole("button", { name: "Copy claim link" })
      .click();

    await expect(page.locator("body")).toHaveAttribute(
      "data-copied",
      new RegExp(`/en/auth/coupons/claim\\?code=${code}$`),
    );
  });

  await test.step("open the settlements and the results", async () => {
    const partnerUrl = page.url();
    await page.goto("/en/partners/settlements");
    await expect(page.getByRole("grid")).toBeVisible();

    await page.goto("/en/reports/partners");
    await expect(
      page.getByRole("row", { name: new RegExp(`^${partnerName} All stores`) }),
    ).toBeVisible();
    await page.goto(partnerUrl);
  });

  await test.step("create and disable the partner's results link", async () => {
    await page.getByRole("button", { name: "Results link" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Create link" }).click();
    await expect(
      dialog.getByRole("textbox", { name: "Results link" }),
    ).toHaveValue(/\/partner-results\?token=.+/);
    await dialog.getByRole("button", { name: "Disable link" }).click();
    await expect(
      dialog.getByRole("button", { name: "Create link" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  await test.step("create a one-use treat voucher", async () => {
    const dialog = await openCreateDialog(page, "Create treat voucher");
    await expect(
      dialog.getByRole("switch", { name: "New customers only" }),
    ).toHaveCount(0);
    await dialog.getByRole("textbox", { name: "Code" }).fill(treatCode);
    await dialog.getByRole("textbox", { name: "Discount value" }).fill("300");
    await confirmDialog(page, "Create treat voucher");

    await expect(rowOf(page, treatCode)).toContainText("Treat voucher");
    expect(
      (await findPartner())?.codes.find(({ code }) => code === treatCode),
    ).toMatchObject({ isTreat: true, totalLimit: 1 });

    await openRowDialog(page, treatCode, "Delete partner code");
    await confirmDialog(page, "Delete partner code");
    await expect(rowOf(page, treatCode)).toHaveCount(0);
  });

  await test.step("replace the code and keep the old one disabled", async () => {
    const dialog = await openCreateDialog(page, "Create partner code");
    await dialog.getByRole("textbox", { name: "Code" }).fill(newCode);
    await dialog.getByRole("textbox", { name: "Discount value" }).fill("30");
    await confirmDialog(page, "Create partner code");
    await openRowDialog(page, code, "Disable partner code");
    await confirmDialog(page, "Disable partner code");

    await expect(rowOf(page, code)).toContainText("Disabled");
    expect(
      (await findPartner())?.codes.map(({ code, disabledAt }) => ({
        code,
        isDisabled: disabledAt !== null,
      })),
    ).toEqual([
      { code: newCode, isDisabled: false },
      { code, isDisabled: true },
    ]);
  });

  await test.step("delete everything", async () => {
    for (const name of [code, newCode]) {
      await openRowDialog(page, name, "Delete partner code");
      await confirmDialog(page, "Delete partner code");
      await expect(rowOf(page, name)).toHaveCount(0);
    }

    await page.goto("/en/partners/list");
    await openRowDialog(page, partnerName, "Delete partner");
    await confirmDialog(page, "Delete partner");
    await expect(rowOf(page, partnerName)).toHaveCount(0);

    await page.goto("/en/partners/plans");
    await openRowDialog(page, planName, "Delete commission plan");
    await confirmDialog(page, "Delete commission plan");
    await expect(rowOf(page, planName)).toHaveCount(0);
    expect(await findPlan()).toBeUndefined();
  });
});

// 每張 Cookie 兩份的現金訂單 100 折 30，實付 70，分潤 10%
test("reports a partner's orders and commission to the platform and the store", async ({
  browser,
  page,
  playwright,
}) => {
  test.slow();

  const id = randomUUID().slice(0, 8).toUpperCase();
  const name = `E2E partner ${id}`;
  const code = `E2E-${id}`;
  const plan = await json<PartnerCommissionPlan>(
    await page.request.post(PLANS_URL, {
      data: { commissionType: "percentage", commissionValue: 10, name },
    }),
  );
  const partner = await json<Partner>(
    await page.request.post(PARTNERS_URL, {
      data: { commissionPlanId: plan.id, name },
    }),
  );
  await json(
    await page.request.post(`${PARTNERS_URL}/${partner.id}/codes`, {
      data: { code, discountType: "fixed", discountValue: 30 },
    }),
  );
  const { request: member } = await registerCustomer(playwright);
  const { id: orderId } = await createCashOrder(playwright, name, {
    discountCode: code,
    member,
  });
  await member.dispose();
  for (const status of ["OrderProcessing", "OrderPickupAvailable"] as const)
    await moveOrderTo(playwright, orderId, status);

  // 訂單、新客、營收、分潤、招待、招待成本
  const none = ["0", "0", "NT$0", "NT$0", "0", "NT$0"];
  const results = ["1", "1", "NT$70", "NT$7", "0", "NT$0"];
  const cells = page
    .getByRole("row", { name: new RegExp(`^${name} All stores`) })
    .getByRole("cell");
  await page.goto("/en/reports/partners");
  await expect(cells).toHaveText([name, "All stores", "0", "0", "0", ...none]);

  await moveOrderTo(playwright, orderId, "OrderDelivered");
  await page.reload();
  await expect(cells).toHaveText([
    name,
    "All stores",
    "0",
    "0",
    "0",
    ...results,
  ]);

  const owner = await browser.newContext({
    storageState: storageStateOf("OWNER"),
  });
  const ownerPage = await owner.newPage();
  await ownerPage.goto("/en/reports/partners");
  await expect(
    ownerPage
      .getByRole("row", { name: new RegExp(`^${name}`) })
      .getByRole("cell"),
  ).toHaveText([name, ...results]);
  await expect(
    ownerPage.getByRole("columnheader", { name: "Store" }),
  ).toHaveCount(0);
  await owner.close();
});

test("records a commission payment, exports the settlement and undoes it", async ({
  page,
}, testInfo) => {
  // biru-api 的 scripts/seed-e2e.ts 替每個 project 各留一期去年的結算：兩張訂單，分潤共 30,000
  const project = testInfo.project.name.toUpperCase();
  const name = `E2E settled ${project}`;
  const year = Number(today().slice(0, 4)) - 1;
  const findSettlement = async () => {
    const settlements = await json<PartnerSettlement[]>(
      await page.request.get(`${SETTLEMENTS_URL}?year=${year}`),
    );
    const settlement = settlements.find(
      ({ partnerName }) => partnerName === name,
    );
    if (!settlement) throw new Error(`Missing the settlement of ${name}`);

    return settlement;
  };
  const { id, month, paidOn } = await findSettlement();
  // 重試時上一次可能停在已付款
  if (paidOn)
    await json(await page.request.delete(`${SETTLEMENTS_URL}/${id}/payment`));

  await page.goto(`/en/partners/settlements?year=${year}`);
  const row = rowOf(page, name);
  await expect(row).toContainText("Unpaid");

  const payment = await openFromRow(page, row, "Record payment");
  for (const amount of ["30,000", "3,000", "633", "26,367"])
    await expect(
      payment.getByText(new RegExp(`NT\\$${amount}$`)),
    ).toBeVisible();
  await confirmDialog(page, "Record payment");

  await expect(row).not.toContainText("Unpaid");
  expect(await findSettlement()).toMatchObject({
    healthSupplement: 633,
    netPay: 26_367,
    paidOn: today(),
    withholdingTax: 3_000,
  });

  await test.step("export all settlements and one settlement's orders", async () => {
    const csv = page.getByRole("menuitem", { name: "Download as CSV" });
    await page.getByRole("button", { exact: true, name: "Export" }).click();
    const settlements = await download(page, csv);
    expect(
      settlements.find((line) => line.startsWith(`${month},${name},`)),
    ).toContain(`,30000,0,0,30000,3000,633,26367,${today()}`);

    const [, ...orders] = await download(
      page,
      row.getByRole("button", { name: "Download order details" }),
    );
    expect(orders).toHaveLength(2);
    for (const [index, commission] of [10_000, 20_000].entries())
      expect(
        orders.find((line) =>
          line.startsWith(`E2EPARTNER${project}${index + 1},E2E Store,`),
        ),
      ).toMatch(new RegExp(`,${commission}$`));
  });

  await openFromRow(page, row, "Undo payment");
  await confirmDialog(page, "Undo payment");
  await expect(row).toContainText("Unpaid");
  expect(await findSettlement()).toMatchObject({ paidOn: null });
});
