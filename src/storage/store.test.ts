import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { answer, giveItem, newGame, setItem } from '../engine/game.ts'
import { BackupError, type Draft, openStore } from './store.ts'

let phones = 0
/** A phone with nothing saved. Opening the same name again is closing and reopening the app. */
const newPhone = () => `phone-${++phones}`

const tuesday = new Date('2026-12-22T22:15:00Z')
const nextWeek = new Date('2026-12-29T22:15:00Z')

const draft = (id: string, gameId = 'game', money = 1375): Draft => {
  let state = newGame([
    { id: 'ana', name: 'Ana', pawn: 'cat' },
    { id: 'bruno', name: 'Bruno', pawn: 'dog' },
  ])
  state = setItem(giveItem(state, 'leblon', 'ana'), 'leblon', 'mortgaged', true)
  state = answer(answer(state, 'ana', 'money', money), 'ana', 'square', 'jail')
  return { id, gameId, pack: 'monopoly', step: 2, state: { ...state, note: 'Ana deve 50 para Bruno' } }
}

describe('a pause in progress', () => {
  it('is still there after the app closes halfway, at the same step', async () => {
    const phone = newPhone()
    const app = await openStore(phone)
    await app.saveDraft(draft('p1', 'game', 10))
    await app.saveDraft(draft('p1'))
    const reopened = await openStore(phone)
    expect(await reopened.draft('game')).toEqual(draft('p1'))
    expect(await reopened.drafts()).toEqual([draft('p1')])
  })

  it('can be thrown away without touching the last real pause', async () => {
    const app = await openStore(newPhone())
    const saved = await app.finish(draft('p1'), tuesday)
    await app.saveDraft(draft('p2'))
    await app.discardDraft('game')
    expect(await app.drafts()).toEqual([])
    expect(await app.games()).toEqual([saved])
  })
})

describe('a finished pause', () => {
  it('comes back exactly as it was after the app is closed', async () => {
    const phone = newPhone()
    const app = await openStore(phone)
    await app.saveDraft(draft('p1'))
    await app.finish(draft('p1'), tuesday)
    const reopened = await openStore(phone)
    expect(await reopened.pause('p1')).toEqual({
      id: 'p1',
      gameId: 'game',
      pack: 'monopoly',
      savedAt: '2026-12-22T22:15:00.000Z',
      state: draft('p1').state,
    })
    expect(await reopened.drafts()).toEqual([])
  })

  it('is saved once when the button is tapped twice, keeping the first', async () => {
    const app = await openStore(newPhone())
    const [first, second] = await Promise.all([app.finish(draft('p1'), tuesday), app.finish(draft('p1'), nextWeek)])
    expect(second).toEqual(first)
    expect(await app.history('game')).toEqual([first])
  })
})

describe('the list of games', () => {
  it('shows the latest pause of each game, most recent game first', async () => {
    const app = await openStore(newPhone())
    // Ids run against the dates, so sorting by id would get this wrong.
    const old = await app.finish(draft('p9'), tuesday)
    const latest = await app.finish(draft('p1', 'game', 5), nextWeek)
    const other = await app.finish(draft('p5', 'other'), new Date('2026-12-25T12:00:00Z'))
    expect(await app.games()).toEqual([latest, other])
    expect(await app.history('game')).toEqual([latest, old])
  })

  it('forgets a finished game completely and leaves the others', async () => {
    const app = await openStore(newPhone())
    await app.finish(draft('p1'), tuesday)
    await app.finish(draft('p2'), nextWeek)
    await app.saveDraft(draft('p3'))
    const other = await app.finish(draft('p4', 'other'), tuesday)
    await app.saveDraft(draft('p5', 'other'))
    await app.removeGame('game')
    expect(await app.history('game')).toEqual([])
    expect(await app.games()).toEqual([other])
    expect(await app.drafts()).toEqual([draft('p5', 'other')])
  })
})

describe('the backup file', () => {
  it('moves every pause to another phone', async () => {
    const mine = await openStore(newPhone())
    const first = await mine.finish(draft('p1'), tuesday)
    const second = await mine.finish(draft('p2'), nextWeek)
    const theirs = await openStore(newPhone())
    expect(await theirs.restore(await mine.exportAll())).toEqual({ added: 2, alreadyHere: 0 })
    expect(await theirs.history('game')).toEqual([second, first])
  })

  it('never replaces a pause this phone already has', async () => {
    const mine = await openStore(newPhone())
    await mine.finish(draft('p1', 'game', 1), tuesday)
    await mine.finish(draft('p2'), nextWeek)
    const theirs = await openStore(newPhone())
    const kept = await theirs.finish(draft('p1', 'game', 999), tuesday)
    expect(await theirs.restore(await mine.exportAll())).toEqual({ added: 1, alreadyHere: 1 })
    expect(await theirs.pause('p1')).toEqual(kept)
  })

  const refused: [string, string, (file: any) => unknown][] = [
    ['a file from another app', 'notABackup', () => ({ hello: 'world' })],
    ['an empty file', 'notABackup', () => null],
    ['a file from a newer version of the app', 'newerVersion', (f) => ({ ...f, version: 2 })],
    ['a file with no version', 'damaged', (f) => ({ ...f, version: undefined })],
    ['a file with no pauses in it', 'damaged', (f) => ({ ...f, pauses: undefined })],
    ['a pause that is empty', 'damaged', (f) => (f.pauses.push(null), f)],
    ['a pause without an id', 'damaged', (f) => ((f.pauses[1].id = undefined), f)],
    ['a pause that belongs to no game', 'damaged', (f) => ((f.pauses[1].gameId = 3), f)],
    ['a pause with an impossible date', 'damaged', (f) => ((f.pauses[1].savedAt = 'terça'), f)],
    ['a pause dated with a number, which could not be sorted', 'damaged', (f) => ((f.pauses[1].savedAt = 5), f)],
    ['a pause of a game this app does not have', 'damaged', (f) => ((f.pauses[1].pack = 'xadrez'), f)],
    ['a pause whose table makes no sense', 'damaged', (f) => ((f.pauses[1].state.turn = 'davi'), f)],
  ]

  it.each(refused)('refuses %s and leaves everything as it was', async (_name, problem, breakIt) => {
    const mine = await openStore(newPhone())
    await mine.finish(draft('p1'), tuesday)
    await mine.finish(draft('p2'), nextWeek)
    const text = JSON.stringify(breakIt(JSON.parse(await mine.exportAll())))
    const theirs = await openStore(newPhone())
    const kept = await theirs.finish(draft('p7', 'theirs'), tuesday)
    const error = await theirs.restore(text).catch((reason) => reason)
    expect(error).toBeInstanceOf(BackupError)
    expect(error.problem).toBe(problem)
    expect(await theirs.games()).toEqual([kept])
  })

  it('refuses a file that was cut short', async () => {
    const mine = await openStore(newPhone())
    await mine.finish(draft('p1'), tuesday)
    const text = await mine.exportAll()
    await expect(mine.restore(text.slice(0, -10))).rejects.toMatchObject({ problem: 'notABackup' })
  })
})
