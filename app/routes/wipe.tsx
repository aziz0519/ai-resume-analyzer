import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router';
import { usePuterStore } from '~/lib/puter'

const WipeApp = () => {
  const { auth, isLoading, puterReady, error, fs, kv } = usePuterStore();
  const navigate = useNavigate();
  const [ files, setFiles ] = useState<FSItem[]>([]);

  const loadFiles = useCallback(async () => {
    const files = await fs.readDir("./");
    setFiles(files ?? []);
  }, [fs]);

  useEffect(() => {
    if (puterReady && !isLoading && auth.isAuthenticated) {
      void loadFiles();
    }
  }, [auth.isAuthenticated, isLoading, loadFiles, puterReady]);

  useEffect(() => {
    if (!isLoading && !auth.isAuthenticated) {
      navigate("/auth?next=/wipe")
    }
  }, [auth.isAuthenticated, isLoading, navigate]);

  const handleDelete = async () => {
    await Promise.all(files.map((file) => fs.delete(file.path)));
    await kv.flush();
    await loadFiles();
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>Error {error}</div>
  }
  if (!puterReady || !auth.isAuthenticated) return null;

  return (
    <div>
      Authenticated as: {auth.user?.username}
      <div>Existing files:</div>
      <div className='flex flex-col gap-4'>
        {files.map((file) => (
          <div key={file.id} className='flex flex-row gap-4'>
            <p>{file.name}</p>
          </div>
        ))}
      </div>
      <button className='bg-blue-500 text-white px-4 py-2 rounded-md cursor-pointer'
      onClick={() => handleDelete()}>
        Wipe App Data
      </button>    
    </div>
  )
}

export default WipeApp
