import { useCallback, useState } from 'react'

const STORAGE_KEY = 'transcriber.chords'

/** Read the persisted chords/English preference. Defaults to on; '0' turns it off. */
function readStoredChords(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== '0'
  } catch {
    return true
  }
}

/** Whether to also load the English model for chords/Latin text, persisted to localStorage. */
export function useStoredChords(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(readStoredChords)

  const update = useCallback((next: boolean) => {
    setEnabled(next)
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
    } catch {
      // Storage unavailable (private mode) — in-memory state still works.
    }
  }, [])

  return [enabled, update]
}