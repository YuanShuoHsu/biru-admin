import { type Page, expect } from "@playwright/test";

import { confirmDialog, openDialog, openFromRow } from "./dialogs";
import {
  addDays,
  at,
  newStaffPage,
  rosterSunday,
  saveEmployee,
  test,
  today,
} from "./staff";

const openMine = (page: Page, slug: string, tab: string) =>
  page.goto(`/en/attendance/mine/${tab}?organization=${slug}`);

const openShiftChange = async (page: Page, action: string, title: string) => {
  const item = page.getByRole("menuitem", { name: action, exact: true });
  await expect(async () => {
    if (!(await item.isVisible()))
      await page
        .getByRole("button", { name: "Need a change", exact: true })
        .click({ timeout: 1_000 });
    await expect(item).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await item.click();
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog).toBeVisible();

  return dialog;
};

const approve = async (page: Page, slug: string, kind: string) => {
  await page.goto(`/en/attendance/pending/requests?organization=${slug}`);
  const dialog = await openFromRow(
    page,
    page.getByRole("row").filter({ hasText: "Pending" }),
    "Approve",
  );
  await dialog.getByRole("button", { name: "Approve" }).click();
  await expect(
    page.getByText(new RegExp(`^Approved .+'s ${kind} request$`)),
  ).toBeVisible();
};

test("two employees swap shifts after the coworker and a manager agree", async ({
  attendance,
  browser,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  const ownerId = await saveEmployee(storeAdmin, attendance, storeAdmin);
  const [own, coworkers] = await attendance.createShifts([
    { date: monday, employeeId: employee.id },
    { date: addDays(monday, 1), employeeId: ownerId },
  ]);
  const owners = async () =>
    Object.fromEntries(
      (await attendance.shifts()).map(({ employeeId, id }) => [id, employeeId]),
    );
  const staffPage = await newStaffPage(browser, employee);

  await test.step("the employee picks a coworker's shift", async () => {
    await openMine(staffPage, store.slug, "shifts");
    const dialog = await openShiftChange(
      staffPage,
      "Swap with a coworker",
      "Shift swap",
    );
    await dialog.getByRole("combobox", { name: "Shift to swap with" }).click();
    await staffPage.getByRole("option").click();
    await dialog.getByRole("textbox", { name: "Reason" }).fill("Doctor visit");
    await dialog.getByRole("button", { name: "Submit request" }).click();
    await expect(dialog).toBeHidden();

    expect(await attendance.requests()).toMatchObject([
      {
        counterpartShiftId: coworkers.id,
        kind: "swap",
        shiftId: own.id,
        status: "counterpartPending",
      },
    ]);
  });

  await test.step("a manager cannot approve it before the coworker agrees", async () => {
    await page.goto(
      `/en/attendance/pending/requests?organization=${store.slug}`,
    );
    await expect(
      page
        .getByRole("row")
        .filter({ hasText: employee.email })
        .getByLabel("Your coworker has to agree first", { exact: true })
        .getByRole("button"),
    ).toBeDisabled();
  });

  await test.step("the coworker agrees", async () => {
    await openMine(page, store.slug, "requests");
    await expect(
      page.getByRole("list", { name: "Waiting for your reply" }),
    ).toBeVisible();
    const dialog = await openDialog(page, "Agree to swap");
    await expect(dialog.getByText("Doctor visit")).toBeVisible();
    await confirmDialog(page, "Agree to swap");
    await expect(
      page.getByText(`Agreed to swap with ${employee.name}`),
    ).toBeVisible();
    expect(await owners()).toMatchObject({ [own.id]: employee.id });
  });

  await test.step("the shifts change hands once approved", async () => {
    await approve(page, store.slug, "Shift swap");
    expect(await owners()).toMatchObject({
      [coworkers.id]: employee.id,
      [own.id]: ownerId,
    });
    await staffPage.context().close();
  });
});

test("an employee gives up a shift and a coworker claims it", async ({
  attendance,
  browser,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  const ownerId = await saveEmployee(storeAdmin, attendance, storeAdmin);
  const [shift] = await attendance.createShifts([
    { date: monday, employeeId: employee.id },
  ]);
  const staffPage = await newStaffPage(browser, employee);

  await test.step("the employee asks to give it up", async () => {
    await openMine(staffPage, store.slug, "shifts");
    const dialog = await openShiftChange(
      staffPage,
      "Give up this shift",
      "Give up shift",
    );
    await dialog.getByRole("textbox", { name: "Reason" }).fill("Family trip");
    await dialog.getByRole("button", { name: "Submit request" }).click();
    await expect(dialog).toBeHidden();
  });

  await test.step("it stays theirs while open", async () => {
    await approve(page, store.slug, "Give up shift");
    await openMine(staffPage, store.slug, "requests");
    await expect(
      staffPage
        .getByRole("list", { name: "My requests" })
        .getByText("Waiting for a claim", { exact: true }),
    ).toBeVisible();
    expect(await attendance.shifts()).toMatchObject([
      { employeeId: employee.id, id: shift.id },
    ]);
  });

  await test.step("a coworker claims it", async () => {
    // 通知信裡的舊網址
    await openMine(page, store.slug, "open-shifts");
    await expect(page).toHaveURL(
      `/en/attendance/mine/shifts?organization=${store.slug}`,
    );
    await openDialog(page, "Claim", "Claim shift");
    await confirmDialog(page, "Claim shift");
    await expect(
      page.getByText("Claimed, waiting for approval", { exact: true }),
    ).toBeVisible();

    await page.goto(
      `/en/attendance/schedule/calendar?date=${monday}&organization=${store.slug}&view=week`,
    );
    await expect(
      page
        .locator(".MuiEventCalendar-timeGridEvent")
        .filter({ hasText: "Open shifts · 1 claim" }),
    ).toBeVisible();
  });

  await test.step("the shift moves to the coworker once approved", async () => {
    await approve(staffPage, store.slug, "Claim shift");
    expect(await attendance.shifts()).toMatchObject([
      { employeeId: ownerId, id: shift.id },
    ]);
    await openMine(staffPage, store.slug, "requests");
    await expect(
      staffPage
        .getByRole("list", { name: "My requests" })
        .getByText("Taken over", { exact: true }),
    ).toBeVisible();
    await staffPage.context().close();
  });
});

test("a former employee can only correct past punches", async ({
  attendance,
  browser,
  employee,
  store,
  storeAdmin,
}) => {
  await attendance.createShifts([
    { date: addDays(today(), -1), employeeId: employee.id },
  ]);
  await saveEmployee(storeAdmin, attendance, employee.request, {
    terminatedAt: at(today(), "00:00"),
    terminationReason: "resignation",
  });

  const staffPage = await newStaffPage(browser, employee);
  await openMine(staffPage, store.slug, "shifts");
  await expect(
    staffPage
      .getByRole("list", { name: "Past shifts" })
      .getByRole("listitem")
      .getByRole("button"),
  ).toHaveText(["Correct punches"]);
  await expect(
    staffPage.getByRole("button", { name: "Need a change" }),
  ).toHaveCount(0);
  await staffPage.goto(`/en/dashboard?organization=${store.slug}`);
  await expect(
    staffPage.getByRole("heading", { name: "Handover notes to handle" }),
  ).toBeVisible();
  await expect(staffPage.getByText("Next shift")).toHaveCount(0);
  await staffPage.context().close();
});
