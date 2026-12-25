/**
 * Opening the datasheet corpus.
 *
 * The corpus is a 6.9 GB checkout that lives outside this repository and is
 * never a build dependency - the same arrangement research/ already has, where
 * the generator is a local tool and only its output is committed. Nothing in
 * src/ reads this; only the importer does, and only when someone runs it.
 *
 * node:sqlite is built into Node 24, so this needs no dependency. It prints an
 * ExperimentalWarning, which the npm script silences with --no-warnings.
 *
 * @module scripts/corpus/openDb
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/** Where the corpus checkout is, unless RETROSTACK_EXPORT_DIR says otherwise. */
const DEFAULT_EXPORT_DIR = "/Users/Shared/projects/Export";

export interface CorpusManifest {
  /** Absolute path of the database the numbers came from */
  database: string;
  devices: number;
  packages: number;
  pins: number;
  claims: number;
  /**
   * Identifies the corpus contents without hashing 27 MB. The corpus's own
   * `validate --force` rewrites every summary with a fresh timestamp, so file
   * dates prove nothing; row counts and the high-water device id do.
   */
  maxDeviceId: number;
}

export interface Corpus {
  db: DatabaseSync;
  manifest: CorpusManifest;
  /** The corpus checkout root, for reading schema/ and reports/ */
  root: string;
}

export function corpusRoot(): string {
  return process.env.RETROSTACK_EXPORT_DIR ?? DEFAULT_EXPORT_DIR;
}

/**
 * Open the corpus read-only, or throw with a message that says what is
 * missing and how to get it. The importer's `runMain` prints it as it is:
 * these are local tools, and a stack trace is not the useful answer to "you
 * do not have the corpus checked out".
 */
export function openCorpus(): Corpus {
  const root = corpusRoot();
  const database = path.join(root, "ic_database.sqlite");
  if (!fs.existsSync(database)) {
    throw new Error(
      [
        `Missing ${database}`,
        "The corpus importer needs the datasheet corpus checked out.",
        "Set RETROSTACK_EXPORT_DIR, or build the database in the corpus's own folder with:",
        "  .venv/bin/python scripts/ic_database.py build",
      ].join("\n"),
    );
  }

  const db = new DatabaseSync(database, { readOnly: true });
  const count = (sql: string): number => (db.prepare(sql).get() as { n: number }).n ?? 0;
  const manifest: CorpusManifest = {
    database,
    devices: count("SELECT COUNT(*) n FROM devices"),
    packages: count("SELECT COUNT(*) n FROM packages"),
    pins: count("SELECT COUNT(*) n FROM pins"),
    claims: count("SELECT COUNT(*) n FROM claims"),
    maxDeviceId: count("SELECT COALESCE(MAX(id), 0) n FROM devices"),
  };
  return { db, manifest, root };
}
