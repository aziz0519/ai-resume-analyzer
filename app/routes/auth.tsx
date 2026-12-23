import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router';
import { usePuterStore } from '~/lib/puter'

const getDestination = (next: string | null) => {
    if (next && /^\/(?![\/\\])/.test(next) && !/[\t\n\r\\]/.test(next)) {
        const { pathname, search, hash } = new URL(next, window.location.origin);
        if (!pathname.startsWith('//')) return pathname + search + hash;
    }

    return '/';
};

export const meta = () => ([
    { title: 'Resumind | Auth' },
    { name: 'description', content: 'Log into your account'}
])

const Auth = () => {
    const { isLoading, error, auth } = usePuterStore();
    const location = useLocation();
    const next = new URLSearchParams(location.search).get('next');
    const navigate = useNavigate();

    useEffect(() => {
        if (isLoading || !auth.isAuthenticated) return;
        navigate(getDestination(next), { replace: true });
    }, [auth.isAuthenticated, isLoading, navigate, next]);

    const handleSignIn = async () => {
        if (await auth.signIn()) {
            window.location.replace(getDestination(next));
        }
    };

  return (
    <main className="bg-[url('/images/bg-auth.svg')] bg-cover min-h-screen flex items-center justify-center">
        <div className='gradient-border shadow-lg'>
            <section className='flex flex-col gap-8 bg-white rounded-2xl p-10'>
                <div className='flex flex-col items-center gap-2 text-center'>
                    <h1>Welcome</h1>
                    <h2>Log In to Continue your Job Journey</h2>
                </div>
                <div>
                    {isLoading ? (
                        <button className='auth-button animate-pulse'>
                            <p>Signing you in...</p>
                        </button>

                    ) : (
                        <>
                            {auth.isAuthenticated ? (
                                <button className='auth-button' onClick={auth.signOut}>
                                    <p>Log Out</p>
                                </button>
                                ) : (
                                <button className='auth-button' onClick={handleSignIn}>
                                    <p>Log In</p>
                                </button>
                                    
                                )}
                        </>
                    )}
                </div>
                {error && <p role="alert">{error}</p>}
            </section>
        </div>
    </main>
  )
}

export default Auth
