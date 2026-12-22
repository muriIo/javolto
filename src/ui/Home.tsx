import { useCallback, useState } from 'react'
import { type GameState, isStepDone, newGame } from '../engine/game.ts'
import type { GamePack } from '../engine/pack.ts'
import { findGame, games } from '../games/index.ts'
import type { Draft, Pause } from '../storage/store.ts'
import type { Store } from './App.tsx'
import { Backup } from './Backup.tsx'
import { Problem, Sheet, Sign, Tray } from './bits.tsx'
import { newId } from './newId.ts'
import { go } from './route.ts'
import { LOAD_FAILED, useLoaded } from './useLoaded.ts'
import { howLongAgo, list } from './when.ts'

const nameOf = (state: GameState, id: string) => state.players.find((player) => player.id === id)?.name

/** The box as it is halfway through a pause. */
export const trayFor = (pack: GamePack, draft: Draft, last?: GameState) =>
  pack.steps.flatMap((step, index) => {
    const full = isStepDone(pack, draft.state, index, draft.confirmed ?? [], last)
    return step.clears.map(({ label }) => ({ label, full, step: index + 1 }))
  })

export function Home({ store }: { store: Store }) {
  const load = useCallback(async () => ({ paused: await store.games(), drafts: await store.drafts() }), [store])
  const { loaded, failed, reload } = useLoaded(load)
  const [error, setError] = useState('')
  const [dropping, setDropping] = useState<Draft>()

  if (failed) return <Problem>{LOAD_FAILED}</Problem>
  if (!loaded) return null
  const { paused, drafts } = loaded.value

  const start = async (pack: GamePack, gameId: string, state: GameState) => {
    try {
      // Asks the phone not to clear our data when it runs out of space.
      await navigator.storage?.persist?.()
      await store.saveDraft({ id: newId(), gameId, pack: pack.id, step: 0, state })
      go('pausar', gameId, 0)
    } catch {
      setError('Não consegui guardar neste celular. Veja se há espaço livre e tente de novo.')
    }
  }
  const startNew = () => {
    const pack = games[0] as GamePack
    const last = paused.find((pause) => pause.pack === pack.id)?.state.players ?? []
    const seats = last.map(({ name, pawn }) => ({ id: newId(), name, pawn }))
    const blank = pack.pawns.slice(0, pack.players.min).map((pawn) => ({ id: newId(), name: '', pawn: pawn.id }))
    return start(pack, newId(), newGame(seats.length ? seats : blank))
  }

  return (
    <main className="screen">
      <h1>{paused.length || drafts.length ? 'Partidas' : 'Nenhuma partida pausada'}</h1>
      {error && <Problem>{error}</Problem>}
      {!paused.length && !drafts.length && (
        <>
          <p>Quando precisar parar um jogo, a gente guarda tudo junto com a caixa.</p>
          <Sign text="JÁ VOLTO" colour="#d92d20" />
        </>
      )}
      {drafts.map((draft) => {
        const pack = findGame(draft.pack)
        const last = paused.find((pause) => pause.gameId === draft.gameId)?.state
        return (
          pack && (
            <section className="card halfway" key={draft.gameId}>
              <h2>Você parou no meio</h2>
              <Tray parts={trayFor(pack, draft, last)} />
              <button type="button" className="main" onClick={() => go('pausar', draft.gameId, draft.step)}>
                Terminar de guardar
              </button>
              <button type="button" className="link" onClick={() => setDropping(draft)}>
                Desistir desta pausa
              </button>
            </section>
          )
        )
      })}
      {paused.map((pause: Pause) => {
        const pack = findGame(pause.pack)
        return (
          pack && (
            <section className="card" key={pause.gameId}>
              <h2>{pack.name}</h2>
              <p>{list(pause.state.players.map((player) => player.name))}</p>
              <p className="small">
                Pausada {howLongAgo(pause.savedAt)}. É a vez de {nameOf(pause.state, pause.state.turn)}.
              </p>
              <button type="button" className="main" onClick={() => go('voltar', pause.id, 0)}>
                Continuar a partida
              </button>
              {!drafts.some((draft) => draft.gameId === pause.gameId) && (
                <button type="button" className="second" onClick={() => start(pack, pause.gameId, pause.state)}>
                  Pausar de novo
                </button>
              )}
              <button type="button" className="link" onClick={() => go('pausas', pause.gameId)}>
                Pausas anteriores
              </button>
            </section>
          )
        )
      })}
      <div className="bottom">
        <button type="button" className={paused.length || drafts.length ? 'second' : 'main'} onClick={startNew}>
          {paused.length || drafts.length ? 'Pausar outra partida' : 'Pausar uma partida'}
        </button>
        <Backup store={store} hasSaves={paused.length > 0} onRestored={reload} />
      </div>
      {dropping && (
        <Sheet title="Desistir desta pausa?" onClose={() => setDropping(undefined)}>
          <p>O que você já marcou nela será apagado. As pausas já guardadas continuam aqui.</p>
          <button type="button" className="main" onClick={() => setDropping(undefined)}>
            Continuar com ela
          </button>
          <button
            type="button"
            className="danger"
            onClick={() =>
              store
                .discardDraft(dropping.gameId)
                .then(reload)
                .then(() => setDropping(undefined))
            }
          >
            Apagar esta pausa
          </button>
        </Sheet>
      )}
    </main>
  )
}
