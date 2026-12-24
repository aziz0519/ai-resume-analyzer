import Navbar from "~/components/Navbar";
import type { Route } from "./+types/home";
import { resumes } from "../../constants";
import ResumeCard from "~/components/ResumeCard";
import { usePuterStore } from "~/lib/puter";
import { deleteResume, getResumeStats } from "~/lib/resume";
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
      {deleteError && <p role="alert">{deleteError}</p>}
      
    

    {!loadingResumes && resumes.length > 0 && (
      <div className="resumes-section">
        {resumes.map((resume) => (
        <ResumeCard key={resume.id} resume={resume} onDelete={handleDelete} />
              ))}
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
