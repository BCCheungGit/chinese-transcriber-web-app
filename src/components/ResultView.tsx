import { useState } from 'react'
import { formatTranscript, type TranscriptionResult } from '../lib/pipeline'

interface ResultViewProps {
  result: TranscriptionResult
  /** Reset back to the capture screen ("Scan again"). */
  onScanAgain: () => void
}

type CopyState = 'idle' | 'copied' | 'failed'

const COPY_RESET_MS = 2000

/** Renders the transcription: hanzi with pinyin (tone marks) per line. */
export default function ResultView({ result, onScanAgain }: ResultViewProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatTranscript(result))
      setCopyState('copied')
      setTimeout(() => setCopyState('idle'), COPY_RESET_MS)
    } catch {
      setCopyState('failed')
    }
  }

  const handleDownload = () => {
    const blob = new Blob([formatTranscript(result)], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'transcription.txt'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section aria-label="Transcription result" className="mt-6">
      <ul className="flex flex-col gap-2">
        {result.lines.map((line, index) => (
          <li key={index} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <p className="text-lg leading-relaxed text-slate-900">{line.text}</p>
            {line.pinyin && (
              <p lang="zh-Latn" className="mt-1 text-sm text-brand">
                {line.pinyin}
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700"
        >
          {copyState === 'copied' ? '✓ Copied' : 'Copy'}
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
        >
          Download .txt
        </button>
        <button
          type="button"
          onClick={onScanAgain}
          className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
        >
          Scan again
        </button>
      </div>

      {copyState === 'failed' && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          Copy failed — you can select the text manually instead.
        </p>
      )}
    </section>
  )
}