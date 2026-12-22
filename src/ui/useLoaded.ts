import { useCallback, useEffect, useState } from 'react'

/** Something read from the phone: not there yet, failed, or the value. Pass a stable `load`. */
export function useLoaded<T>(load: () => Promise<T>) {
  const [value, setValue] = useState<{ value: T }>()
  const [failed, setFailed] = useState(false)
  const reload = useCallback(
    () =>
      load().then(
        (loaded) => setValue({ value: loaded }),
        () => setFailed(true),
      ),
    [load],
  )
  useEffect(() => {
    reload()
  }, [reload])
  return { loaded: value, failed, reload }
}

export const LOAD_FAILED = 'Não consegui ler o que está guardado neste celular. Feche o app e abra de novo.'
