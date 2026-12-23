import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkle, UserRound } from 'lucide-react';
import { isAppwriteConfigured, login, signup } from '@/lib/appwrite';
import type { User } from '@/lib/types';
import styles from './AuthScreen.module.css';

type Props = {
  checking: boolean;
  sessionError: string;
  onSignedIn: (user: User) => void;
};

export function AuthScreen({ checking, sessionError, onSignedIn }: Props) {
  const [creating, setCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const busy = checking || pending;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !isAppwriteConfigured) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email')).trim();
    const password = String(fields.get('password'));
    setPending(true);
    setError('');
    try {
      const user = creating ? await signup(String(fields.get('name')), email, password) : await login(email, password);
      onSignedIn(user);
    } catch (cause) {
      setError(
        cause instanceof TypeError
          ? 'Could not reach Appwrite. Check your connection and make sure this hostname is registered as a Web platform.'
          : cause instanceof Error
            ? cause.message
            : 'Unable to sign in. Please try again.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.brand}>
        <img src="/booksbury-icon.png" width="40" height="40" alt="" />
        booksbury
      </div>
      <section className={styles.panel} aria-labelledby="auth-title">
        <form className={styles.form} onSubmit={submit} method="post">
          <h1 id="auth-title">{creating ? 'Create your account' : 'Welcome back'}</h1>
          <p>
            {creating
              ? 'Study your flashcards on your phone and the web.'
              : 'Log in with your mobile account to see your flashcards.'}
          </p>
          {creating && (
            <label>
              Your name
              <span className={styles.field}>
                <UserRound aria-hidden size={20} />
                <input name="name" autoComplete="name" placeholder="Your name" maxLength={128} required />
              </span>
            </label>
          )}
          <label>
            Email address
            <span className={styles.field}>
              <Mail aria-hidden size={20} />
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                disabled={!isAppwriteConfigured}
                required
              />
            </span>
          </label>
          <div>
            <label htmlFor="password">Password</label>
            <div className={styles.field}>
              <LockKeyhole aria-hidden size={20} />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={creating ? 'new-password' : 'current-password'}
                placeholder={creating ? 'At least 8 characters' : 'Enter your password'}
                minLength={creating ? 8 : undefined}
                disabled={!isAppwriteConfigured}
                required
              />
              <button
                type="button"
                disabled={!isAppwriteConfigured}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>
          {(error || sessionError) && (
            <div className={styles.error} role="alert">
              {error || sessionError}
            </div>
          )}
          {!isAppwriteConfigured && (
            <div className={styles.error} role="status">
              Sign-in needs the Appwrite endpoint and project ID in apps/web/.env.local.
            </div>
          )}
          <button className={styles.submit} type="submit" aria-busy={busy} disabled={busy || !isAppwriteConfigured}>
            {pending ? 'Please wait…' : creating ? 'Create account' : 'Log in'}
            <ArrowRight size={20} aria-hidden />
          </button>
          {isAppwriteConfigured ? (
            <div className={styles.switchMode}>
              {creating ? 'Already have an account?' : 'New to Booksbury?'}{' '}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setCreating(!creating);
                  setShowPassword(false);
                  setError('');
                }}
              >
                {creating ? 'Log in' : 'Create an account'}
              </button>
            </div>
          ) : (
            <div className={styles.switchMode}>
              <button type="button" onClick={() => onSignedIn({ uid: 'demo', name: 'Demo', email: 'Local preview' })}>
                Open demo cards
              </button>
            </div>
          )}
        </form>
      </section>
      <aside className={styles.art} aria-hidden="true">
        <div className={styles.stack}>
          <div className={styles.mascot} />
          <Sparkle className={styles.spark} size={36} fill="currentColor" />
          <Sparkle className={styles.smallSpark} size={18} fill="currentColor" />
        </div>
        <strong>Make words stick.</strong>
      </aside>
    </main>
  );
}
