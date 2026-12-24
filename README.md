# Chinese Paper → Pinyin Transcriber

Photograph a sheet of paper with Chinese text; this web app extracts the
characters via OCR and transcribes them to pinyin with tone marks
(e.g. 你好 → nǐ hǎo).

- **OCR:** Tesseract.js (WASM, in-browser) with `chi_sim` / `chi_tra` models — no server, no cost.
- **Pinyin:** [pinyin-pro](https://github.com/zhonywon/pinyin-pro) with tone marks.
- **Stack:** React + Vite + TypeScript + Tailwind CSS, static build.

> **Note:** Tesseract's language models (~20–40 MB per script) are downloaded
> from the tesseract CDN on first use and cached by the browser. Self-hosting
> them is a later optimization (design doc §10).

## Hosting

Deployed automatically on AWS Amplify Gen 3:

- Live URL: https://chinese-transcriber-web-app.amplify.app
- Every push to `main` triggers a production build & deploy.
- Build config lives in `amplify.jsonc` (Gen 3) — currently relying on
  Amplify's framework auto-detection for Vite.

## Local development

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint     # oxlint
npm test         # vitest unit tests (lib)
npm run preview  # serve the production build locally
```

### Smoke test (real OCR)

An opt-in smoke test runs the real Tesseract engine on a printed-Chinese
fixture (downloads the `chi_sim` model, ~20 MB, on first run):

```powershell
# PowerShell
$env:SMOKE='1'; npm run test:smoke
```

```bash
# bash
SMOKE=1 npm run test:smoke
```

## Usage

1. Pick the script: **简体** (Simplified) or **繁體** (Traditional) — persisted between visits.
2. Leave **English chords** on (the default) for lyric sheets with chord names
   or Latin text mixed in — this also loads the English OCR model. Turn it off
   for Chinese-only sheets. Your choice is persisted between visits.
3. Capture the page: **拍照 · Take photo** (opens the camera on phones), **上传图片 · Upload image**, or drag & drop (desktop).
4. Rotate with **↻ Rotate 90°** if the page isn't upright, then tap **Transcribe 识别**.
5. Copy the result, download it as `.txt`, or **Scan again**.

The first transcription downloads the OCR model (~20–40 MB) for the chosen
script — plus the smaller English model when **English chords** is on;
subsequent runs reuse the cached models.

## Known limitations

- **Printed text only.** Handwriting recognition is a planned follow-up.
- **First-run model download.** Tesseract language models (~20–40 MB per
  script) are fetched from the tesseract CDN once per browser and then cached.
  Self-hosting them is a later optimization (design doc §10).
- **Client-side speed.** OCR runs in the browser via WASM, so runtime depends
  on device performance. Images are resized to at most 2000 px on the longest
  side; small photos (below 1500 px) are upscaled up to 2× before recognition,
  and well-lit sheets are denoised and binarized (dim/overexposed photos fall
  back to a contrast stretch).
- **Best accuracy** with good lighting, the page parallel to the camera, and
  text filling most of the frame.

## Project status

**M0 (scaffold + hosting + CI/CD): complete.**
**M1 progress:** PR1 (app shell) ✅ · PR2 (preprocessing + OCR engine lib) ✅ · PR3 (pinyin lib) ✅ · PR4 (pipeline + hook) ✅ · PR5 (capture & result UI) ✅ · PR6 (MVP polish) ✅
See `Plans/transcriber-impl-plan.md`.

## Acknowledgements

This app was built with **BenGPT** at 35B parameters.