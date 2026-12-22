# Research 02 — Does "every game is just data" hold up?

> Date: 2026-12-22. A paper exercise: nothing here has been built.
> Piece counts come from general knowledge, not rulebooks. Check them against the box when writing each pack.

## Answer

**Yes for what we save. Not always for the screens.** The state of all four games fits one small format. Monopoly and War also work with generic screens. Catan doesn't, because its board positions have no names to pick from a list. It would need its own board screen.

## A smaller format than research 01

Research 01 listed 8 building blocks. Most turned out to be the same thing, so the format shrinks to this:

- **Three things can have attributes:** the table, each player, and each item. An item is a named thing in the game, such as a property, a territory or a special card.
- **An item can have an owner.**
- **An attribute is one of three types:** a number, a yes/no, or a choice from a list.
- **Built into every game:** the players, whose turn it is, and a free-text note.

| Research 01 | Now |
|---|---|
| Resources (money) | number on a player or the table |
| Items | unchanged |
| Cards held | items with an owner |
| Positions | choice on a player (which square) |
| Flags | yes/no on a player |
| Stock left in the bank | calculated from the items, never saved |

## The four games

| | State fits? | Generic screens work? | What was awkward |
|---|---|---|---|
| **Monopoly** | Yes | Yes | Buildings share a limited supply (32 houses, 12 hotels) |
| **War** | Yes | Yes: 42 named territories grouped by continent, each with an owner and an army count | Secret objectives and cards |
| **Ticket to Ride** | Yes | Slow: about 100 routes, though each has a name ("A–B") | Secret hand and tickets; parallel routes need separate items |
| **Catan** | Yes: hexes, corners and edges as items | **No:** 54 corners and 72 edges with no names | The random board layout must be saved too; secret hand |

## What this means

1. **Monopoly first, War second.** War has a different shape but needs no new screens, so it is a fair, cheap test of the format.
2. **Catan waits.** It needs a tappable board screen. Its data would still use the same format.
3. **Secret cards go in an envelope, not in the app (proposal).** When pausing, each player puts their hidden cards in a labelled envelope inside the box. The app only reminds them to. This avoids passing the phone around in secret, and it is faster. It fails if someone plays another game with the same box in between.
4. **Decks are not saved.** The pause steps say to keep the draw and discard piles separate, with an elastic band.
5. **Checks warn, never block.** "33 casas no tabuleiro, mas a caixa só tem 32. Confere?" House rules exist, and nobody wants to be stuck at midnight.

## Update: Monopoly gets a board screen

The [storyboard](../storyboard/index.html) now sets owner, houses and mortgage by tapping the real board, instead of a generic list. The saved state doesn't change. The pack gains a board picture and the position of each square on it, which is still plain data, so [ADR-0003](../adr/0003-games-are-data.md) holds. Catan's board could later use the same screen with different positions.

## Sketch: Monopoly

Illustrative. We use the classic Hasbro edition sold in Brazil: 2–6 players, Brazilian streets (Rua Oscar Freire costs 400), "Ponto de Partida" as the first square, and the Monopoly money symbol instead of R$. The banknote values are confirmed by the money scan, and the squares are listed below.

```ts
export const monopoly = {
  id: 'monopoly',
  name: 'Monopoly',
  players: { min: 2, max: 6 },
  supplies: { houses: 32, hotels: 12 },
  playerAttributes: [
    { id: 'money', label: 'Dinheiro', type: 'number', bills: [500, 100, 50, 20, 10, 5, 1] },
    { id: 'square', label: 'Casa do tabuleiro', type: 'choice', options: [/* 40 squares */] },
    { id: 'inJail', label: 'Na prisão', type: 'yesNo' },
  ],
  itemKinds: [
    {
      id: 'street',
      label: 'Terreno',
      attributes: [
        { id: 'mortgaged', label: 'Hipotecado', type: 'yesNo' },
        {
          id: 'building', label: 'Construções', type: 'choice',
          options: [
            { id: 'none', label: 'Nada' },
            { id: 'house1', label: '1 casa', uses: { houses: 1 } },
            // … up to 4 houses
            { id: 'hotel', label: 'Hotel', uses: { hotels: 1 } },
          ],
        },
      ],
    },
    { id: 'station', label: 'Estação', attributes: [/* mortgaged */] },
    { id: 'utility', label: 'Companhia', attributes: [/* mortgaged */] },
    { id: 'card', label: 'Carta especial', attributes: [] },
  ],
  items: [
    { id: 'street-01', kind: 'street', label: '…', group: 'brown' },
    { id: 'jail-free-1', kind: 'card', label: 'Saia da prisão' },
  ],
  steps: ['square', 'items', 'building', 'money'], // the order you clear the table
} satisfies GamePack
```

War uses the same shape: one `territory` item kind with an `armies` number, grouped by continent.

### The 40 squares

Read from the scan of our own board, in playing order.

| Side | Squares |
|---|---|
| Bottom, right to left | Ponto de Partida (receba 200) · Avenida Sumaré 60 · Cofre · Praça da Sé 60 · Imposto de Renda (pague 200) · Estação de Metrô Maracanã 200 · Rua 25 de Março 100 · Sorte · Avenida São João 100 · Avenida Paulista 120 |
| Left, bottom to top | Prisão / Apenas Visitante · Avenida Vieira Souto 140 · Companhia Elétrica 150 · Niterói 140 · Avenida Atlântica 160 · Estação de Metrô Carioca 200 · Avenida Presidente Juscelino Kubitschek 180 · Cofre · Avenida Engenheiro Luís Carlos Berrini 180 · Avenida Brigadeiro Faria Lima 200 |
| Top, left to right | Estacionamento Grátis · Ipanema 220 · Sorte · Leblon 220 · Copacabana 240 · Estação de Metrô Consolação 200 · Avenida Cidade Jardim 260 · Pacaembu 260 · Companhia de Distribuição de Água 150 · Ibirapuera 280 |
| Right, top to bottom | Vá para a Prisão · Barra da Tijuca 300 · Jardim Botânico 300 · Cofre · Lagoa Rodrigo de Freitas 320 · Estação de Metrô República 200 · Sorte · Avenida Morumbi 350 · Taxa de Riqueza (pague 100) · Rua Oscar Freire 400 |

Colour groups, in playing order: brown 2, light blue 3, pink 3, orange 3, red 3, yellow 3, green 3, dark blue 2.
