import { useRef, useState } from 'react'
import { BackupError, type BackupProblem } from '../storage/store.ts'
import type { Store } from './App.tsx'

const problems: Record<BackupProblem, string> = {
  notABackup: 'Este arquivo não é uma cópia do Já Volto. Nada mudou.',
  newerVersion: 'Esta cópia é de uma versão mais nova do app. Abra o app com internet para atualizar e tente de novo.',
  damaged: 'Esta cópia está incompleta ou com defeito. Nada mudou.',
}

/** Shares the backup file, or downloads it where sharing files isn't possible. */
export async function saveCopy(store: Store) {
  const today = new Date().toLocaleDateString('sv-SE')
  const file = new File([await store.exportAll()], `ja-volto-${today}.json`, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (reason) {
      if ((reason as Error).name === 'AbortError') return
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

export function Backup({ store, hasSaves, onRestored }: { store: Store; hasSaves: boolean; onRestored: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')

  const open = async (file: File | undefined) => {
    if (!file) return
    try {
      const { added, alreadyHere } = await store.restore(await file.text())
      const count = added === 1 ? '1 pausa recuperada.' : `${added} pausas recuperadas.`
      setMessage(added ? count : alreadyHere ? 'Tudo desta cópia já estava aqui.' : 'Esta cópia está vazia.')
      onRestored()
    } catch (reason) {
      setMessage(reason instanceof BackupError ? problems[reason.problem] : 'Não consegui abrir a cópia. Nada mudou.')
    }
  }
  return (
    <div className="backup">
      {hasSaves && (
        <button
          type="button"
          className="link"
          onClick={() => saveCopy(store).catch(() => setMessage('Não consegui guardar a cópia.'))}
        >
          Guardar uma cópia
        </button>
      )}
      <button type="button" className="link" onClick={() => input.current?.click()}>
        Abrir uma cópia
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Arquivo da cópia"
        hidden
        onChange={(event) => {
          open(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <p role="status">{message}</p>
    </div>
  )
}
