import type { GamePack } from '../engine/pack.ts'
import { monopoly } from './monopoly.ts'

export const games: GamePack[] = [monopoly]

export const findGame = (id: unknown) => games.find((game) => game.id === id)
