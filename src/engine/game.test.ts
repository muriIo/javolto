import { describe, expect, it } from 'vitest'
import { monopoly } from '../games/monopoly.ts'
import type { GameState } from './game.ts'
import * as engine from './game.ts'
import type { Attribute, Item } from './pack.ts'

const ana = { id: 'ana', name: 'Ana', pawn: 'cat' }
const bruno = { id: 'bruno', name: 'Bruno', pawn: 'dog' }
const carla = { id: 'carla', name: 'Carla', pawn: 'penguin' }

const table = () => engine.newGame([ana, bruno, carla])
const give = (state: GameState, player: string, ...items: string[]) =>
  items.reduce((s, item) => engine.giveItem(s, item, player), state)
const orange = ['juscelino', 'berrini', 'faria-lima']

const attribute = (kind: string, id: string) =>
  monopoly.itemKinds.find((k) => k.id === kind)?.attributes.find((a) => a.id === id) as Attribute
const building = attribute('street', 'building')
const mortgaged = attribute('street', 'mortgaged')
const bills = monopoly.playerAttributes.flatMap((a) => (a.type === 'number' ? a.bills : []))

describe('whose things are whose', () => {
  it('starts with nobody owning anything and the first player to move', () => {
    expect(table()).toMatchObject({ turn: 'ana', items: {}, note: '', players: [ana, bruno, carla] })
  })

  it('keeps a mortgage when the property changes hands', () => {
    const state = engine.setItem(give(table(), 'ana', 'leblon'), 'leblon', 'mortgaged', true)
    const traded = give(state, 'bruno', 'leblon')
    expect(traded.items.leblon).toEqual({ owner: 'bruno', attributes: { mortgaged: true } })
  })

  it('forgets the mortgage once the property goes back to the bank', () => {
    const state = engine.setItem(give(table(), 'ana', 'leblon', 'ipanema'), 'leblon', 'mortgaged', true)
    const back = engine.releaseItem(state, 'leblon')
    expect(back.items).toEqual({ ipanema: { owner: 'ana', attributes: {} } })
  })

  it('ignores a mortgage set on a property nobody owns', () => {
    expect(engine.setItem(table(), 'leblon', 'mortgaged', true).items).toEqual({})
  })

  it('lists what a player owns in board order, however it was tapped in', () => {
    const state = give(give(table(), 'ana', 'oscar-freire', 'sumare'), 'bruno', 'leblon')
    expect(engine.itemsOf(monopoly, state, 'ana').map((item) => item.label)).toEqual([
      'Avenida Sumaré',
      'Rua Oscar Freire',
    ])
  })

  it('never changes an earlier copy, so a saved pause cannot be altered', () => {
    const before = give(table(), 'ana', 'leblon')
    const copy = structuredClone(before)
    engine.setItem(before, 'leblon', 'mortgaged', true)
    engine.giveItem(before, 'ipanema', 'bruno')
    engine.releaseItem(before, 'leblon')
    engine.answer(before, 'ana', 'money', 10)
    engine.setPlayers(before, [bruno])
    expect(before).toEqual(copy)
  })
})

describe('answers from each player', () => {
  it('records money for that player only', () => {
    const state = engine.answer(engine.answer(table(), 'ana', 'money', 1375), 'bruno', 'money', 640)
    expect(state.players.map((p) => p.attributes)).toEqual([{ money: 1375 }, { money: 640 }, {}])
  })
})

describe('changing who is playing', () => {
  it('keeps the money and properties of those who stay, in the new order and with the new name', () => {
    const state = engine.answer(give(table(), 'ana', 'leblon'), 'ana', 'money', 90)
    const next = engine.setPlayers(state, [bruno, { ...ana, name: 'Ana Maria' }])
    expect(next.players).toEqual([
      { ...bruno, attributes: {} },
      { ...ana, name: 'Ana Maria', attributes: { money: 90 } },
    ])
    expect(next.items.leblon?.owner).toBe('ana')
  })

  it('returns the properties of someone who leaves, and passes the turn on if it was theirs', () => {
    const state = give(give(table(), 'ana', 'leblon'), 'bruno', 'ipanema')
    const next = engine.setPlayers(state, [bruno, carla])
    expect(Object.keys(next.items)).toEqual(['ipanema'])
    expect(next.turn).toBe('bruno')
  })

  it('leaves the turn alone when somebody else leaves', () => {
    const next = engine.setPlayers({ ...table(), turn: 'carla' }, [ana, carla])
    expect(next.turn).toBe('carla')
  })

  it('has nobody to move when the list is empty', () => {
    expect(engine.newGame([]).turn).toBe('')
    expect(engine.setPlayers(table(), []).turn).toBe('')
  })
})

describe('pausing the same game again', () => {
  const last = () => {
    const placed = engine.answer(engine.answer(engine.newGame([ana, bruno]), 'ana', 'square', 'go'), 'ana', 'money', 90)
    return engine.answer(engine.answer(placed, 'bruno', 'square', 'leblon'), 'bruno', 'money', 640)
  }

  it('asks about money and pawns still exactly as last time, naming the players', () => {
    const state = engine.answer(last(), 'ana', 'square', 'ipanema')
    expect(engine.warnings(monopoly, state, last())).toEqual([
      { kind: 'unchanged', attribute: 'square', players: ['bruno'] },
      { kind: 'unchanged', attribute: 'money', players: ['ana', 'bruno'] },
    ])
  })

  it('has nothing to ask once everything was counted again', () => {
    let state = engine.answer(engine.answer(last(), 'ana', 'square', 'ipanema'), 'ana', 'money', 0)
    state = engine.answer(engine.answer(state, 'bruno', 'square', 'go'), 'bruno', 'money', 90)
    expect(engine.warnings(monopoly, state, last())).toEqual([])
  })

  it('has nothing to compare for a player who has just joined', () => {
    const joined = engine.answer(engine.setPlayers(last(), [carla]), 'carla', 'money', 90)
    expect(engine.warnings(monopoly, joined, last())).toEqual([
      { kind: 'unanswered', player: 'carla', attribute: 'square' },
    ])
  })

  it('does not ask about something skipped both times twice', () => {
    const skipped = engine.newGame([ana])
    expect(engine.warnings(monopoly, skipped, skipped).map((warning) => warning.kind)).toEqual([
      'unanswered',
      'unanswered',
    ])
  })

  it('does not ask about player details that rarely change', () => {
    const pack = { ...monopoly, playerAttributes: [{ id: 'colour', label: 'Cor', type: 'yesNo' as const }] }
    const state = engine.answer(engine.newGame([ana]), 'ana', 'colour', true)
    expect(engine.warnings(pack, state, state)).toEqual([])
  })
})

describe('old saves in a newer version of the app', () => {
  it('reads a detail the save does not have as nothing, not as an error', () => {
    const old = { attributes: {} }
    expect(engine.readValue(building, old)).toBe('none')
    expect(engine.readValue(mortgaged, old)).toBe(false)
    expect(engine.readValue(monopoly.playerAttributes[1] as Attribute, old)).toBe(0)
    expect(engine.readValue(mortgaged, undefined)).toBe(false)
  })

  it('reads what was saved when it is there', () => {
    expect(engine.readValue(building, { attributes: { building: 'hotel' } })).toBe('hotel')
  })
})

describe('when houses can be added', () => {
  const offered = (state: GameState, id: string, a = building) =>
    engine.isOffered(monopoly, state, monopoly.items.find((item) => item.id === id) as Item, a)

  it('needs every street of the colour in the same hands', () => {
    const two = give(table(), 'ana', 'juscelino', 'berrini')
    expect(offered(two, 'berrini')).toBe(false)
    expect(offered(give(two, 'bruno', 'faria-lima'), 'berrini')).toBe(false)
    expect(offered(give(two, 'ana', 'faria-lima'), 'berrini')).toBe(true)
  })

  it('is not possible on a street that belongs to the bank', () => {
    expect(offered(table(), 'berrini')).toBe(false)
  })

  it('needs the whole colour free of mortgages', () => {
    const state = engine.setItem(give(table(), 'ana', ...orange), 'juscelino', 'mortgaged', true)
    expect(offered(state, 'berrini')).toBe(false)
  })

  it('still shows houses already there, so they can be taken off', () => {
    const state = engine.setItem(give(table(), 'ana', 'berrini'), 'berrini', 'building', 'house-2')
    expect(offered(state, 'berrini')).toBe(true)
    expect(offered(engine.setItem(state, 'berrini', 'building', 'none'), 'berrini')).toBe(false)
  })

  it('always offers the mortgage, which has no such rule', () => {
    expect(offered(give(table(), 'ana', 'berrini'), 'berrini', mortgaged)).toBe(true)
  })
})

describe('things worth a second look before closing the box', () => {
  const answered = (state: GameState) =>
    state.players.reduce((s, p) => engine.answer(engine.answer(s, p.id, 'money', 0), p.id, 'square', 'go'), state)
  const everyStreet = monopoly.items.filter((item) => item.kind === 'street').map((item) => item.id)
  const build = (state: GameState, option: string, streets: string[]) =>
    streets.reduce((s, street) => engine.setItem(s, street, 'building', option), state)

  it('says nothing about a complete, possible game', () => {
    const state = build(give(answered(table()), 'ana', ...everyStreet), 'house-4', everyStreet.slice(0, 8))
    expect(engine.warnings(monopoly, state)).toEqual([])
  })

  it('notices one house more than the box has', () => {
    let state = build(give(answered(table()), 'ana', ...everyStreet), 'house-4', everyStreet.slice(0, 8))
    state = engine.setItem(state, 'oscar-freire', 'building', 'house-1')
    expect(engine.warnings(monopoly, state)).toEqual([{ kind: 'overSupply', supply: 'houses', used: 33 }])
  })

  it('counts hotels apart from houses', () => {
    const state = build(give(answered(table()), 'ana', ...everyStreet), 'hotel', everyStreet.slice(0, 13))
    expect(engine.warnings(monopoly, state)).toEqual([{ kind: 'overSupply', supply: 'hotels', used: 13 }])
  })

  it('notices houses left on a street after its colour was broken up', () => {
    const built = engine.setItem(give(answered(table()), 'ana', ...orange), 'berrini', 'building', 'house-1')
    expect(engine.warnings(monopoly, built)).toEqual([])
    expect(engine.warnings(monopoly, give(built, 'bruno', 'juscelino'))).toEqual([
      { kind: 'groupRule', item: 'berrini' },
    ])
  })

  it('notices a player whose pawn or money was skipped, but accepts having no money', () => {
    const state = engine.answer(engine.answer(engine.newGame([ana, bruno]), 'ana', 'money', 0), 'ana', 'square', 'go')
    expect(engine.warnings(monopoly, state)).toEqual([
      { kind: 'unanswered', player: 'bruno', attribute: 'square' },
      { kind: 'unanswered', player: 'bruno', attribute: 'money' },
    ])
  })
})

describe('pausing in any order', () => {
  const [pawns, deeds, cash, lastLook] = [0, 1, 2, 3] as const
  const two = () => engine.newGame([ana, bruno])
  const both = (state: GameState, id: string, value: string | number) =>
    engine.answer(engine.answer(state, 'ana', id, value), 'bruno', id, value)
  const done = (state: GameState, confirmed: number[] = [], last?: GameState) =>
    monopoly.steps.map((_, step) => engine.isStepDone(monopoly, state, step, confirmed, last))

  it('has a step done once every player has answered it, without pressing its button', () => {
    expect(done(engine.answer(two(), 'ana', 'money', 90))).toEqual([false, false, false])
    expect(done(both(two(), 'money', 90))).toEqual([false, false, true])
  })

  it('does not take a step as done while someone has no answer, even after its button', () => {
    expect(done(engine.answer(two(), 'ana', 'square', 'go'), [pawns])).toEqual([false, false, false])
  })

  it('needs the button for properties, since there may always be more to mark', () => {
    const state = give(two(), 'ana', 'leblon')
    expect(done(state)).toEqual([false, false, false])
    expect(done(state, [deeds])).toEqual([false, true, false])
  })

  it('does not take answers left from the last pause as done until the button says they still hold', () => {
    const last = both(both(two(), 'square', 'go'), 'money', 90)
    const state = both(last, 'square', 'leblon')
    expect(done(state, [], last)).toEqual([true, false, false])
    expect(done(state, [cash], last)).toEqual([true, false, true])
  })

  it('goes on to the next step still missing, then back to the ones skipped, then to the last look', () => {
    const after = (step: number, state: GameState, confirmed: number[]) =>
      engine.stepAfter(monopoly, state, step, confirmed)
    expect(after(-1, two(), [])).toBe(pawns)
    expect(after(pawns, two(), [pawns])).toBe(deeds)
    expect(after(pawns, two(), [])).toBe(deeds)
    expect(after(deeds, two(), [deeds])).toBe(cash)
    expect(after(pawns, two(), [pawns, deeds])).toBe(cash)
    expect(after(cash, two(), [cash])).toBe(pawns)
    expect(after(cash, both(two(), 'square', 'go'), [cash])).toBe(deeds)
    expect(after(pawns, two(), [pawns, deeds, cash])).toBe(lastLook)
  })
})

describe('what each player has, in a few words', () => {
  it('counts deeds of every kind together, then houses and hotels', () => {
    let state = give(table(), 'ana', ...orange, 'maracana', 'agua', 'jail-free-chest')
    state = engine.setItem(state, 'berrini', 'building', 'house-2')
    state = engine.setItem(state, 'juscelino', 'building', 'house-3')
    state = engine.setItem(state, 'faria-lima', 'building', 'hotel')
    expect(engine.holdings(monopoly, state, 'ana')).toEqual(['5 títulos', '1 carta', '5 casas', '1 hotel'])
    expect(engine.holdings(monopoly, state, 'bruno')).toEqual([])
  })
})

describe('handing the money back', () => {
  const inWords = (total: number) => engine.notesFor(total, bills).map(({ bill, count }) => `${count}×${bill.value}`)

  it('makes the amount from the largest notes', () => {
    expect(inWords(1375)).toEqual(['2×500', '3×100', '1×50', '1×20', '1×5'])
    expect(inWords(688)).toEqual(['1×500', '1×100', '1×50', '1×20', '1×10', '1×5', '3×1'])
  })

  it('hands out nothing to someone with no money', () => {
    expect(inWords(0)).toEqual([])
  })
})

describe('refusing a save that would not make sense', () => {
  const good = () => {
    const state = engine.setItem(give(table(), 'ana', 'leblon'), 'leblon', 'mortgaged', true)
    const built = engine.setItem(give(state, 'bruno', 'carioca'), 'leblon', 'building', 'house-1')
    return engine.answer(engine.answer(built, 'ana', 'money', 5), 'bruno', 'money', 0)
  }

  it('accepts a real one', () => {
    expect(engine.isGameOf(monopoly, JSON.parse(JSON.stringify(good())))).toBe(true)
  })

  const damage: [string, (state: any) => unknown][] = [
    ['nothing at all', () => null],
    ['no players', (s) => ({ ...s, players: undefined })],
    ['an empty table', (s) => ({ ...s, players: [], turn: '' })],
    ['a player who is not a player', (s) => ({ ...s, players: [null, ...s.players] })],
    ['a player without a name', (s) => ((s.players[0].name = 7), s)],
    ['two players with one id', (s) => ((s.players[2].id = 'bruno'), s)],
    ['a pawn this game does not have', (s) => ((s.players[0].pawn = 'boat'), s)],
    ['a player with no answers list', (s) => ((s.players[0].attributes = null), s)],
    ['the turn of someone not playing', (s) => ({ ...s, turn: 'davi' })],
    ['no list of items', (s) => ({ ...s, items: null })],
    ['items that are not a list', (s) => ({ ...s, items: 5 })],
    ['a hotel on a station', (s) => ((s.items.carioca.attributes.building = 'hotel'), s)],
    ['a player whose id is not text', (s) => ((s.players[2].id = 7), s)],
    ['an item this game does not have', (s) => ((s.items['rua-do-ouvidor'] = { owner: 'ana', attributes: {} }), s)],
    ['an item with nothing in it', (s) => ((s.items.leblon = null), s)],
    ['an item with no details', (s) => ((s.items.leblon.attributes = null), s)],
    ['an item owned by someone not playing', (s) => ((s.items.leblon.owner = 'davi'), s)],
    ['money that is not a number', (s) => ((s.players[0].attributes.money = '5'), s)],
    ['money in halves', (s) => ((s.players[0].attributes.money = 5.5), s)],
    ['less than no money', (s) => ((s.players[0].attributes.money = -5), s)],
    ['a mortgage that is not yes or no', (s) => ((s.items.leblon.attributes.mortgaged = 'yes'), s)],
    ['a building that does not exist', (s) => ((s.items.leblon.attributes.building = 'castle'), s)],
    ['a detail this game does not have', (s) => ((s.items.leblon.attributes.garden = true), s)],
    ['a note that is not text', (s) => ({ ...s, note: 5 })],
  ]

  it.each(damage)('refuses %s', (_name, breakIt) => {
    expect(engine.isGameOf(monopoly, breakIt(good()))).toBe(false)
  })
})
