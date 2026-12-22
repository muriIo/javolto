import { existsSync } from 'node:fs'
import { describe, expect, it, test } from 'vitest'
import type { GamePack } from '../engine/pack.ts'
import { checkPack } from './checkPack.ts'
import { games } from './index.ts'

describe.each(games)('the $name pack', (pack) => {
  it('has no mistakes', () => {
    expect(checkPack(pack)).toEqual([])
  })

  it('only names pictures that exist', () => {
    const images = [
      pack.board.image,
      ...pack.pawns.map((pawn) => pawn.image),
      ...pack.items.flatMap((item) => item.image ?? []),
      ...pack.playerAttributes.flatMap((a) => (a.type === 'number' ? a.bills.map((bill) => bill.image) : [])),
    ]
    expect(images.filter((image) => !existsSync(`assets/${image}`))).toEqual([])
  })
})

/** The smallest correct pack: each test breaks one thing in a copy. */
const small = (): GamePack => ({
  id: 'small',
  name: 'Small',
  players: { min: 1, max: 2 },
  pawns: [
    { id: 'cat', label: 'Cat', image: '', heightCm: 1 },
    { id: 'dog', label: 'Dog', image: '', heightCm: 1 },
  ],
  supplies: [{ id: 'houses', one: 'house', many: 'houses', count: 3, drawing: 'house' }],
  playerAttributes: [
    {
      id: 'square',
      label: 'Square',
      type: 'choice',
      options: [
        { id: 'start', label: 'Start' },
        { id: 'street', label: 'Street' },
      ],
    },
    {
      id: 'money',
      label: 'Money',
      type: 'number',
      bills: [
        { value: 5, image: '' },
        { value: 1, image: '' },
      ],
    },
  ],
  itemKinds: [
    {
      id: 'street',
      one: 'street',
      many: 'streets',
      attributes: [
        {
          id: 'building',
          label: 'Building',
          type: 'choice',
          needsWholeGroupWithout: 'mortgaged',
          options: [
            { id: 'none', label: 'None' },
            { id: 'house', label: 'House', uses: { houses: 1 } },
          ],
        },
        { id: 'mortgaged', label: 'Mortgaged', type: 'yesNo' },
      ],
    },
  ],
  groups: [{ id: 'red', label: 'Red' }],
  items: [{ id: 'street', kind: 'street', label: 'Street', group: 'red' }],
  board: {
    image: '',
    sizeCm: 10,
    corner: 0.5,
    square: 0,
    squares: [
      { label: 'Start', spots: ['start'] },
      { label: 'Street', spots: ['street'], item: 'street' },
    ],
  },
  steps: [
    { type: 'place', attribute: 'square', ask: '', clears: [], done: '' },
    { type: 'items', clears: [], done: '' },
    { type: 'count', attribute: 'money', ask: '', clears: [], done: '' },
  ],
  reminder: '',
})

describe('the pack check', () => {
  test('accepts a correct pack', () => {
    expect(checkPack(small())).toEqual([])
  })

  const mistakes: [string, (pack: any) => void, string][] = [
    [
      'two items with one id, so one would overwrite the other in a save',
      (p) => p.items.push({ ...p.items[0] }),
      'item "street" appears twice',
    ],
    ['two kinds with one id', (p) => p.itemKinds.push({ ...p.itemKinds[0] }), 'kind "street" appears twice'],
    ['two groups with one id', (p) => p.groups.push({ ...p.groups[0] }), 'group "red" appears twice'],
    ['two supplies with one id', (p) => p.supplies.push({ ...p.supplies[0] }), 'supply "houses" appears twice'],
    ['two pawns with one id', (p) => (p.pawns[1].id = 'cat'), 'pawn "cat" appears twice'],
    [
      'two options with one id',
      (p) => (p.itemKinds[0].attributes[0].options[1].id = 'none'),
      'option of building "none" appears twice',
    ],
    [
      'two player attributes with one id',
      (p) => (p.playerAttributes[1].id = 'square'),
      'player attribute "square" appears twice',
    ],
    ['fewer pawns than players', (p) => p.pawns.pop(), '2 players but only 1 pawns'],
    ['an item of an unknown kind', (p) => (p.items[0].kind = 'stret'), 'item "street" has unknown kind "stret"'],
    ['an item in an unknown group', (p) => (p.items[0].group = 'rde'), 'item "street" has unknown group "rde"'],
    [
      'a building made of pieces the box does not have',
      (p) => (p.itemKinds[0].attributes[0].options[1].uses = { huoses: 1 }),
      'option "house" uses unknown supply "huoses"',
    ],
    [
      'a building rule about a yes/no that does not exist',
      (p) => (p.itemKinds[0].attributes[0].needsWholeGroupWithout = 'morgaged'),
      '"building" depends on unknown yes/no "morgaged"',
    ],
    [
      'a building rule about something that is not a yes/no',
      (p) => (p.itemKinds[0].attributes[0].needsWholeGroupWithout = 'building'),
      '"building" depends on unknown yes/no "building"',
    ],
    [
      'a square for an item that does not exist',
      (p) => (p.board.squares[1].item = 'stret'),
      'square "Street" has unknown item "stret"',
    ],
    [
      'a pawn place that cannot be saved',
      (p) => p.board.squares[0].spots.push('jail'),
      'square "Start" has unknown spot "jail"',
    ],
    [
      'a pawn place missing from the board',
      (p) => (p.board.squares[0].spots = ['street']),
      'spot "start" is not on the board',
    ],
    [
      'a step about an attribute that does not exist',
      (p) => (p.steps[2].attribute = 'mony'),
      'step "count" needs a number attribute, not "mony"',
    ],
    [
      'a counting step about a place',
      (p) => (p.steps[2].attribute = 'square'),
      'step "count" needs a number attribute, not "square"',
    ],
    [
      'a placing step about a number',
      (p) => (p.steps[0].attribute = 'money'),
      'step "place" needs a choice attribute, not "money"',
    ],
    ['notes that cannot make every amount', (p) => p.playerAttributes[1].bills.pop(), '"money" needs a note of 1'],
    [
      'notes out of order, which would hand out the wrong ones',
      (p) => p.playerAttributes[1].bills.reverse(),
      'notes of "money" must go from largest to smallest',
    ],
  ]

  test.each(mistakes)('catches %s', (_name, breakIt, expected) => {
    const pack = small()
    breakIt(pack)
    expect(checkPack(pack)).toContain(expected)
  })
})
