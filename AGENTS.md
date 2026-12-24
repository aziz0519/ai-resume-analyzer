# AGENTS.md

## Project

Resumind is an AI resume analyzer built with React Router v8 (framework mode, SSR), React 19, strict TypeScript, Tailwind CSS v4, and Zustand.
`README.md` is still the unmodified React Router template and does not describe this app; trust the code over the README.

## Commands

- `npm run dev` - start the Vite dev server at `http://localhost:5173`.
- `npm run typecheck` - run `react-router typegen && tsc`. This is the only automated check.
- `npm run build` - production build into `build/`.
- `npm start` - serve the production build; used by both Dockerfiles.
- There are no test, lint, or formatter scripts or configs; do not invent them.
- Run `npm run typecheck` after changes. `react-router typegen` must run after route changes because route types live in gitignored `.react-router/`.

## Architecture

- There is no custom server code, no loaders/actions, and no API routes.
- Auth, file storage, KV storage, and AI all run client-side through Puter.js, loaded from `https://js.puter.com/v2/` in `app/root.tsx`.
- `app/lib/puter.ts` is the single Zustand store wrapping `window.puter` (`auth`, `fs`, `ai`, `kv`). Use it instead of calling `window.puter` directly.
- `init()` polls up to 10 seconds for the async Puter script; screens must wait for `puterReady` and `auth.isAuthenticated` before touching Puter APIs.
- Routes are registered manually in `app/routes.ts`, not file-based. Route modules live in `app/routes/` and use generated `./+types/<name>` types. `~/*` maps to `app/*`.
- SSR is enabled (`react-router.config.ts`). Access `window`, `document`, and Puter only inside effects or event handlers, never during render.
- Protected routes redirect unauthenticated users to `/auth?next=<path>`. `app/routes/auth.tsx` only accepts same-origin path values for `next`.
- `types/*.d.ts` declare ambient globals (`Resume`, `Feedback`, `KVItem`, `FSItem`, Puter types) that need no import. `verbatimModuleSyntax` is enabled, so type-only imports must use `import type`.

## Data and flows

- Puter KV key `resume:<uuid>` stores JSON `Resume` (`types/index.d.ts`); the uploaded PDF and its first-page PNG preview live in Puter FS. `app/routes/home.tsx` lists `resume:*` keys.
- `app/routes/upload.tsx` flow: upload PDF -> `convertPdfToImage` (pdfjs-dist, first page only, worker imported with `?url`) -> upload PNG -> `ai.feedback` (Puter AI chat, model `gpt-4o-mini`) -> parse JSON -> `isFeedback` runtime check in `app/lib/feedback.ts` -> save KV -> redirect to `/resume/:id`.
- If analysis or saving fails before the KV write, uploaded files are deleted. Company, job title, and job description are discarded after analysis.
- AI prompt and response schema live in `constants/index.ts` (`AIResponseFormat`, `prepareInstructions`). Changing `Feedback` requires updating `types/index.d.ts`, `app/lib/feedback.ts`, and that prompt schema together.
- ATS tips have no `explanation`; tips in all other categories require one, and `isFeedback` enforces this.
- `constants/index.ts` `resumes` is mock demo data with public `/images/...` preview paths. `ResumeCard` treats `/images/` paths specially; real data comes from KV.
- `/wipe` deletes every Puter FS file and flushes all KV data with no confirmation. Treat it as a destructive dev utility.

## Styling and UI

- Tailwind v4 is wired via `@tailwindcss/vite`. Design tokens (`@theme`) and reusable component classes (`.primary-button`, `.gradient-border`, `.resume-card`, etc.) live in `app/app.css`; prefer those and `cn()` from `app/lib/utils.ts`.
- Repo-local React Router framework-mode guidance is in `.agents/skills/react-router/`.

## Deploy

- `Dockerfile` and `Dockerfile.vercel` build a Node 24 Alpine image that runs `npm start`.
- There are no CI workflows; `.github/modernize/` is tooling scaffolding, not CI.
