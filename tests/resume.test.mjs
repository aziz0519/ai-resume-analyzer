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
