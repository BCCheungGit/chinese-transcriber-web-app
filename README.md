# Chinese Paper → Pinyin Transcriber

Photograph a sheet of paper with Chinese text; this web app extracts the
characters via OCR and transcribes them to pinyin with tone marks
(e.g. 你好 → nǐ hǎo).

- **OCR:** Tesseract.js (WASM, in-browser) with `chi_sim` / `chi_tra` models — no server, no cost.
- **Pinyin:** [pinyin-pro](https://github.com/zhonywon/pinyin-pro) with tone marks.
- **Stack:** React + Vite + TypeScript + Tailwind CSS, static build.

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
npm run preview  # serve the production build locally
```

## Project status

**M0 (scaffold + hosting + CI/CD): complete.**
Next up: M1 — OCR + pinyin pipeline (PR1–PR6 in `Plans/transcriber-impl-plan.md`).

## Acknowledgements

This app was built with **BenGPT** at 35B parameters.