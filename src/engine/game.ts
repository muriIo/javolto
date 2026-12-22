import type { Attribute, Bill, GamePack, Item, Value, Words } from './pack.ts'

type Answers = { attributes: Record<string, Value> }

export interface Player extends Answers {
  id: string
  name: string
  pawn: string
}

export interface OwnedItem extends Answers {
  owner: string
}

/** Everything about a game on the table. Always copied, never changed in place. */
export interface GameState {
  /** In playing order. */
  players: Player[]
  /** Id of the player whose turn is next. */
  turn: string
  /** Only items someone owns. */
  items: Record<string, OwnedItem>
  note: string
}

export type Seat = Omit<Player, 'attributes'>

export function newGame(seats: Seat[]): GameState {
  return { players: seats.map((seat) => ({ ...seat, attributes: {} })), turn: firstOf(seats), items: {}, note: '' }
}

const firstOf = (seats: Seat[]) => seats[0]?.id ?? ''

/** Changes who is playing. Whoever leaves gives everything back. */
export function setPlayers(state: GameState, seats: Seat[]): GameState {
  const before = new Map(state.players.map((player) => [player.id, player.attributes]))
  const players = seats.map((seat) => ({ ...seat, attributes: before.get(seat.id) ?? {} }))
  const playing = new Set(seats.map((seat) => seat.id))
  return {
    ...state,
    players,
    turn: playing.has(state.turn) ? state.turn : firstOf(seats),
    items: Object.fromEntries(Object.entries(state.items).filter(([, item]) => playing.has(item.owner))),
  }
}

export function answer(state: GameState, playerId: string, attribute: string, value: Value): GameState {
  const players = state.players.map((player) =>
    player.id === playerId ? { ...player, attributes: { ...player.attributes, [attribute]: value } } : player,
  )
  return { ...state, players }
}

export function giveItem(state: GameState, item: string, owner: string): GameState {
  const attributes = state.items[item]?.attributes ?? {}
  return { ...state, items: { ...state.items, [item]: { owner, attributes } } }
}

export function releaseItem(state: GameState, item: string): GameState {
  const { [item]: _released, ...items } = state.items
  return { ...state, items }
}

export function setItem(state: GameState, item: string, attribute: string, value: Value): GameState {
  const owned = state.items[item]
  if (!owned) return state
  return {
    ...state,
    items: { ...state.items, [item]: { ...owned, attributes: { ...owned.attributes, [attribute]: value } } },
  }
}

/** The saved value, or "nothing" for saves made before the attribute existed. */
export function readValue(attribute: Attribute, from: Answers | undefined): Value {
  const saved = from?.attributes[attribute.id]
  if (saved !== undefined) return saved
  if (attribute.type === 'number') return 0
  if (attribute.type === 'yesNo') return false
  return attribute.options[0].id
}

export function attributesOf(pack: GamePack, item: Item): Attribute[] {
  return pack.itemKinds.filter((kind) => kind.id === item.kind).flatMap((kind) => kind.attributes)
}

/** Whether the game's rules allow this attribute on this item right now, such as houses on a street. */
function fitsGroup(pack: GamePack, state: GameState, item: Item, attribute: Attribute): boolean {
  const rule = attribute.needsWholeGroupWithout
  if (!rule) return true
  const owner = state.items[item.id]?.owner
  if (!owner) return false
  return pack.items
    .filter((other) => other.group === item.group)
    .every((other) => {
      const owned = state.items[other.id]
      return owned?.owner === owner && !owned.attributes[rule]
    })
}

/** Whether to show the control for it. What is already set always shows, so it can be corrected. */
export function isOffered(pack: GamePack, state: GameState, item: Item, attribute: Attribute): boolean {
  return fitsGroup(pack, state, item, attribute) || isSet(attribute, state.items[item.id])
}

const isSet = (attribute: Attribute, from: Answers | undefined) =>
  readValue(attribute, from) !== readValue(attribute, undefined)

/** How many of each limited piece are in use, by one player or by everyone. */
function used(pack: GamePack, state: GameState, player?: string): Record<string, number> {
  const total: Record<string, number> = {}
  for (const item of player ? itemsOf(pack, state, player) : pack.items) {
    for (const attribute of attributesOf(pack, item)) {
      if (attribute.type !== 'choice') continue
      const value = readValue(attribute, state.items[item.id])
      for (const option of attribute.options.filter((other) => other.id === value)) {
        for (const [supply, count] of Object.entries(option.uses ?? {})) {
          total[supply] = (total[supply] ?? 0) + count
        }
      }
    }
  }
  return total
}

export type Warning =
  | { kind: 'overSupply'; supply: string; used: number }
  | { kind: 'groupRule'; item: string }
  | { kind: 'unanswered'; player: string; attribute: string }
  | { kind: 'unchanged'; attribute: string; players: string[] }

/** What starts as it was in the last pause and is still the same, though it changes every time. */
function unchanged(pack: GamePack, state: GameState, last: GameState): Warning[] {
  const before = new Map(last.players.map((player) => [player.id, player.attributes]))
  return pack.playerAttributes
    .filter((attribute) => attribute.askAgain)
    .map(({ id }) => ({
      kind: 'unchanged' as const,
      attribute: id,
      players: state.players
        .filter(({ id: player, attributes }) => id in attributes && attributes[id] === before.get(player)?.[id])
        .map((player) => player.id),
    }))
    .filter(({ players }) => players.length > 0)
}

/** Things to ask about. They never stop anyone: house rules exist. `last` is the game's last pause, if any. */
export function warnings(pack: GamePack, state: GameState, last?: GameState): Warning[] {
  const total = used(pack, state)
  return [
    ...state.players.flatMap((player) =>
      pack.playerAttributes
        .filter((attribute) => player.attributes[attribute.id] === undefined)
        .map((attribute) => ({ kind: 'unanswered' as const, player: player.id, attribute: attribute.id })),
    ),
    ...(last ? unchanged(pack, state, last) : []),
    ...pack.supplies
      .filter((supply) => (total[supply.id] ?? 0) > supply.count)
      .map((supply) => ({ kind: 'overSupply' as const, supply: supply.id, used: total[supply.id] ?? 0 })),
    ...pack.items
      .filter((item) =>
        attributesOf(pack, item).some(
          (attribute) => isSet(attribute, state.items[item.id]) && !fitsGroup(pack, state, item, attribute),
        ),
      )
      .map((item) => ({ kind: 'groupRule' as const, item: item.id })),
  ]
}

/**
 * Whether everything a step asks for is there. `confirmed` lists the steps whose button was pressed.
 * Without it, answers still equal to the last pause don't count, and items never do: there may be more to mark.
 */
export function isStepDone(
  pack: GamePack,
  state: GameState,
  index: number,
  confirmed: number[],
  last?: GameState,
): boolean {
  const step = pack.steps[index]
  const pressed = confirmed.includes(index)
  if (!step || step.type === 'items') return pressed
  return !warnings(pack, state, pressed ? undefined : last).some(
    (warning) => 'attribute' in warning && warning.attribute === step.attribute,
  )
}

/** Where to go after a step: the next one still missing, then any skipped before it, then past the end. */
export function stepAfter(
  pack: GamePack,
  state: GameState,
  index: number,
  confirmed: number[],
  last?: GameState,
): number {
  const missing = [...pack.steps.keys()].filter(
    (step) => !confirmed.includes(step) && !isStepDone(pack, state, step, confirmed, last),
  )
  return missing.find((step) => step > index) ?? missing[0] ?? pack.steps.length
}

export function itemsOf(pack: GamePack, state: GameState, player: string): Item[] {
  return pack.items.filter((item) => state.items[item.id]?.owner === player)
}

export const inWords = (count: number, words: Words) => `${count} ${count === 1 ? words.one : words.many}`

/** What a player has besides money, such as "5 títulos" and "1 hotel". */
export function holdings(pack: GamePack, state: GameState, player: string): string[] {
  const owned = itemsOf(pack, state, player)
  const counts = new Map<string, { words: Words; count: number }>()
  for (const kind of pack.itemKinds) {
    const count = owned.filter((item) => item.kind === kind.id).length + (counts.get(kind.one)?.count ?? 0)
    counts.set(kind.one, { words: kind, count })
  }
  const pieces = used(pack, state, player)
  for (const supply of pack.supplies) counts.set(supply.one, { words: supply, count: pieces[supply.id] ?? 0 })
  return [...counts.values()].filter(({ count }) => count > 0).map(({ words, count }) => inWords(count, words))
}

/** The notes that make an amount. The pack check guarantees they go from largest to smallest and end in 1. */
export function notesFor(total: number, bills: Bill[]): { bill: Bill; count: number }[] {
  let left = total
  return bills
    .map((bill) => {
      const count = Math.floor(left / bill.value)
      left -= count * bill.value
      return { bill, count }
    })
    .filter(({ count }) => count > 0)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function isValueOf(attribute: Attribute | undefined, value: unknown): boolean {
  if (attribute?.type === 'number') return Number.isInteger(value) && (value as number) >= 0
  if (attribute?.type === 'yesNo') return typeof value === 'boolean'
  return attribute?.options.some((option) => option.id === value) ?? false
}

/** Whether something read from a file is really a game of this pack. */
export function isGameOf(pack: GamePack, state: unknown): state is GameState {
  if (!isRecord(state)) return false
  const { players, turn, items, note } = state
  if (!Array.isArray(players) || !isRecord(items) || typeof note !== 'string') return false

  const allValid = (attributes: Attribute[], answers: unknown) =>
    isRecord(answers) &&
    Object.entries(answers).every(([id, value]) =>
      isValueOf(
        attributes.find((other) => other.id === id),
        value,
      ),
    )

  const ids = new Set<unknown>()
  for (const player of players) {
    if (!isRecord(player) || typeof player.id !== 'string' || typeof player.name !== 'string') return false
    if (ids.has(player.id)) return false
    ids.add(player.id)
    if (!pack.pawns.some((pawn) => pawn.id === player.pawn)) return false
    if (!allValid(pack.playerAttributes, player.attributes)) return false
  }
  return (
    ids.has(turn) &&
    Object.entries(items).every(([id, owned]) => {
      const item = pack.items.find((other) => other.id === id)
      return item && isRecord(owned) && ids.has(owned.owner) && allValid(attributesOf(pack, item), owned.attributes)
    })
  )
}
