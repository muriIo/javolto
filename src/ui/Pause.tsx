import { useEffect, useRef, useState } from 'react'
import {
  answer,
  attributesOf,
  type GameState,
  giveItem,
  holdings,
  isOffered,
  type Player,
  readValue,
  releaseItem,
  type Seat,
  setItem,
  setPlayers,
  stepAfter,
  type Warning,
  warnings,
} from '../engine/game.ts'
import type { GamePack, Item, NumberAttribute, Step } from '../engine/pack.ts'
import { findGame } from '../games/index.ts'
import type { Draft } from '../storage/store.ts'
import type { Store } from './App.tsx'
import { art } from './art.ts'
import { Board } from './Board.tsx'
import { money, PlayerTabs, Problem, pawnOf, Sheet, Tray } from './bits.tsx'
import { trayFor } from './Home.tsx'
import { newId } from './newId.ts'
import { go, goInstead } from './route.ts'
import { LOAD_FAILED } from './useLoaded.ts'
import { list } from './when.ts'

interface StepProps {
  pack: GamePack
  state: GameState
  /** The game as it was in its last pause, if there is one. */
  last: GameState | undefined
  change: (edit: (state: GameState) => GameState) => void
  next: () => void
}

/** Pausing: step 0 is the players, then the pack's steps in order, then a last look. */
export function PauseGame({ store, gameId, step }: { store: Store; gameId: string; step: number }) {
  const [draft, setDraft] = useState<Draft>()
  const [last, setLast] = useState<GameState>()
  const [error, setError] = useState('')
  // Quick taps arrive before React renders again, so each edit starts from here, not from the rendered draft.
  const latest = useRef<Draft>(undefined)

  useEffect(() => {
    Promise.all([store.draft(gameId), store.history(gameId)]).then(
      ([saved, pauses]) => {
        if (!saved) return goInstead()
        setLast(pauses[0]?.state)
        latest.current = saved
        setDraft(saved)
      },
      () => setError(LOAD_FAILED),
    )
  }, [store, gameId])

  const save = (changed: Draft) => {
    latest.current = changed
    setDraft(changed)
    store.saveDraft(changed).then(
      () => setError(''),
      () => setError('Não consegui guardar a última mudança. Veja se há espaço livre no celular antes de continuar.'),
    )
  }
  const change = (edit: (state: GameState) => GameState) => {
    if (latest.current) save({ ...latest.current, state: edit(latest.current.state) })
  }
  const open = (to: number) => {
    if (latest.current) save({ ...latest.current, step: to })
    go('pausar', gameId, to)
    window.scrollTo(0, 0)
  }

  const pack = findGame(draft?.pack)
  if (!draft || !pack) return error ? <Problem>{error}</Problem> : null

  const confirm = () => {
    const now = latest.current ?? draft
    const confirmed = [...new Set([...(now.confirmed ?? []), ...(step > 0 ? [step - 1] : [])])]
    save({ ...now, confirmed })
    open(stepAfter(pack, now.state, step - 1, confirmed, last) + 1)
  }
  const shared = { pack, state: draft.state, last, change, next: confirm }
  const current = pack.steps[step - 1]
  const finish = async () => {
    try {
      const pause = await store.finish(latest.current ?? draft, new Date())
      goInstead('pausado', pause.id)
    } catch {
      setError('Não consegui guardar a partida. Não feche o app: veja se há espaço livre e tente de novo.')
    }
  }
  return (
    <main className="screen">
      <Tray
        parts={trayFor(pack, draft, last).map((part) => ({ ...part, current: part.step === step }))}
        onOpen={draft.state.players.every((player) => player.name.trim()) ? open : undefined}
        onBack={() => (step > 0 ? open(step - 1) : goInstead())}
      />
      {error && <Problem>{error}</Problem>}
      {step === 0 && <Players {...shared} />}
      {current?.type === 'place' && <Place {...shared} step={current} />}
      {current?.type === 'items' && <Items {...shared} step={current} />}
      {current?.type === 'count' && <Count {...shared} step={current} />}
      {step > pack.steps.length && <LastLook {...shared} next={finish} />}
    </main>
  )
}

function Players({ pack, state, change, next }: StepProps) {
  const [choosing, setChoosing] = useState<string>()
  const { players } = state
  const seats: Seat[] = players.map(({ id, name, pawn }) => ({ id, name, pawn }))
  const setSeats = (changed: Seat[]) => change((now) => setPlayers(now, changed))
  const edit = (id: string, part: Partial<Seat>) =>
    setSeats(seats.map((seat) => (seat.id === id ? { ...seat, ...part } : seat)))
  const choosePawn = (pawn: string) => {
    const mine = seats.find((seat) => seat.id === choosing)
    // Taking someone else's pawn swaps the two.
    setSeats(
      seats.map((seat) =>
        seat.id === choosing ? { ...seat, pawn } : seat.pawn === pawn && mine ? { ...seat, pawn: mine.pawn } : seat,
      ),
    )
    setChoosing(undefined)
  }
  const add = () => {
    const free = pack.pawns.find((pawn) => !seats.some((seat) => seat.pawn === pawn.id))
    if (free) setSeats([...seats, { id: newId(), name: '', pawn: free.id }])
  }
  const moveUp = (index: number) => {
    const order = [...seats]
    order.splice(index - 1, 2, seats[index] as Seat, seats[index - 1] as Seat)
    setSeats(order)
  }
  const unnamed = seats.some((seat) => !seat.name.trim())
  return (
    <>
      <h1>Quem está jogando?</h1>
      <p className="soft">Na ordem das jogadas. Marque de quem é a vez agora.</p>
      <ul className="rows">
        {players.map((player, index) => (
          <li className={`row seat ${state.turn === player.id ? 'on' : ''}`} key={player.id}>
            <button
              type="button"
              className="pawn"
              aria-label={`Peão de ${player.name}: ${pawnOf(pack, player)?.label}`}
              onClick={() => setChoosing(player.id)}
            >
              <img src={art(pawnOf(pack, player)?.image ?? '')} alt="" />
            </button>
            <input
              value={player.name}
              placeholder="Nome"
              aria-label={`Nome do ${index + 1}º jogador`}
              autoComplete="off"
              autoCapitalize="words"
              maxLength={14}
              onChange={(event) => edit(player.id, { name: event.target.value })}
            />
            <button
              type="button"
              className="turn"
              aria-pressed={state.turn === player.id}
              onClick={() => change((now) => ({ ...now, turn: player.id }))}
            >
              É a vez
            </button>
            {index > 0 && (
              <button type="button" className="icon" aria-label={`Subir ${player.name}`} onClick={() => moveUp(index)}>
                ↑
              </button>
            )}
            {players.length > pack.players.min && (
              <button
                type="button"
                className="icon"
                aria-label={`Tirar ${player.name}`}
                onClick={() => setSeats(seats.filter((seat) => seat.id !== player.id))}
              >
                ×
              </button>
            )}
          </li>
        ))}
        {players.length < pack.players.max && (
          <li>
            <button type="button" className="row add" onClick={add}>
              + Adicionar jogador
            </button>
          </li>
        )}
      </ul>
      <div className="bottom">
        {unnamed && <p className="soft">Falta o nome de alguém.</p>}
        <button type="button" className="main" disabled={unnamed} onClick={next}>
          Continuar
        </button>
      </div>
      {choosing && (
        <Sheet title="Qual é o peão?" onClose={() => setChoosing(undefined)}>
          <div className="pawn-choices">
            {pack.pawns.map((pawn) => (
              <button
                type="button"
                key={pawn.id}
                aria-pressed={seats.find((seat) => seat.id === choosing)?.pawn === pawn.id}
                onClick={() => choosePawn(pawn.id)}
              >
                <img src={art(pawn.image)} alt="" />
                {pawn.label}
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </>
  )
}

/** Goes through the players one at a time, then on to the next step. */
function useEachPlayer(state: GameState, next: () => void) {
  const [id, setId] = useState(state.players[0]?.id ?? '')
  const index = Math.max(
    0,
    state.players.findIndex((player) => player.id === id),
  )
  const player = state.players[index]
  const following = state.players[index + 1]
  return {
    player: player as NonNullable<typeof player>,
    following,
    pick: setId,
    forward: () => (following ? setId(following.id) : next()),
  }
}

const isAsLastTime = (last: GameState | undefined, player: Player, attribute: string) => {
  const before = last?.players.find((other) => other.id === player.id)?.attributes[attribute]
  return before !== undefined && before === player.attributes[attribute]
}

/** Opens at the player's pawn, then stays put while its square is being chosen. */
function PawnBoard({
  openAt,
  ...board
}: {
  pack: GamePack
  state: GameState
  openAt: number
  onPick: (index: number) => void
}) {
  const [start] = useState(openAt)
  return <Board {...board} showPawns start={start} />
}

function Place({ pack, state, last, change, next, step }: StepProps & { step: Step & { type: 'place' } }) {
  const { player, following, pick, forward } = useEachPlayer(state, next)
  const [splitting, setSplitting] = useState<number>()
  const placed = player.attributes[step.attribute]
  const placedAt = pack.board.squares.findIndex((square) => square.spots.some((spot) => spot === placed))
  const put = (spot: string) => {
    change((now) => answer(now, player.id, step.attribute, spot))
    setSplitting(undefined)
  }
  const tap = (index: number) => {
    const spots = pack.board.squares[index]?.spots ?? []
    if (spots.length > 1) setSplitting(index)
    else if (spots[0]) put(spots[0])
  }
  const options = pack.playerAttributes.flatMap((a) =>
    a.id === step.attribute && a.type === 'choice' ? a.options : [],
  )
  return (
    <>
      <header>
        <h1>
          {player.name}: {step.ask}
        </h1>
        <p className="soft" role="status">
          {options.find((option) => option.id === placed)?.label ?? 'Deslize até a casa e toque nela.'}
          {isAsLastTime(last, player, step.attribute) && ', como na última pausa'}
        </p>
      </header>
      <PawnBoard key={player.id} pack={pack} state={state} openAt={Math.max(placedAt, 0)} onPick={tap} />
      <PlayerTabs pack={pack} players={state.players} current={player.id} onPick={pick} />
      <div className="bottom">
        <button type="button" className="main" onClick={forward}>
          {following ? `Próximo: ${following.name}` : step.done}
        </button>
      </div>
      {splitting !== undefined && (
        <Sheet title={pack.board.squares[splitting]?.label ?? ''} onClose={() => setSplitting(undefined)}>
          {pack.board.squares[splitting]?.spots.map((spot) => (
            <button type="button" className="second" key={spot} onClick={() => put(spot)}>
              {options.find((option) => option.id === spot)?.label}
            </button>
          ))}
        </Sheet>
      )}
    </>
  )
}

function Items({ pack, state, change, next, step }: StepProps & { step: Step & { type: 'items' } }) {
  const [id, setId] = useState(state.players[0]?.id ?? '')
  const [open, setOpen] = useState<Item>()
  const [lit, setLit] = useState<string>()
  const player = state.players.find((other) => other.id === id) ?? state.players[0]
  if (!player) return null

  const tap = (item: Item | undefined) => {
    if (!item) return
    if (state.items[item.id]?.owner === player.id) return setOpen(item)
    change((now) => giveItem(now, item.id, player.id))
    const others = pack.items.filter((other) => other.group === item.group && other.id !== item.id)
    const complete = item.group && others.every((other) => state.items[other.id]?.owner === player.id)
    setLit(complete ? item.group : undefined)
  }
  const onBoard = new Set(pack.board.squares.map((square) => square.item))
  const loose = pack.items.filter((item) => !onBoard.has(item.id))
  return (
    <>
      <header>
        <h1>O que é de {player.name}?</h1>
        <p className="soft" role="status">
          {holdings(pack, state, player.id).join(', ') || 'Toque para marcar'}
        </p>
      </header>
      <Board
        pack={pack}
        state={state}
        showItems
        start={3}
        litGroup={lit}
        onPick={(index) => tap(pack.items.find((item) => item.id === pack.board.squares[index]?.item))}
      />
      <PlayerTabs pack={pack} players={state.players} current={player.id} onPick={setId} />
      <div className="loose">
        {loose.map((item) => {
          const owner = state.players.find((other) => other.id === state.items[item.id]?.owner)
          return (
            <button
              type="button"
              key={item.id}
              aria-label={[item.label, owner?.name].filter(Boolean).join(', ')}
              onClick={() => tap(item)}
            >
              <img src={art(item.image ?? '')} alt="" />
              <span>{owner ? owner.name : 'No monte'}</span>
            </button>
          )
        })}
      </div>
      <div className="bottom">
        <button type="button" className="main" onClick={next}>
          {step.done}
        </button>
      </div>
      {open && state.items[open.id] && (
        <ItemSheet {...{ pack, state, change, item: open, owner: player.name }} onClose={() => setOpen(undefined)} />
      )}
    </>
  )
}

function ItemSheet(props: Omit<StepProps, 'next' | 'last'> & { item: Item; owner: string; onClose: () => void }) {
  const { pack, state, change, item, owner, onClose } = props
  const set = (attribute: string, value: string | boolean) => change((now) => setItem(now, item.id, attribute, value))
  return (
    <Sheet title={item.label} onClose={onClose}>
      {attributesOf(pack, item).map((attribute) => {
        const value = readValue(attribute, state.items[item.id])
        if (attribute.type === 'yesNo') {
          return (
            <button
              type="button"
              key={attribute.id}
              className="switch"
              aria-pressed={value === true}
              onClick={() => set(attribute.id, !value)}
            >
              {attribute.label}
            </button>
          )
        }
        if (attribute.type !== 'choice') return null
        if (!isOffered(pack, state, item, attribute)) {
          return (
            <p className="soft" key={attribute.id}>
              {attribute.label}: {attribute.rule}.
            </p>
          )
        }
        const at = attribute.options.findIndex((option) => option.id === value)
        const move = (by: number) => {
          const option = attribute.options[at + by]
          if (option) set(attribute.id, option.id)
        }
        return (
          <div className="stepper" key={attribute.id}>
            <b role="status">{attribute.options[at]?.label}</b>
            <button type="button" aria-label="Menos" disabled={at === 0} onClick={() => move(-1)}>
              −
            </button>
            <button
              type="button"
              aria-label="Mais"
              disabled={at === attribute.options.length - 1}
              onClick={() => move(1)}
            >
              +
            </button>
          </div>
        )
      })}
      <button
        type="button"
        className="second"
        onClick={() => {
          change((now) => releaseItem(now, item.id))
          onClose()
        }}
      >
        Não é de {owner}
      </button>
      <button type="button" className="main" onClick={onClose}>
        Pronto
      </button>
    </Sheet>
  )
}

function Count({ pack, state, last, change, next, step }: StepProps & { step: Step & { type: 'count' } }) {
  const { player, following, pick, forward } = useEachPlayer(state, next)
  const [tapped, setTapped] = useState<Record<string, number[]>>({})
  const [typing, setTyping] = useState(false)
  const attribute = pack.playerAttributes.find((other) => other.id === step.attribute) as NumberAttribute
  const total = Number(readValue(attribute, player))
  const mine = tapped[player.id] ?? []
  const set = (amount: number, notes: number[]) => {
    change((now) => answer(now, player.id, attribute.id, amount))
    setTapped({ ...tapped, [player.id]: notes })
  }
  return (
    <>
      <PlayerTabs pack={pack} players={state.players} current={player.id} onPick={pick} />
      <h1>
        {player.name}: {step.ask}
      </h1>
      <output className="total">{money(total)}</output>
      {last && (
        <div className="since">
          {isAsLastTime(last, player, attribute.id) && <span className="soft">Como na última pausa.</span>}
          <button type="button" className="link" disabled={!total} onClick={() => set(0, [])}>
            Contar do zero
          </button>
        </div>
      )}
      <div className="notes">
        {attribute.bills.map(({ value, image }) => {
          const count = mine.filter((note) => note === value).length
          return (
            <button
              type="button"
              key={value}
              aria-label={`Nota de ${value}`}
              onClick={() => set(total + value, [...mine, value])}
            >
              <img src={art(image)} alt="" />
              {count > 0 && <b key={count}>{count}×</b>}
            </button>
          )
        })}
      </div>
      <div className="split">
        <button
          type="button"
          className="link"
          disabled={!mine.length}
          onClick={() => set(total - (mine.at(-1) ?? 0), mine.slice(0, -1))}
        >
          Desfazer
        </button>
        <button type="button" className="link" onClick={() => setTyping(true)}>
          Digitar o total
        </button>
      </div>
      <div className="bottom">
        <button type="button" className="main" onClick={forward}>
          {following ? `Próximo: ${following.name}` : step.done}
        </button>
      </div>
      {typing && (
        <Sheet title={`Total de ${player.name}`} onClose={() => setTyping(false)}>
          <form
            className="rows"
            onSubmit={(event) => {
              event.preventDefault()
              const typed = String(new FormData(event.currentTarget).get('total')).replace(/\D/g, '')
              if (typed) set(Number(typed), [])
              setTyping(false)
            }}
          >
            <input name="total" inputMode="numeric" aria-label="Total" maxLength={7} defaultValue={total || ''} />
            <button type="submit" className="main">
              Pronto
            </button>
          </form>
        </Sheet>
      )}
    </>
  )
}

function inPortuguese(pack: GamePack, state: GameState, warning: Warning): string {
  if (warning.kind === 'overSupply') {
    const supply = pack.supplies.find((other) => other.id === warning.supply)
    return `São ${warning.used} ${supply?.many}, mas a caixa tem ${supply?.count}.`
  }
  if (warning.kind === 'groupRule') {
    const item = pack.items.find((other) => other.id === warning.item)
    const broken = item && attributesOf(pack, item).find((attribute) => attribute.rule)
    return `${item?.label}: ${broken?.label.toLowerCase()} ${broken?.rule}.`
  }
  const attribute = pack.playerAttributes.find((other) => other.id === warning.attribute)
  const nameOf = (id: string) => state.players.find((player) => player.id === id)?.name ?? ''
  if (warning.kind === 'unchanged')
    return `${attribute?.label} igual à última pausa: ${list(warning.players.map(nameOf))}.`
  return `${nameOf(warning.player)}: falta marcar ${attribute?.label.toLowerCase()}.`
}

function LastLook({ pack, state, last, change, next }: StepProps) {
  const [asking, setAsking] = useState(false)
  const doubts = warnings(pack, state, last)
  const counted = pack.playerAttributes.filter((attribute) => attribute.type === 'number')
  return (
    <>
      <h1>Tudo na caixa?</h1>
      <ul className="rows">
        {state.players.map((player) => (
          <li className={`row ${player.id === state.turn ? 'on' : ''}`} key={player.id}>
            <img src={art(pawnOf(pack, player)?.image ?? '')} alt="" />
            <b>{player.name}</b>
            <span>
              {counted.map((attribute) => money(Number(readValue(attribute, player)))).join(' · ')}
              <small>{holdings(pack, state, player.id).join(', ') || 'Mais nada'}</small>
            </span>
          </li>
        ))}
      </ul>
      <label className="note">
        Algum lembrete para a volta?
        <textarea
          rows={2}
          maxLength={300}
          value={state.note}
          placeholder="Ex.: Ana deve 50 para Bruno"
          onChange={(event) => change((now) => ({ ...now, note: event.target.value }))}
        />
      </label>
      <p className="soft">{pack.reminder}</p>
      <div className="bottom">
        <button type="button" className="main" onClick={() => (doubts.length ? setAsking(true) : next())}>
          Fechar a caixa
        </button>
      </div>
      {asking && (
        <Sheet title="Quer dar mais uma olhada?" onClose={() => setAsking(false)}>
          <ul className="doubts">
            {doubts.map((doubt) => (
              <li key={JSON.stringify(doubt)}>{inPortuguese(pack, state, doubt)}</li>
            ))}
          </ul>
          <p className="soft">Para corrigir, toque na parte da caixa lá em cima.</p>
          <button type="button" className="main" onClick={() => setAsking(false)}>
            Conferir
          </button>
          <button type="button" className="link" onClick={next}>
            Está certo assim
          </button>
        </Sheet>
      )}
    </>
  )
}
