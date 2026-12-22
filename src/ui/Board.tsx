import { type MouseEvent, memo, useCallback, useEffect, useRef, useState } from 'react'
import { attributesOf, type GameState, readValue } from '../engine/game.ts'
import type { GamePack, Item, Option, TrackBoard } from '../engine/pack.ts'
import { art } from './art.ts'
import { pawnOf, seatColour } from './bits.tsx'

/** Where square `index` starts and how wide it is along its own side, read from the left with its text upright. */
function along(board: TrackBoard, index: number) {
  const perSide = board.squares.length / 4
  const place = index % perSide
  return place
    ? { start: board.corner + board.square * (perSide - 1 - place), width: board.square }
    : { start: 1 - board.corner, width: board.corner }
}

const sideOf = (board: TrackBoard, index: number) => Math.floor(index / (board.squares.length / 4))

/** The square's place on the whole board, as fractions of its size. */
function placeOf(board: TrackBoard, index: number) {
  const { start, width } = along(board, index)
  const deep = board.corner
  const far = 1 - start - width
  return [
    { x: start, y: 1 - deep, w: width, h: deep },
    { x: 0, y: start, w: deep, h: width },
    { x: far, y: 0, w: width, h: deep },
    { x: 1 - deep, y: far, w: deep, h: width },
  ][sideOf(board, index)] as { x: number; y: number; w: number; h: number }
}

/** What a mark on the board needs to know about an item, for any game. */
export function marksOf(pack: GamePack, state: GameState, item: Item | undefined) {
  const owned = item && state.items[item.id]
  let pieces: Option | undefined
  let stamp: string | undefined
  if (item && owned) {
    for (const attribute of attributesOf(pack, item)) {
      const value = readValue(attribute, owned)
      if (attribute.type === 'yesNo' && value) stamp = attribute.label
      if (attribute.type === 'choice') pieces = attribute.options.find((option) => option.id === value && option.uses)
    }
  }
  return { owner: owned?.owner, pieces, stamp }
}

const House = () => (
  <svg viewBox="0 0 20 17" aria-hidden="true">
    <path d="M3 8h14v9H3z" fill="#1f7d42" />
    <path d="M0 9 10 0l10 9z" fill="#3aa05c" stroke="#155c2f" />
  </svg>
)
const Hotel = () => (
  <svg viewBox="0 0 34 19" className="hotel" aria-hidden="true">
    <path d="M3 9h28v10H3z" fill="#b01c2a" />
    <path d="M0 10 8 0h18l8 10z" fill="#de2634" stroke="#7c0f1a" />
  </svg>
)

const drawingOf = (pack: GamePack, supply: string) => pack.supplies.find((other) => other.id === supply)?.drawing

interface SquareProps {
  pack: GamePack
  state: GameState
  index: number
  showItems: boolean
  showPawns: boolean
  lit?: boolean
  onPick?: (index: number) => void
}

/** One real square of the board, upright, with what is on it. */
export function BoardSquare({ pack, state, index, showItems, showPawns, lit, onPick }: SquareProps) {
  const { board } = pack
  const square = board.squares[index]
  const { start, width } = along(board, index)
  const item = pack.items.find((other) => other.id === square?.item)
  const { owner, pieces, stamp } = marksOf(pack, state, showItems ? item : undefined)
  const ownerName = state.players.find((player) => player.id === owner)?.name
  const place = pack.steps.find((step) => step.type === 'place')?.attribute ?? ''
  const here = showPawns ? state.players.filter((p) => square?.spots.includes(String(p.attributes[place]))) : []
  const words = [square?.label, ownerName, pieces?.label, stamp, ...here.map((p) => `peão de ${p.name}`)]
  const picture = (
    <>
      <span className="picture">
        <i
          style={{
            backgroundImage: `url(${art(board.image)})`,
            left: `calc(var(--board) * ${-start})`,
            transform: `rotate(${[0, -90, 180, 90][sideOf(board, index)]}deg)`,
          }}
        />
        {pieces && (
          <span className="pieces" key={pieces.id}>
            {Object.entries(pieces.uses ?? {}).map(([supply, count]) =>
              drawingOf(pack, supply) === 'house' ? (
                ['1', '2', '3', '4'].slice(0, count).map((nth) => <House key={nth} />)
              ) : (
                <Hotel key={supply} />
              ),
            )}
          </span>
        )}
        {stamp && <span className="stamp">{stamp}</span>}
        <span className="pawns">
          {here.map((player) => (
            <img
              key={player.id}
              src={art(pawnOf(pack, player)?.image ?? '')}
              alt=""
              style={{ height: `calc(var(--board) * ${(pawnOf(pack, player)?.heightCm ?? 0) / board.sizeCm})` }}
            />
          ))}
        </span>
      </span>
      {ownerName && (
        <span className="owner" style={{ background: seatColour(state.players, owner ?? '') }}>
          {ownerName}
        </span>
      )}
    </>
  )
  const shared = {
    className: `square${stamp ? ' stamped' : ''}${lit ? ' lit' : ''}`,
    style: { width: `calc(var(--board) * ${width})` },
    'data-square': index,
  }
  return onPick ? (
    <button type="button" {...shared} aria-label={words.filter(Boolean).join(', ')} onClick={() => onPick(index)}>
      {picture}
    </button>
  ) : (
    <div {...shared} role="img" aria-label={words.filter(Boolean).join(', ')}>
      {picture}
    </div>
  )
}

/** The whole board, small. Pawns are badges because at real size they would be too small to recognise. */
const SmallBoard = memo(function SmallBoard(props: {
  pack: GamePack
  state: GameState
  showItems: boolean
  showPawns: boolean
  inView: number[]
  onJump: (index: number) => void
}) {
  const { pack, state, showItems, showPawns, inView, onJump } = props
  const { board } = pack
  const size = 200
  const scaled = (index: number) => {
    const { x, y, w, h } = placeOf(board, index)
    return { x: x * size, y: y * size, w: w * size, h: h * size }
  }
  const jump = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    const away = board.squares.map((_, index) => {
      const place = placeOf(board, index)
      return Math.hypot(place.x + place.w / 2 - x, place.y + place.h / 2 - y)
    })
    onJump(away.indexOf(Math.min(...away)))
  }
  const place = pack.steps.find((step) => step.type === 'place')?.attribute ?? ''
  return (
    <button type="button" className="small-board" onClick={jump} aria-label="Tabuleiro inteiro: toque para ir até lá">
      <img src={art(board.image)} alt="" />
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {showItems &&
          board.squares.map((square, index) => {
            const item = pack.items.find((other) => other.id === square.item)
            const { owner, pieces, stamp } = marksOf(pack, state, item)
            if (!owner) return null
            const { x, y, w, h } = scaled(index)
            const side = sideOf(board, index)
            const tab = [
              { x: x + 1, y: y + h + 1, width: w - 2, height: 6 },
              { x: x - 7, y: y + 1, width: 6, height: h - 2 },
              { x: x + 1, y: y - 7, width: w - 2, height: 6 },
              { x: x + w + 1, y: y + 1, width: 6, height: h - 2 },
            ][side]
            const [cx, cy] = [
              [x + w / 2, y + 2],
              [x + w - 2, y + h / 2],
              [x + w / 2, y + h - 2],
              [x + 2, y + h / 2],
            ][side] as [number, number]
            const [supply, count] = Object.entries(pieces?.uses ?? {})[0] ?? []
            const line = `M${x + 2} ${y + h - 2}L${x + w - 2} ${y + 2}`
            return (
              <g key={square.item}>
                <rect {...tab} fill={seatColour(state.players, owner)} />
                {stamp && (
                  <>
                    <rect x={x} y={y} width={w} height={h} fillOpacity=".5" />
                    <path d={line} stroke="#fff" strokeWidth="6" />
                    <path d={line} stroke="#d2190c" strokeWidth="3.5" />
                  </>
                )}
                {supply && (
                  <>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="6"
                      stroke="#fff"
                      fill={drawingOf(pack, supply) === 'house' ? '#1f7d42' : '#de2634'}
                    />
                    <text x={cx} y={cy + 3.4} fill="#fff" fontSize="9.5" fontWeight="700" textAnchor="middle">
                      {drawingOf(pack, supply) === 'house' ? count : 'H'}
                    </text>
                  </>
                )}
              </g>
            )
          })}
        {inView.map((index) => {
          const { x, y, w, h } = scaled(index)
          return <rect key={index} x={x} y={y} width={w} height={h} className="in-view" />
        })}
        {showPawns &&
          state.players.map((player, seat) => {
            const index = board.squares.findIndex((square) => square.spots.includes(String(player.attributes[place])))
            if (index < 0) return null
            const { x, y, w, h } = scaled(index)
            const sharing = state.players
              .slice(0, seat)
              .filter((other) => board.squares[index]?.spots.includes(String(other.attributes[place]))).length
            // Players on the same square step towards the middle of the board instead of hiding each other.
            const [dx, dy] = [
              [0, -1],
              [1, 0],
              [0, 1],
              [-1, 0],
            ][sideOf(board, index)] as [number, number]
            const cx = x + w / 2 + dx * sharing * 17
            const cy = y + h / 2 + dy * sharing * 17
            return (
              <g key={player.id}>
                <circle
                  cx={cx}
                  cy={cy}
                  r="13"
                  fill="#fff"
                  stroke={seatColour(state.players, player.id)}
                  strokeWidth="3"
                />
                <image href={art(pawnOf(pack, player)?.image ?? '')} x={cx - 9} y={cy - 9} width="18" height="18" />
              </g>
            )
          })}
      </svg>
    </button>
  )
})

interface BoardProps {
  pack: GamePack
  state: GameState
  showItems?: boolean
  showPawns?: boolean
  /** Square to show first. */
  start?: number
  /** Group to light up, just completed. */
  litGroup?: string
  onPick?: (index: number) => void
}

/** The whole board on top, and its edge enlarged below. The edge turns the corners, so text stays upright. */
export function Board({ pack, state, showItems = false, showPawns = false, start = 0, litGroup, onPick }: BoardProps) {
  const { squares } = pack.board
  const edge = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState<number[]>([])
  // The bottom side comes first, read from its left corner to the starting square, then the other sides.
  const order = squares.map((_, n) => (squares.length + squares.length / 4 - n) % squares.length)

  const jump = useCallback((index: number, behavior: ScrollBehavior = 'smooth') => {
    const strip = edge.current
    const square = strip?.querySelector<HTMLElement>(`[data-square="${index}"]`)
    if (!strip || !square) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    strip.scrollTo({
      left: square.offsetLeft - (strip.clientWidth - square.offsetWidth) / 2,
      behavior: calm ? 'instant' : behavior,
    })
  }, [])

  const look = useCallback(() => {
    const strip = edge.current
    if (!strip) return
    const middleIsVisible = (square: HTMLElement) => {
      const middle = square.offsetLeft + square.offsetWidth / 2 - strip.scrollLeft
      return middle > 0 && middle < strip.clientWidth
    }
    const seen = [...strip.children].filter((child) => middleIsVisible(child as HTMLElement))
    const next = seen.map((child) => Number((child as HTMLElement).dataset.square))
    setInView((before) => (before.join() === next.join() ? before : next))
  }, [])

  useEffect(() => {
    jump(start, 'instant')
    look()
  }, [start, jump, look])

  return (
    <>
      <SmallBoard {...{ pack, state, showItems, showPawns, inView }} onJump={jump} />
      <div className="edge" ref={edge} onScroll={look}>
        {order.map((index) => (
          <BoardSquare
            key={index}
            {...{ pack, state, index, showItems, showPawns, onPick }}
            lit={!!litGroup && pack.items.find((item) => item.id === squares[index]?.item)?.group === litGroup}
          />
        ))}
      </div>
    </>
  )
}
