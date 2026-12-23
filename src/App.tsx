import ScriptSelector from './components/ScriptSelector'
import { useStoredScript } from './hooks/useStoredScript'

function App() {
  const [script, setScript] = useStoredScript()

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

        <section
          aria-label="Capture (coming soon)"
          className="mt-8 rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-12 text-center"
        >
          <p className="text-4xl" aria-hidden="true">
            📷
          </p>
          <h2 className="mt-3 text-base font-semibold">Capture coming soon</h2>
          <p className="mt-2 text-sm text-slate-500">
            Photograph a printed page and get pinyin with tone marks. OCR runs
            100% in your browser — nothing is uploaded.
          </p>
        </section>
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