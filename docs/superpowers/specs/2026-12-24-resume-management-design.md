# Resume Management Design

## Intent

Users need to remove a single resume without wiping all data, and they need to find and triage resumes on the dashboard as the list grows.

## Goals

- Delete one resume from the dashboard, removing its KV record and its stored PDF and preview files.
- Search resumes by company or job title, filter by score band, sort by date or score, and show summary stats.
- Keep existing resumes that were saved before `createdAt` existed working.

## Non-goals

- Delete from the resume detail page; the shared helper can be reused there later.
- Server-side or API changes; all storage stays in Puter KV and FS.
- Pagination, bulk delete, or undo.
- Persisting search, filter, or sort state in the URL or across reloads.

## Approaches

- Dashboard-only delete with a shared helper (chosen): smallest surface, reuses the Puter store, and avoids nested interactive elements by making the card content a `Link` inside a card container.
- Delete on both dashboard and detail page: more entry points and duplicate confirmation UI; deferred.
- Client-side derived state in `home.tsx` with pure helpers in `app/lib/resume.ts` (chosen): no new dependency and testable with Node's built-in test runner.
- URL search params for filters: shareable but more code; deferred.

## Decisions

- `Resume.createdAt?: string` is an ISO timestamp set on upload; missing dates sort last in both date orders.
- Score bands are strong `>= 70`, fair `50-69`, and needs-work `< 50`, matching the Summary and ATS thresholds.
- Stats cover all loaded resumes, not the filtered subset; the controls show "Showing X of Y resumes".
- Delete order is files first with `Promise.allSettled`, then KV only after all file deletions succeed; paths under `/images/` or `/resumes/` are public assets and are skipped.
- If any file deletion or the KV delete fails, keep the card and show an error so the user can retry; the KV record is only removed after files are gone.
- Confirmation uses `window.confirm`; no modal dependency.
- Tests use `node --test` with `.mjs` files importing `.ts` helpers; no new dependency.

## Constraints

- React Router v8 SSR: no browser APIs during render.
- Use Tailwind v4 classes and existing `app/app.css` component classes.
- `npm run typecheck` must pass, and the plan adds an `npm test` script.

## Open questions

None blocking; the plan assumes dashboard-only delete and the score bands above.
