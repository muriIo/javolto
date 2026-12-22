import { type DBSchema, openDB } from 'idb'
import { type GameState, isGameOf } from '../engine/game.ts'
import { findGame } from '../games/index.ts'

/** One finished pause. Never edited once saved (ADR-0004). */
export interface Pause {
  id: string
  /** The same for every pause of one physical game. */
  gameId: string
  pack: string
  /** ISO date. */
  savedAt: string
  state: GameState
}

/** A pause in progress. Its id becomes the id of the finished pause. */
export interface Draft {
  id: string
  gameId: string
  pack: string
  /** The screen to come back to: 0 is the players, then the pack's steps. */
  step: number
  /** The pack's steps whose button was pressed, counting from 0. Drafts from older versions don't have it. */
  confirmed?: number[]
  state: GameState
}

export type BackupProblem = 'notABackup' | 'newerVersion' | 'damaged'

export class BackupError extends Error {
  readonly problem: BackupProblem
  constructor(problem: BackupProblem) {
    super(problem)
    this.problem = problem
  }
}

interface Schema extends DBSchema {
  pauses: { key: string; value: Pause; indexes: { gameId: string } }
  drafts: { key: string; value: Draft }
}

const newestFirst = (pauses: Pause[]) => pauses.sort((a, b) => b.savedAt.localeCompare(a.savedAt))

/** Everything saved on this phone. */
export async function openStore(name: string) {
  const db = await openDB<Schema>(name, 1, {
    upgrade(created) {
      created.createObjectStore('pauses', { keyPath: 'id' }).createIndex('gameId', 'gameId')
      created.createObjectStore('drafts', { keyPath: 'gameId' })
    },
  })

  const history = async (gameId: string) => newestFirst(await db.getAllFromIndex('pauses', 'gameId', gameId))

  return {
    async saveDraft(draft: Draft): Promise<void> {
      await db.put('drafts', draft)
    },
    draft: (gameId: string): Promise<Draft | undefined> => db.get('drafts', gameId),
    drafts: (): Promise<Draft[]> => db.getAll('drafts'),
    discardDraft: (gameId: string): Promise<void> => db.delete('drafts', gameId),

    /** Turns a draft into a pause, in one go: either both changes happen or neither does. */
    async finish({ id, gameId, pack, state }: Draft, savedAt: Date): Promise<Pause> {
      const change = db.transaction(['pauses', 'drafts'], 'readwrite')
      const pauses = change.objectStore('pauses')
      const already = await pauses.get(id)
      const pause = already ?? { id, gameId, pack, savedAt: savedAt.toISOString(), state }
      if (!already) await pauses.add(pause)
      await change.objectStore('drafts').delete(gameId)
      await change.done
      return pause
    },

    pause: (id: string): Promise<Pause | undefined> => db.get('pauses', id),

    /** The latest pause of each game. */
    async games(): Promise<Pause[]> {
      const latest = new Map<string, Pause>()
      for (const pause of newestFirst(await db.getAll('pauses'))) {
        if (!latest.has(pause.gameId)) latest.set(pause.gameId, pause)
      }
      return [...latest.values()]
    },

    history,

    async removeGame(gameId: string): Promise<void> {
      const change = db.transaction(['pauses', 'drafts'], 'readwrite')
      const pauses = change.objectStore('pauses')
      for (const id of await pauses.index('gameId').getAllKeys(gameId)) await pauses.delete(id)
      await change.objectStore('drafts').delete(gameId)
      await change.done
    },

    async exportAll(): Promise<string> {
      return JSON.stringify({ app: 'javolto', version: 1, pauses: await db.getAll('pauses') })
    },

    /** Adds the pauses this phone doesn't have. The whole file is checked first, so it is all or nothing. */
    async restore(text: string): Promise<{ added: number; alreadyHere: number }> {
      const pauses = readBackup(text)
      const change = db.transaction('pauses', 'readwrite')
      let added = 0
      for (const pause of pauses) {
        if (await change.store.get(pause.id)) continue
        await change.store.add(pause)
        added += 1
      }
      await change.done
      return { added, alreadyHere: pauses.length - added }
    },
  }
}

function readBackup(text: string): Pause[] {
  let file: { app?: unknown; version?: unknown; pauses?: unknown } | null = null
  try {
    file = JSON.parse(text)
  } catch {
    // Not JSON: refused on the next line, like any other foreign file.
  }
  if (file?.app !== 'javolto') throw new BackupError('notABackup')
  if (typeof file.version !== 'number' || !Array.isArray(file.pauses)) throw new BackupError('damaged')
  if (file.version > 1) throw new BackupError('newerVersion')
  return file.pauses.map(readPause)
}

function readPause(saved: Record<string, unknown> | null): Pause {
  const { id, gameId, savedAt, pack, state } = saved ?? {}
  const game = findGame(pack)
  if (
    typeof id !== 'string' ||
    typeof gameId !== 'string' ||
    typeof savedAt !== 'string' ||
    Number.isNaN(Date.parse(savedAt)) ||
    !game ||
    !isGameOf(game, state)
  ) {
    throw new BackupError('damaged')
  }
  return { id, gameId, savedAt, pack: game.id, state }
}
