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

`report` builds the condensed VNFinLake PDF from `data/vnfinlake_report.json` and updates its SHA-256 in the project registry. Run it before `build` so the case-study checksum stays synchronized. The original university DOCX is not part of this repository.

`build` generates the profile README and SVGs, validates content/capabilities and builds the static site. `cv` generates the canonical Academic CV, companion Engineering CV and Research Statement from the built registry-driven routes. PDF generation uses installed Chrome on Windows and Playwright Chromium elsewhere. The resulting public artifacts should be inspected after regeneration.

Commit the reviewed PDFs with any source changes that affect their content. The deployment workflow serves those committed bytes. This keeps the published files identical to the PDFs reviewed for the release.

The extended project registry is `data/projects.json`; capability mappings are `data/engineering.json`. Related repositories carry explicit lineage and relationship fields. Publication records retain separate acceptance and presentation states. Do not turn working manuscripts or registered diagnostic entries into accepted papers or trained-model counts.

For an already running local preview, set `PLAYWRIGHT_EXTERNAL_SERVER=1` before `npm test`; the test runner will use that server and leave its lifecycle to the caller. The standard configuration starts a preview itself. The site uses the `/nicholas-atptit/` base path.
