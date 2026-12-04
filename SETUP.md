# Academic portfolio

Requires Node.js 22.23.4 or later, Python 3.12 or later, and npm. On Windows, use `npm.cmd` if PowerShell execution policy blocks the npm wrapper.

## Install and develop

```sh
npm ci
npm run dev
```

Open the printed address including `/nicholas-atptit/`. Windows browser tasks use installed Chrome. Linux requires `npx playwright install --with-deps chromium`.

## Build and verify

```sh
npm run check
npm run lint
npm run build
npm run cv
npm run links
npm run test:release
npm test
npm run test:consistency
npm run test:engineering
npm run test:privacy
npm run preview
```

The build validates structured content, regenerates README/SVG assets and builds the static site. Run `cv` after `build`: it produces the tagged A4 academic CV PDF and social preview in both `public/` and `dist/`. It uses an isolated loopback server and does not require an existing preview.

Browser tests exercise navigation, search, filters, alignment controls, responsive layouts, accessibility, keyboard operation and reduced motion. The isolated consistency test checks that registry edits propagate to all generated outputs. Diagnostic output defaults to ignored local caches. `EVIDENCE_DIR` and `SCREENSHOT_DIR` can select separate local output directories.

## Content and architecture

Edit `data/*.json`; stable IDs connect the three research pillars, four tracks, qualitative alignment, publications, projects and agenda. Astro renders static pages from this shared registry. Client JavaScript progressively enhances filtering, navigation, themes and scientific graphics. The default theme is light, with a persistent dark option and reduced-motion support.

Edit structured records instead of generated `README.md` or `assets/github/*.svg`. Preserve distinctions between accepted, presented and published work, and between existing research and prospective directions. Omit unknown bibliographic fields. Keep evaluation assumptions and scientific limitations explicit.

The CV HTML and print styles share the same registry. After changing CV content, regenerate the PDF and inspect every actual page with an independent PDF renderer. Static links are checked at the project base path.

## Deployment

The static deployment directory is `dist/`. Serve it over HTTP; direct `file://` navigation is unsupported. The configured project address is `https://nicholas-atptit.github.io/nicholas-atptit/`. Update Astro site/base configuration, shared URLs, sitemap and tests together if this changes.

Review the exact source revision and generated website before publishing. The Pages workflow runs manually with an explicit approval input and deploys only `dist/`; validation on push does not deploy. Select GitHub Actions as the Pages source and protect the deployment environment as appropriate. Verify the deployed revision, deep links and CV download after an approved deployment.

Only reviewed public content belongs in this repository, `data/`, `public/` or `dist/`. Keep credentials, personal source documents, research datasets and private materials outside the public repository. Before integrating a local development branch, inspect both the snapshot and its reachable Git history. Integrate reviewed files onto the approved remote base when development history cannot be published.

## Engineering content (V4.2)

`data/projects.json` holds one stable record per project, with multiple classifications. `data/projects/vnfinlake.json` holds scoped December 3, 2026 metrics, model identifiers, architectural evolution and experiments. `data/projects/marketlab-vn30.json` holds the relational model. `data/project_preservation.json` locks the original research and publication records by canonical hashes.

`generate_profile.py` and `generate_engineering.py` generate the profile and modular original SVGs from these records. Astro uses the same records for the homepage, case studies and CV. Distinguish implemented VNFinLake skills from proposed RADAR-base scope. Source report documents and audit records stay outside this repository.

The V5.0 report describes a newer system than the historical public AWS README. All system figures are report-cutoff snapshots, not live counters. The portfolio is static: diagrams make no operational API requests. Gallery images document the model catalog and unavailable forecasts; provider price records and private cloud identifiers are excluded.

No public deployment occurs on ordinary pushes. Review the exact source, generated profile, website and CV before explicitly dispatching the deployment workflow.
