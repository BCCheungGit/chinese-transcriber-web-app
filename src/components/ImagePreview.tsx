import { useEffect, useMemo, useRef } from 'react'
import type { Rotation } from '../lib/preprocess'

interface ImagePreviewProps {
  file: File
  rotation: Rotation
  /** Rotate the preview (and the image sent to OCR) one clockwise quarter turn. */
  onRotate: () => void
  /** Pick a different image file. */
  onReplace: (file: File) => void
}

const IMAGE_TYPE = /^image\//

/**
 * Shows the selected image with its current rotation applied (CSS transform,
 * so the rotation the user sees matches what OCR receives), plus rotate and
 * re-pick controls. The rotation itself is applied to a canvas in
 * `preprocessToCanvas` at transcription time.
 */
export default function ImagePreview({ file, rotation, onRotate, onReplace }: ImagePreviewProps) {
  // Object URL is created per file and revoked on replace/unmount.
  const previewUrl = useMemo(() => URL.createObjectURL(file), [file])
  useEffect(() => () => URL.revokeObjectURL(previewUrl), [previewUrl])

  // After a 90°/270° rotation the image's bounding box is swapped, so the
  // fit constraints swap too to keep the rotated image inside the frame.
  const turned = rotation === 90 || rotation === 270

  return (
    <section aria-label="Image preview" className="mt-6">
      <div className="flex h-72 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <img
          src={previewUrl}
          alt={`Selected image: ${file.name}`}
          className="object-contain transition-transform duration-200"
          style={{
            transform: `rotate(${rotation}deg)`,
            maxWidth: turned ? '18rem' : '100%',
            maxHeight: turned ? '100%' : '18rem',
          }}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRotate}
          className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
        >
          ↻ Rotate 90°{rotation > 0 && <span className="ml-1 text-slate-400">({rotation}°)</span>}
        </button>
        <ReplaceButton onReplace={onReplace} />
        <p className="ml-auto truncate text-xs text-slate-400" title={file.name}>
          {file.name}
        </p>
      </div>
    </section>
  )
}

/** Secondary control: pick a different file (kept separate for readability). */
function ReplaceButton({ onReplace }: { onReplace: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
      >
        Re-pick image
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file && IMAGE_TYPE.test(file.type)) onReplace(file)
        }}
      />
    </>
  )
}