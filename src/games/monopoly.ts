import type { GamePack, Item, Option, Square } from '../engine/pack.ts'

const image = (name: string) => `monopoly/${name}.webp`

const street = (id: string, label: string, group: string): Item => ({ id, kind: 'street', label, group })
const station = (id: string, label: string): Item => ({ id, kind: 'station', label })
const utility = (id: string, label: string): Item => ({ id, kind: 'utility', label })

const items: Item[] = [
  street('sumare', 'Avenida Sumaré', 'brown'),
  street('se', 'Praça da Sé', 'brown'),
  station('maracana', 'Estação Maracanã'),
  street('25-de-marco', 'Rua 25 de Março', 'light-blue'),
  street('sao-joao', 'Avenida São João', 'light-blue'),
  street('paulista', 'Avenida Paulista', 'light-blue'),
  street('vieira-souto', 'Avenida Vieira Souto', 'pink'),
  utility('eletrica', 'Companhia Elétrica'),
  street('niteroi', 'Niterói', 'pink'),
  street('atlantica', 'Avenida Atlântica', 'pink'),
  station('carioca', 'Estação Carioca'),
  street('juscelino', 'Av. Pres. Juscelino Kubitschek', 'orange'),
  street('berrini', 'Av. Eng. Luís Carlos Berrini', 'orange'),
  street('faria-lima', 'Av. Brigadeiro Faria Lima', 'orange'),
  street('ipanema', 'Ipanema', 'red'),
  street('leblon', 'Leblon', 'red'),
  street('copacabana', 'Copacabana', 'red'),
  station('consolacao', 'Estação Consolação'),
  street('cidade-jardim', 'Avenida Cidade Jardim', 'yellow'),
  street('pacaembu', 'Pacaembu', 'yellow'),
  utility('agua', 'Companhia de Água'),
  street('ibirapuera', 'Ibirapuera', 'yellow'),
  street('barra', 'Barra da Tijuca', 'green'),
  street('jardim-botanico', 'Jardim Botânico', 'green'),
  street('lagoa', 'Lagoa Rodrigo de Freitas', 'green'),
  station('republica', 'Estação República'),
  street('morumbi', 'Avenida Morumbi', 'dark-blue'),
  street('oscar-freire', 'Rua Oscar Freire', 'dark-blue'),
  { id: 'jail-free-chance', kind: 'card', label: 'Saia da prisão (Sorte)', image: image('card-jail-free-chance') },
  { id: 'jail-free-chest', kind: 'card', label: 'Saia da prisão (Cofre)', image: image('card-jail-free-chest') },
]

const label = (id: string) => items.find((item) => item.id === id)?.label ?? id
/** A square you can own. Its place on the board has the same id as the item. */
const own = (id: string): Square => ({ label: label(id), spots: [id], item: id })
const at = (id: string, name: string): Square => ({ label: name, spots: [id] })

const squares: Square[] = [
  at('go', 'Ponto de Partida'),
  own('sumare'),
  at('chest-1', 'Cofre'),
  own('se'),
  at('income-tax', 'Imposto de Renda'),
  own('maracana'),
  own('25-de-marco'),
  at('chance-1', 'Sorte'),
  own('sao-joao'),
  own('paulista'),
  { label: 'Prisão', spots: ['jail', 'visiting'] },
  own('vieira-souto'),
  own('eletrica'),
  own('niteroi'),
  own('atlantica'),
  own('carioca'),
  own('juscelino'),
  at('chest-2', 'Cofre'),
  own('berrini'),
  own('faria-lima'),
  at('parking', 'Estacionamento'),
  own('ipanema'),
  at('chance-2', 'Sorte'),
  own('leblon'),
  own('copacabana'),
  own('consolacao'),
  own('cidade-jardim'),
  own('pacaembu'),
  own('agua'),
  own('ibirapuera'),
  at('go-to-jail', 'Vá para a Prisão'),
  own('barra'),
  own('jardim-botanico'),
  at('chest-3', 'Cofre'),
  own('lagoa'),
  own('republica'),
  at('chance-3', 'Sorte'),
  own('morumbi'),
  at('luxury-tax', 'Taxa de Riqueza'),
  own('oscar-freire'),
]

const spotLabels: Record<string, string> = { jail: 'Na prisão', visiting: 'Só de visita' }
const spots = squares.flatMap((square) =>
  square.spots.map((id) => ({ id, label: spotLabels[id] ?? square.label })),
) as [Option, ...Option[]]

const mortgaged = { id: 'mortgaged', label: 'Hipoteca', type: 'yesNo' } as const

/** Classic Hasbro edition sold in Brazil, © 2025 on the board. */
export const monopoly: GamePack = {
  id: 'monopoly',
  name: 'Monopoly',
  players: { min: 2, max: 6 },
  pawns: [
    { id: 'cat', label: 'Gato', image: image('pawn-cat'), heightCm: 1.9 },
    { id: 'dog', label: 'Cachorro', image: image('pawn-dog'), heightCm: 1.5 },
    { id: 'penguin', label: 'Pinguim', image: image('pawn-penguin'), heightCm: 2.2 },
    { id: 'duck', label: 'Pato', image: image('pawn-duck'), heightCm: 1.8 },
    { id: 'car', label: 'Carro', image: image('pawn-car'), heightCm: 1.1 },
    { id: 'hat', label: 'Cartola', image: image('pawn-hat'), heightCm: 1.8 },
    { id: 'thimble', label: 'Dedal', image: image('pawn-thimble'), heightCm: 1.8 },
    { id: 'sack', label: 'Saco de dinheiro', image: image('pawn-sack'), heightCm: 1.9 },
  ],
  supplies: [
    { id: 'houses', one: 'casa', many: 'casas', count: 32, drawing: 'house' },
    { id: 'hotels', one: 'hotel', many: 'hotéis', count: 12, drawing: 'hotel' },
  ],
  playerAttributes: [
    { id: 'square', label: 'Casa do tabuleiro', type: 'choice', options: spots, askAgain: true },
    {
      id: 'money',
      label: 'Dinheiro',
      type: 'number',
      askAgain: true,
      bills: [500, 100, 50, 20, 10, 5, 1].map((value) => ({ value, image: image(`note-${value}`) })),
    },
  ],
  itemKinds: [
    {
      id: 'street',
      one: 'título',
      many: 'títulos',
      attributes: [
        {
          id: 'building',
          label: 'Construções',
          type: 'choice',
          needsWholeGroupWithout: 'mortgaged',
          rule: 'só com o grupo completo e sem hipoteca',
          options: [
            { id: 'none', label: 'Sem casas' },
            { id: 'house-1', label: '1 casa', uses: { houses: 1 } },
            { id: 'house-2', label: '2 casas', uses: { houses: 2 } },
            { id: 'house-3', label: '3 casas', uses: { houses: 3 } },
            { id: 'house-4', label: '4 casas', uses: { houses: 4 } },
            { id: 'hotel', label: 'Hotel', uses: { hotels: 1 } },
          ],
        },
        mortgaged,
      ],
    },
    { id: 'station', one: 'título', many: 'títulos', attributes: [mortgaged] },
    { id: 'utility', one: 'título', many: 'títulos', attributes: [mortgaged] },
    { id: 'card', one: 'carta', many: 'cartas', attributes: [] },
  ],
  groups: [
    { id: 'brown', label: 'Marrom' },
    { id: 'light-blue', label: 'Azul-claro' },
    { id: 'pink', label: 'Rosa' },
    { id: 'orange', label: 'Laranja' },
    { id: 'red', label: 'Vermelho' },
    { id: 'yellow', label: 'Amarelo' },
    { id: 'green', label: 'Verde' },
    { id: 'dark-blue', label: 'Azul-escuro' },
  ],
  items,
  board: { image: image('board'), sizeCm: 51, corner: 0.1333, square: 0.08148, squares },
  steps: [
    {
      type: 'place',
      attribute: 'square',
      ask: 'onde está o peão?',
      clears: [{ label: 'Peões', goesTo: 'board' }],
      done: 'Guardei os peões',
    },
    {
      type: 'items',
      clears: [
        { label: 'Títulos', goesTo: 'player' },
        { label: 'Casas', goesTo: 'board' },
      ],
      done: 'Guardei títulos e casas',
    },
    {
      type: 'count',
      attribute: 'money',
      ask: 'conte o dinheiro',
      clears: [{ label: 'Dinheiro', goesTo: 'player' }],
      done: 'Guardei o dinheiro',
    },
  ],
  reminder: 'Prenda os montes de Sorte e Cofre com um elástico.',
}
