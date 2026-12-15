import { type Locator, type Page, expect, test } from "@playwright/test";

import { type Role, storageStateOf } from "./auth";

const NAV_ITEMS: { hidden: string[]; role: Role; visible: string[] }[] = [
  {
    hidden: [],
    role: "PLATFORM_ADMIN",
    visible: ["Users", "Banners", "Change history"],
  },
  {
    hidden: ["Users", "Banners"],
    role: "OWNER",
    visible: ["Cash Devices", "Reports", "Change history"],
  },
  {
    hidden: ["Users", "Banners"],
    role: "ADMIN",
    visible: ["Cash Devices", "Reports", "Change history"],
  },
  {
    hidden: ["Change history", "Users", "Banners"],
    role: "MEMBER",
    visible: ["Cash Devices", "Reports"],
  },
];

const navLink = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true });

const openDrawer = async (page: Page) => {
  // hydration 前點開啟按鈕不會有反應，所以重點到選單出現為止
  await expect(async () => {
    if (!(await navLink(page, "Dashboard").isVisible()))
      await page
        .getByRole("button", { name: "Open menu" })
        .click({ timeout: 1_000 });
    await expect(navLink(page, "Dashboard")).toBeVisible({ timeout: 1_000 });
  }).toPass();
};

for (const { hidden, role, visible } of NAV_ITEMS) {
  test.describe(() => {
    test.use({ storageState: storageStateOf(role) });

    test(`${role.toLowerCase()} sees only its own menu items`, async ({
      page,
    }) => {
      await page.goto("/en/dashboard");
      await openDrawer(page);

      for (const name of visible)
        await expect(navLink(page, name)).toBeVisible();
      for (const name of hidden)
        await expect(navLink(page, name)).toHaveCount(0);
    });
  });
}

for (const [role, canManage] of [
  ["OWNER", true],
  ["ADMIN", true],
  ["MEMBER", false],
] as const) {
  test.describe(() => {
    test.use({ storageState: storageStateOf(role) });

    test(`${role.toLowerCase()} ${canManage ? "sees" : "does not see"} checklist templates in the menu`, async ({
      page,
    }) => {
      await page.goto("/en/dashboard");
      await openDrawer(page);
      await expect(navLink(page, "Cash Devices")).toBeVisible();
      await page
        .getByRole("button", { name: "Checklists", exact: true })
        .click();

      await expect(navLink(page, "Today")).toBeVisible();
      await expect(navLink(page, "Templates")).toHaveCount(canManage ? 1 : 0);
    });
  });
}

const ATTENDANCE_GROUPS: {
  group: string;
  links: string[];
  ownerOnly: string[];
}[] = [
  {
    group: "Leave",
    links: ["Leave balances", "Event leave allowances", "Return requests"],
    ownerOnly: ["Annual leave notices", "Leave policies"],
  },
  {
    group: "Payroll",
    links: [],
    ownerOnly: ["Payslips", "Withholding statements", "Pay items"],
  },
  {
    group: "Settings",
    links: ["Employees"],
    ownerOnly: ["Attendance settings"],
  },
];

for (const role of ["OWNER", "ADMIN"] as const) {
  test.describe(() => {
    test.use({ storageState: storageStateOf(role) });

    test(`${role.toLowerCase()} sees ${role === "OWNER" ? "every" : "only its own"} hr menu items`, async ({
      page,
    }) => {
      await page.goto("/en/dashboard");
      await openDrawer(page);
      await expect(navLink(page, "Cash Devices")).toBeVisible();
      await page.getByRole("button", { name: "HR", exact: true }).click();

      for (const { group, links, ownerOnly } of ATTENDANCE_GROUPS) {
        const visible = role === "OWNER" ? [...links, ...ownerOnly] : links;
        const groupButton = page.getByRole("button", {
          name: group,
          exact: true,
        });

        if (visible.length > 1) await groupButton.click();
        else await expect(groupButton).toHaveCount(0);

        for (const name of visible)
          await expect(navLink(page, name)).toBeVisible();
        if (role === "ADMIN")
          for (const name of ownerOnly)
            await expect(navLink(page, name)).toHaveCount(0);
      }
    });
  });
}

test.describe(() => {
  test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

  test("platform admin sees no store menu items before joining a store", async ({
    page,
  }) => {
    await page.goto("/en/organizations");
    await expect(
      page
        .getByRole("row", { name: /E2E Store/ })
        .getByRole("gridcell", { name: "Not joined", exact: true }),
    ).toBeVisible();

    await openDrawer(page);
    for (const name of ["Cash Devices", "Reports"])
      await expect(navLink(page, name)).toHaveCount(0);
  });
});

const ACTIONS: {
  allowed: Role;
  denied: Role;
  entries: (page: Page) => Locator[];
  name: string;
  open: (page: Page) => Promise<Locator>;
}[] = [
  {
    allowed: "OWNER",
    denied: "MEMBER",
    entries: (page) => [
      page.getByRole("button", { name: "Add item" }),
      page.getByRole("button", { name: "Delete item" }),
    ],
    name: "menu items",
    open: async (page) => {
      await page.goto("/en/menus/sections");
      await page
        .getByRole("row", { name: /Coffee/ })
        .getByRole("button", { name: "View items" })
        .click();

      return page.getByRole("gridcell", { name: "Latte", exact: true });
    },
  },
  {
    allowed: "ADMIN",
    denied: "MEMBER",
    entries: (page) => [page.getByRole("button", { name: "Invite member" })],
    name: "store members",
    open: async (page) => {
      await page.goto("/en/organizations/e2e-store/members");

      return page.getByRole("gridcell", { name: "E2E member", exact: true });
    },
  },
  {
    allowed: "ADMIN",
    denied: "MEMBER",
    entries: (page) => [page.getByRole("button", { name: "Add Device" })],
    name: "cash devices",
    open: async (page) => {
      await page.goto("/en/cash-devices");

      return page.getByText("No rows.");
    },
  },
  {
    allowed: "ADMIN",
    denied: "MEMBER",
    entries: (page) => [page.getByRole("button", { name: "Add Equipment" })],
    name: "store equipment",
    open: async (page) => {
      await page.goto("/en/equipment");

      return page.getByText("No rows.");
    },
  },
];

for (const { allowed, denied, entries, name, open } of ACTIONS)
  for (const role of [allowed, denied]) {
    test.describe(() => {
      test.use({ storageState: storageStateOf(role) });

      test(`${role.toLowerCase()} ${role === allowed ? "sees" : "does not see"} the actions on ${name}`, async ({
        page,
      }) => {
        await expect(await open(page)).toBeVisible();

        for (const entry of entries(page))
          if (role === allowed) await expect(entry.first()).toBeVisible();
          else await expect(entry).toHaveCount(0);
      });
    });
  }
