# Resume Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add per-resume deletion and dashboard search, score filtering, sorting, and summary stats.

**Architecture:** Pure helpers in `app/lib/resume.ts` handle filtering, sorting, stats, and deletion against small store interfaces. `app/routes/home.tsx` owns dashboard state and derives the visible list with `useMemo`. `ResumeCard` becomes a card container with a `Link` inside and a sibling delete button.

**Tech Stack:** React Router v8 (SSR), React 19, TypeScript, Tailwind CSS v4, Zustand, Node built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-24-resume-management-design.md`

## Global Constraints

- No new dependencies.
- No browser APIs during render; SSR is enabled.
- Use existing Tailwind v4 classes and `app/app.css` component classes.
- `npm run typecheck` must pass after every task.
- Do not use em dashes in code, comments, or docs.

## Review Focus

- Resumes saved before `createdAt` existed must still load, filter, sort, and delete; missing dates sort last in both date orders.
- A failed file delete or KV delete must keep the card and show an error so the user can retry; the KV record must only be deleted after files are gone.
- Public `/images/...` and `/resumes/...` asset paths must never be passed to Puter FS delete, while absolute Puter FS paths must be deleted.
- Search must be case-insensitive and trimmed, and a query with no matches must show a clear empty state with a reset action.
- Resumes with missing `companyName` or `jobTitle` must not break search or the delete button's accessible label.

---

### Task 1: Resume data and query/stats helpers

**Files:**
- Modify: `types/index.d.ts`
- Modify: `app/routes/upload.tsx`
- Modify: `package.json`
- Create: `app/lib/resume.ts`
- Create: `tests/resume.test.mjs`

**Interfaces:**
- Produces: `ResumeSort = 'newest' | 'oldest' | 'score-desc' | 'score-asc'`
- Produces: `ScoreFilter = 'all' | 'strong' | 'fair' | 'needs-work'`
- Produces: `ResumeStats { total: number; averageScore: number; bestScore: number }`
- Produces: `filterResumes(resumes: Resume[], query: string, scoreFilter: ScoreFilter): Resume[]`
- Produces: `sortResumes(resumes: Resume[], sort: ResumeSort): Resume[]`
- Produces: `getResumeStats(resumes: Resume[]): ResumeStats`

- [ ] **Step 1: Add the test script**

Add `"test": "node --test tests/*.test.mjs"` to `scripts` in `package.json`.

- [ ] **Step 2: Write failing tests for filter, sort, and stats**

Create `tests/resume.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { filterResumes, sortResumes, getResumeStats } from '../app/lib/resume.ts';

const makeResume = (id, overrides = {}) => ({
  id,
  companyName: 'Acme',
  jobTitle: 'Engineer',
  imagePath: `/images/${id}.png`,
  resumePath: `/resumes/${id}.pdf`,
  createdAt: '2026-01-01T00:00:00.000Z',
  feedback: {
    overallScore: 70,
    ATS: { score: 70, tips: [] },
    toneAndStyle: { score: 70, tips: [] },
    content: { score: 70, tips: [] },
    structure: { score: 70, tips: [] },
    skills: { score: 70, tips: [] },
  },
  ...overrides,
});

test('filterResumes matches company and job title case-insensitively and trims query', () => {
  const resumes = [
    makeResume('1', { companyName: 'Google', jobTitle: 'Frontend Developer' }),
    makeResume('2', { companyName: 'Microsoft', jobTitle: 'Cloud Engineer' }),
    makeResume('3', { companyName: undefined, jobTitle: undefined }),
  ];
  assert.deepEqual(filterResumes(resumes, '  google ', 'all').map((r) => r.id), ['1']);
  assert.deepEqual(filterResumes(resumes, 'cloud', 'all').map((r) => r.id), ['2']);
  assert.deepEqual(filterResumes(resumes, '', 'all').map((r) => r.id), ['1', '2', '3']);
  assert.deepEqual(filterResumes(resumes, 'missing', 'all'), []);
});

test('filterResumes applies score bands', () => {
  const resumes = [85, 70, 69, 50, 49].map((score, index) =>
    makeResume(String(index), { feedback: { ...makeResume('x').feedback, overallScore: score } })
  );
  assert.deepEqual(filterResumes(resumes, '', 'strong').map((r) => r.feedback.overallScore), [85, 70]);
  assert.deepEqual(filterResumes(resumes, '', 'fair').map((r) => r.feedback.overallScore), [69, 50]);
  assert.deepEqual(filterResumes(resumes, '', 'needs-work').map((r) => r.feedback.overallScore), [49]);
});

test('sortResumes sorts dates with missing createdAt last in both directions', () => {
  const resumes = [
    makeResume('jan', { createdAt: '2026-01-01T00:00:00.000Z' }),
    makeResume('mar', { createdAt: '2026-03-01T00:00:00.000Z' }),
    makeResume('unknown', { createdAt: undefined }),
  ];
  assert.deepEqual(sortResumes(resumes, 'newest').map((r) => r.id), ['mar', 'jan', 'unknown']);
  assert.deepEqual(sortResumes(resumes, 'oldest').map((r) => r.id), ['jan', 'mar', 'unknown']);
});

test('sortResumes sorts by score without mutating the input', () => {
  const resumes = [55, 85, 70].map((score, index) =>
    makeResume(String(index), { feedback: { ...makeResume('x').feedback, overallScore: score } })
  );
  assert.deepEqual(sortResumes(resumes, 'score-desc').map((r) => r.feedback.overallScore), [85, 70, 55]);
  assert.deepEqual(sortResumes(resumes, 'score-asc').map((r) => r.feedback.overallScore), [55, 70, 85]);
  assert.deepEqual(resumes.map((r) => r.feedback.overallScore), [55, 85, 70]);
});

test('getResumeStats returns zeros for an empty list and totals for a populated list', () => {
  assert.deepEqual(getResumeStats([]), { total: 0, averageScore: 0, bestScore: 0 });
  const resumes = [85, 55, 70].map((score, index) =>
    makeResume(String(index), { feedback: { ...makeResume('x').feedback, overallScore: score } })
  );
  assert.deepEqual(getResumeStats(resumes), { total: 3, averageScore: 70, bestScore: 85 });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because `app/lib/resume.ts` does not exist.

- [ ] **Step 4: Add `createdAt` to the data model and upload flow**

In `types/index.d.ts`, add `createdAt?: string;` to `Resume`.
In `app/routes/upload.tsx`, add `createdAt: new Date().toISOString(),` to the `data: Resume` object.

- [ ] **Step 5: Implement the query and stats helpers**

Create `app/lib/resume.ts` with the exported types above and these behaviors:
- `filterResumes` trims and lowercases `query`, matches `companyName` or `jobTitle` with `includes`, and applies the score bands `strong >= 70`, `fair >= 50 && < 70`, `needs-work < 50`.
- `sortResumes` copies the array before sorting; `newest` and `oldest` parse `createdAt` with `Date.parse`, treat invalid or missing dates as undated, and place undated resumes last in both directions.
- `getResumeStats` returns `total`, `averageScore` rounded with `Math.round`, and `bestScore`; empty input returns zeros.

- [ ] **Step 6: Run the tests and typecheck**

Run: `npm test`
Expected: all tests pass.
Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add package.json types/index.d.ts app/routes/upload.tsx app/lib/resume.ts tests/resume.test.mjs
git commit -m "feat: add resume query, sort, and stats helpers"
```

---

### Task 2: Delete helper

**Files:**
- Modify: `app/lib/resume.ts`
- Modify: `tests/resume.test.mjs`

**Interfaces:**
- Consumes: `Resume` ambient type.
- Produces: `ResumeStore { kv: { delete(key: string): Promise<boolean | undefined> }; fs: { delete(path: string): Promise<void> } }`
- Produces: `DeleteResumeResult { deleted: boolean; failedFiles: string[] }`
- Produces: `deleteResume(resume: Pick<Resume, 'id' | 'resumePath' | 'imagePath'>, store: ResumeStore): Promise<DeleteResumeResult>`

- [ ] **Step 1: Write failing tests for deleteResume**

Append to `tests/resume.test.mjs`:

```js
import { deleteResume } from '../app/lib/resume.ts';

test('deleteResume deletes the KV record before files and reports success', async () => {
  const calls = [];
  const store = {
    kv: { delete: async (key) => { calls.push(`kv:${key}`); return true; } },
    fs: { delete: async (path) => { calls.push(`fs:${path}`); } },
  };
  const result = await deleteResume(
    { id: 'abc', resumePath: 'resume.pdf', imagePath: 'preview.png' },
    store
  );
  assert.deepEqual(result, { deleted: true, failedFiles: [] });
  assert.deepEqual(calls, ['kv:resume:abc', 'fs:resume.pdf', 'fs:preview.png']);
});

test('deleteResume keeps files when the KV delete fails', async () => {
  let fsCalled = false;
  const store = {
    kv: { delete: async () => false },
    fs: { delete: async () => { fsCalled = true; } },
  };
  const result = await deleteResume(
    { id: 'abc', resumePath: 'resume.pdf', imagePath: 'preview.png' },
    store
  );
  assert.deepEqual(result, { deleted: false, failedFiles: [] });
  assert.equal(fsCalled, false);
});

test('deleteResume skips public asset paths', async () => {
  const deletedPaths = [];
  const store = {
    kv: { delete: async () => true },
    fs: { delete: async (path) => { deletedPaths.push(path); } },
  };
  const result = await deleteResume(
    { id: 'abc', resumePath: 'resume.pdf', imagePath: '/images/resume_01.png' },
    store
  );
  assert.deepEqual(result, { deleted: true, failedFiles: [] });
  assert.deepEqual(deletedPaths, ['resume.pdf']);
});

test('deleteResume reports failed file deletions after a successful KV delete', async () => {
  const store = {
    kv: { delete: async () => true },
    fs: {
      delete: async (path) => {
        if (path === 'resume.pdf') throw new Error('nope');
      },
    },
  };
  const result = await deleteResume(
    { id: 'abc', resumePath: 'resume.pdf', imagePath: 'preview.png' },
    store
  );
  assert.deepEqual(result, { deleted: true, failedFiles: ['resume.pdf'] });
});

test('deleteResume propagates KV delete errors', async () => {
  const store = {
    kv: { delete: async () => { throw new Error('kv down'); } },
    fs: { delete: async () => {} },
  };
  await assert.rejects(
    () => deleteResume({ id: 'abc', resumePath: 'resume.pdf', imagePath: 'preview.png' }, store),
    /kv down/
  );
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because `deleteResume` is not exported.

- [ ] **Step 3: Implement deleteResume**

In `app/lib/resume.ts`, add `ResumeStore`, `DeleteResumeResult`, and `deleteResume`.
Delete the unique non-empty paths from `[resume.resumePath, resume.imagePath]` that are not public asset paths under `/images/` or `/resumes/` using `Promise.allSettled`.
If any file deletion failed, return `{ deleted: false, failedFiles }` without deleting the KV record.
Otherwise delete `resume:${resume.id}`; if the result is falsy, return `{ deleted: false, failedFiles: [] }`.
On success return `{ deleted: true, failedFiles: [] }`.

- [ ] **Step 4: Run the tests and typecheck**

Run: `npm test`
Expected: all tests pass.
Run: `npm run typecheck`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add app/lib/resume.ts tests/resume.test.mjs
git commit -m "feat: add per-resume delete helper"
```

---

### Task 3: Dashboard delete UI

**Files:**
- Modify: `app/components/ResumeCard.tsx`
- Modify: `app/routes/home.tsx`

**Interfaces:**
- Consumes: `deleteResume` from `~/lib/resume`.
- Produces: `ResumeCard` prop `onDelete?: (resume: Resume) => Promise<void>`.

- [ ] **Step 1: Restructure ResumeCard and add the delete button**

Change the outer element from `Link` to a `div` with `className='resume-card animate-in fade-in duration-1000 relative'`.
Move the existing header and preview inside `<Link to={`/resume/${id}`} className='flex flex-col gap-8 h-full'>`.
Add a sibling button after the `Link` when `onDelete` is provided:
- `type="button"`, `disabled={isDeleting}`, `aria-label={`Delete resume${companyName ? ` for ${companyName}` : ''}`}`.
- Text is `isDeleting ? 'Deleting...' : 'Delete'`.
- Position it with `absolute bottom-4 right-4 z-10 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-red-600 shadow-sm hover:bg-red-50 disabled:opacity-50`.
- On click, call `window.confirm('Delete this resume? This cannot be undone.')`; if confirmed, set `isDeleting` true, await `onDelete(resume)`, and reset `isDeleting` in `finally`.

- [ ] **Step 2: Wire deletion in Home**

In `app/routes/home.tsx`:
- Destructure `fs` from `usePuterStore()`.
- Add `const [deleteError, setDeleteError] = useState('');`.
- Add `handleDelete` that clears `deleteError`, calls `deleteResume(resume, { kv, fs })`, and:
  - on `!result.deleted`, sets `'Failed to delete the resume files. Please try again.'` when `result.failedFiles.length > 0`, otherwise sets `'Failed to delete the resume. Please try again.'`, and returns without changing the list;
  - on success, removes the resume from state with `setResumes((prev) => prev.filter((item) => item.id !== resume.id))`;
  - catches thrown errors and sets `'Failed to delete the resume. Please try again.'`.
- Render `<p role="alert">{deleteError}</p>` when `deleteError` is non-empty.
- Pass `onDelete={handleDelete}` to each `ResumeCard`.

- [ ] **Step 3: Verify**

Run: `npm run typecheck`
Expected: no errors.
Run: `npm run build`
Expected: build succeeds.
Manual check with `npm run dev`: clicking Delete and cancelling keeps the card and does not navigate; confirming removes the card, and the resume's KV entry and files are gone.

- [ ] **Step 4: Commit**

```bash
git add app/components/ResumeCard.tsx app/routes/home.tsx
git commit -m "feat: add delete action to resume cards"
```

---

### Task 4: Dashboard stats

**Files:**
- Modify: `app/routes/home.tsx`

**Interfaces:**
- Consumes: `getResumeStats` from `~/lib/resume`.

- [ ] **Step 1: Compute and render stats**

Import `useMemo` from `react` and `getResumeStats` from `~/lib/resume`.
Compute `const stats = useMemo(() => getResumeStats(resumes), [resumes]);`.
When `!loadingResumes && resumes.length > 0`, render a `grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-[1200px]` with three white rounded cards:
- `Total Resumes` showing `stats.total`.
- `Average Score` showing `${stats.averageScore}/100`.
- `Best Score` showing `${stats.bestScore}/100`.

- [ ] **Step 2: Verify**

Run: `npm run typecheck`
Expected: no errors.
Run: `npm run build`
Expected: build succeeds.
Manual check with `npm run dev`: no stats when there are no resumes; with resumes, values match the cards and stay unchanged while filtering.

- [ ] **Step 3: Commit**

```bash
git add app/routes/home.tsx
git commit -m "feat: add dashboard resume stats"
```

---

### Task 5: Dashboard search, filter, and sort controls

**Files:**
- Modify: `app/routes/home.tsx`

**Interfaces:**
- Consumes: `filterResumes`, `sortResumes`, `ScoreFilter`, `ResumeSort` from `~/lib/resume`.

- [ ] **Step 1: Add state and derived list**

In `app/routes/home.tsx`:
- Add `searchQuery` state defaulting to `''`.
- Add `scoreFilter` state typed `ScoreFilter` defaulting to `'all'`.
- Add `sortBy` state typed `ResumeSort` defaulting to `'newest'`.
- Compute `const visibleResumes = useMemo(() => sortResumes(filterResumes(resumes, searchQuery, scoreFilter), sortBy), [resumes, searchQuery, scoreFilter, sortBy]);`.

- [ ] **Step 2: Render controls and use the visible list**

When `!loadingResumes && resumes.length > 0`, render controls above the grid:
- Search input with `id='resume-search'`, `type='search'`, label `Search`, placeholder `Company or job title`, bound to `searchQuery`.
- Score select with `id='score-filter'`, label `Score`, options `All scores` (`all`), `Strong (70+)` (`strong`), `Fair (50-69)` (`fair`), `Needs work (below 50)` (`needs-work`).
- Sort select with `id='resume-sort'`, label `Sort by`, options `Newest first` (`newest`), `Oldest first` (`oldest`), `Highest score` (`score-desc`), `Lowest score` (`score-asc`).
- Use `form-div` wrappers and `w-full p-4 inset-shadow rounded-2xl bg-white` on the selects.
- Show `Showing {visibleResumes.length} of {resumes.length} resumes`.
- Render `visibleResumes` in the grid instead of `resumes`.
- When `resumes.length > 0 && visibleResumes.length === 0`, show `No resumes match your search or filter.` and a `Clear filters` button that resets `searchQuery` to `''` and `scoreFilter` to `'all'`.

- [ ] **Step 3: Verify**

Run: `npm run typecheck`
Expected: no errors.
Run: `npm run build`
Expected: build succeeds.
Manual check with `npm run dev`: search matches company and job title case-insensitively; each score band returns the expected cards; each sort order works; the empty state appears for non-matching queries and `Clear filters` restores the list; stats stay based on all resumes.

- [ ] **Step 4: Commit**

```bash
git add app/routes/home.tsx
git commit -m "feat: add dashboard search, filter, and sort controls"
```
