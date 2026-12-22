/**
 * The format every game is written in (ADR-0003). A pack is plain data.
 *
 * Saved games refer to the ids below, so an id that has been used is never
 * renamed, reused or removed (ADR-0004). Labels can change freely.
 */
export interface GamePack {
  id: string
  name: string
  players: { min: number; max: number }
  pawns: Pawn[]
  /** Pieces the box has a limited number of. */
  supplies: Supply[]
  playerAttributes: Attribute[]
  itemKinds: ItemKind[]
  groups: Group[]
  items: Item[]
  board: TrackBoard
  /** The order you clear the table in. */
  steps: Step[]
  /** Shown just before the box is closed. */
  reminder: string
}

export interface Pawn {
  id: string
  label: string
  image: string
  heightCm: number
}

export interface Words {
  one: string
  many: string
}

export interface Supply extends Words {
  id: string
  count: number
  /** Which little drawing to put on the board. */
  drawing: 'house' | 'hotel'
}

export type Value = number | boolean | string

interface AttributeBase {
  id: string
  label: string
  /** Different almost every time you stop, so the app asks if it is still the same as in the last pause. */
  askAgain?: true
  /** Only makes sense when one player owns the item's whole group and nothing in it has this yes/no set. */
  needsWholeGroupWithout?: string
  /** That rule in words, shown after the label. */
  rule?: string
}

export interface NumberAttribute extends AttributeBase {
  type: 'number'
  bills: Bill[]
}

export interface Bill {
  value: number
  image: string
}

export interface YesNoAttribute extends AttributeBase {
  type: 'yesNo'
}

export interface ChoiceAttribute extends AttributeBase {
  type: 'choice'
  /** The first one means nothing: no houses, for example. */
  options: [Option, ...Option[]]
}

export type Attribute = NumberAttribute | YesNoAttribute | ChoiceAttribute

export interface Option {
  id: string
  label: string
  uses?: Record<string, number>
}

export interface ItemKind extends Words {
  id: string
  attributes: Attribute[]
}

export interface Group {
  id: string
  label: string
}

export interface Item {
  id: string
  kind: string
  label: string
  group?: string
  image?: string
}

/** A square board with the same number of squares on each side, in playing order from the bottom right. */
export interface TrackBoard {
  image: string
  sizeCm: number
  /** Size of a corner and width of a square, as a fraction of the board. */
  corner: number
  square: number
  squares: Square[]
}

export interface Square {
  label: string
  /** Options of the placing step's attribute. Two when the square has two places, such as the prison. */
  spots: string[]
  item?: string
}

/** Something that goes back into the box in this step, and whether it returns to the board or to a player. */
export interface Part {
  label: string
  goesTo: 'board' | 'player'
}

export type Step =
  | { type: 'place'; attribute: string; ask: string; clears: Part[]; done: string }
  | { type: 'items'; clears: Part[]; done: string }
  | { type: 'count'; attribute: string; ask: string; clears: Part[]; done: string }
