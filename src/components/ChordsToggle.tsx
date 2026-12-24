interface ChordsToggleProps {
  value: boolean
  onChange: (enabled: boolean) => void
}

/** Toggle for also loading the English model — reads chord names / Latin text. */
export default function ChordsToggle({ value, onChange }: ChordsToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label="识别英文和弦 (also read chords & English)"
      title="识别英文和弦 — also load the English model for chord names"
      onClick={() => onChange(!value)}
      className={`inline-flex items-center gap-2 rounded-full border bg-white px-4 py-1.5 text-sm font-medium shadow-sm transition-colors ${
        value ? 'border-slate-300 text-slate-800' : 'border-slate-200 text-slate-400'
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${value ? 'bg-brand' : 'bg-slate-300'}`}
      />
      英文和弦 chords + English
    </button>
  )
}