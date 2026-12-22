import { useSyncExternalStore } from 'react'

const read = () => window.location.hash.replace(/^#\/?/, '')
const listen = (changed: () => void) => {
  window.addEventListener('hashchange', changed)
  return () => window.removeEventListener('hashchange', changed)
}

/** The current screen, kept in the address so the phone's back gesture works. */
export const useRoute = () => useSyncExternalStore(listen, read).split('/')

export const go = (...parts: (string | number)[]) => {
  window.location.hash = `/${parts.join('/')}`
}
/** Goes to a screen without leaving the current one behind the back gesture. */
export const goInstead = (...parts: (string | number)[]) => window.location.replace(`#/${parts.join('/')}`)
