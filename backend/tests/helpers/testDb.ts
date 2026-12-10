import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface TempDbHandle {
  dbPath: string;
  cleanup: () => void;
}

/**
 * Creates a file-backed temporary SQLite database path on disk
 * to verify real file persistence instead of :memory: databases.
 */
export function createTempDbPath(prefix = 'tdd-events-'): TempDbHandle {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dbPath = path.join(dir, 'test.db');

  return {
    dbPath,
    cleanup: () => {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };
}
