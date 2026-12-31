import { type APIRequestContext, type Page, expect } from "@playwright/test";

import type {
  Announcement,
  CreateAnnouncementDto,
  HandbookDraft,
  StaffReaders,
} from "@/types/bulletin";

import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog, openFromRow, rowOf } from "./dialogs";
import { navLink, openDrawer } from "./pages";
import {
  addDays,
  json,
  newStaffPage,
  restDaysAwayFromToday,
  saveEmployee,
  test,
  today,
} from "./staff";

const STORE = { accuracy: 10, latitude: 25.0427, longitude: 121.5119 };
const HOUR_MS = 60 * 60 * 1000;

const urlOf = (slug: string, path: string) =>
  `${API_URL}/api/organizations/${slug}/${path}`;

const announce = async (
  storeAdmin: APIRequestContext,
  slug: string,
  changes: Partial<CreateAnnouncementDto> = {},
) =>
  json<{ id: string }>(
    await storeAdmin.post(urlOf(slug, "announcements"), {
      data: {
        content: "Use the back door",
        requiresRead: true,
        startsOn: today(),
        title: "Front door repair",
        ...changes,
      } satisfies CreateAnnouncementDto,
    }),
  );

const announcementCard = (page: Page, title: string) =>
  page.getByRole("article", { name: title });

test("publishes an announcement, sees who read it and asks for another confirmation", async ({
  browser,
  colleague,
  page,
  store: { slug },
}) => {
  test.slow();

  await page.goto(`/en/bulletin/manage?organization=${slug}`);
  const created = await openDialog(page, "New announcement");
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(created.getByText("Title is required.")).toBeVisible();
  await created.getByRole("textbox", { name: "Title" }).fill("New cups");
  await created
    .getByRole("textbox", { name: "Content" })
    .fill("- Large cups are on the top shelf\n- See https://example.com/cups");
  await created
    .getByRole("switch", { name: "Require staff to confirm" })
    .click();
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(
    created.getByText("Set an end date when confirmation is not required."),
  ).toBeVisible();
  await created
    .getByRole("switch", { name: "Require staff to confirm" })
    .click();
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Announcement published")).toBeVisible();
  await expect(rowOf(page, "New cups")).toContainText("0/1");

  const staffPage = await newStaffPage(browser, colleague);
  await staffPage.goto(`/en/dashboard?organization=${slug}`);
  const card = announcementCard(staffPage, "New cups");
  await expect(card.getByRole("listitem")).toHaveCount(2);
  await expect(
    card.getByRole("link", { name: "https://example.com/cups" }),
  ).toBeVisible();
  await expect(async () => {
    if (await card.isVisible())
      await card.getByRole("button", { name: "Got it" }).click({
        timeout: 1_000,
      });
    await expect(card).toBeHidden({ timeout: 2_000 });
  }).toPass();
  await staffPage.goto(`/en/bulletin/announcements?organization=${slug}`);
  await expect(card.getByText(/^Read /)).toBeVisible();

  await page.reload();
  await expect(rowOf(page, "New cups")).toContainText("1/1");
  const readers = await openFromRow(
    page,
    rowOf(page, "New cups"),
    "Read receipts",
  );
  await expect(readers.getByText("Read (1)")).toBeVisible();
  await expect(readers.getByText(colleague.name)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(readers).toBeHidden();

  const edited = await openFromRow(
    page,
    rowOf(page, "New cups"),
    "Edit announcement",
  );
  await edited
    .getByRole("textbox", { name: "Content" })
    .fill("Large cups moved again");
  await edited
    .getByRole("switch", { name: "Ask everyone to confirm again" })
    .click();
  await edited.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Announcement updated")).toBeVisible();
  await expect(rowOf(page, "New cups")).toContainText("0/1");

  await staffPage.goto(`/en/dashboard?organization=${slug}`);
  await expect(card).toContainText("Large cups moved again");
  await staffPage.context().close();

  await openFromRow(page, rowOf(page, "New cups"), "Delete announcement");
  await confirmDialog(page, "Delete announcement");
  await expect(page.getByText("Announcement deleted")).toBeVisible();
  await expect(rowOf(page, "New cups")).toHaveCount(0);
});

test("keeps handover notes on the dashboard until someone handles them", async ({
  browser,
  colleague,
  page,
  store: { slug },
}) => {
  const staffPage = await newStaffPage(browser, colleague);
  await staffPage.goto(`/en/dashboard?organization=${slug}`);
  const dialog = await openDialog(staffPage, "Add handover note");
  await expect(
    dialog.getByText(/Don't include customers' names/),
  ).toBeVisible();
  await dialog.getByRole("textbox", { name: "Note" }).fill("Order oat milk");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(staffPage.getByText("Handover note added")).toBeVisible();
  await expect(staffPage.getByText("Order oat milk")).toBeVisible();
  await staffPage.context().close();

  await page.goto(`/en/dashboard?organization=${slug}`);
  await expect(page.getByText("Order oat milk")).toBeVisible();
  await expect(async () => {
    if (await page.getByText("Order oat milk").isVisible())
      await page
        .getByRole("button", { name: "Mark as handled" })
        .click({ timeout: 1_000 });
    await expect(page.getByText("Order oat milk")).toBeHidden({
      timeout: 2_000,
    });
  }).toPass();

  await page.goto(`/en/bulletin/handovers?organization=${slug}`);
  await expect(
    page.getByText("Nothing is waiting to be handled."),
  ).toBeVisible();
  await expect(page.getByText("Order oat milk")).toBeVisible();
  await expect(page.getByText(/^Handled by /)).toBeVisible();
  await openDialog(page, "Delete handover note");
  await confirmDialog(page, "Delete handover note");
  await expect(page.getByText("Order oat milk")).toBeHidden();
});

test("reminds staff after clocking in and offers a skippable handover after clocking out", async ({
  attendance,
  browser,
  colleague,
  store: { slug },
  storeAdmin,
}) => {
  await announce(storeAdmin, slug);
  await attendance.saveSettings({});
  const employeeId = await saveEmployee(
    storeAdmin,
    attendance,
    colleague.request,
    restDaysAwayFromToday(),
  );
  const startsAt = Date.now();
  await json(
    await storeAdmin.post(`${attendance.url}/shifts`, {
      data: {
        shifts: [
          {
            dayKind: "workday",
            employeeId,
            endsAt: new Date(startsAt + HOUR_MS).toISOString(),
            startsAt: new Date(startsAt).toISOString(),
          },
        ],
      },
    }),
  );

  const page = await newStaffPage(browser, colleague);
  await page.context().grantPermissions(["geolocation"]);
  await page.goto(`/en/attendance/mine/shifts?organization=${slug}`);
  await page.context().setGeolocation(STORE);
  await page.getByRole("button", { exact: true, name: "Clock in" }).click();

  const reminder = page.getByRole("dialog", {
    name: "You have unread announcements",
  });
  // 同時跑的測試可能正好有發給所有門市的公告，只看自己這則
  const unread = reminder.getByRole("article", { name: "Front door repair" });
  await unread.getByRole("button", { name: "Got it" }).click();
  await expect(unread).toBeHidden();
  await reminder.getByRole("button", { name: "Close" }).last().click();
  await expect(reminder).toBeHidden();

  await page.context().setGeolocation(STORE);
  await page.getByRole("button", { exact: true, name: "Clock out" }).click();
  await expect(page.getByText("Clock out recorded")).toBeVisible();
  const handover = page.getByRole("dialog", { name: "Anything to hand over?" });
  await handover.getByRole("button", { name: "Nothing to add" }).click();
  await expect(handover).toBeHidden();
  await page.goto(`/en/bulletin/handovers?organization=${slug}`);
  await expect(
    page.getByText("Nothing is waiting to be handled."),
  ).toBeVisible();
  await page.context().close();
});

test("a platform admin sends an announcement to every store", async ({
  browser,
  colleague,
  page,
  store: { slug },
}, testInfo) => {
  const title = `Brand news ${testInfo.project.name} ${crypto.randomUUID()}`;
  await page.goto(`/en/bulletin/manage?organization=${slug}`);
  const created = await openDialog(page, "New announcement");
  await created.getByRole("textbox", { name: "Title" }).fill(title);
  await created.getByRole("textbox", { name: "Content" }).fill("For everyone");
  await created
    .getByRole("switch", {
      name: "Send to all stores, including ones opened later",
    })
    .click();
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(rowOf(page, title)).toContainText("All stores");

  const staffPage = await newStaffPage(browser, colleague);
  await staffPage.goto(`/en/bulletin/manage?organization=${slug}`);
  await expect(rowOf(staffPage, title)).toBeVisible();
  await expect(
    rowOf(staffPage, title).getByRole("button", { name: "Edit announcement" }),
  ).toHaveCount(0);
  await staffPage.context().close();

  await openFromRow(page, rowOf(page, title), "Delete announcement");
  await confirmDialog(page, "Delete announcement");
  await expect(rowOf(page, title)).toHaveCount(0);
});

test("publishes the handbook and records who read which version", async ({
  browser,
  colleague,
  isMobile,
  page,
  store: { slug },
  storeAdmin,
}) => {
  test.skip(isMobile, "全品牌共用一份守則，兩個 project 同時改會互蓋");

  const title = `Opening ${crypto.randomUUID()}`;
  await page.goto("/en/handbook");
  const section = await openDialog(page, "Add section");
  await section.getByRole("textbox", { name: "Title" }).fill(title);
  await section
    .getByRole("textbox", { name: "Content" })
    .fill("1. Turn on the lights\n2. Check the fridge");
  await section.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Draft saved")).toBeVisible();

  const publishing = await openDialog(page, "Publish", "Publish handbook");
  // 第一次發布一律要確認，沒有這個開關
  const requiresRead = publishing.getByRole("switch", {
    name: "Ask everyone to confirm again",
  });
  if (await requiresRead.isVisible()) await requiresRead.click();
  await publishing.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Handbook published")).toBeVisible();

  const staffPage = await newStaffPage(browser, colleague);
  await staffPage.goto(`/en/dashboard?organization=${slug}`);
  await staffPage.getByRole("link", { name: "Read handbook" }).click();
  await staffPage
    .getByRole("searchbox", { name: "Search handbook" })
    .fill(title);
  await expect(staffPage.getByRole("heading", { name: title })).toBeVisible();
  await expect(staffPage.getByRole("heading", { level: 2 })).toHaveCount(1);
  // 搜尋時只看得到部分段落，不能確認
  await expect(
    staffPage.getByRole("button", { name: "I've read it" }),
  ).toHaveCount(0);
  await staffPage.getByRole("searchbox", { name: "Search handbook" }).clear();
  await staffPage.getByRole("button", { name: "I've read it" }).click();
  await expect(staffPage.getByText(/^You read version \d+ on /)).toBeVisible();

  const readers = await json<StaffReaders>(
    await storeAdmin.get(urlOf(slug, "handbook/readers")),
  );
  expect(readers.read.map(({ email }) => email)).toEqual([colleague.email]);
  expect(readers.unread).toEqual([]);

  const edited = await json<HandbookDraft>(
    await storeAdmin.get(`${API_URL}/api/handbook/draft`),
  );
  const revised = await json<HandbookDraft>(
    await storeAdmin.put(`${API_URL}/api/handbook/draft`, {
      data: {
        expectedUpdatedAt: edited.updatedAt,
        sections: edited.sections.map((item) =>
          item.title === title ? { ...item, content: "1. Unlock" } : item,
        ),
      },
    }),
  );
  await json(
    await storeAdmin.post(`${API_URL}/api/handbook/versions`, {
      data: { expectedUpdatedAt: revised.updatedAt, requiresRead: true },
    }),
  );
  await staffPage.reload();
  await expect(
    staffPage.getByText("These sections have changed since you last read it:"),
  ).toBeVisible();
  await expect(staffPage.getByRole("link", { name: title })).toBeVisible();
  await staffPage.context().close();
});

test("only managers can open announcement management", async ({
  browser,
  colleague,
  store: { id, slug },
  storeAdmin,
}) => {
  const { members } = await json<{
    members: { id: string; user: { email: string } }[];
  }>(
    await storeAdmin.get(
      `${API_URL}/api/auth/organization/get-full-organization`,
      {
        params: { organizationId: id },
      },
    ),
  );
  const member = members.find(({ user }) => user.email === colleague.email);
  await json(
    await storeAdmin.post(
      `${API_URL}/api/auth/organization/update-member-role`,
      {
        data: { memberId: member?.id, organizationId: id, role: "member" },
        headers: { origin: "http://localhost:3002" },
      },
    ),
  );
  await announce(storeAdmin, slug, {
    endsOn: addDays(today(), 1),
    requiresRead: false,
  });

  const page = await newStaffPage(browser, colleague);
  await page.goto(`/en/bulletin/announcements?organization=${slug}`);
  const card = announcementCard(page, "Front door repair");
  await expect(card).toBeVisible();
  await expect(card.getByRole("button", { name: "Got it" })).toHaveCount(0);
  await expect(
    page.getByRole("tab", { name: "Manage announcements" }),
  ).toHaveCount(0);
  await openDrawer(page);
  await expect(navLink(page, "Edit handbook")).toHaveCount(0);

  expect(
    (await colleague.request.get(urlOf(slug, "announcements"))).status(),
  ).toBe(403);
  await page.goto(`/en/bulletin/manage?organization=${slug}`);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  const { data } = await json<{ data: Announcement[] }>(
    await storeAdmin.get(urlOf(slug, "announcements")),
  );
  // 其他測試同時發布的全品牌公告也會列在這裡
  expect(data.find(({ title }) => title === "Front door repair")).toMatchObject(
    { requiresRead: false, status: "active" },
  );
  await page.context().close();
});
