import test from 'node:test';
import assert from 'node:assert/strict';
import { filterResumes, sortResumes, getResumeStats, deleteResume } from '../app/lib/resume.ts';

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

test('deleteResume deletes files before the KV record and reports success', async () => {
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
  assert.deepEqual(calls, ['fs:resume.pdf', 'fs:preview.png', 'kv:resume:abc']);
});

test('deleteResume keeps the KV record when a file delete fails', async () => {
  let kvCalled = false;
  const store = {
    kv: { delete: async () => { kvCalled = true; return true; } },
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
  assert.deepEqual(result, { deleted: false, failedFiles: ['resume.pdf'] });
  assert.equal(kvCalled, false);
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

test('deleteResume deletes absolute Puter FS paths', async () => {
  const deletedPaths = [];
  const store = {
    kv: { delete: async () => true },
    fs: { delete: async (path) => { deletedPaths.push(path); } },
  };
  const result = await deleteResume(
    {
      id: 'abc',
      resumePath: '/user/AppData/app-1/resume.pdf',
      imagePath: '/user/AppData/app-1/preview.png',
    },
    store
  );
  assert.deepEqual(result, { deleted: true, failedFiles: [] });
  assert.deepEqual(deletedPaths, [
    '/user/AppData/app-1/resume.pdf',
    '/user/AppData/app-1/preview.png',
  ]);
});

test('deleteResume skips public mock resume paths', async () => {
  const deletedPaths = [];
  const store = {
    kv: { delete: async () => true },
    fs: { delete: async (path) => { deletedPaths.push(path); } },
  };
  const result = await deleteResume(
    { id: 'abc', resumePath: '/resumes/resume-1.pdf', imagePath: '/images/resume_01.png' },
    store
  );
  assert.deepEqual(result, { deleted: true, failedFiles: [] });
  assert.deepEqual(deletedPaths, []);
});

test('deleteResume returns deleted false when the KV delete fails after files are deleted', async () => {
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
  assert.equal(fsCalled, true);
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
