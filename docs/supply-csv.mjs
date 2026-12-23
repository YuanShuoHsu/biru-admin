import {
  fieldOf,
  find,
  headingsOf,
  itemTextOf,
  localized,
  lookup,
  menuTable,
  optionCellOf,
  readDoc,
  recipes,
  tablesOf,
  writeCsvs,
} from "./doc-csv.mjs";

const HOMEMADE = "自製";
const NO_RECIPE = "不綁食譜";
const PENDING_PRICES = ["待定", "待詢價"];
const UNIT_CODES = { g: "GRM", kg: "KGM", 個: "H87" };

const plainText = (text) =>
  text
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1 $2")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

const linkOf = (cell) => {
  const [, text, url] = cell.match(/^\[([^\]]+)\]\((\S+)\)$/) ?? [];

  return { text: text ?? cell, url: url?.startsWith("http") ? url : "" };
};

const measureOf = (text, where) => {
  const [, value, unit] =
    text.match(/^(\d+(?:\.\d+)?)(kg|g|個)(?:（.+）)?$/) ?? [];
  if (!unit) throw new Error(`${where}：看不懂的數量「${text}」`);

  return { unitCode: UNIT_CODES[unit], value };
};

const supplierRows = tablesOf(readDoc("suppliers.md"))
  .flat()
  .filter((row) => row["廠商"])
  .map((row) => {
    const { text: name, url } = linkOf(row["廠商"]);

    return {
      name,
      telephone: row["電話"],
      url,
      note: plainText(row["備註"]),
    };
  });
const supplierNames = new Set(supplierRows.map(({ name }) => name));
if (supplierNames.size !== supplierRows.length)
  throw new Error("suppliers.md 有重複的廠商");

const ingredientsDoc = readDoc("ingredients.md");
const [ingredients] = tablesOf(ingredientsDoc);
const [ingredientNames] = tablesOf(
  find(
    headingsOf(ingredientsDoc),
    ({ title }) => title === "名稱翻譯",
    "ingredients.md 沒有「名稱翻譯」",
  ).body,
);

for (const { 供應商: supplier, 食材名稱: name } of ingredients)
  if (supplier !== HOMEMADE && !supplierNames.has(linkOf(supplier).text))
    throw new Error(
      `「${name}」：suppliers.md 沒有「${linkOf(supplier).text}」`,
    );

const ingredientOf = (name, where) =>
  find(
    ingredients,
    (row) => row["食材名稱"] === name,
    `${where}：ingredients.md 沒有「${name}」`,
  );

const ingredientNameOf = (name) => {
  const names = find(
    ingredientNames,
    (row) => row["zh-TW"] === name,
    `ingredients.md「名稱翻譯」沒有「${name}」`,
  );

  return localized("name", (language) => {
    if (!names[language]) throw new Error(`「${name}」缺 ${language}`);

    return names[language];
  });
};

const recipeBodyOf = (name) =>
  recipes.find(({ body, title }) => title === name && fieldOf(body, "份量"))
    ?.body;

const recipeMaterialsOf = (name) => {
  const body = recipeBodyOf(name);
  const table = tablesOf(body).find((rows) => rows[0] && "用量" in rows[0]);
  if (!table && !body.includes("\n不含材料"))
    throw new Error(`recipes.md「${name}」沒有材料`);

  return (table ?? []).map((row) => ({
    name: row["材料"],
    quantity: row["用量"],
  }));
};

const isSourced = (name) =>
  ingredientOf(name, name)["供應商"] === HOMEMADE &&
  Boolean(recipeBodyOf(name)) &&
  !recipeMaterialsOf(name).some((material) => isSourced(material.name));

const pendingIn = (name, where) => {
  const { 價格: price } = ingredientOf(name, where);
  if (isSourced(name))
    return recipeMaterialsOf(name).flatMap((material) =>
      pendingIn(material.name, name),
    );

  return PENDING_PRICES.includes(price) ? [name] : [];
};

const yieldOf = (name) => {
  const servings = fieldOf(recipeBodyOf(name), "份量");
  const [, count] = servings.match(/^(\d+) \S/) ?? [];
  if (!count) throw new Error(`「${name}」看不懂的份量「${servings}」`);
  const [, output] = servings.match(/成品約 ([^）]+)/) ?? [];

  return { count, output: output && measureOf(output, name) };
};

const unitCodeOf = (name) => {
  if (isSourced(name)) {
    const { output } = yieldOf(name);
    if (!output) throw new Error(`recipes.md「${name}」沒有成品重量`);

    return output.unitCode;
  }
  const { 單位成本: cost } = ingredientOf(name, name);

  return lookup(UNIT_CODES, cost.split("元/")[1], `「${name}」的單位成本`);
};

const skipped = [];
const isReady = (label, names) => {
  const pending = [...new Set(names.flatMap((name) => pendingIn(name, label)))];
  if (pending.length) skipped.push(`${label}（${pending.join("、")}）`);

  return !pending.length;
};

const materialLines = (materials, where) =>
  materials
    .map(({ name, quantity }) => {
      const { unitCode, value } = measureOf(quantity, `${where}的${name}`);
      if (unitCode !== unitCodeOf(name))
        throw new Error(`${where}的${name}：單位與 ingredients.md 不同`);

      return `${name}=${value}`;
    })
    .join("\n");

const instructionsOf = (name) => {
  const [, section] =
    recipeBodyOf(name).match(/^#### 步驟\n([\s\S]*?)(?=^#### |$(?![\s\S]))/m) ??
    [];
  if (!section) throw new Error(`recipes.md「${name}」沒有步驟`);

  const steps = [];
  for (const line of section.split("\n").filter((text) => text.trim())) {
    const [, step] = line.match(/^\d+\. (.+)$/) ?? [];
    const [, detail] = line.match(/^ +- (.+)$/) ?? [];
    if (step) steps.push(step);
    else if (detail && steps.length) steps.push(steps.pop() + detail);
    else if (steps.length)
      throw new Error(`recipes.md「${name}」看不懂的步驟：${line}`);
  }

  return steps.map(plainText).join("\n");
};

const recipeRow = (name, names) => {
  const { count, output } = yieldOf(name);

  return {
    ...names,
    recipeYield: count,
    recipeYieldQuantity: output?.value ?? "",
    recipeYieldUnitCode: output?.unitCode ?? "",
    shelfLifeDays: fieldOf(recipeBodyOf(name), "保存天數") ?? "",
    ingredients: materialLines(recipeMaterialsOf(name), name),
    "recipeInstructions.zh-TW": instructionsOf(name),
  };
};

const ready = ingredients
  .map((row) => row["食材名稱"])
  .filter((name) => isReady(`食材 ${name}`, [name]));
const sourced = ready.filter(isSourced);
const purchased = ready.filter((name) => !isSourced(name));

const purchasedRows = purchased.map((name) => {
  const row = ingredientOf(name, name);
  const homemade = row["供應商"] === HOMEMADE;
  const brand = homemade ? { text: "", url: "" } : linkOf(row["品牌"]);
  const [, price] =
    linkOf(row["價格"]).text.match(/^(\d+(?:\.\d+)?)元(?:（.+）)?$/) ?? [];
  if (!price) throw new Error(`「${name}」看不懂的價格「${row["價格"]}」`);
  const { unitCode, value } = measureOf(row["內容量"], name);

  return {
    ...ingredientNameOf(name),
    brand: brand.text,
    supplier: homemade ? "" : linkOf(row["供應商"]).text,
    unitCode: unitCodeOf(name),
    price,
    eligibleQuantity: value,
    eligibleQuantityUnitCode: unitCode,
    url: brand.url,
  };
});

const sourcedRows = sourced.map((name) => ({
  ...ingredientNameOf(name),
  recipe: name,
  unitCode: unitCodeOf(name),
}));

const items = Object.groupBy(menuTable("品項"), (item) =>
  item["狀態"] === "先不匯入" ? "excluded" : "included",
);

const itemRows = items.included
  .map((item) => item["品項"])
  .filter((name) => {
    if (!recipeBodyOf(name)) throw new Error(`recipes.md 沒有「${name}」`);

    return isReady(
      `食譜 ${name}`,
      recipeMaterialsOf(name).map((material) => material.name),
    );
  })
  .map((name) =>
    recipeRow(
      name,
      localized("name", itemTextOf(name, recipeBodyOf(name))("品名")),
    ),
  );

const groups = menuTable("選項群組");
const unbound = [];

const optionRows = menuTable("選項").flatMap((option) => {
  const label = `${option["群組"]}=${option["zh-TW"]}`;
  const spec = optionCellOf(groups, option, "選項食譜") ?? NO_RECIPE;
  if (spec === NO_RECIPE) {
    unbound.push(label);
    return [];
  }

  const materials = plainText(spec)
    .replace(/（[^）]*）/g, "")
    .split("、")
    .map((material) => {
      const [, name, quantity] = material.match(/^(.+) (\S+)$/) ?? [];
      if (!name) throw new Error(`${label}：看不懂的選項食譜「${material}」`);

      return { name, quantity };
    });
  if (
    !isReady(
      `選項食譜 ${label}`,
      materials.map(({ name }) => name),
    )
  )
    return [];

  const group = groups.find((row) => row["zh-TW"] === option["群組"]);

  return {
    ...localized(
      "name",
      (language) => `${group[language]} - ${option[language]}`,
    ),
    recipeYield: "1",
    modifier: label,
    ingredients: materialLines(materials, label),
  };
});

writeCsvs("docs:supply-csv", [
  ["1-供應商", supplierRows],
  ["2-採購食材", purchasedRows],
  [
    "3-半成品食譜",
    sourced.map((name) => recipeRow(name, ingredientNameOf(name))),
  ],
  ["4-自製食材", sourcedRows],
  [
    "5-食譜",
    [
      ...purchased
        .filter((name) => ingredientOf(name, name)["供應商"] === HOMEMADE)
        .map((name) => recipeRow(name, ingredientNameOf(name))),
      ...itemRows,
    ],
  ],
  ["6-選項食譜", optionRows],
]);
console.log(`\n不綁食譜的選項：${unbound.join("、")}`);
console.log(`\n價格待補，先不匯入：\n${skipped.join("\n")}`);
console.log(
  `\nmenu.md 標為先不匯入：${(items.excluded ?? []).map((item) => item["品項"]).join("、")}`,
);
