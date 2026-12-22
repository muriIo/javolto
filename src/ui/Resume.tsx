import { useCallback, useState } from 'react'
import { itemsOf, notesFor, readValue } from '../engine/game.ts'
import type { GamePack } from '../engine/pack.ts'
import { findGame } from '../games/index.ts'
import type { Pause } from '../storage/store.ts'
import type { Store } from './App.tsx'
import { art } from './art.ts'
import { saveCopy } from './Backup.tsx'
import { Board, BoardSquare, marksOf } from './Board.tsx'
import { money, PlayerTabs, Problem, Sign, Tray } from './bits.tsx'
import { go, goInstead } from './route.ts'
import { LOAD_FAILED, useLoaded } from './useLoaded.ts'
import { howLongAgo, onDay } from './when.ts'

function usePause(store: Store, pauseId: string) {
  const { loaded, failed } = useLoaded(useCallback(() => store.pause(pauseId), [store, pauseId]))
  const pause = loaded?.value
  const pack = findGame(pause?.pack)
  if (loaded && !pause) goInstead()
  return { pause, pack, failed }
}

const turnOf = (pause: Pause) => pause.state.players.find((player) => player.id === pause.state.turn)?.name

/** The sign that ends a pause. */
export function Paused({ store, pauseId }: { store: Store; pauseId: string }) {
  const { pause, pack, failed } = usePause(store, pauseId)
  const [message, setMessage] = useState('')
  if (failed) return <Problem>{LOAD_FAILED}</Problem>
  if (!pause || !pack) return null
  return (
    <main className="screen shop">
      <Sign text="JÁ VOLTO" colour="#d92d20" />
      <h1>{pack.name} pausado</h1>
      <p>
        {onDay(pause.savedAt)}
        <br />
        Na volta, é a vez de {turnOf(pause)}.
      </p>
      <p role="status">{message}</p>
      <div className="bottom">
        <button type="button" className="main" onClick={() => goInstead()}>
          Pronto
        </button>
        <button
          type="button"
          className="link"
          onClick={() => saveCopy(store).catch(() => setMessage('Não consegui guardar a cópia.'))}
        >
          Guardar uma cópia
        </button>
      </div>
    </main>
  )
}

/** The box emptying: what goes on the board leaves first, then what each player collects. */
const emptying = (pack: GamePack, step: number) =>
  pack.steps
    .flatMap((done) => done.clears)
    .map(({ label, goesTo }) => ({ label, full: step < 2 || (step === 2 && goesTo === 'player') }))

export function ResumeGame({ store, pauseId, step }: { store: Store; pauseId: string; step: number }) {
  const { pause, pack, failed } = usePause(store, pauseId)
  if (failed) return <Problem>{LOAD_FAILED}</Problem>
  if (!pause || !pack) return null
  const open = (to: number) => {
    go('voltar', pauseId, to)
    window.scrollTo(0, 0)
  }
  const next = () => open(step + 1)
  const back = () => (step > 0 ? open(step - 1) : goInstead())
  const note = pause.state.note && <p className="reminder">{pause.state.note}</p>

  if (step === 0) {
    return (
      <main className="screen">
        <Tray parts={emptying(pack, step)} onBack={back} />
        <h1>Abra a caixa</h1>
        <p>
          Pausada {howLongAgo(pause.savedAt)}, na vez de {turnOf(pause)}.
        </p>
        {note}
        <Sign text="JÁ VOLTO" colour="#d92d20" />
        <p className="soft">Separe o tabuleiro e tudo que está na caixa.</p>
        <div className="bottom">
          <button type="button" className="main" onClick={next}>
            Montar a mesa
          </button>
        </div>
      </main>
    )
  }
  if (step === 1) {
    const place = pack.steps.find((other) => other.type === 'place')?.attribute ?? ''
    const start = pack.board.squares.findIndex((square) =>
      square.spots.includes(String(pause.state.players[0]?.attributes[place])),
    )
    return (
      <main className="screen">
        <Tray parts={emptying(pack, step)} onBack={back} />
        <h1>Monte o tabuleiro</h1>
        <Board pack={pack} state={pause.state} showItems showPawns start={Math.max(start, 0)} />
        <p className="soft">Deslize pela borda e coloque peões e construções onde estavam.</p>
        <div className="bottom">
          <button type="button" className="main" onClick={next}>
            Está montado
          </button>
        </div>
      </main>
    )
  }
  if (step === 2) return <Collect {...{ pack, pause, next, back }} />

  const { players, turn } = pause.state
  const from = players.findIndex((player) => player.id === turn)
  const after = [...players.slice(from + 1), ...players.slice(0, from)].map((player) => player.name)
  return (
    <main className="screen shop">
      <Tray parts={[]} onBack={back} />
      <Sign text="VOLTAMOS" colour="#161618" />
      <h1>É a vez de {turnOf(pause)}</h1>
      <p>Depois: {after.join(', ')}.</p>
      {note}
      <div className="bottom">
        <button type="button" className="main" onClick={() => goInstead()}>
          Começar
        </button>
        <button type="button" className="link" onClick={() => go('voltar', pauseId, 1)}>
          Conferir a mesa
        </button>
      </div>
    </main>
  )
}

function Collect({ pack, pause, next, back }: { pack: GamePack; pause: Pause; next: () => void; back: () => void }) {
  const { state } = pause
  const [ready, setReady] = useState<string[]>([])
  const [id, setId] = useState(state.players[0]?.id ?? '')
  const player = state.players.find((other) => other.id === id)
  if (!player) return null
  const waiting = state.players.filter((other) => other.id !== id && !ready.includes(other.id))
  const items = itemsOf(pack, state, id)
  const confirm = () => {
    setReady([...ready, id])
    if (waiting[0]) setId(waiting[0].id)
    else next()
  }
  const stamped = items.some((item) => marksOf(pack, state, item).stamp)
  return (
    <main className="screen">
      <Tray parts={emptying(pack, 2)} onBack={back} />
      <PlayerTabs pack={pack} players={state.players} current={id} onPick={setId} />
      {pack.playerAttributes.map((attribute) => {
        if (attribute.type !== 'number') return null
        const total = Number(readValue(attribute, player))
        return (
          <section key={attribute.id}>
            <h1>
              {player.name}, pegue {money(total)}
            </h1>
            <div className="notes">
              {notesFor(total, attribute.bills).map(({ bill, count }) => (
                <div key={bill.value} role="img" aria-label={`${count} de ${bill.value}`}>
                  <img src={art(bill.image)} alt="" />
                  <b>{count}×</b>
                </div>
              ))}
            </div>
          </section>
        )
      })}
      {items.length > 0 && <h2>E também</h2>}
      <div className="deeds">
        {items.map((item) => {
          const index = pack.board.squares.findIndex((square) => square.item === item.id)
          return index < 0 ? (
            <img key={item.id} src={art(item.image ?? '')} alt={item.label} />
          ) : (
            <BoardSquare key={item.id} {...{ pack, state, index }} showItems showPawns={false} />
          )
        })}
      </div>
      {stamped && <p className="soft">Com o carimbo: deixe virado para baixo.</p>}
      <div className="bottom">
        <button type="button" className="main" onClick={confirm}>
          {waiting[0] ? `Peguei tudo. Agora: ${waiting[0].name}` : 'Todo mundo pegou tudo'}
        </button>
      </div>
    </main>
  )
}
