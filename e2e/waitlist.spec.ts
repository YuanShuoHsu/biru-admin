import {
  type APIRequestContext,
  type Locator,
  type Page,
  expect,
} from "@playwright/test";
import { randomInt } from "node:crypto";

import { postAuth } from "./accounts";
import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog } from "./dialogs";
import { type StoreFixture, test as base } from "./stores";

interface Ticket {
  id: string;
  ticketNumber: string;
}

type Status = "called" | "cancelled" | "noShow" | "seated";

const HOUR_MS = 60 * 60 * 1000;

const timeFromNow = (hours: number) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Taipei",
  }).format(Date.now() + hours * HOUR_MS);

const updateStore = async (
  storeAdmin: APIRequestContext,
  organizationId: string,
  data: object,
) => {
  const updated = await postAuth(storeAdmin, "organization/update", {
    data,
    organizationId,
  });
  expect(updated.ok(), await updated.text()).toBe(true);
};

const test = base.extend<{ waitlistStore: StoreFixture }>({
  waitlistStore: async ({ store, storeAdmin }, provide) => {
    await updateStore(storeAdmin, store.id, {
      dineInTableCount: 1,
      openingHours: "Mo-Su 00:00-00:00",
    });
    await provide(store);
  },
});

const newPhone = () => `09${String(randomInt(1e8)).padStart(8, "0")}`;

const ticketsUrl = (slug: string) =>
  `${API_URL}/api/organizations/${slug}/waitlist/tickets`;

const boardPath = (slug: string) => `/en/waitlist/board?organization=${slug}`;

const register = async (
  storeAdmin: APIRequestContext,
  slug: string,
  { name = "Guest", partySize = 2 } = {},
) => {
  const response = await storeAdmin.post(`${ticketsUrl(slug)}/admin`, {
    data: {
      name,
      partySize,
      phoneNumber: newPhone().replace(/^0/, "+886"),
    },
  });
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as Ticket;
};

const moveTicket = async (
  storeAdmin: APIRequestContext,
  slug: string,
  ticketId: string,
  status: Status,
) => {
  const response = await storeAdmin.patch(
    `${ticketsUrl(slug)}/${ticketId}/transitions/${status}`,
  );
  expect(response.ok(), await response.text()).toBe(true);
};

const column = (page: Page, title: string) =>
  page.locator(".MuiCard-root").filter({
    has: page.locator(".MuiCardHeader-title").getByText(title, { exact: true }),
  });

const ticketIn = (page: Page, title: string, ticketNumber: string) =>
  column(page, title)
    .getByRole("listitem")
    .filter({ has: page.getByText(ticketNumber, { exact: true }) });

// 已過號、已取消預設收合
const expand = async (page: Page, title: string, ticketNumber: string) => {
  const ticket = ticketIn(page, title, ticketNumber);
  await expect(async () => {
    if (!(await ticket.isVisible()))
      await column(page, title)
        .locator(".MuiCardHeader-root")
        .click({ timeout: 1_000 });
    await expect(ticket).toBeVisible({ timeout: 1_000 });
  }).toPass();

  return ticket;
};

// 看板重抓前勾到的還是舊欄位，換欄後勾選就失效，所以重勾到按鈕能按為止
const transfer = async (page: Page, tickets: Locator[], action: string) => {
  const button = page.getByRole("button", { exact: true, name: action });
  await expect(async () => {
    for (const ticket of tickets)
      await ticket.getByRole("checkbox").check({ timeout: 1_000 });
    await expect(button).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await button.click();
  await confirmDialog(page, action);
};

const openAction = async (
  page: Page,
  ticket: Locator,
  action: string,
  title: string,
) => {
  const dialog = page.getByRole("dialog", { name: title });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await ticket
        .getByRole("button", { exact: true, name: action })
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();

  return dialog;
};

const act = async (
  page: Page,
  ticket: Locator,
  action: string,
  title = action,
) => {
  await openAction(page, ticket, action, title);
  await confirmDialog(page, title);
};

const openEdit = (page: Page, ticketNumber: string) =>
  openAction(
    page,
    ticketIn(page, "Waiting", ticketNumber),
    "Edit",
    "Edit waitlist entry",
  );

const choosePartySize = async (page: Page, dialog: Locator, size: string) => {
  await dialog.getByRole("combobox", { name: "Party size" }).click();
  await page.getByRole("option", { exact: true, name: size }).click();
};

test("adds a party while the store is closed, but only once per phone number", async ({
  page,
  storeAdmin,
  waitlistStore: { id, slug },
}) => {
  await updateStore(storeAdmin, id, {
    openingHours: `Mo-Su ${timeFromNow(3)}-${timeFromNow(5)}`,
  });
  const phone = newPhone();
  const add = async (name: string) => {
    const dialog = await openDialog(page, "Add to waitlist");
    await expect(
      dialog.getByText(/^The store is closed, so guests can't join/),
    ).toBeVisible();
    await choosePartySize(page, dialog, "3 guests");
    await dialog.getByRole("textbox", { name: "Name" }).fill(name);
    // 英文介面預設美國
    await dialog.getByRole("combobox", { name: "Country code" }).fill("(TW)");
    await page.getByRole("option", { name: /\(TW\)/ }).click();
    await dialog.getByRole("textbox", { name: "Phone" }).fill(phone);
    await dialog.getByRole("button", { name: "Confirm" }).click();

    return dialog;
  };

  await page.goto(boardPath(slug));
  await expect(await add("First")).toBeHidden();
  await expect(page.getByText("Added B001 to the waitlist")).toBeVisible();
  const ticket = ticketIn(page, "Waiting", "B001");
  await expect(ticket).toContainText("First");
  await expect(ticket).toContainText("3 guests");
  await expect(ticket).toContainText(phone.replace(/^0/, "+886"));

  await expect(await add("Second")).toBeVisible();
  await expect(
    page.getByText("This phone number is already on the waitlist."),
  ).toBeVisible();
  await expect(
    column(page, "Waiting").getByRole("listitem", { includeHidden: true }),
  ).toHaveCount(1);
});

test("edits a party and gives it a new number when it moves to another group", async ({
  page,
  storeAdmin,
  waitlistStore: { slug },
}) => {
  await register(storeAdmin, slug);
  await page.goto(boardPath(slug));

  const rename = await openEdit(page, "A001");
  await rename.getByRole("textbox", { name: "Name" }).fill("Renamed");
  await confirmDialog(page, "Edit waitlist entry");
  await expect(page.getByText("Updated A001")).toBeVisible();
  await expect(ticketIn(page, "Waiting", "A001")).toContainText("Renamed");

  const resize = await openEdit(page, "A001");
  await choosePartySize(page, resize, "4 guests");
  await expect(
    resize.getByText(/^This party size belongs to group B\./),
  ).toBeVisible();
  await confirmDialog(page, "Edit waitlist entry");
  await expect(
    page.getByText(
      "Party size moved to another group: A001 is now B001, at the end of the line",
    ),
  ).toBeVisible();
  await expect(ticketIn(page, "Waiting", "B001")).toContainText("Renamed");
  await expect(ticketIn(page, "Waiting", "A001")).toHaveCount(0);
});

test("calls a party, calls it again, seats it and takes the seating back", async ({
  page,
  storeAdmin,
  waitlistStore: { slug },
}) => {
  await register(storeAdmin, slug);
  await page.goto(boardPath(slug));

  await transfer(page, [ticketIn(page, "Waiting", "A001")], "Set to Called");
  const called = ticketIn(page, "Called", "A001");
  await expect(called).toContainText(/Held until/);

  const recalled = page.waitForResponse(/\/transitions\/called$/);
  await act(page, called, "Call again");
  expect((await recalled).ok()).toBe(true);
  await expect(called).toBeVisible();

  await transfer(page, [called], "Set to Seated");
  const seated = ticketIn(page, "Seated", "A001");
  await expect(seated).toBeVisible();
  await expect(called).toHaveCount(0);

  await transfer(page, [seated], "Move back to Called");
  await expect(called).toBeVisible();
  await transfer(page, [called], "Move back to Waiting");
  await expect(ticketIn(page, "Waiting", "A001")).toBeVisible();
});

test("skips and cancels parties, then brings them back", async ({
  page,
  storeAdmin,
  waitlistStore: { slug },
}) => {
  const first = await register(storeAdmin, slug);
  await register(storeAdmin, slug);
  await moveTicket(storeAdmin, slug, first.id, "called");
  await page.goto(boardPath(slug));

  await act(page, ticketIn(page, "Called", "A001"), "Skip");
  const skipped = await expand(page, "Skipped", "A001");
  await act(page, skipped, "Seat");
  await expect(ticketIn(page, "Seated", "A001")).toBeVisible();

  await act(
    page,
    ticketIn(page, "Waiting", "A002"),
    "Cancel",
    "Cancel waitlist entry",
  );
  const cancelled = await expand(page, "Cancelled", "A002");
  await act(page, cancelled, "Restore");
  await expect(ticketIn(page, "Waiting", "A002")).toBeVisible();
});

test("keeps the party that could not be called when calling several at once", async ({
  page,
  storeAdmin,
  waitlistStore: { slug },
}) => {
  await register(storeAdmin, slug);
  const failing = await register(storeAdmin, slug);
  const message = "could not call";
  await page.route(`**/tickets/${failing.id}/transitions/called`, (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ json: { message }, status: 400 })
      : route.continue(),
  );
  await page.goto(boardPath(slug));

  const waiting = (ticketNumber: string) =>
    ticketIn(page, "Waiting", ticketNumber);
  await transfer(page, [waiting("A001"), waiting("A002")], "Set to Called");
  await expect(page.getByText("A001 is now Called")).toBeVisible();
  await expect(page.getByText(message)).toBeVisible();
  await expect(ticketIn(page, "Called", "A001")).toBeVisible();
  await expect(waiting("A002").getByRole("checkbox")).toBeChecked();
});

test("marks a called party that is overdue without a reload", async ({
  page,
  storeAdmin,
  waitlistStore: { slug },
}) => {
  const { id } = await register(storeAdmin, slug);
  await moveTicket(storeAdmin, slug, id, "called");

  // 逾時要等 10 分鐘，改成由回應標示
  let overdue = false;
  await page.route("**/waitlist/tickets", async (route) => {
    const response = await route.fetch();
    const waitlist = (await response.json()) as { tickets: object[] };
    await route.fulfill({
      json: {
        ...waitlist,
        tickets: waitlist.tickets.map((ticket) => ({ ...ticket, overdue })),
      },
      response,
    });
  });
  await page.goto(boardPath(slug));
  const called = ticketIn(page, "Called", "A001");
  await expect(called).toBeVisible();
  await expect(called.getByText("Overdue")).toBeHidden();

  overdue = true;
  await register(storeAdmin, slug);
  await expect(ticketIn(page, "Waiting", "A002")).toBeVisible();
  await expect(called.getByText("Overdue")).toBeVisible();
});

test("finds an earlier party on the list", async ({
  page,
  storeAdmin,
  waitlistStore: { slug },
}) => {
  const { id } = await register(storeAdmin, slug, { name: "Seated guest" });
  await register(storeAdmin, slug, { name: "Waiting guest" });
  await moveTicket(storeAdmin, slug, id, "seated");

  const search = new URLSearchParams({
    organization: slug,
    quickFilterValue: "Seated guest",
  });
  await page.goto(`/en/waitlist/list?${search}`);
  const row = page.getByRole("row").filter({ hasText: "A001" });
  await expect(
    row.getByRole("gridcell", { exact: true, name: "Seated" }),
  ).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "A002" })).toHaveCount(
    0,
  );
});
