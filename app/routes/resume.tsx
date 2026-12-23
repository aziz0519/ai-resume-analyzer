import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router';
import ATS from '~/components/ATS';
import Details from '~/components/Details';
import Summary from '~/components/Summary';
import { usePuterStore } from '~/lib/puter'


export const meta = () => ([
    { title: 'Resumind | Review ' },
    { name: 'description', content: 'Detailed overview of your resume' },
])

const resume = () => {
  const { auth, isLoading, puterReady, error: storeError, fs, kv } = usePuterStore();
  const { isAuthenticated } = auth;
  const { id } = useParams();
  const [ imageUrl, setImageUrl ] = useState('');
  const [ resumeUrl, setResumeUrl ] = useState('');
  const [ feedback, setFeedback ] = useState< Feedback | null>(null);
  const [ loadError, setLoadError ] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !storeError && !isAuthenticated) navigate(`/auth?next=/resume/${id}`);
  }, [id, isLoading, storeError, isAuthenticated, navigate]);

  useEffect(() => {
    setImageUrl('');
    setResumeUrl('');
    setFeedback(null);
    setLoadError('');
    if (!puterReady || isLoading || !isAuthenticated || !id) return;

    let cancelled = false;
    let pdfUrl: string | undefined;
    let previewUrl: string | undefined;

    const loadResume = async () => {
      try {
        const savedResume = await kv.get(`resume:${id}`);
        if (cancelled) return;
        if (!savedResume) {
          setLoadError('Resume not found.');
          return;
        }

        const data: Resume = JSON.parse(savedResume);
        if (!data.feedback || !data.resumePath || !data.imagePath) {
          throw new Error('Incomplete resume');
        }

        const [resumeBlob, imageBlob] = await Promise.all([
          fs.read(data.resumePath),
          fs.read(data.imagePath),
        ]);
        if (cancelled) return;
        if (!resumeBlob || !imageBlob) throw new Error('Missing resume files');

        pdfUrl = URL.createObjectURL(new Blob([resumeBlob], { type: 'application/pdf' }));
        previewUrl = URL.createObjectURL(imageBlob);
        setResumeUrl(pdfUrl);
        setImageUrl(previewUrl);
        setFeedback(data.feedback);
      } catch {
        if (!cancelled) setLoadError('Unable to load this resume.');
      }
    };

    void loadResume();
    return () => {
      cancelled = true;
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [id, puterReady, isLoading, isAuthenticated, fs, kv]);


  return (
    <main className='pt-8!'>
      <nav className='resume-nav'>
        <Link to='/' className='back-button'>
          <img src="/icons/back.svg" alt="logo" className='w-2.5 h-2.5' />
          <span className='text-gray-800 text-sm font-semibold'>Back to Homepage</span>
        </Link>
      </nav>
      <div className='flex flex-row w-full max-lg:flex-col-reverse'>
        <section>
           {imageUrl && resumeUrl && (
                <div className="animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[90%] max-wxl:h-fit w-fit">
                    <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                        <img
                            src={imageUrl}
                            className="w-full h-full object-contain rounded-2xl"
                            title="resume"
                        />
                    </a>
                </div>
                    )}
        </section>
        <section>
          <h2 className='text-4xl text-black! font-bold'>Resume Review</h2>
          {feedback ? (
            <div className='flex flex-col gap-8 animate-in fade-in duration-1000'>
              <Summary feedback={feedback} />
              <ATS score={feedback.ATS.score || 0 } suggestions={feedback.ATS.tips || []} />
              <Details feedback={feedback} />
            </div>
          ) : loadError || storeError ? (
            <p role="alert">{loadError || 'Unable to load this resume.'}</p>
          ) : (
            <img src="/images/resume-scan-2.gif" className="w-full" alt="Loading resume" />
          )}
        </section>
      </div>
    </main>
  )
}

export default resume
