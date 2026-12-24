import Navbar from "~/components/Navbar";
import type { Route } from "./+types/home";
import { resumes } from "../../constants";
import ResumeCard from "~/components/ResumeCard";
import { usePuterStore } from "~/lib/puter";
import { deleteResume, filterResumes, getResumeStats, sortResumes, type ResumeSort, type ScoreFilter } from "~/lib/resume";
import { Link, useNavigate } from "react-router";
import { useEffect, useMemo, useState } from "react";
import { setLayerDimensions } from "pdfjs-dist";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Resumind" },
    { name: "description", content: "Smart Feedback for your dream job!" },
  ];
}

export default function Home() {
  const { auth, isLoading, puterReady, fs, kv } = usePuterStore();
  const navigate = useNavigate();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loadingResumes, setLoadingResumes] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [scoreFilter, setScoreFilter] = useState<ScoreFilter>('all');
  const [sortBy, setSortBy] = useState<ResumeSort>('newest');

  useEffect(() => {
    if (!isLoading && !auth.isAuthenticated) {
      navigate('/auth?next=/', { replace: true });
    }
  }, [auth.isAuthenticated, isLoading, navigate]);

  useEffect(() => {
    if (!puterReady || isLoading || !auth.isAuthenticated) return;

    const loadResumes = async () => {
      setLoadingResumes(true);

      const resumes = (await kv.list('resume:*', true)) as KVItem[];

      const parsedResumes = resumes?.map((resume) => (
        JSON.parse(resume.value) as Resume
      ))
      setResumes(parsedResumes || []);
      setLoadingResumes(false);
      
    }
    loadResumes();
  }, [auth.isAuthenticated, isLoading, kv, puterReady]);

  const stats = useMemo(() => getResumeStats(resumes), [resumes]);
  const visibleResumes = useMemo(
    () => sortResumes(filterResumes(resumes, searchQuery, scoreFilter), sortBy),
    [resumes, searchQuery, scoreFilter, sortBy]
  );

  const handleDelete = async (resume: Resume) => {
    setDeleteError('');
    try {
      const result = await deleteResume(resume, { kv, fs });
      if (!result.deleted) {
        setDeleteError('Failed to delete the resume. Please try again.');
        return;
      }
      setResumes((prev) => prev.filter((item) => item.id !== resume.id));
      if (result.failedFiles.length > 0) {
        setDeleteError('Resume removed, but some stored files could not be deleted.');
      }
    } catch {
      setDeleteError('Failed to delete the resume. Please try again.');
    }
  };

  return <main className="bg-[url('/images/bg-main.svg')] bg-cover">
    <Navbar/>
    <section className="main-section">
      <div className="page-heading py-16">
        <h1>Track Your Applications & Resume Ratings</h1>
        {!loadingResumes && resumes?.length === 0 ? (
          <h2>No resumes found. Upload your first resume to get feedback</h2>
        ):(
          <h2>Review your submissions and check AI-powered feedback.</h2>
        )}
      </div>
      {loadingResumes && (
        <div className="flex flex-col items-center justify-center">
          <img src="/images/resume-scan-2.gif" className="w-50" />
        </div>
      )}
      {!loadingResumes && resumes.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-[1200px]">
          <div className="bg-white rounded-2xl shadow-md p-6 text-center">
            <p className="text-sm text-gray-500">Total Resumes</p>
            <p className="text-3xl font-bold">{stats.total}</p>
          </div>
          <div className="bg-white rounded-2xl shadow-md p-6 text-center">
            <p className="text-sm text-gray-500">Average Score</p>
            <p className="text-3xl font-bold">{stats.averageScore}/100</p>
          </div>
          <div className="bg-white rounded-2xl shadow-md p-6 text-center">
            <p className="text-sm text-gray-500">Best Score</p>
            <p className="text-3xl font-bold">{stats.bestScore}/100</p>
          </div>
        </div>
      )}
      {!loadingResumes && resumes.length > 0 && (
        <div className="flex flex-col gap-4 w-full max-w-[1200px]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="form-div">
              <label htmlFor="resume-search">Search</label>
              <input
                id="resume-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Company or job title"
              />
            </div>
            <div className="form-div">
              <label htmlFor="score-filter">Score</label>
              <select
                id="score-filter"
                value={scoreFilter}
                onChange={(e) => setScoreFilter(e.target.value as ScoreFilter)}
                className="w-full p-4 inset-shadow rounded-2xl bg-white"
              >
                <option value="all">All scores</option>
                <option value="strong">Strong (70+)</option>
                <option value="fair">Fair (50-69)</option>
                <option value="needs-work">Needs work (below 50)</option>
              </select>
            </div>
            <div className="form-div">
              <label htmlFor="resume-sort">Sort by</label>
              <select
                id="resume-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ResumeSort)}
                className="w-full p-4 inset-shadow rounded-2xl bg-white"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="score-desc">Highest score</option>
                <option value="score-asc">Lowest score</option>
              </select>
            </div>
          </div>
          <p className="text-sm text-gray-500">Showing {visibleResumes.length} of {resumes.length} resumes</p>
        </div>
      )}
      {deleteError && <p role="alert">{deleteError}</p>}
      
    

    {!loadingResumes && visibleResumes.length > 0 && (
      <div className="resumes-section">
        {visibleResumes.map((resume) => (
        <ResumeCard key={resume.id} resume={resume} onDelete={handleDelete} />
              ))}
      </div>
    )}
    {!loadingResumes && resumes.length > 0 && visibleResumes.length === 0 && (
      <div className="flex flex-col items-center justify-center gap-4">
        <p className="text-lg text-gray-500">No resumes match your search or filter.</p>
        <button
          type="button"
          className="primary-button w-fit"
          onClick={() => {
            setSearchQuery('');
            setScoreFilter('all');
          }}
        >
          Clear filters
        </button>
      </div>
    )}
    {!loadingResumes && resumes?.length === 0 && (
      <div className="flex flex-col items-center justify-center mt-10 gap-4">
        <Link to="/upload" className="primary-button w-fit text-xl font-semibold">
        Upload Resume
        </Link>
      </div>
    )}

    </section>
  </main>;
}
