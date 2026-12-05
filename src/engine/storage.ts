import type { SaveKind, SaveMeta, WorldSaveData } from './types';
import { PlanetWorld } from './world';

const DB_NAME = 'aethel_planet_db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';

interface StoredRecord {
  meta: SaveMeta;
  data: WorldSaveData;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SAVES)) {
        db.createObjectStore(STORE_SAVES, { keyPath: 'meta.id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listSaves(): Promise<SaveMeta[]> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const store = tx.objectStore(STORE_SAVES);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredRecord[]) ?? [];
        const metas = records.map((r) => r.meta).sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(metas);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveGame(
  world: PlanetWorld,
  thumbnail: string,
  options: { id?: string; name: string; kind?: SaveKind }
): Promise<SaveMeta> {
  const db = await openDB();
  const stats = world.getSnapshotStats();
  const now = Date.now();
  const id = options.id ?? `save_${now}_${Math.floor(Math.random() * 10000)}`;

  const meta: SaveMeta = {
    id,
    name: options.name.trim() || `Planeta Año ${world.year}`,
    kind: options.kind ?? 'manual',
    createdAt: now,
    updatedAt: now,
    year: world.year,
    humans: stats.humans,
    kingdoms: stats.kingdoms,
    width: world.width,
    height: world.height,
    preset: world.preset,
    seed: world.seed,
    thumbnail,
  };

  const record: StoredRecord = {
    meta,
    data: world.serialize(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SAVES, 'readwrite');
    tx.objectStore(STORE_SAVES).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return meta;
}

export async function loadGame(id: string): Promise<{ meta: SaveMeta; world: PlanetWorld } | null> {
  try {
    const db = await openDB();
    const record = await new Promise<StoredRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SAVES, 'readonly');
      const req = tx.objectStore(STORE_SAVES).get(id);
      req.onsuccess = () => resolve(req.result as StoredRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!record) return null;
    const world = PlanetWorld.fromSave(record.data);
    if (!world) return null;
    return { meta: record.meta, world };
  } catch {
    return null;
  }
}

export async function deleteSave(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SAVES, 'readwrite');
    tx.objectStore(STORE_SAVES).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---------- File Export / Import (.aethel.json) ----------
function toBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function exportWorldToFile(world: PlanetWorld, name?: string) {
  const data = world.serialize();
  const jsonPayload = {
    ...data,
    terrain: toBase64(data.terrain),
    elevation: toBase64(new Uint8Array(data.elevation.buffer, data.elevation.byteOffset, data.elevation.byteLength)),
    moisture: toBase64(new Uint8Array(data.moisture.buffer, data.moisture.byteOffset, data.moisture.byteLength)),
    temperature: toBase64(new Uint8Array(data.temperature.buffer, data.temperature.byteOffset, data.temperature.byteLength)),
    resources: toBase64(data.resources),
    resourceAmount: toBase64(data.resourceAmount),
    fireTimer: toBase64(data.fireTimer),
    lavaHeat: toBase64(data.lavaHeat),
    territory: toBase64(new Uint8Array(data.territory.buffer, data.territory.byteOffset, data.territory.byteLength)),
  };

  const blob = new Blob([JSON.stringify(jsonPayload)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (name || `aethel-ano-${world.year}`).replace(/[^a-zA-Z0-9_-]+/g, '_');
  a.href = url;
  a.download = `${safeName}.aethel.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importWorldFromFile(file: File): Promise<PlanetWorld | null> {
  try {
    const text = await file.text();
    const raw = JSON.parse(text);
    if (!raw || raw.version !== 2) return null;

    const toF32 = (b64: string) => {
      const u8 = fromBase64(b64);
      return new Float32Array(u8.buffer, u8.byteOffset, u8.byteLength / 4);
    };
    const toU16 = (b64: string) => {
      const u8 = fromBase64(b64);
      return new Uint16Array(u8.buffer, u8.byteOffset, u8.byteLength / 2);
    };

    const data: WorldSaveData = {
      ...raw,
      terrain: fromBase64(raw.terrain),
      elevation: toF32(raw.elevation),
      moisture: toF32(raw.moisture),
      temperature: toF32(raw.temperature),
      resources: fromBase64(raw.resources),
      resourceAmount: fromBase64(raw.resourceAmount),
      fireTimer: fromBase64(raw.fireTimer),
      lavaHeat: fromBase64(raw.lavaHeat),
      territory: toU16(raw.territory),
    };
    return PlanetWorld.fromSave(data);
  } catch {
    return null;
  }
}
