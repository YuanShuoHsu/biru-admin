import {
  fieldOf,
  find,
  itemTextOf,
  localized,
  lookup,
  menuTable,
  optionCellOf,
  recipes,
  writeCsvs,
} from "./doc-csv.mjs";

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

const listOf = (cell) => (cell === NONE ? [] : cell.split("、"));

const optionPrice = (option) => {
  const price = optionCellOf(groups, option, "加價");
  if (price === undefined) return "";

  const [, amount] = price.match(/^(\d+)元$/) ?? [];
  if (!amount)
    throw new Error(`「${option["zh-TW"]}」的加價不是數字：${price}`);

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
  priceAdjustment: optionPrice(option),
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
    const textOf = itemTextOf(name, body);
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

writeCsvs("docs:menu-csv", [
  ["1-分類", sectionRows],
  ["2-選項群組", groupRows],
  ["3-選項", optionRows],
  ["4-品項", itemRows],
]);
