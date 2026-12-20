/**
 * Persistence layer — save/load programs and ROM data.
 * Uses localStorage for source code, IndexedDB for binary data.
 *
 * Writes return a StorageResult rather than swallowing failures: this app has no server,
 * so a localStorage write is the *only* copy of the user's program. Reads still return
 * `T | null` — an absent key and an unreadable one are both "no data" to the caller — but
 * they no longer treat corrupt JSON as absent silently.
 */

import { STORAGE_OK, storageFailure, type StorageResult } from "@/core/lib/storage/storageErrors";
import { triggerDownload } from "@/core/lib/download";
import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { readStoredList, type StoredList } from "@/core/lib/storage/storedJson";

const STORAGE_PREFIX = "retro-asm-ide:";

function write(key: string, value: string): StorageResult {
  try {
    localStorage.setItem(key, value);
    return STORAGE_OK;
  } catch (e) {
    return storageFailure(e);
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** A plain object — the shape every stored record starts from. */
export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Parse a stored JSON value, returning null (and reporting) if it is corrupt. */
export function readJson<T>(key: string, validate: (v: unknown) => v is T): T | null {
  const raw = read(key);
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!validate(parsed)) {
      console.warn(`[persistence] discarding malformed value at ${key}`);
      return null;
    }
    return parsed;
  } catch {
    console.warn(`[persistence] discarding unparseable value at ${key}`);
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
  return readStoredList(createLocalStorageWrapper(), key, validate, listIn);
}

/** Save source code to localStorage */
export function saveSource(machineId: string, source: string): StorageResult {
  return write(`${STORAGE_PREFIX}source:${machineId}`, source);
}

/** Load source code from localStorage */
export function loadSource(machineId: string): string | null {
  return read(`${STORAGE_PREFIX}source:${machineId}`);
}

/** Save BASIC source code to localStorage */
export function saveBasicSource(machineId: string, source: string): StorageResult {
  return write(`${STORAGE_PREFIX}basic-source:${machineId}`, source);
}

/** Load BASIC source code from localStorage */
export function loadBasicSource(machineId: string): string | null {
  return read(`${STORAGE_PREFIX}basic-source:${machineId}`);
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
  return write(`${STORAGE_PREFIX}settings`, JSON.stringify(settings));
}

/** Load last used settings */
export function loadSettings(): StoredSettings | null {
  return readJson(`${STORAGE_PREFIX}settings`, isStoredSettings);
}

/** Export assembled binary as a downloadable file */
export function downloadBinary(binary: Uint8Array, filename: string): void {
  // Copy into an ArrayBuffer-backed view: BlobPart requires ArrayBufferView<ArrayBuffer>,
  // and a plain Uint8Array is Uint8Array<ArrayBufferLike> (which admits SharedArrayBuffer).
  // Blob copies its input anyway, so this costs nothing beyond the transient allocation.
  triggerDownload(
    new Blob([new Uint8Array(binary)], { type: "application/octet-stream" }),
    filename,
  );
}

/** Export source code as a downloadable file */
export function downloadSource(source: string, filename: string): void {
  triggerDownload(new Blob([source], { type: "text/plain" }), filename);
}

// --- Named source CRUD ---

const SAVED_PREFIX = `${STORAGE_PREFIX}saved:`;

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
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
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
    localStorage.removeItem(`${SAVED_PREFIX}${name}`);
    return STORAGE_OK;
  } catch (e) {
    return storageFailure(e);
  }
}

// --- IndexedDB for ROM storage ---

const DB_NAME = "retro-asm-ide";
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
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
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

/** List every key currently held in the ROM store. */
export async function listRomKeys(): Promise<string[]> {
  const db = await openDB();
  const keys = await promisifyRequest(db.transaction(ROM_STORE, "readonly").objectStore(ROM_STORE).getAllKeys());
  return keys.map(String);
}
