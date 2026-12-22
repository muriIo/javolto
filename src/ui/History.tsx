import { useCallback, useState } from 'react'
import type { Store } from './App.tsx'
import { Problem, Sheet } from './bits.tsx'
import { go, goInstead } from './route.ts'
import { LOAD_FAILED, useLoaded } from './useLoaded.ts'
import { onDay } from './when.ts'

export function History({ store, gameId }: { store: Store; gameId: string }) {
  const { loaded, failed } = useLoaded(useCallback(() => store.history(gameId), [store, gameId]))
  const [removing, setRemoving] = useState(false)
  if (failed) return <Problem>{LOAD_FAILED}</Problem>
  if (!loaded) return null
  return (
    <main className="screen">
      <h1>Pausas desta partida</h1>
      <p>Toque numa pausa para montar a mesa como estava naquele dia.</p>
      <ul className="rows">
        {loaded.value.map((pause) => (
          <li key={pause.id}>
            <button type="button" className="row" onClick={() => go('voltar', pause.id, 0)}>
              <b>{onDay(pause.savedAt)}</b>
              <span>{new Date(pause.savedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="bottom">
        <button type="button" className="main" onClick={() => go()}>
          Voltar
        </button>
        <button type="button" className="link" onClick={() => setRemoving(true)}>
          A partida acabou: apagar tudo
        </button>
      </div>
      {removing && (
        <Sheet title="Apagar esta partida?" onClose={() => setRemoving(false)}>
          <p>Todas as pausas dela somem deste celular. Não dá para desfazer.</p>
          <button type="button" className="main" onClick={() => setRemoving(false)}>
            Manter
          </button>
          <button type="button" className="danger" onClick={() => store.removeGame(gameId).then(() => goInstead())}>
            Apagar a partida
          </button>
        </Sheet>
      )}
    </main>
  )
}
