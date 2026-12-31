# Release governance

Four permissions are separate. Holding one gives none of the others.

| Permission | Who gives it | How it is recorded |
|---|---|---|
| Implement changes | Owner | The request |
| Deploy | Owner | Running the deploy workflow, or an explicit instruction naming the commit |
| Share a particular file | Rights holders and applicable terms | The `sharing` entry of that artifact in `data/artifacts.json` |
| Personal review and approval | Owner only | The `owner_personally_reviewed` input, selected by the owner |

## Rules

- Nobody else selects `owner_personally_reviewed`, including an AI assistant that was
  told to deploy. An instruction to deploy is not a statement that the owner reviewed.
- An assistant prepares the release candidate and stops at that step.
- No approval, consent or review is inferred or written on someone's behalf.
- A file is published only when its `sharing.status` is `established`;
  `scripts/sync_artifacts.py --check` enforces this.

## Withheld files

Files awaiting confirmation keep their record in `data/artifacts.json` but are not in
`public/library/`; copies are held privately. To restore one, record the confirmation
privately, copy its files back, set `sharing.status` to `established` with a `basis`
(`owner_declaration`, `owner_instruction` or `verified_permission`; neither a declaration nor an instruction is a third-party agreement) and run
`scripts/sync_artifacts.py`. Removal does not erase copies already in Git history.

## To release

1. Wait for "Validate academic portfolio" to pass on the commit.
2. Review the site (`npm run build && npm run preview`) and the PDFs yourself.
3. Merge to `main`, then run "Publish approved academic portfolio" with that commit's full SHA.

A stronger control, which only the owner can set in the repository settings, is a
required reviewer on the `github-pages` environment.

## Record

Deployment run 53000354589 (commit `1af56de`, 31 December 2026) was started by an AI
assistant with the review box ticked. The owner had asked for deployment but had not
declared a personal review, so that declaration is not valid.
