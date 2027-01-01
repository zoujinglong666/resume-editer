import type { StateDb } from './stateDb.mjs'

export function createStateApi(
  db: StateDb,
  getDbPath?: () => string,
): (req: any, res: any, next?: () => void) => Promise<void> | void
