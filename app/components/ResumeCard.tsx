import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import ScoreCircle from './ScoreCircle'
import { usePuterStore } from '~/lib/puter'

const isPublicImage = (path: string) => path.startsWith('/images/');

const ResumeCard = ({ resume, onDelete } : { resume: Resume; onDelete?: (resume: Resume) => Promise<void> }) => {
    const { id, companyName, jobTitle, feedback, imagePath } = resume;
    const fs = usePuterStore((state) => state.puterReady ? state.fs : null);
    const [resumeUrl, setResumeUrl] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);
    const previewUrl = isPublicImage(imagePath) ? imagePath : resumeUrl;

    useEffect(() => {
        setResumeUrl('');
        if (!fs || isPublicImage(imagePath)) return;

        let cancelled = false;
        let objectUrl: string | undefined;
        const loadResume = async () => {
            try {
                const blob = await fs.read(imagePath);
                if (cancelled || !blob) return;
                objectUrl = URL.createObjectURL(blob);
                setResumeUrl(objectUrl);
            } catch {
                // Leave the preview hidden if the image cannot be read.
            }
        };

        void loadResume();
        return () => {
            cancelled = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [imagePath, fs]);

    const handleDelete = async () => {
        if (!onDelete) return;
        if (!window.confirm('Delete this resume? This cannot be undone.')) return;
        setIsDeleting(true);
        try {
            await onDelete(resume);
        } finally {
            setIsDeleting(false);
        }
    };

  return (
    <div className='resume-card animate-in fade-in duration-1000 relative'>
        <Link to={`/resume/${id}`} className='flex flex-col gap-8 h-full'>
            <div className='resume-card-header'>
                <div className='flex flex-col gap-2'>
                    {companyName && <h2 className="text-black! font-bold wrap-break-word">{companyName}</h2>}
                    {jobTitle && <h3 className="text-lg wrap-break-word text-gray-500">{jobTitle}</h3>}
                    {!companyName && !jobTitle && <h2 className="text-black! font-bold">Resume</h2>}
                </div>
                <div className='shrink-0'>
                    <ScoreCircle score={feedback.overallScore} />
                </div>
            </div>
            {previewUrl && (
                <div className='gradient-border animate-in fade-in duration-1000'>
                    <div className='w-full h-full'>
                        <img 
                        src={previewUrl}
                        alt="resume" 
                        className='w-full 
                        h-87.5 
                        max-sm:h-50 
                        object-cover object-top' 
                        />

                    </div>

                </div>
            ) }
        </Link>
        {onDelete && (
            <button
                type='button'
                onClick={handleDelete}
                disabled={isDeleting}
                aria-label={`Delete resume${companyName ? ` for ${companyName}` : ''}`}
                className='absolute bottom-4 right-4 z-10 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-red-600 shadow-sm hover:bg-red-50 disabled:opacity-50'
            >
                {isDeleting ? 'Deleting...' : 'Delete'}
            </button>
        )}
    </div>
  )
}

export default ResumeCard