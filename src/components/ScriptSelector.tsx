import type { Script } from '../hooks/useStoredScript'

const OPTIONS: ReadonlyArray<{ value: Script; label: string; hint: string }> = [
  { value: 'simplified', label: '简体', hint: 'Simplified' },
  { value: 'traditional', label: '繁體', hint: 'Traditional' },
]

interface ScriptSelectorProps {
  value: Script
  onChange: (script: Script) => void
}

export default function ScriptSelector({ value, onChange }: ScriptSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Chinese script"
      className="inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-sm"
    >
      {OPTIONS.map(({ value: option, label, hint }) => {
        const active = option === value
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            title={hint}
            onClick={() => onChange(option)}
            className={`rounded-full px-5 py-1.5 text-sm font-medium transition-colors ${
              active
                ? 'bg-brand text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}