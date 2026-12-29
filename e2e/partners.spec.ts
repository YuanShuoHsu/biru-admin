import { type Page, expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

import type {
  Partner,
  PartnerCommissionPlan,
  PartnerSettlement,
} from "@/types/partners";

import { storageStateOf } from "./auth";
import { confirmDialog, openFromRow, openRowDialog, rowOf } from "./dialogs";
import { today } from "./staff";

const API_URL = process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";
const PARTNERS_URL = `${API_URL}/api/partners`;
const PLANS_URL = `${API_URL}/api/partner-commission-plans`;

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

test("records a commission payment and undoes it", async ({ page }) => {
  const name = `E2E partner ${randomUUID().slice(0, 8)}`;
  const unpaid: PartnerSettlement = {
    carriedOver: -100,
    clawback: -200,
    commission: 30_300,
    healthSupplement: 633,
    id: randomUUID(),
    month: "2026-11",
    netPay: 26_367,
    paidOn: null,
    partnerId: randomUUID(),
    partnerName: name,
    payable: 30_000,
    payeeType: "residentIndividual",
    withholdingTax: 3_000,
  };
  let settlement = unpaid;
  // 結算只由月初的排程產生，測試環境沒有資料，改由這裡回應
  await page.route("**/api/partner-settlements?year=*", (route) =>
    route.fulfill({ json: [settlement] }),
  );
  await page.route(
    `**/api/partner-settlements/${unpaid.id}/payment`,
    async (route) => {
      const { paidOn }: Pick<PartnerSettlement, "paidOn"> =
        route.request().method() === "PUT"
          ? route.request().postDataJSON()
          : { paidOn: null };
      settlement = { ...unpaid, paidOn };
      await route.fulfill({ json: settlement });
    },
  );
  await page.goto("/en/partners/settlements?year=2026");
  const row = rowOf(page, name);
  await expect(row).toContainText("Unpaid");

  const payment = await openFromRow(page, row, "Record payment");
  for (const amount of ["30,000", "3,000", "633", "26,367"])
    await expect(
      payment.getByText(new RegExp(`TWD\\s${amount}$`)),
    ).toBeVisible();
  await confirmDialog(page, "Record payment");

  await expect(row).not.toContainText("Unpaid");
  expect(settlement.paidOn).toBe(today());

  await openFromRow(page, row, "Undo payment");
  await confirmDialog(page, "Undo payment");
  await expect(row).toContainText("Unpaid");
  expect(settlement.paidOn).toBeNull();
});
