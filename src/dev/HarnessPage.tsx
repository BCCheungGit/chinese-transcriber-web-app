/**
 * Dev-only harness (served at /harness by `npm run dev`) for exercising the
 * full pipeline — preprocess → OCR → pinyin — on real images without the
 * production UI. Stripped from production builds (see main.tsx).
 */
import { useState, type ChangeEvent } from 'react'
import ChordsToggle from '../components/ChordsToggle'
import ScriptSelector from '../components/ScriptSelector'
import { useStoredChords } from '../hooks/useStoredChords'
import { useStoredScript } from '../hooks/useStoredScript'
import { useTranscription } from '../hooks/useTranscription'
import type { ScriptLang } from '../lib/types'

export default function HarnessPage() {
  const [script, setScript] = useStoredScript()
  const [chords, setChords] = useStoredChords()
  const { state, statusLabel, transcribe, cancel } = useTranscription()
  const [fileName, setFileName] = useState<string | null>(null)

  const lang: ScriptLang = script === 'simplified' ? 'chi_sim' : 'chi_tra'

  const onPickFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    void transcribe(file, lang, undefined, chords)
    // Reset so re-picking the same file fires change again.
    event.target.value = ''
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <h1 className="text-lg font-semibold tracking-tight">
        Dev harness <span className="text-sm font-normal text-slate-500">/harness</span>
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Full pipeline on real images — dev only, not in production builds.
      </p>

      <div className="mt-6">
        <ScriptSelector value={script} onChange={setScript} />
        <div className="mt-3">
          <ChordsToggle value={chords} onChange={setChords} />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <label className="cursor-pointer rounded-full bg-brand px-5 py-2 text-sm font-medium text-white shadow-sm">
          📷 拍照
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={onPickFile}
          />
        </label>
        <label className="cursor-pointer rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 shadow-sm">
          上传图片
          <input type="file" accept="image/*" className="hidden" onChange={onPickFile} />
        </label>
      </div>

      {fileName && <p className="mt-3 text-xs text-slate-500">Selected: {fileName}</p>}

      {state.status === 'loading' && (
        <div className="mt-6">
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>{statusLabel}</span>
            <span>{state.percent}%</span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-valuenow={state.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-brand transition-all"
              style={{ width: `${state.percent}%` }}
            />
          </div>
          <button
            type="button"
            onClick={cancel}
            className="mt-3 text-sm text-slate-500 underline hover:text-slate-700"
          >
            Cancel
          </button>
        </div>
      )}

      {state.status === 'error' && (
        <p className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {state.error}
        </p>
      )}

      {state.status === 'ready' && state.result && (
        <div className="mt-6 space-y-3">
          {state.result.lines.map((line, index) => (
            <div key={index} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-lg leading-relaxed">{line.text}</p>
              <p className="mt-1 text-sm text-brand">{line.pinyin}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}