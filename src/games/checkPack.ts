import type { GamePack } from '../engine/pack.ts'

/** Mistakes in a pack that would break a game at the table, in words a developer can act on. */
export function checkPack(pack: GamePack): string[] {
  const problems: string[] = []
  const unique = (what: string, things: { id: string }[]) => {
    const seen = new Set<string>()
    for (const { id } of things) {
      if (seen.has(id)) problems.push(`${what} "${id}" appears twice`)
      seen.add(id)
    }
    return seen
  }

  const items = unique('item', pack.items)
  const kinds = unique('kind', pack.itemKinds)
  const groups = unique('group', pack.groups)
  const supplies = unique('supply', pack.supplies)
  unique('pawn', pack.pawns)
  unique('player attribute', pack.playerAttributes)

  if (pack.pawns.length < pack.players.max) {
    problems.push(`${pack.players.max} players but only ${pack.pawns.length} pawns`)
  }

  for (const item of pack.items) {
    if (!kinds.has(item.kind)) problems.push(`item "${item.id}" has unknown kind "${item.kind}"`)
    if (item.group && !groups.has(item.group)) {
      problems.push(`item "${item.id}" has unknown group "${item.group}"`)
    }
  }

  for (const attributes of [pack.playerAttributes, ...pack.itemKinds.map((kind) => kind.attributes)]) {
    for (const attribute of attributes) {
      const rule = attribute.needsWholeGroupWithout
      if (rule && !attributes.some((other) => other.id === rule && other.type === 'yesNo')) {
        problems.push(`"${attribute.id}" depends on unknown yes/no "${rule}"`)
      }
      if (attribute.type === 'choice') {
        unique(`option of ${attribute.id}`, attribute.options)
        for (const option of attribute.options) {
          for (const supply of Object.keys(option.uses ?? {})) {
            if (!supplies.has(supply)) problems.push(`option "${option.id}" uses unknown supply "${supply}"`)
          }
        }
      }
      if (attribute.type === 'number') {
        const values = attribute.bills.map((bill) => bill.value)
        if (!values.includes(1)) problems.push(`"${attribute.id}" needs a note of 1`)
        if (values.some((value, i) => value > (values[i - 1] ?? value))) {
          problems.push(`notes of "${attribute.id}" must go from largest to smallest`)
        }
      }
    }
  }

  const onBoard = new Set(pack.board.squares.flatMap((square) => square.spots))
  for (const step of pack.steps) {
    if (step.type === 'items') continue
    const attribute = pack.playerAttributes.find((other) => other.id === step.attribute)
    const type = step.type === 'place' ? 'choice' : 'number'
    if (attribute?.type !== type) {
      problems.push(`step "${step.type}" needs a ${type} attribute, not "${step.attribute}"`)
    } else if (attribute.type === 'choice') {
      const spots = new Set(attribute.options.map((option) => option.id))
      for (const square of pack.board.squares) {
        for (const spot of square.spots) {
          if (!spots.has(spot)) problems.push(`square "${square.label}" has unknown spot "${spot}"`)
        }
      }
      for (const spot of spots) {
        if (!onBoard.has(spot)) problems.push(`spot "${spot}" is not on the board`)
      }
    }
  }
  for (const square of pack.board.squares) {
    if (square.item && !items.has(square.item)) {
      problems.push(`square "${square.label}" has unknown item "${square.item}"`)
    }
  }
  return problems
}
