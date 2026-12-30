import { type Locator, type Page, expect } from "@playwright/test";

import type { AttendanceEmployee, AttendanceMember } from "@/types/attendance";

import { confirmDialog, fillDate, openDialog, openFromRow } from "./dialogs";
import {
  expandSection,
  navLink,
  openDrawer,
  openEmployee,
  openPending,
  pendingItemOf,
} from "./pages";
import {
  addDays,
  at,
  dateDigits,
  json,
  newStaffPage,
  saveEmployee,
  test,
  today,
} from "./staff";

const openEmployees = (page: Page, slug: string) =>
  page.goto(`/en/attendance/settings/employees?organization=${slug}`);

const rowOfEmail = (page: Page, email: string) =>
  page.getByRole("row").filter({ hasText: email });

const chooseNth = async (
  page: Page,
  dialog: Locator,
  field: string,
  index: number,
) => {
  await dialog.getByRole("combobox", { name: field }).click();
  await page.getByRole("option").nth(index).click();
};

test("sets a member up as an employee, records the end of employment and removes the setup", async ({
  attendance,
  colleague,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const member = async () =>
    (
      await json<{ data: AttendanceMember[] }>(
        await storeAdmin.get(`${attendance.url}/members`),
      )
    ).data.find(({ email }) => email === colleague.email);
  const employee = async () =>
    json<AttendanceEmployee>(
      await storeAdmin.get(
        `${attendance.url}/employees/${(await member())?.employee?.id}`,
      ),
    );
  const leavesOn = addDays(today(), 30);

  await openEmployees(page, store.slug);
  const row = rowOfEmail(page, colleague.email);

  await test.step("someone under 15 is refused", async () => {
    const choosing = await openDialog(page, "Add employee");
    await choosing.getByRole("button", { name: colleague.email }).click();
    const dialog = page.getByRole("dialog", { name: "Add employee" });
    await expect(dialog.getByRole("button", { name: "Save" })).toBeVisible();
    await fillDate(
      page,
      dialog,
      "Birth date",
      dateDigits(addDays(today(), -14 * 365)),
    );
    // 選項第一個是輪休，之後從星期日排起
    await chooseNth(page, dialog, "Fixed regular leave day", 1);
    await chooseNth(page, dialog, "Fixed rest day", 7);
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByText(
        "The Labor Standards Act prohibits employing anyone under 15.",
      ),
    ).toBeVisible();
    await expect(dialog).toBeVisible();
    expect((await member())?.status).toBe("unconfigured");

    await fillDate(page, dialog, "Birth date", "01011995");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText(`Added employee ${colleague.name}`),
    ).toBeVisible();
    expect(await employee()).toMatchObject({
      birthDate: "1995-01-01",
      legalStatus: "national",
      regularLeaveWeekday: 0,
      restDayWeekday: 6,
    });
  });

  await test.step("edit the job title and end of employment", async () => {
    await openEmployee(page, store.slug, colleague.name);
    const dialog = await openDialog(page, "Edit employee");
    await dialog.getByRole("textbox", { name: "Job title" }).fill("Barista");
    await fillDate(page, dialog, "Employment end", dateDigits(leavesOn));
    await dialog.getByRole("combobox", { name: "Termination reason" }).click();
    await page.getByRole("option", { name: "Resignation" }).click();
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByText(`Updated employee ${colleague.name}`),
    ).toBeVisible();
    const saved = await employee();
    expect(saved).toMatchObject({
      jobTitle: "Barista",
      terminationReason: "resignation",
    });
    expect(new Date(saved.terminatedAt!).toISOString()).toBe(
      new Date(at(leavesOn, "00:00")).toISOString(),
    );
  });

  await test.step("remove the unused setup", async () => {
    await openDialog(page, "Delete employee setup");
    await confirmDialog(page, "Delete employee setup");

    await expect(
      page.getByText(`Deleted the employee setup for ${colleague.name}`),
    ).toBeVisible();
    await expect(row.getByRole("button", { name: "Set up" })).toBeVisible();
    expect(await member()).toMatchObject({
      employee: null,
      status: "unconfigured",
    });
  });
});

test("records, corrects and voids health checks and hygiene training", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const yesterday = addDays(today(), -1);
  const statusOf = async () => {
    const { data } = await json<{ data: AttendanceMember[] }>(
      await storeAdmin.get(`${attendance.url}/members`),
    );
    const member = data.find(({ email }) => email === employee.email);

    return [member?.healthCheckStatus, member?.hygieneTrainingStatus];
  };
  const records = async (path: string) =>
    storeAdmin.get(`${attendance.url}/employees/${employee.id}/${path}`);

  await openEmployee(page, store.slug, employee.name);
  expect(await statusOf()).toEqual(["invalid", "invalid"]);

  await test.step("health check", async () => {
    const dialog = await openDialog(
      page,
      "Health checks",
      `Health checks for ${employee.name}`,
    );
    await fillDate(page, dialog, "Date passed", dateDigits(yesterday));
    await dialog.getByRole("button", { name: "Record pass date" }).click();
    await expect(
      page.getByText(`Recorded a health check for ${employee.name}`),
    ).toBeVisible();
    expect((await statusOf())[0]).toBe("valid");

    // 前年以前的已經過期
    await dialog.getByRole("button", { name: "Correct", exact: true }).click();
    const expired = addDays(today(), -800);
    await fillDate(page, dialog, "Date passed", dateDigits(expired));
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText(`Corrected a health check for ${employee.name}`),
    ).toBeVisible();
    expect(await json(await records("health-checks"))).toMatchObject([
      { checkedOn: expired, voidedAt: null },
    ]);
    expect((await statusOf())[0]).toBe("invalid");

    await dialog.getByRole("button", { name: "Void", exact: true }).click();
    await dialog.getByRole("button", { name: "Confirm void" }).click();
    await expect(dialog.getByText("Voided", { exact: true })).toBeVisible();
    expect(await json(await records("health-checks"))).toMatchObject([
      { voidedAt: expect.any(String) },
    ]);
    await dialog.getByRole("button", { name: "Close" }).first().click();
    await expect(dialog).toBeHidden();
  });

  await test.step("hygiene training", async () => {
    const dialog = await openDialog(
      page,
      "Hygiene training",
      `Hygiene training for ${employee.name}`,
    );
    await dialog.getByRole("combobox", { name: "Training type" }).click();
    await page.getByRole("option", { name: "New hire" }).click();
    await fillDate(page, dialog, "Training date", dateDigits(yesterday));
    await dialog.getByRole("textbox", { name: "Course" }).fill("Basics");
    await dialog
      .getByRole("textbox", { name: "Organizer or instructor" })
      .fill("Health bureau");
    await dialog.getByRole("button", { name: "Record training" }).click();
    await expect(
      page.getByText(`Recorded hygiene training for ${employee.name}`),
    ).toBeVisible();
    expect(await json(await records("hygiene-trainings"))).toMatchObject({
      data: [{ category: "newHire", minutes: 180, trainedOn: yesterday }],
    });
    expect((await statusOf())[1]).not.toBe("invalid");

    await dialog.getByRole("button", { name: "Correct", exact: true }).click();
    await dialog.getByRole("textbox", { name: "Hours" }).fill("1");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText(`Corrected hygiene training for ${employee.name}`),
    ).toBeVisible();
    expect(await json(await records("hygiene-trainings"))).toMatchObject({
      data: [{ minutes: 60 }],
    });

    await dialog.getByRole("button", { name: "Void", exact: true }).click();
    await dialog.getByRole("button", { name: "Confirm void" }).click();
    await expect(dialog.getByText("Voided", { exact: true })).toBeVisible();
    expect((await statusOf())[1]).toBe("invalid");
  });
});

test("lists documents that are missing or about to expire", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  await saveEmployee(storeAdmin, attendance, employee.request, {
    legalStatus: "otherForeigner",
    taiwanStaySince: addDays(today(), -60),
    workPermits: [{ from: addDays(today(), -60), to: addDays(today(), 20) }],
  });

  await openPending(page, store.slug);
  await expandSection(page, "Permits, health checks and training");
  // 工作許可、健檢、衛生訓練合成一列
  const documents = pendingItemOf(
    page,
    "Permits, health checks and training",
    employee.name,
  );
  await expect(documents).toHaveCount(1);
  for (const name of ["Work permit", "Health checks", "Hygiene training"])
    await expect(
      documents.getByRole("button", { name: `Update ${name}` }),
    ).toBeVisible();
  const dialog = await openFromRow(
    page,
    documents,
    "Update Health checks",
    `Health checks for ${employee.name}`,
  );
  await fillDate(page, dialog, "Date passed", dateDigits(addDays(today(), -1)));
  await dialog.getByRole("button", { name: "Record pass date" }).click();
  await expect(
    page.getByText(`Recorded a health check for ${employee.name}`),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).first().click();
  await expect(dialog).toBeHidden();
  await expect(
    documents.getByRole("button", { name: "Update Health checks" }),
  ).toHaveCount(0);
  await expect(documents.getByRole("button")).toHaveCount(2);
  const { data } = await json<{ data: AttendanceMember[] }>(
    await storeAdmin.get(`${attendance.url}/members`),
  );
  expect(data.find(({ email }) => email === employee.email)).toMatchObject({
    workPermitDaysLeft: 20,
    workPermitStatus: "expiring",
  });
});

test("a manager sees their own pages only once set up as an employee", async ({
  attendance,
  browser,
  colleague,
  storeAdmin,
}) => {
  const managerPage = await newStaffPage(browser, colleague);
  const openHrMenu = async () => {
    await managerPage.goto("/en/dashboard");
    await openDrawer(managerPage);
    await managerPage.getByRole("button", { name: "HR", exact: true }).click();
    await expect(navLink(managerPage, "Time clock records")).toBeVisible();
  };
  const mine = managerPage.getByRole("button", { name: "Mine", exact: true });

  await openHrMenu();
  await expect(mine).toHaveCount(0);

  await saveEmployee(storeAdmin, attendance, colleague.request);
  await openHrMenu();
  await mine.click();
  await expect(navLink(managerPage, "My shifts")).toBeVisible();
  await managerPage.context().close();
});
