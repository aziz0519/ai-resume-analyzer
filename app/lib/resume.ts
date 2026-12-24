export type ResumeSort = 'newest' | 'oldest' | 'score-desc' | 'score-asc';
export type ScoreFilter = 'all' | 'strong' | 'fair' | 'needs-work';

export interface ResumeStats {
  total: number;
  averageScore: number;
  bestScore: number;
}

export function filterResumes(
  resumes: Resume[],
  query: string,
  scoreFilter: ScoreFilter
): Resume[] {
  const normalizedQuery = query.trim().toLowerCase();

  return resumes.filter((resume) => {
    if (normalizedQuery) {
      const company = resume.companyName?.toLowerCase() ?? '';
      const jobTitle = resume.jobTitle?.toLowerCase() ?? '';
      if (!company.includes(normalizedQuery) && !jobTitle.includes(normalizedQuery)) {
        return false;
      }
    }

    const score = resume.feedback.overallScore;
    if (scoreFilter === 'strong') return score >= 70;
    if (scoreFilter === 'fair') return score >= 50 && score < 70;
    if (scoreFilter === 'needs-work') return score < 50;
    return true;
  });
}

const getTimestamp = (resume: Resume): number | null => {
  if (!resume.createdAt) return null;
  const timestamp = Date.parse(resume.createdAt);
  return Number.isFinite(timestamp) ? timestamp : null;
};

export function sortResumes(resumes: Resume[], sort: ResumeSort): Resume[] {
  const sorted = [...resumes];

  if (sort === 'score-desc') {
    return sorted.sort((a, b) => b.feedback.overallScore - a.feedback.overallScore);
  }
  if (sort === 'score-asc') {
    return sorted.sort((a, b) => a.feedback.overallScore - b.feedback.overallScore);
  }

  return sorted.sort((a, b) => {
    const aTime = getTimestamp(a);
    const bTime = getTimestamp(b);
    if (aTime === null && bTime === null) return 0;
    if (aTime === null) return 1;
    if (bTime === null) return -1;
    return sort === 'newest' ? bTime - aTime : aTime - bTime;
  });
}

export function getResumeStats(resumes: Resume[]): ResumeStats {
  if (resumes.length === 0) {
    return { total: 0, averageScore: 0, bestScore: 0 };
  }

  const scores = resumes.map((resume) => resume.feedback.overallScore);
  return {
    total: resumes.length,
    averageScore: Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length),
    bestScore: Math.max(...scores),
  };
}

const PUBLIC_ASSET_PREFIXES = ['/images/', '/resumes/'];

export const isPublicAssetPath = (path: string): boolean =>
  PUBLIC_ASSET_PREFIXES.some((prefix) => path.startsWith(prefix));

export interface ResumeStore {
  kv: { delete: (key: string) => Promise<boolean | undefined> };
  fs: { delete: (path: string) => Promise<void> };
}

export interface DeleteResumeResult {
  deleted: boolean;
  failedFiles: string[];
}

export async function deleteResume(
  resume: Pick<Resume, 'id' | 'resumePath' | 'imagePath'>,
  store: ResumeStore
): Promise<DeleteResumeResult> {
  const paths = [...new Set([resume.resumePath, resume.imagePath])].filter(
    (path) => path && !isPublicAssetPath(path)
  );
  const results = await Promise.allSettled(paths.map((path) => store.fs.delete(path)));
  const failedFiles = paths.filter((_, index) => results[index].status === 'rejected');
  if (failedFiles.length > 0) {
    return { deleted: false, failedFiles };
  }

  const deleted = await store.kv.delete(`resume:${resume.id}`);
  if (!deleted) {
    return { deleted: false, failedFiles: [] };
  }

  return { deleted: true, failedFiles: [] };
}
