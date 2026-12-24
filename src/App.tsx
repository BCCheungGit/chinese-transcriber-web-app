import { useState } from 'react'
import CaptureZone from './components/CaptureZone'
import ChordsToggle from './components/ChordsToggle'
import ImagePreview from './components/ImagePreview'
import ResultView from './components/ResultView'
import ScriptSelector from './components/ScriptSelector'
import { useStoredChords } from './hooks/useStoredChords'
import { useStoredScript, type Script } from './hooks/useStoredScript'
import { useTranscription } from './hooks/useTranscription'
import { nextRotation, type Rotation } from './lib/preprocess'
import type { ScriptLang } from './lib/types'

const LANG_BY_SCRIPT: Record<Script, ScriptLang> = {
  simplified: 'chi_sim',
  traditional: 'chi_tra',
}

function App() {
  const [script, setScript] = useStoredScript()
  const [chords, setChords] = useStoredChords()
  const [file, setFile] = useState<File | null>(null)
  const [rotation, setRotation] = useState<Rotation>(0)
  const { state, statusLabel, transcribe, cancel } = useTranscription()

  const handlePick = (picked: File) => {
    // Drop any previous result/error so the preview starts from a clean slate.
    cancel()
    setFile(picked)
    setRotation(0)
  }

  const startOver = () => {
    cancel()
    setFile(null)
    setRotation(0)
  }

  return (
    <div className="flex min-h-svh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-md px-4 py-4">
          <h1 className="text-lg font-semibold tracking-tight">
            Chinese Paper <span className="text-brand">→</span> Pinyin
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">拍照 → 文字 → 拼音</p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
        <ScriptSelector value={script} onChange={setScript} />
        <div className="mt-3">
          <ChordsToggle value={chords} onChange={setChords} />
        </div>

        {state.status === 'ready' && state.result ? (
          <ResultView result={state.result} onScanAgain={startOver} />
        ) : file ? (
          <>
            <ImagePreview
              file={file}
              rotation={rotation}
              onRotate={() => setRotation(nextRotation(rotation))}
              onReplace={handlePick}
            />

            {state.status === 'loading' ? (
              <div role="status" aria-live="polite" className="mt-4">
                <p className="text-sm font-medium text-slate-700">
                  {statusLabel ?? 'Working…'} <span className="text-slate-400">{state.percent}%</span>
                </p>
                <div
                  className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"
                  role="progressbar"
                  aria-valuenow={state.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-brand transition-all duration-300"
                    style={{ width: `${state.percent}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={cancel}
                  className="mt-3 text-sm font-medium text-slate-500 underline underline-offset-2 hover:text-slate-700"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => transcribe(file, LANG_BY_SCRIPT[script], rotation, chords)}
                  className="w-full rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700"
                >
                  Transcribe 识别
                </button>
              </div>
            )}

            {state.status === 'error' && state.error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <p role="alert" className="text-sm font-medium text-red-700">
                  {state.error}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => transcribe(file, LANG_BY_SCRIPT[script], rotation, chords)}
                    className="rounded-full bg-white px-4 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 transition-colors hover:bg-slate-50"
                  >
                    Try again
                  </button>
                  <button
                    type="button"
                    onClick={startOver}
                    className="rounded-full bg-white px-4 py-1.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 transition-colors hover:bg-slate-50"
                  >
                    Scan again
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <CaptureZone onPick={handlePick} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto w-full max-w-md px-4 py-3 text-center text-xs text-slate-400">
          Printed text only · Built with BenGPT (35B)
        </div>
      </footer>
    </div>
  )
}

export default App