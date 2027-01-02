import { type APIRequestContext, type Page, expect } from "@playwright/test";

import { postAuth, registerCustomer } from "./accounts";
import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog, openFromRow, rowOf } from "./dialogs";
import { addDiningTables, test } from "./stores";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const toStoreDate = (date: Date | number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(date);

const storeDate = (offset: number) => toStoreDate(Date.now() + offset * DAY_MS);

const tablesPath = (slug: string) => `/en/organizations/${slug}/dining-tables`;

const openStore = async (storeAdmin: APIRequestContext, id: string) => {
  const updated = await postAuth(storeAdmin, "organization/update", {
    data: { openingHours: "Mo-Su 00:00-00:00" },
    organizationId: id,
  });
  expect(updated.ok(), await updated.text()).toBe(true);
};

const book = async (
  customer: APIRequestContext,
  slug: string,
  { name = "Amy", startAt = `${storeDate(1)}T12:00:00+08:00` } = {},
) => {
  const booked = await customer.post(
    `${API_URL}/api/organizations/${slug}/reservations`,
    {
      data: {
        name,
        partySize: 2,
        phoneNumber: "+886912345678",
        startAt,
      },
    },
  );
  expect(booked.ok(), await booked.text()).toBe(true);

  return (await booked.json()) as { id: string };
};

const chooseTables = async (page: Page, title: string, tables: string[]) => {
  const dialog = page.getByRole("dialog", { name: title });
  const field = dialog.getByRole("combobox", { name: "Tables" });
  await field.click();
  for (const table of tables)
    await page
      .getByRole("option", { name: new RegExp(`^${table}\\b`) })
      .click();
  await field.press("Escape");
};

// https://playwright.dev/docs/api/class-page#page-unroute-all
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

test("sets up tables and combinations, and keeps a table that has a reservation", async ({
  page,
  playwright,
  store: { id, slug },
  storeAdmin,
}) => {
  await openStore(storeAdmin, id);
  await page.goto(tablesPath(slug));

  const create = await openDialog(page, "Add tables");
  await create.getByRole("textbox", { name: "Last table number" }).fill("3");
  await confirmDialog(page, "Add tables");
  await expect(page.getByText("3 tables added")).toBeVisible();
  await expect(page.getByText("The store seats up to 12.")).toBeVisible();

  const edit = await openFromRow(page, rowOf(page, "3").first(), "Edit table");
  await edit.getByRole("textbox", { name: "Max party size" }).fill("6");
  await confirmDialog(page, "Edit table");
  await expect(page.getByText("The store seats up to 14.")).toBeVisible();

  await openDialog(page, "Add combination");
  await chooseTables(page, "Add combination", ["Table 1", "Table 2"]);
  await confirmDialog(page, "Add combination");
  await expect(rowOf(page, "Table 1 and Table 2")).toBeVisible();

  const customer = await registerCustomer(playwright);
  await book(customer.request, slug);
  await customer.request.dispose();

  await openFromRow(page, rowOf(page, "1").first(), "Delete table");
  await confirmDialog(page, "Delete table");
  const blocked = page.getByRole("dialog", {
    name: "Tables have reservations",
  });
  await expect(blocked).toContainText("Amy");
  await expect(blocked).toContainText("Table 1");
  await blocked.getByRole("button", { name: "Close" }).last().click();

  await openFromRow(page, rowOf(page, "2").first(), "Delete table");
  await confirmDialog(page, "Delete table");
  await expect(page.getByText("Table 2 deleted")).toBeVisible();
  await expect(rowOf(page, "Table 1 and Table 2")).toHaveCount(0);
});

test("lists the day's reservations, changes the table and cancels", async ({
  page,
  playwright,
  store: { id, slug },
  storeAdmin,
}) => {
  await openStore(storeAdmin, id);
  await addDiningTables(storeAdmin, slug, [1, 2, 3, 4]);
  const customer = await registerCustomer(playwright);
  await page.goto(`/en/reservations?organization=${slug}`);
  await expect(page.getByText("OK for walk-ins")).toHaveCount(4);

  await page.getByRole("button", { name: "Next day" }).click();
  await expect(page).toHaveURL(new RegExp(`date=${storeDate(1)}`));
  await expect(page.getByText(/0 parties, 0 guests/)).toBeVisible();

  // 客人一訂好，開著的頁面就會出現
  await book(customer.request, slug);
  await customer.request.dispose();
  const row = rowOf(page, "Amy");
  await expect(row).toContainText("Table 1");
  await expect(row).toContainText("Booked");
  await expect(row.getByRole("button", { name: "Seat" })).toHaveCount(0);

  const other = await registerCustomer(playwright);
  await book(other.request, slug, { name: "Bob" });
  await other.request.dispose();
  await expect(rowOf(page, "Bob")).toContainText("Table 2");

  await openFromRow(page, row, "Change table");
  await confirmDialog(page, "Change table");
  await expect(page.getByText(/^Amy moved to/)).toHaveCount(0);
  await expect(row).toContainText("Table 1");

  await openFromRow(page, row, "Change table");
  await page
    .getByRole("dialog", { name: "Change table" })
    .getByRole("combobox", { name: "Tables" })
    .click();
  await expect(
    page.getByRole("option", { name: /^Table 2\b/ }),
  ).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("option", { name: /^Table 2\b/ })).toContainText(
    "Reserved at this time",
  );
  await expect(page.getByRole("option", { name: /^Table 3\b/ })).toContainText(
    "1–4",
  );
  await page.keyboard.press("Escape");
  await chooseTables(page, "Change table", ["Table 1", "Table 3"]);
  await confirmDialog(page, "Change table");
  await expect(page.getByText("Amy moved to Table 3")).toBeVisible();
  await expect(row).toContainText("Table 3");

  await openFromRow(page, row, "Cancel reservation");
  await confirmDialog(page, "Cancel reservation");
  await expect(row).toContainText("Cancelled by staff");
  await expect(page.getByText(/1 party, 2 guests/)).toBeVisible();

  await row.getByRole("link", { name: "Change history" }).click();
  await expect(page.getByText("Cancellation reason")).toBeVisible();
});

test("releases the table when guests leave early, and takes it back", async ({
  page,
  playwright,
  store: { id, slug },
  storeAdmin,
}) => {
  const startAt = new Date(
    Math.ceil((Date.now() + 125 * MINUTE_MS) / (30 * MINUTE_MS)) *
      (30 * MINUTE_MS),
  );
  test.skip(
    toStoreDate(startAt) !== storeDate(0),
    "今天已經沒有可以線上訂的時段，而明天的訂位還不能入座",
  );

  await openStore(storeAdmin, id);
  await addDiningTables(storeAdmin, slug, [1, 2]);
  const customer = await registerCustomer(playwright);
  await book(customer.request, slug, { startAt: startAt.toISOString() });
  await customer.request.dispose();
  await page.goto(`/en/reservations?organization=${slug}`);

  const row = rowOf(page, "Amy");
  const depart = page.getByRole("button", { name: "Mark as left" });
  const walkIns = page.getByText("OK for walk-ins");
  await openFromRow(page, row, "Seat");
  await confirmDialog(page, "Seat");
  await expect(row).toContainText("Seated");
  await expect(walkIns).toHaveCount(1);

  await openFromRow(page, row, "Mark as left");
  await confirmDialog(page, "Mark as left");
  await expect(
    page.getByText("Amy left and Table 1 is released"),
  ).toBeVisible();
  await expect(row).toContainText("Left at");
  await expect(row.getByRole("button", { name: "Change table" })).toHaveCount(
    0,
  );
  await expect(walkIns).toHaveCount(2);

  await openFromRow(page, row, "Seat");
  await confirmDialog(page, "Seat");
  await expect(row).toContainText("Seated");
  await expect(walkIns).toHaveCount(1);

  await page.goto(`/en/waitlist/board?organization=${slug}`);
  await depart.click();
  await confirmDialog(page, "Mark as left");
  await expect(
    page.getByText("Amy left and Table 1 is released"),
  ).toBeVisible();
  await expect(depart).toHaveCount(0);
});

test("points out late guests and lets staff mark a no-show", async ({
  page,
  playwright,
  store: { id, slug },
  storeAdmin,
}) => {
  await openStore(storeAdmin, id);
  await addDiningTables(storeAdmin, slug, [1, 2]);
  const customer = await registerCustomer(playwright);
  const { id: reservationId } = await book(customer.request, slug);
  await customer.request.dispose();

  // 逾時要等到訂位時間，改成由回應標示
  let status = "booked";
  await page.route("**/reservations/admin?date=*", async (route) => {
    const response = await route.fetch();
    const day = (await response.json()) as { reservations: object[] };
    await route.fulfill({
      json: {
        ...day,
        reservations: day.reservations.map((reservation) => ({
          ...reservation,
          availableTransitions:
            status === "booked" ? ["seated", "noShow", "cancelled"] : [],
          overdue: status === "booked",
          status,
        })),
      },
      response,
    });
  });
  await page.route(
    `**/reservations/admin/${reservationId}/transitions/noShow`,
    async (route) => {
      if (route.request().method() !== "PATCH") return route.continue();

      status = "noShow";
      await route.fulfill({ status: 204 });
    },
  );
  await page.goto(
    `/en/reservations?${new URLSearchParams({ date: storeDate(1), organization: slug })}`,
  );

  const row = rowOf(page, "Amy");
  await expect(row).toContainText("Late");
  await openFromRow(page, row, "No-show");
  await confirmDialog(page, "No-show");
  await expect(page.getByText("Amy is now No-show")).toBeVisible();
  await expect(row).not.toContainText("Late");
});

test("points to earlier days that still have late reservations", async ({
  page,
  store: { slug },
}) => {
  const yesterday = storeDate(-1);
  // 不能建立過去的訂位，改成由回應標示
  let days = [
    { count: 1, date: storeDate(-3) },
    { count: 2, date: yesterday },
  ];
  await page.route("**/reservations/admin/overdue-days", (route) =>
    route.fulfill({ json: days }),
  );
  await page.goto(`/en/reservations?organization=${slug}`);

  const alert = page
    .getByRole("alert")
    .filter({ hasText: "3 reservations from earlier days" });
  const day = alert.getByRole("button", { name: /\(2\)$/ });
  await day.click();
  await expect(page).toHaveURL(new RegExp(`date=${yesterday}`));
  await expect(day).toBeDisabled();

  days = [];
  await page.reload();
  await expect(page.getByText(/0 parties, 0 guests/)).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test("reprints a reserved slip that the printer never confirmed", async ({
  page,
  playwright,
  store: { id, slug },
  storeAdmin,
}) => {
  await openStore(storeAdmin, id);
  await addDiningTables(storeAdmin, slug, [1, 2]);
  const customer = await registerCustomer(playwright);
  const { id: reservationId } = await book(customer.request, slug);
  await customer.request.dispose();

  // 小單在當天開店後才印，改成由回應標示
  let slipStatus = "unknown";
  await page.route("**/reservations/admin?date=*", async (route) => {
    const response = await route.fetch();
    const day = (await response.json()) as { reservations: object[] };
    await route.fulfill({
      json: {
        ...day,
        reservations: day.reservations.map((reservation) => ({
          ...reservation,
          slipStatus,
        })),
      },
      response,
    });
  });
  await page.route(
    `**/reservations/admin/${reservationId}/slip`,
    async (route) => {
      if (route.request().method() !== "POST") return route.continue();

      slipStatus = "pending";
      await route.fulfill({ status: 204 });
    },
  );
  await page.goto(
    `/en/reservations?${new URLSearchParams({ date: storeDate(1), organization: slug })}`,
  );

  const row = rowOf(page, "Amy");
  const reprint = row.getByRole("button", { name: "Reprint reserved slip" });
  await expect(row).toContainText("Check the slip");
  await reprint.click();
  await expect(page.getByText("Sent to the invoice printer")).toBeVisible();
  await expect(row).toContainText("Slip not printed");
  await expect(reprint).toHaveCount(0);

  slipStatus = "printed";
  await expect(row).not.toContainText("Slip not printed", { timeout: 15_000 });
  await expect(reprint).toBeVisible();
});

test("lists a reservation that new weekly hours leave closed, then cancels it", async ({
  page,
  playwright,
  store: { id, slug },
  storeAdmin,
}) => {
  await openStore(storeAdmin, id);
  await addDiningTables(storeAdmin, slug, [1, 2]);
  const customer = await registerCustomer(playwright);
  await book(customer.request, slug);
  await customer.request.dispose();

  await page.goto(`/en/organizations/${slug}/location`);
  const editing = await openDialog(page, "Edit location");
  const hours = editing.getByRole("spinbutton", { name: "Hours" });
  await hours.nth(0).click();
  await page.keyboard.type("1500");
  await hours.nth(1).click();
  await page.keyboard.type("2100");
  await editing.getByRole("button", { name: "Confirm" }).click();

  const affected = page.getByRole("dialog", {
    name: "These fall outside opening hours",
  });
  await expect(affected.getByText("Reservations (1)")).toBeVisible();
  await expect(affected.getByText(/Amy.*Weekly opening hours/)).toBeVisible();
  await affected.press("Escape");
  await expect(affected).toBeHidden();

  // 只關掉清單不會取消訂位
  await page.goto(
    `/en/reservations?${new URLSearchParams({ date: storeDate(1), organization: slug })}`,
  );
  const row = rowOf(page, "Amy");
  await expect(row).toContainText("Booked");
  await expect(row).toContainText("Outside hours");

  await page.getByRole("button", { name: "Cancel and notify" }).click();
  await affected.getByRole("button", { name: "Cancel and notify" }).click();
  const results = page.getByRole("dialog", { name: "Results" });
  await expect(results.getByText(/Amy.*Cancelled/)).toBeVisible();
  await results.press("Escape");
  await expect(row).toContainText("Cancelled for a closure");
  await expect(row).not.toContainText("Outside hours");
});
