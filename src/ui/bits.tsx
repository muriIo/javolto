import { type ReactNode, useEffect, useRef } from 'react'
import type { Player } from '../engine/game.ts'
import type { GamePack } from '../engine/pack.ts'
import { art } from './art.ts'

/** One colour per seat. The owner's name or pawn is always shown too, so nothing depends on colour alone. */
const seatColours = ['#6b35d9', '#00796f', '#161618', '#a81e6c', '#8a4b00', '#2563a8']
export const seatColour = (players: Player[], id: string) =>
  seatColours[players.findIndex((player) => player.id === id) % seatColours.length]

export const pawnOf = (pack: GamePack, player: Player | undefined) =>
  pack.pawns.find((pawn) => pawn.id === player?.pawn)

export const money = (amount: number) => amount.toLocaleString('pt-BR')

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p className="problem" role="alert">
      {children}
    </p>
  )
}

/** The box, filling up as the table is cleared. */
/** The top of each step: back, and the box with what is in it. */
export function Tray({
  parts,
  onOpen,
  onBack,
}: {
  parts: { label: string; full: boolean; current?: boolean; step?: number }[]
  onOpen?: ((step: number) => void) | undefined
  onBack?: () => void
}) {
  return (
    <div className="top">
      {onBack && (
        <button type="button" className="back" aria-label="Voltar" onClick={onBack}>
          ←
        </button>
      )}
      {parts.length > 0 && (
        <nav className="tray" aria-label="Caixa">
          {parts.map(({ label, full, current, step }) => (
            <button
              type="button"
              key={label}
              className={full ? 'full' : ''}
              aria-label={full ? `${label}, na caixa` : label}
              aria-current={current ? 'step' : undefined}
              disabled={!onOpen}
              onClick={() => onOpen?.(step ?? 0)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
    </div>
  )
}

export function PlayerTabs({
  pack,
  players,
  current,
  onPick,
}: {
  pack: GamePack
  players: Player[]
  current: string
  onPick: (id: string) => void
}) {
  return (
    <div className="who">
      {players.map((player) => (
        <button
          type="button"
          key={player.id}
          aria-pressed={player.id === current}
          style={{ '--seat': seatColour(players, player.id) }}
          onClick={() => onPick(player.id)}
        >
          <img src={art(pawnOf(pack, player)?.image ?? '')} alt="" />
          <span>{player.name}</span>
        </button>
      ))}
    </div>
  )
}

/** A panel that slides up from the bottom. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape already closes a dialog; this is for tapping outside
    <dialog
      ref={dialog}
      className="sheet"
      aria-label={title}
      onCancel={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      <div>
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}

export function Sign({ text, colour }: { text: string; colour: string }) {
  return (
    <svg className="sign" viewBox="0 0 280 200" role="img" aria-label={text}>
      <path d="M140 20 50 76M140 20l90 56" stroke="#161618" strokeWidth="3" fill="none" />
      <circle cx="140" cy="18" r="6" fill="#d92d20" />
      <rect x="16" y="74" width="248" height="112" rx="10" fill="#fff" stroke="#161618" strokeWidth="4" />
      <text x="140" y="152" textAnchor="middle" fontSize={text.length > 8 ? 58 : 64} fill={colour}>
        {text}
      </text>
    </svg>
  )
}
