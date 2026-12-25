/** @jest-environment node */
/*
 * The publishers come from a table in the corpus's own folder. Without it
 * every book was stamped "Unknown" and nothing said so: the importer's report
 * counted the books with no year, and not the ones with no publisher.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { databooksSummary, loadDatabooks } from "../databooks";

/** A corpus database that holds these folders and their device counts. */
const corpus = (folders: Record<string, number>) =>
  ({ prepare: () => ({ all: () => Object.entries(folders).map(([folder, devices]) => ({ folder, devices })) }) }) as unknown as DatabaseSync;

const FOLDERS = { "1985_Acme_TTL": 12, Panasonic_Bipolar: 3 };

let root: string;
let warned: jest.SpyInstance;
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "databooks-"));
  warned = jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
  jest.restoreAllMocks();
});

function writeTable(publishers: Record<string, string>) {
  fs.mkdirSync(path.join(root, "schema"));
  fs.writeFileSync(path.join(root, "schema", "databook_publishers.json"), JSON.stringify({ publishers }));
}

describe("loadDatabooks", () => {
  it("takes each book's publisher from the corpus's table, and its year and title from the folder", () => {
    writeTable({ "1985_Acme_TTL": "Acme", Panasonic_Bipolar: "Panasonic" });

    expect(loadDatabooks(root, corpus(FOLDERS))).toEqual([
      { id: "1985_Acme_TTL", title: "Acme TTL", publisher: "Acme", devices: 12, year: 1985 },
      { id: "Panasonic_Bipolar", title: "Panasonic Bipolar", publisher: "Panasonic", devices: 3 },
    ]);
    expect(warned).not.toHaveBeenCalled();
  });

  it("warns when the table is missing, naming the file, where every book became Unknown in silence", () => {
    const books = loadDatabooks(root, corpus(FOLDERS));

    expect(books.map((book) => book.publisher)).toEqual(["Unknown", "Unknown"]);
    expect(warned).toHaveBeenCalledTimes(1);
    expect(warned.mock.calls[0][0]).toBe(
      `[import:corpus] ${path.join(root, "schema", "databook_publishers.json")} is missing: every databook's publisher will read "Unknown".`,
    );
  });
});

describe("databooksSummary", () => {
  it("counts the books with no publisher beside the ones with no year", () => {
    writeTable({ "1985_Acme_TTL": "Acme" });

    expect(databooksSummary(loadDatabooks(root, corpus(FOLDERS)))).toBe("2 (1 with no year in the folder name, 1 with no publisher)");
  });
});
