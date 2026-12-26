/**
 * Persistence layer — save/load programs and ROM data.
 * Uses localStorage for source code, IndexedDB for binary data.
 *
 * Writes return a StorageResult rather than swallowing failures: this app has no server,
 * so a localStorage write is the *only* copy of the user's program. Reads still return
 * `T | null` — an absent key and an unreadable one are both "no data" to the caller — but
 * they no longer treat corrupt JSON as absent silently.
 */

import { createLogger } from "@/core/lib/log";
import { STORAGE_OK, storageFailure, type StorageResult } from "@/core/lib/storage/storageErrors";
import { downloadBytes, downloadText } from "@/core/lib/downloadFile";
import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { readStoredList, type StoredList } from "@/core/lib/storage/storedJson";
import { ideStorage } from "@/tools/ide/lib/storage/adoption";
import {
  IDE_DB_NAME,
  IDE_STORAGE_KEY_SETTINGS,
  IDE_STORAGE_PREFIX_SAVED,
  ideBasicSourceKey,
  ideSourceKey,
} from "@/tools/ide/lib/storage/keys";

const log = createLogger("ide");

function write(key: string, value: string): StorageResult {
  try {
    ideStorage().setItem(key, value);
    return STORAGE_OK;
  } catch (e) {
    return storageFailure(e);
  }
}

/** Store a value as JSON. A value that cannot be written, or cannot be serialised, is a failure, not a throw. */
export function writeJson(key: string, value: unknown): StorageResult {
  try {
    ideStorage().setItem(key, JSON.stringify(value));
    return STORAGE_OK;
  } catch (e) {
    return storageFailure(e);
  }
}

function read(key: string): string | null {
  try {
    return ideStorage().getItem(key);
  } catch {
    return null;
  }
}

/** Parse a stored JSON value, returning null (and reporting) if it is corrupt. */
export function readJson<T>(key: string, validate: (v: unknown) => v is T): T | null {
  const raw = read(key);
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!validate(parsed)) {
      log.error(`the value stored at ${key} is not what was expected there, and was not used`);
      return null;
    }
    return parsed;
  } catch (e) {
    log.error(`the value stored at ${key} could not be parsed, and was not used`, e);
    return null;
  }
}

/**
 * Read a stored list entry by entry, keeping every entry that is sound and
 * setting the stored value aside when any was not. `readJson` checks a value
 * as a whole, which for a list means one bad entry empties it.
 */
export function readJsonList<T>(
  key: string,
  validate: (v: unknown) => v is T,
  listIn?: (parsed: unknown) => unknown,
): StoredList<T> {
  try {
    // What an earlier build stored under its own names is moved first.
    ideStorage();
  } catch {
    // Storage refused: the read below finds nothing, and says so in its own way.
  }
  return readStoredList(createLocalStorageWrapper(), key, validate, listIn);
}

/** Save source code to localStorage */
export function saveSource(machineId: string, source: string): StorageResult {
  return write(ideSourceKey(machineId), source);
}

/** Load source code from localStorage */
export function loadSource(machineId: string): string | null {
  return read(ideSourceKey(machineId));
}

/** Save BASIC source code to localStorage */
export function saveBasicSource(machineId: string, source: string): StorageResult {
  return write(ideBasicSourceKey(machineId), source);
}

/** Load BASIC source code from localStorage */
export function loadBasicSource(machineId: string): string | null {
  return read(ideBasicSourceKey(machineId));
}

export interface StoredSettings {
  cpu: string;
  syntaxVariant: string;
  machineId: string;
}

function isStoredSettings(v: unknown): v is StoredSettings {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.cpu === "string" &&
    typeof o.syntaxVariant === "string" &&
    typeof o.machineId === "string"
  );
}

/** Save last used settings */
export function saveSettings(settings: StoredSettings): StorageResult {
  return write(IDE_STORAGE_KEY_SETTINGS, JSON.stringify(settings));
}

/** Load last used settings */
export function loadSettings(): StoredSettings | null {
  return readJson(IDE_STORAGE_KEY_SETTINGS, isStoredSettings);
}

/** Export assembled binary as a downloadable file */
export function downloadBinary(binary: Uint8Array, filename: string): void {
  downloadBytes(binary, filename);
}

/** Export source code as a downloadable file */
export function downloadSource(source: string, filename: string): void {
  downloadText(source, filename);
}

// --- Named source CRUD ---

const SAVED_PREFIX = IDE_STORAGE_PREFIX_SAVED;

export interface NamedSource {
  source: string;
  machineId: string;
  /** Which of the machine's two programs this is. Absent means assembly: every program saved before had no mode. */
  mode?: "basic";
}

function isNamedSource(v: unknown): v is NamedSource {
  if (typeof v !== "object" || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.source === "string" &&
    typeof o.machineId === "string" &&
    (o.mode === undefined || o.mode === "basic")
  );
}

export function saveNamedSource(
  name: string,
  source: string,
  machineId: string,
  mode: "assembly" | "basic" = "assembly",
): StorageResult {
  // An assembly program is stored exactly as it always was, without a mode.
  const saved: NamedSource = mode === "basic" ? { source, machineId, mode } : { source, machineId };
  return write(`${SAVED_PREFIX}${name}`, JSON.stringify(saved));
}

export function loadNamedSource(name: string): NamedSource | null {
  return readJson(`${SAVED_PREFIX}${name}`, isNamedSource);
}

export function listSavedSources(): string[] {
  const names: string[] = [];
  try {
    const storage = ideStorage();
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith(SAVED_PREFIX)) {
        names.push(key.slice(SAVED_PREFIX.length));
      }
    }
  } catch {
    // Storage unreadable — report an empty list rather than throwing into a render.
  }
  return names.sort();
}

export function deleteSavedSource(name: string): StorageResult {
  try {
    ideStorage().removeItem(`${SAVED_PREFIX}${name}`);
    return STORAGE_OK;
  } catch (e) {
    return storageFailure(e);
  }
}

// --- IndexedDB for ROM storage ---

const DB_NAME = IDE_DB_NAME;
const DB_VERSION = 1;
const ROM_STORE = "roms";

/**
 * A single shared connection. Opening one per call (as this used to) leaks a connection on
 * every ROM read — and RomUploadDialog reads once per slot on every machine change — and
 * an open connection from an old tab blocks a future version upgrade indefinitely.
 */
let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  // open() itself can throw, where the browser refuses storage. It is called
  // before the promise exists: thrown inside it, the refusal was kept as the
  // connection, and every ROM read and write of the visit failed with it.
  let req: IDBOpenDBRequest;
  try {
    req = indexedDB.open(DB_NAME, DB_VERSION);
  } catch (e) {
    return Promise.reject(e);
  }
  dbPromise = new Promise((resolve, reject) => {
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ROM_STORE)) {
        db.createObjectStore(ROM_STORE);
      }
    };
    req.onblocked = () => {
      // Another tab holds an older version open. Reject rather than hang forever.
      dbPromise = null;
      reject(new Error("ROM database upgrade blocked by another open tab"));
    };
    req.onsuccess = () => {
      const db = req.result;
      // If another tab needs to upgrade, close so we do not block it.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

/** Close the shared connection. Exposed for tests; production keeps it open. */
export function closeRomDb(): void {
  const pending = dbPromise;
  dbPromise = null;
  void pending?.then((db) => db.close()).catch(() => {});
}

/** Save ROM data to IndexedDB */
export async function saveRom(key: string, data: Uint8Array): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(ROM_STORE, "readwrite");
  tx.objectStore(ROM_STORE).put(data, key);
  await promisifyTransaction(tx, "ROM save");
}

/** Delete ROM data from IndexedDB */
export async function deleteRom(key: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(ROM_STORE, "readwrite");
  tx.objectStore(ROM_STORE).delete(key);
  await promisifyTransaction(tx, "ROM delete");
}

/** Load ROM data from IndexedDB */
export async function loadRom(key: string): Promise<Uint8Array | null> {
  const db = await openDB();
  const stored = await promisifyRequest(db.transaction(ROM_STORE, "readonly").objectStore(ROM_STORE).get(key));
  // Explicit undefined check: a legitimately-stored zero-length ROM is falsy.
  return stored === undefined ? null : new Uint8Array(stored);
}

/**
 * Keep a value of any kind the browser can store, under a key. The database
 * has the one store, and not everything in it is a ROM: a saved machine state
 * is kept beside them.
 */
export async function saveStored(key: string, value: unknown): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(ROM_STORE, "readwrite");
  tx.objectStore(ROM_STORE).put(value, key);
  await promisifyTransaction(tx, "save");
}

/** What is kept under a key, as it was stored; undefined where nothing is. */
export async function loadStored(key: string): Promise<unknown> {
  const db = await openDB();
  return promisifyRequest(db.transaction(ROM_STORE, "readonly").objectStore(ROM_STORE).get(key));
}

/** List every key currently held in the ROM store. */
export async function listRomKeys(): Promise<string[]> {
  const db = await openDB();
  const keys = await promisifyRequest(db.transaction(ROM_STORE, "readonly").objectStore(ROM_STORE).getAllKeys());
  return keys.map(String);
}
