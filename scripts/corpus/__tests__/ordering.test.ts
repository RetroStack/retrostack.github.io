/** @jest-environment node */
import fs from "node:fs";
import path from "node:path";
import { byCodeUnit } from "../types";

/**
 * The re-run contract: an unchanged corpus gives byte-identical files, on
 * any machine. Everything that is written is sorted, and the sort must not
 * ask the machine how. `localeCompare` does: it follows the locale and the
 * ICU data a Node was built with.
 */
describe("byCodeUnit", () => {
  it("orders by code unit: digits, then capitals, then small letters, whatever the locale would say", () => {
    // A locale puts "a" before "B", and under numeric collation "9" before "10".
    expect(["a", "B", "10", "9", "Z", "_"].sort(byCodeUnit)).toEqual(["10", "9", "B", "Z", "_", "a"]);
  });

  it("is a total order: equal only for the same string", () => {
    expect(byCodeUnit("74LS00", "74LS00")).toBe(0);
    expect(byCodeUnit("74LS00", "74LS000")).toBe(-1);
    expect(byCodeUnit("ß", "ss")).toBe(1);
    expect(byCodeUnit("é", "é")).not.toBe(0);
  });
});

describe("what the importer and the merge write", () => {
  const SCRIPTS = path.join(process.cwd(), "scripts");
  const sources = [
    ...fs
      .readdirSync(path.join(SCRIPTS, "corpus"))
      .filter((file) => file.endsWith(".ts"))
      .map((file) => path.join(SCRIPTS, "corpus", file)),
    path.join(SCRIPTS, "import-corpus.ts"),
  ];

  it("is never sorted by the machine's locale", () => {
    const offenders = sources.filter((file) => /\.localeCompare\(|Intl\.Collator|toLocale(Upper|Lower)Case\(/.test(fs.readFileSync(file, "utf8")));

    expect(offenders.map((file) => path.relative(SCRIPTS, file))).toEqual([]);
  });

  it("reads every list of rows from the database in a stated order", () => {
    // Without ORDER BY the order is the query plan's, which a new SQLite or a new index may change.
    const select = fs.readFileSync(path.join(SCRIPTS, "corpus", "select.ts"), "utf8");
    const listQueries = [...select.matchAll(/`\s*SELECT[\s\S]*?`/g)].map((match) => match[0]).filter((sql) => !/COUNT\(\*\)\s+(n|count)\b[\s\S]*`$/i.test(sql) || /GROUP BY/i.test(sql));

    expect(listQueries.length).toBeGreaterThanOrEqual(3);
    for (const sql of listQueries) expect(sql).toMatch(/ORDER BY/);
  });
});
