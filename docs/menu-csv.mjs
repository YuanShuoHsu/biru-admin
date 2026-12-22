import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LANGUAGES = ["zh-TW", "zh-CN", "en", "ja", "ko"];
const NONE = "—";

const TEMPERATURES = { 冷: "Iced", 熱: "Hot" };

const ICE_LEVELS = {
  正常冰: "RegularIce",
  少冰: "LessIce",
  微冰: "LightIce",
  去冰: "NoIce",
};

const SWEETNESS_LEVELS = {
  全糖: "FullSugar",
  少糖: "LessSugar",
  半糖: "HalfSugar",
  微糖: "LightSugar",
  一分糖: "MinimalSugar",
  無糖: "NoSugar",
};

const OPTION_SETTINGS = {
  [NONE]: {},
  "16oz，只有冷飲": { cupSize: "16oz", servingTemperatures: "Iced" },
  就口杯蓋: { cupSeal: "lid" },
  不辣: { spiceLevel: "NotSpicy" },
  微辣: { spiceLevel: "MildSpicy" },
  小辣: { spiceLevel: "LittleSpicy" },
  中辣: { spiceLevel: "MediumSpicy" },
  大辣: { spiceLevel: "ExtraSpicy" },
};

const readDoc = (name) =>
  readFileSync(new URL(name, import.meta.url), "utf8").replaceAll("\r\n", "\n");

const cellsOf = (line) =>
  line
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());

const tablesOf = (text) =>
  [...text.matchAll(/(?:^\|.*\|$\n?)+/gm)].map(([block]) => {
    const [header, , ...rows] = block.trim().split("\n").map(cellsOf);

    return rows.map((row) =>
      Object.fromEntries(header.map((column, index) => [column, row[index]])),
    );
  });

const headingsOf = (text) =>
  text
    .split(/^#{2,3} /m)
    .slice(1)
    .map((block) => {
      const end = block.indexOf("\n");

      return { body: block.slice(end), title: block.slice(0, end).trim() };
    });

const lookup = (map, key, where) => {
  if (!(key in map)) throw new Error(`${where}：不認得「${key}」`);

  return map[key];
};

const find = (list, predicate, message) => {
  const found = list.find(predicate);
  if (!found) throw new Error(message);

  return found;
};

const fieldOf = (body, name) =>
  body.match(new RegExp(`^\\*\\*${name}：\\*\\*\\s*(.+?)\\s*$`, "m"))?.[1];

const listOf = (cell) => (cell === NONE ? [] : cell.split("、"));

const localized = (prefix, textOf) =>
  Object.fromEntries(
    LANGUAGES.map((language) => [`${prefix}.${language}`, textOf(language)]),
  );

const recipes = headingsOf(readDoc("recipes.md"));
const menu = headingsOf(readDoc("menu.md"));

const menuTable = (title) =>
  tablesOf(
    find(menu, (heading) => heading.title === title, `menu.md 沒有「${title}」`)
      .body,
  )[0];

const optionPrice = (groupHeading, option) => {
  const title = groupHeading.match(/^\[(.+)\]/)?.[1];
  const priced = recipes
    .filter((heading) => heading.title === title)
    .flatMap(({ body }) => tablesOf(body))
    .find((rows) => rows[0] && "選項" in rows[0] && "加價" in rows[0]);
  if (!priced) return "";

  const { 加價: price } = find(
    priced,
    (row) => row["選項"] === option,
    `recipes.md「${title}」沒有選項「${option}」`,
  );
  const [, amount] = price.match(/^(\d+)元$/) ?? [];
  if (!amount) throw new Error(`「${option}」的加價不是數字：${price}`);

  return amount === "0" ? "" : amount;
};

const groups = menuTable("選項群組");
const groupNames = new Set(groups.map((group) => group["zh-TW"]));

const sectionRows = menuTable("分類").map((section) =>
  localized("name", (language) => section[language]),
);

const groupRows = groups.map((group) => ({
  ...localized("displayName", (language) => group[language]),
  minSelectionCount: group["最少"],
  maxSelectionCount: group["最多"] === "不限" ? "" : group["最多"],
}));

const optionRows = menuTable("選項").map((option) => ({
  group: option["群組"],
  ...localized("displayName", (language) => option[language]),
  priceAdjustment: optionPrice(
    find(
      groups,
      (group) => group["zh-TW"] === option["群組"],
      `menu.md 沒有選項群組「${option["群組"]}」`,
    )["加價"],
    option["zh-TW"],
  ),
  cupSize: "",
  cupSeal: "",
  spiceLevel: "",
  servingTemperatures: "",
  ...lookup(OPTION_SETTINGS, option["設定"], `選項「${option["zh-TW"]}」`),
}));

const itemRows = menuTable("品項")
  .filter((item) => item["狀態"] !== "先不匯入")
  .map((item) => {
    const name = item["品項"];
    const { body } = find(
      recipes,
      ({ body, title }) => title === name && fieldOf(body, "類別"),
      `recipes.md 沒有「${name}」`,
    );
    const texts = find(
      tablesOf(body),
      (rows) => rows[0] && "品名" in rows[0] && "語言" in rows[0],
      `「${name}」沒有品名與說明`,
    );
    const textOf = (column) => (language) =>
      find(
        texts,
        (row) => row["語言"] === language,
        `「${name}」缺 ${language}`,
      )[column];
    const [, price] = fieldOf(body, "售價")?.match(/^(\d+) 元/) ?? [];
    if (!price) throw new Error(`「${name}」還沒有售價`);

    const temperatures = listOf(item["供應溫度"]);
    const ice = fieldOf(body, "推薦冰量");
    const sweetness = fieldOf(body, "推薦甜度");
    const linked = listOf(item["選項群組"]);
    for (const group of linked)
      if (!groupNames.has(group))
        throw new Error(`「${name}」：menu.md 沒有選項群組「${group}」`);

    return {
      section: fieldOf(body, "類別"),
      ...localized("name", textOf("品名")),
      ...localized("description", textOf("說明")),
      suggestedPrice: price,
      servingTemperatures: temperatures
        .map((temperature) => lookup(TEMPERATURES, temperature, name))
        .join("、"),
      recommendedServingTemperatureLevel:
        ice && !ice.startsWith("不設") ? lookup(ICE_LEVELS, ice, name) : "",
      sweetness: temperatures.length ? "Adjustable" : "",
      recommendedSweetnessLevel: sweetness
        ? lookup(SWEETNESS_LEVELS, sweetness, name)
        : "",
      modifierGroups: linked.join("\n"),
    };
  });

const csvCell = (value) =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

const toCsv = (rows) =>
  `\uFEFF${[Object.keys(rows[0]), ...rows.map(Object.values)]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n")}\r\n`;

const [output] = process.argv.slice(2);
if (!output) throw new Error("用法：pnpm docs:menu-csv <輸出資料夾>");

mkdirSync(output, { recursive: true });
for (const [name, rows] of [
  ["1-分類", sectionRows],
  ["2-選項群組", groupRows],
  ["3-選項", optionRows],
  ["4-品項", itemRows],
]) {
  writeFileSync(join(output, `${name}.csv`), toCsv(rows));
  console.log(`${name}.csv：${rows.length} 列`);
}
