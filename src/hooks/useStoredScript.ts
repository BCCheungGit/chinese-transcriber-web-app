import { useCallback, useState } from 'react'

export type Script = 'simplified' | 'traditional'

const STORAGE_KEY = 'transcriber.script'

function readStoredScript(): Script {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'traditional' ? 'traditional' : 'simplified'
  } catch {
    return 'simplified'
  }
}

/** Script preference state, persisted to localStorage. Defaults to 简体. */
export function useStoredScript(): [Script, (script: Script) => void] {
  const [script, setScript] = useState<Script>(readStoredScript)

  const update = useCallback((next: Script) => {
    setScript(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Storage unavailable (private mode) — in-memory state still works.
    }
  }, [])

  return [script, update]
}