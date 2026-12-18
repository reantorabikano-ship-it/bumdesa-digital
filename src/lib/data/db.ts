/**
 * Penyimpanan lokal. Di Android memakai SQLite (@capacitor-community/sqlite),
 * di Windows memakai file di folder data aplikasi (lewat electron/main.cjs),
 * di browser (pengembangan) memakai localStorage. Tidak ada koneksi internet.
 */
import { Capacitor } from '@capacitor/core';
import { desktop } from './desktop';
import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';

const DB_NAME = 'bumdesa_digital';
const KEY = 'appdata';
let conn: SQLiteDBConnection | null = null;

async function open(): Promise<SQLiteDBConnection> {
  if (conn) return conn;
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const exists = (await sqlite.isConnection(DB_NAME, false)).result;
  conn = exists ? await sqlite.retrieveConnection(DB_NAME, false) : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
  await conn.open();
  await conn.execute('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY NOT NULL, v TEXT NOT NULL, t TEXT NOT NULL);');
  return conn;
}

const native = () => Capacitor.isNativePlatform();

export async function loadRaw(): Promise<string | null> {
  const pc = desktop();
  if (pc) return pc.muat();
  if (!native()) return localStorage.getItem(DB_NAME + ':' + KEY);
  const db = await open();
  const r = await db.query('SELECT v FROM kv WHERE k = ?;', [KEY]);
  return (r.values?.[0]?.v as string) ?? null;
}

export async function saveRaw(json: string): Promise<void> {
  const pc = desktop();
  if (pc) return pc.simpan(json);
  if (!native()) {
    localStorage.setItem(DB_NAME + ':' + KEY, json);
    return;
  }
  const db = await open();
  await db.run('INSERT OR REPLACE INTO kv (k, v, t) VALUES (?, ?, ?);', [KEY, json, new Date().toISOString()]);
}

export async function clearAll(): Promise<void> {
  const pc = desktop();
  if (pc) return pc.hapus();
  if (!native()) {
    localStorage.removeItem(DB_NAME + ':' + KEY);
    return;
  }
  const db = await open();
  await db.run('DELETE FROM kv;');
}
