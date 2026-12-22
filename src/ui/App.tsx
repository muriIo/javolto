import type { openStore } from '../storage/store.ts'
import { History } from './History.tsx'
import { Home } from './Home.tsx'
import { Install, needsInstall } from './Install.tsx'
import { PauseGame } from './Pause.tsx'
import { Paused, ResumeGame } from './Resume.tsx'
import { useRoute } from './route.ts'

export type Store = Awaited<ReturnType<typeof openStore>>

export function App({ store }: { store: Store }) {
  const [screen, id = '', step = '0'] = useRoute()
  if (needsInstall()) return <Install />
  if (screen === 'pausar') return <PauseGame key={id} store={store} gameId={id} step={Number(step)} />
  if (screen === 'pausado') return <Paused key={id} store={store} pauseId={id} />
  if (screen === 'voltar') return <ResumeGame key={id} store={store} pauseId={id} step={Number(step)} />
  if (screen === 'pausas') return <History key={id} store={store} gameId={id} />
  return <Home store={store} />
}
