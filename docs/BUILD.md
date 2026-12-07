# Local build and document generation

Use the Node version declared in `package.json`, Python 3, and the locked npm dependencies. Windows commands use `npm.cmd` when the PowerShell npm wrapper is unavailable.

```sh
npm ci
npm run report
npm run build
npm run cv
npm run check
npm run lint
npm run test:engineering
npm run test:v44
npm run test:consistency
npm run links
npm run test:release
npm run test:privacy
npm test
```

`report` builds both condensed VNFinLake PDF editions from `data/vnfinlake_report.json` and its Vietnamese overlay. It updates both SHA-256 values in the project registry. Run it before `build` so the case-study checksums stay synchronized. The original university DOCX is held privately.

`build` generates both profile READMEs and locale-specific SVGs, validates the content and builds the static site. `cv` generates both editions of the Academic CV, Engineering CV and Research Statement from the built registry-driven routes. PDF generation uses installed Chrome on Windows and Playwright Chromium elsewhere. Inspect the public artifacts after regeneration.

For changes limited to the CVs, run `npm run cv -- --cv-only` after `build`. This regenerates both CVs in both languages and preserves the existing Research Statements and social previews.

See the [bilingual maintenance guide](BILINGUAL-MAINTENANCE.md) and [terminology glossary](TERMINOLOGY.md) for registry and translation edits.

Commit the reviewed PDFs with any source changes that affect their content. The deployment workflow serves those committed bytes. This keeps the published files identical to the PDFs reviewed for the release.

The extended project registry is `data/projects.json`; capability mappings are `data/engineering.json`. Related repositories carry explicit lineage and relationship fields. Publication records retain separate acceptance and presentation states. Do not turn working manuscripts or registered diagnostic entries into accepted papers or trained-model counts.

For an already running local preview, set `PLAYWRIGHT_EXTERNAL_SERVER=1` before `npm test`; the test runner will use that server and leave its lifecycle to the caller. The standard configuration starts a preview itself. The site uses the `/nicholas-atptit/` base path.
