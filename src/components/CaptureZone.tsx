import { useRef, useState, type DragEvent } from 'react'

interface CaptureZoneProps {
  /** Called with the chosen image file (photo or upload). */
  onPick: (file: File) => void
}

const IMAGE_TYPE = /^image\//

/**
 * Entry point of the flow: a camera button (mobile), a file-picker button
 * (any device) and drag-and-drop (desktop). Non-image files get an inline
 * error instead of silently doing nothing.
 */
export default function CaptureZone({ onPick }: CaptureZoneProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const accept = (file: File | undefined) => {
    if (!file) return
    if (!IMAGE_TYPE.test(file.type)) {
      setError('That file is not an image — please choose a photo or an image file.')
      return
    }
    setError(null)
    onPick(file)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    accept(event.dataTransfer.files[0])
  }

  return (
    <section
      aria-label="Capture a page"
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`mt-6 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
        dragging ? 'border-brand bg-red-50' : 'border-slate-300 bg-white'
      }`}
    >
      <p className="text-4xl" aria-hidden="true">
        📷
      </p>
      <h2 className="mt-3 text-base font-semibold">Photograph a printed page</h2>

      {/* Capture tips — the biggest OCR accuracy factors. */}
      <ul className="mx-auto mt-3 max-w-xs list-disc space-y-1 pr-4 text-left text-xs text-slate-500">
        <li>Hold the phone parallel to the page</li>
        <li>Good, even lighting — avoid glare and shadows</li>
        <li>Printed text only, filling most of the frame</li>
      </ul>

      <p className="mt-3 text-sm text-slate-500">
        OCR runs 100% in your browser — nothing is uploaded.
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700"
        >
          拍照 · Take photo
        </button>
        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          className="rounded-full border border-slate-300 bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
        >
          上传图片 · Upload image
        </button>
      </div>

      {/* Camera capture (mobile) and a plain picker (desktop/mobile). */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          accept(event.target.files?.[0])
          event.target.value = ''
        }}
        aria-hidden="true"
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          accept(event.target.files?.[0])
          event.target.value = ''
        }}
        aria-hidden="true"
      />

      <p className="mt-4 text-xs text-slate-400">
        On desktop, you can also drag an image here.
      </p>

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </section>
  )
}