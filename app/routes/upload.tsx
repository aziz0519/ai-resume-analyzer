import React, { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router';
import FileUploader from '~/components/FileUploader';
import Navbar from '~/components/Navbar'
import { isFeedback } from '~/lib/feedback';
import { convertPdfToImage } from '~/lib/pdf2img';
import { usePuterStore } from '~/lib/puter'
import { generateUUID } from '~/lib/utils';
import { prepareInstructions } from '../../constants';

const upload = () => {
  const { auth, isLoading, fs, ai, kv } = usePuterStore();
  const navigate = useNavigate();
  const [ isProcessing, setIsProcessing ] = useState(false);
  const [ statusText, setStatusText ] = useState('');
  const [ errorMessage, setErrorMessage ] = useState('');
  const [ file, setFile ] = useState<File | null>(null);

  const handleFileSelect = (file: File | null) => (
    setFile(file)
  )

  const handleAnalyze = async ({ companyName, jobTitle, jobDescription, file }: { companyName: string, jobTitle: string, jobDescription: string, file: File }) => {
    setIsProcessing(true);
    setErrorMessage('');
    const uploadedPaths: string[] = [];
    let resumeSaved = false;

    try {
      setStatusText('Uploading the file...');
      const uploadedFile = await fs.upload([file]);
      if (!uploadedFile) throw new Error('Failed to upload the resume.');
      uploadedPaths.push(uploadedFile.path);

      setStatusText('Converting to image...');
      const imageFile = await convertPdfToImage(file);
      if (!imageFile.file) {
        throw new Error(imageFile.error || 'Failed to convert the PDF to an image.');
      }

      const uploadedImage = await fs.upload([imageFile.file]);
      if (!uploadedImage) throw new Error('Failed to upload the resume preview.');
      uploadedPaths.push(uploadedImage.path);

      setStatusText('Analyzing...');
      const response = await ai.feedback(
        uploadedFile.path,
        prepareInstructions({ jobTitle, jobDescription })
      );
      if (!response) throw new Error('Failed to analyze the resume.');

      const feedbackText = typeof response.message.content === 'string'
        ? response.message.content
        : response.message.content[0]?.text;
      if (!feedbackText) throw new Error('The analysis returned no feedback.');

      const feedback: unknown = JSON.parse(feedbackText);
      if (!isFeedback(feedback)) throw new Error('The analysis returned invalid feedback. Please try again.');

      const uuid = generateUUID();
      const data: Resume = {
        id: uuid,
        resumePath: uploadedFile.path,
        imagePath: uploadedImage.path,
        companyName,
        jobTitle,
        feedback,
        createdAt: new Date().toISOString(),
      };

      setStatusText('Saving analysis...');
      const saved = await kv.set(`resume:${uuid}`, JSON.stringify(data));
      if (!saved) throw new Error('Failed to save the analysis.');
      resumeSaved = true;

      setStatusText('Analysis complete, redirecting...');
      navigate(`/resume/${uuid}`);
    } catch (error) {
      let message = error instanceof Error ? error.message : 'Resume analysis failed.';
      if (!resumeSaved && uploadedPaths.length > 0) {
        const cleanupResults = await Promise.allSettled(
          uploadedPaths.map((path) => fs.delete(path))
        );
        if (cleanupResults.some((result) => result.status === 'rejected')) {
          message += ' Some uploaded files could not be removed.';
        }
      }
      setErrorMessage(message);
    } finally {
      setIsProcessing(false);
    }
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isProcessing) return;

    const formData = new FormData(e.currentTarget);

    const companyName = formData.get('company-name') as string;
    const jobTitle = formData.get('job-title') as string;
    const jobDescription = formData.get('job-description') as string;

    if (!file) {
      setErrorMessage('Select a PDF resume before analyzing.');
      return;
    }

    void handleAnalyze({ companyName, jobTitle, jobDescription, file });
  }

  

  return (
    <main className="bg-[url('/images/bg-main.svg')] bg-cover">
       <Navbar/>
       <section className='main-section'>
        <div className='page-heading py-16'>
            <h1>Smart Feedback for your Dream Job</h1>
            {isProcessing ? (
                <>
                    <h2>{statusText}</h2>
                    <img src="/images/resume-scan.gif" className='w-full' alt="Analyzing resume" />
                </>
              
                ) : (
                    <h2>Drop your resume for an ATS score and improvement tips</h2>

                )}
                {errorMessage && <p role="alert">{errorMessage}</p>}
                <form id='upload-form' onSubmit={handleSubmit} hidden={isProcessing}>
                    <div className='form-div'>
                        <label htmlFor='company-name'>Company Name</label>
                        <input type="text" name="company-name" placeholder='Company name' id="company-name" />
                    </div>
                    <div className='form-div'>
                        <label htmlFor='job-title'>Job Title</label>
                        <input type="text" name="job-title" placeholder='Job Title' id="job-title" />
                    </div>
                    <div className='form-div'>
                        <label htmlFor='job-description'>Job Description</label>
                        <textarea rows={5} name='job-description' placeholder='Job Description' id="job-description" />
                    </div>
                    <div className='form-div'>
                        <label htmlFor='upload'>Upload</label>
                        <FileUploader key={file?.name ?? 'no-file'} onFileSelect={handleFileSelect} />
                    </div>
                    <button className='primary-button' type='submit' disabled={isProcessing}>
                        Analyze Resume
                    </button>
                </form>

        </div>
       </section>
    </main>

  )
}

export default upload
