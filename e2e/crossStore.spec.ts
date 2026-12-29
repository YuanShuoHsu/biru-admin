import { expect } from "@playwright/test";

import { API_URL } from "./catalogItems";
import { openDialog } from "./dialogs";
import {
  addDays,
  at,
  json,
  rosterSunday,
  saveEmployee,
  test as staffTest,
} from "./staff";
import { createStore, removeStore, type StoreFixture } from "./stores";

const test = staffTest.extend<{ sibling: StoreFixture }>({
  // 兩間都設成直營才算同一雇主
  sibling: async ({ store, storeAdmin }, provide) => {
    const sibling = await createStore(storeAdmin);
    for (const { id } of [store, sibling])
      await json(
        await storeAdmin.put(
          `${API_URL}/api/organizations/${id}/operating-type`,
          { data: { operatingType: "direct" } },
        ),
      );

    await provide(sibling);

    await removeStore(storeAdmin, sibling.id);
  },
});

test("shows shifts at a sibling store and needs the travel time to schedule the same day", async ({
  attendance,
  page,
  sibling,
  store,
  storeAdmin,
}) => {
  test.slow();

  const siblingUrl = `${API_URL}/api/organizations/${sibling.slug}/attendance`;
  const employeeId = await saveEmployee(storeAdmin, attendance, storeAdmin);
  const siblingEmployeeId = await saveEmployee(
    storeAdmin,
    { ...attendance, url: siblingUrl },
    storeAdmin,
  );
  const monday = addDays(rosterSunday(), 1);
  const schedule = (url: string, id: string, from: string, to: string) =>
    storeAdmin.post(`${url}/shifts`, {
      data: {
        shifts: [
          {
            employeeId: id,
            endsAt: at(monday, to),
            startsAt: at(monday, from),
          },
        ],
      },
    });
  await json(await schedule(siblingUrl, siblingEmployeeId, "09:00", "13:00"));

  const refused = async (from: string, to: string) =>
    (
      (await (await schedule(attendance.url, employeeId, from, to)).json()) as {
        code?: string;
      }
    ).code;
  expect(await refused("12:00", "16:00")).toBe("overlappingOtherStoreShift");
  expect(await refused("14:00", "18:00")).toBe("storeTravelTimeRequired");

  await page.goto(`/en/attendance/settings/general?organization=${store.slug}`);
  await expect(page.getByText(`To ${sibling.name}`)).toBeVisible();
  const dialog = await openDialog(page, "Edit travel time between stores");
  await dialog
    .getByRole("textbox", { name: `To ${sibling.name} (minutes)` })
    .fill("30");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText("Travel time between stores updated"),
  ).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("30 min")).toBeVisible();

  expect(await refused("13:15", "17:15")).toBe("storeTravelTimeTooShort");
  await json(await schedule(attendance.url, employeeId, "14:00", "18:00"));

  await page.goto(
    `/en/attendance/schedule/calendar?date=${monday}&organization=${store.slug}`,
  );
  const cell = page
    .getByRole("table", { name: "Weekly roster" })
    .getByRole("cell")
    .filter({ hasText: sibling.name });
  await expect(cell).toContainText("09:00–13:00");
  await expect(cell.getByRole("button")).toHaveText("14:00–18:00");
});
