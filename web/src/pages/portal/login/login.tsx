import OrbitHeroComponent from 'components/orbit-hero/orbit-hero';
import SpinnerComponent from 'components/spinner/spinner';
import { KeyRound } from 'lucide-react';
import type { Maybe } from 'models';
import { useIdentityContext } from 'modules/identity/identity-hooks';
import type { IdentityContextProps } from 'modules/identity/identity-models';
import { PasskeyError } from 'modules/identity/identity-passkeys';
import identityService from 'modules/identity/identity-service';
import { t } from 'modules/language/language-service';
import { useEffect, useState, type FormEvent, type JSX } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { messageOf } from 'utils/errors';

/**
 * @type SignInMode
 * @description Whether the page signs in with a passkey, or creates the first one with the enrollment token.
 */
type SignInMode = 'signIn' | 'enroll';

/**
 * @function LoginPage
 * @description The portal's door: the sun with the apps turning around it, and nothing else to read. Touching the sun
 * signs in with a passkey (Face ID or Touch ID on an Apple device), without dwelling on how; the sun shows the sign-in
 * under way and shakes when it fails, the reason written below it. While
 * the server has an enrollment token set, it also offers to create a passkey with it, which is how the first one is made.
 * Once signed in, it goes back to the page asked for.
 *
 * @returns {JSX.Element} The sign-in page
 */
function LoginPage(): JSX.Element {
    const { status, signIn, enroll }: IdentityContextProps = useIdentityContext();
    const location = useLocation();
    const [mode, setMode] = useState<SignInMode>('signIn');
    const [isEnrollmentOpen, setIsEnrollmentOpen] = useState(false);
    const [token, setToken] = useState('');
    const [error, setError] = useState<Maybe<string>>(null);
    const [isWorking, setIsWorking] = useState(false);
    const [failures, setFailures] = useState(0);

    useEffect(() => {
        let isCurrent = true;

        identityService.isEnrollmentOpen().then((open: boolean) => {
            if (isCurrent) {
                setIsEnrollmentOpen(open);
            }
        }).catch(() => undefined);

        return () => {
            isCurrent = false;
        };
    }, []);

    /**
     * @function attempt
     * @description Runs a passkey request, saying why it failed and shaking the sun unless the person dismissed it.
     */
    const attempt = async (request: () => Promise<void>): Promise<void> => {
        setIsWorking(true);
        setError(null);

        try {
            await request();
        } catch (failure: unknown) {
            setIsWorking(false);

            if (failure instanceof PasskeyError && failure.isCancelled) {
                return;
            }

            setError(messageOf(failure));
            setFailures((count: number) => count + 1);
        }
    };

    /**
     * @function submitToken
     * @description Creates the passkey with the token typed in.
     */
    const submitToken = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();

        if (token.trim() !== '') {
            void attempt(() => enroll(token.trim()));
        }
    };

    /**
     * @function switchTo
     * @description Switches between signing in and creating the first passkey, forgetting the last error
     *
     * @param {SignInMode} next What the page does next
     */
    const switchTo = (next: SignInMode): void => {
        setError(null);
        setMode(next);
    };

    /**
     * @function signInWithPasskey
     * @description Signs in with a passkey, when the sun is touched.
     */
    const signInWithPasskey = (): void => {
        void attempt(signIn);
    };

    if (status === 'signedIn') {
        const from: unknown = location.state !== null && typeof location.state === 'object' && 'from' in location.state ? location.state.from : null;

        return <Navigate to={typeof from === 'string' && from.startsWith('/') ? from : '/'} replace />;
    }

    return (
        <main className='flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-10'>
            <div className='w-full max-w-[560px] animate-rise text-center'>
                <div className='-my-[38px] scale-[0.8] sm:my-0 sm:scale-100'>
                    <OrbitHeroComponent label={t('signIn.action')} isWorking={isWorking && mode === 'signIn'} failures={failures} onActivate={mode !== 'signIn' ? null : signInWithPasskey} />
                </div>

                {mode !== 'signIn' ? (
                    <form className='mx-auto mt-10 max-w-[380px] text-left' onSubmit={submitToken}>
                        <p className='text-center text-[15px] text-ink-secondary'>{t('signIn.setUpPrompt')}</p>
                        <label htmlFor='enrollment-token' className='field-label mt-6'>{t('signIn.token')}</label>
                        <input id='enrollment-token' type='password' autoComplete='off' spellCheck={false} value={token} disabled={isWorking} onChange={(event) => setToken(event.target.value)} className='field font-mono' />
                        <button type='submit' className='button-primary mt-5' disabled={isWorking || token.trim() === ''}>
                            <KeyRound size={19} strokeWidth={2.3} />
                            {t('signIn.create')}
                        </button>
                        <div className='text-center'>
                            <button type='button' className='mt-5 text-[15px] font-medium text-accent hover:text-accent-strong' onClick={() => switchTo('signIn')}>
                                {t('signIn.back')}
                            </button>
                        </div>
                    </form>
                ) : (
                    isEnrollmentOpen && (
                        <button type='button' className='mt-6 text-[15px] font-medium text-accent hover:text-accent-strong' onClick={() => switchTo('enroll')}>
                            {t('signIn.setUp')}
                        </button>
                    )
                )}

                <div className='mt-6 flex min-h-6 items-center justify-center'>
                    {isWorking && mode !== 'signIn' ? (
                        <SpinnerComponent />
                    ) : error !== null && <p className='text-[15px] text-negative-text' role='alert'>{error}</p>}
                </div>
            </div>
        </main>
    );
}

export default LoginPage;
