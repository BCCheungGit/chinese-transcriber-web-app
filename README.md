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

## Project status

**M0 (scaffold + hosting + CI/CD): complete.**
**M1 progress:** PR1 (app shell) ✅ · PR2 (preprocessing + OCR engine lib) ✅ · PR3 (pinyin lib) ✅ · PR4 (pipeline + hook) ✅ · PR5 (capture & result UI) ✅
— remaining: PR6 (polish).
See `Plans/transcriber-impl-plan.md`.

## Acknowledgements

This app was built with **BenGPT** at 35B parameters.