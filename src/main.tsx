import '@fontsource/barlow/400.css'
import '@fontsource/barlow/500.css'
import '@fontsource/barlow/600.css'
import '@fontsource/barlow-condensed/700.css'
import './ui/style.css'
import { registerSW } from 'virtual:pwa-register'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { openStore } from './storage/store.ts'
import { App } from './ui/App.tsx'
import { Problem } from './ui/bits.tsx'

registerSW({ immediate: true })

const root = createRoot(document.getElementById('app') as HTMLElement)
openStore('javolto').then(
  (store) =>
    root.render(
      <StrictMode>
        <App store={store} />
      </StrictMode>,
    ),
  () =>
    root.render(<Problem>Não consegui abrir as partidas guardadas neste celular. Feche o app e abra de novo.</Problem>),
)
