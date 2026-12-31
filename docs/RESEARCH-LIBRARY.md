# Research library maintenance

## Where each fact lives

| Fact | File |
|---|---|
| Paper title, authors, roles, status, DOI | `data/publications.json` |
| Vietnamese display title | `data/locales/vi/publication-titles.json` |
| Research overview shown on a paper page (EN and VI) | `data/research_overviews.json` |
| Conferences | `data/conferences.json` |
| Awards | `data/awards.json` |
| Posters, slides, certificates, photographs | `data/artifacts.json` and `public/library/` |
| Interface strings | `data/locales/vi/*.json` |

Pages, citations, the sitemap, the CVs and both READMEs are generated from these files.

## Before publishing any file

1. Keep the original outside this repository and never edit it.
2. Publish a derivative only: no speaker notes, no document metadata that misleads,
   no student-number email addresses, no image EXIF.
3. Full text needs a confirmed right to share. For IEEE papers only the accepted
   manuscript may be posted, with the IEEE copyright notice and the DOI once
   issued. Publisher-stamped proceedings PDFs may not be posted.
4. Ask co-authors before posting work that names them.
5. Git history is permanent. If in doubt, leave it out.

## Adding things

- **Paper:** add a record to `publications.json` (with a unique `slug` and a
  `conferenceId`), a Vietnamese title and an overview. `validate_content.py`
  deliberately locks the current record counts; update them together with
  `data/project_preservation.json` when a paper is really added.
- **Conference or award:** append to `conferences.json` or `awards.json`.
- **Certificate, photograph, poster, slides:** copy the derivative into
  `public/library/`, add a record to `artifacts.json` (copy a similar one), then
  run `uv run --with pypdf python scripts/sync_artifacts.py` to fill sizes,
  page counts and image dimensions. Set `gallery` to show it in the gallery and
  `awardId` to attach it to an award.
- **DOI and final publication:** `python scripts/update_publication.py --help`.

## After changing publication data

```
npm run build      # regenerates READMEs and SVGs, validates, builds
npm run cv         # regenerates CV and research statement PDFs
npm run build
npm run links && npm run test:release && npm run test:privacy && npm test && npm run test:consistency
```

Open every regenerated PDF page before committing. Commit and push to `main`;
GitHub Actions validates and deploys.

## Image processing

The deterministic pipeline for the current photographs (perspective correction,
cropping, email obscuring) and its corner-coordinate configuration are kept with
the private originals, in `pipeline/` of the academic materials folder, because
they refer to private source files.

## Replacing the award certificate image

The current photograph gives a 693 px wide certificate with a glare spot that is left as photographed.
To improve it, add a sharper photograph or a flat scan beside the other private originals, point the
certificate entry in the private `pipeline/images.config.json` at it (with new corner coordinates),
rerun the pipeline, copy the new files into `public/library/images/`, and run
`scripts/sync_artifacts.py`. Do not upscale or repaint the existing image.
