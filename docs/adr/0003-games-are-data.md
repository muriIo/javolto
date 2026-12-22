---
status: proposed
---

# Games are data, read by one generic engine

Each game is a **pack**: a plain TypeScript data file, with no functions, that describes its players, items, attributes, terms and pause steps. One engine reads any pack and produces the pause steps, the checks and the resume checklist. We chose this over writing screens per game so that a new game is mostly a new file. The [paper test](../research/02-game-format-stress-test.md) showed the format can hold Monopoly, War, Ticket to Ride and Catan.

## Consequences

- The engine is plain TypeScript that knows nothing about React, the browser or any specific game. If the engine needs `if (game === 'monopoly')`, the format is missing something.
- Game terms ("Hipotecar") live in the pack. App terms ("Salvar") live in the app.
- A game may need its own screen for one step, as Catan's board would. It still saves the same kind of data. We won't build support for this until a game needs it.
- The format is proven only on paper until War, the second game, works without engine changes.
