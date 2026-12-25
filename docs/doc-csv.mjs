import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LANGUAGES = ["zh-TW", "zh-CN", "en", "ja", "ko"];

export const readDoc = (name) =>
  readFileSync(new URL(name, import.meta.url), "utf8").replaceAll("\r\n", "\n");

const cellsOf = (line) =>
  line
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());

export const tablesOf = (text) =>
  [...text.matchAll(/(?:^\|.*\|$\n?)+/gm)].map(([block]) => {
    const [header, , ...rows] = block.trim().split("\n").map(cellsOf);

    return rows.map((row) =>
      Object.fromEntries(header.map((column, index) => [column, row[index]])),
    );
  });

export const headingsOf = (text) =>
  text
    .split(/^#{2,3} /m)
    .slice(1)
    .map((block) => {
      const end = block.indexOf("\n");

      return { body: block.slice(end), title: block.slice(0, end).trim() };
    });

export const lookup = (map, key, where) => {
  if (!(key in map)) throw new Error(`${where}：不認得「${key}」`);

  return map[key];
};

export const find = (list, predicate, message) => {
  const found = list.find(predicate);
  if (!found) throw new Error(message);

  return found;
};

export const fieldOf = (body, name) =>
  body.match(new RegExp(`^\\*\\*${name}：\\*\\*\\s*(.+?)\\s*$`, "m"))?.[1];

export const localized = (prefix, textOf) =>
  Object.fromEntries(
    LANGUAGES.map((language) => [`${prefix}.${language}`, textOf(language)]),
  );

export const recipes = headingsOf(readDoc("recipes.md"));
const menu = headingsOf(readDoc("menu.md"));

export const menuTable = (title) =>
  tablesOf(
    find(menu, (heading) => heading.title === title, `menu.md 沒有「${title}」`)
      .body,
  )[0];

export const itemTextOf = (name, body) => {
  const texts = find(
    tablesOf(body),
    (rows) => rows[0] && "品名" in rows[0] && "語言" in rows[0],
    `「${name}」沒有品名與說明`,
  );

  return (column) => (language) =>
    find(texts, (row) => row["語言"] === language, `「${name}」缺 ${language}`)[
      column
    ];
};

export const optionCellOf = (groups, option, column) => {
  const { 加價: groupHeading } = find(
    groups,
    (group) => group["zh-TW"] === option["群組"],
    `menu.md 沒有選項群組「${option["群組"]}」`,
  );
  const title = groupHeading.match(/^\[(.+)\]/)?.[1];
  const table = recipes
    .filter((heading) => heading.title === title)
    .flatMap(({ body }) => tablesOf(body))
    .find((rows) => rows[0] && "選項" in rows[0] && column in rows[0]);

  return (
    table &&
    find(
      table,
      (row) => row["選項"] === option["zh-TW"],
      `recipes.md「${title}」沒有選項「${option["zh-TW"]}」`,
    )[column]
  );
};

const csvCell = (value) =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

const toCsv = (rows) =>
  `\uFEFF${[Object.keys(rows[0]), ...rows.map(Object.values)]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n")}\r\n`;

export const writeCsvs = (command, files) => {
  const [output] = process.argv.slice(2);
  if (!output) throw new Error(`用法：pnpm ${command} <輸出資料夾>`);

  mkdirSync(output, { recursive: true });
  for (const [name, rows] of files) {
    writeFileSync(join(output, `${name}.csv`), toCsv(rows));
    console.log(`${name}.csv：${rows.length} 列`);
  }
};
