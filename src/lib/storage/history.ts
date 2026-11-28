import type {
  F13GenerationConfig,
  F13PhotoResult,
  F13ReferenceImage,
} from "@/lib/f13/types";
import type { SvgDiagnostics } from "@/lib/svg/metadata";

export interface GenerationHistoryEntry {
  id: string;
  prompt: string;
  config: F13GenerationConfig;
  timestamp: number;
  originalSvg: string;
  sanitizedOriginalSvg: string;
  durationMs: number;
  photo: F13PhotoResult | null;
  referenceImage?: F13ReferenceImage | null;
  metadata: SvgDiagnostics;
  source: "f13-api" | "sample" | "import";
}

const DB_NAME = "f13-playground-db";
const DB_VERSION = 1;
const STORE_NAME = "generations";

let memoryFallback: GenerationHistoryEntry[] = [];

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openHistoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function listHistoryEntries(): Promise<GenerationHistoryEntry[]> {
  if (!isIndexedDbAvailable()) {
    return [...memoryFallback].sort((a, b) => b.timestamp - a.timestamp);
  }
  try {
    const db = await openHistoryDb();
    return await new Promise<GenerationHistoryEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const entries = (req.result as GenerationHistoryEntry[]) ?? [];
        entries.sort((a, b) => b.timestamp - a.timestamp);
        resolve(entries);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [...memoryFallback].sort((a, b) => b.timestamp - a.timestamp);
  }
}

export async function saveHistoryEntry(
  entry: GenerationHistoryEntry
): Promise<void> {
  memoryFallback = [
    entry,
    ...memoryFallback.filter((item) => item.id !== entry.id),
  ].slice(0, 50);

  if (!isIndexedDbAvailable()) return;
  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback already updated
  }
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  memoryFallback = memoryFallback.filter((item) => item.id !== id);
  if (!isIndexedDbAvailable()) return;
  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error
  }
}

export async function clearHistoryEntries(): Promise<void> {
  memoryFallback = [];
  if (!isIndexedDbAvailable()) return;
  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage error
  }
}
