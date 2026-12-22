import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import {
  evaluatePasswordStrength,
  isValidEmailFormat,
  mapAuthError,
} from '../lib/security';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'signin' | 'signup' | 'reset';
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  googleBusy: boolean;
  onNotify: (msg: string) => void;
  onVerificationNeeded: (email: string) => void;
}

type AuthMode = 'signin' | 'signup' | 'reset';

export function AuthModal({
  open,
  initialMode = 'signin',
  onClose,
  onGoogleSignIn,
  googleBusy,
  onNotify,
  onVerificationNeeded,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setInfo(null);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const strength = evaluatePasswordStrength(password);

  const resetMessages = () => {
    setError(null);
    setInfo(null);
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    resetMessages();
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanEmail = email.trim();
    if (!isValidEmailFormat(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        setInfo('Password reset link sent. Check your inbox (and spam folder).');
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'signin') {
      if (!password) {
        setError('Please enter your password.');
        return;
      }
      setBusy(true);
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        if (!cred.user.emailVerified) {
          onVerificationNeeded(cred.user.email || cleanEmail);
          onClose();
          return;
        }
        onNotify('Signed in securely');
        onClose();
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    // Signup
    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (strength.score < 2) {
      setError('Please choose a stronger password with letters and numbers.');
      return;
    }

    setBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName.slice(0, 80) });
      await sendEmailVerification(cred.user);
      onVerificationNeeded(cleanEmail);
      onNotify('Account created! Please verify your email.');
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to StudyAgent AI"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl theme-surface border shadow-2xl animate-panel">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b theme-border flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold mb-1" style={{ color: 'var(--app-accent)' }}>
              <ShieldCheck className="w-4 h-4" />
              Protected Workspace Access
            </div>
            <h2 className="text-lg font-extrabold font-display">
              {mode === 'signin'
                ? 'Welcome back'
                : mode === 'signup'
                  ? 'Create your account'
                  : 'Reset password'}
            </h2>
            <p className="text-xs theme-muted mt-0.5">
              {mode === 'signin'
                ? 'Sign in to sync your private notes, calendar, and tokens.'
                : mode === 'signup'
                  ? 'Your study notes are encrypted in transit and strictly private to your account.'
                  : 'We will email you a secure password reset link.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 rounded-lg theme-muted hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Mode Tabs */}
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 p-1 rounded-xl theme-subtle border theme-border text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-1.5 rounded-lg transition-all ${
                  mode === 'signin' ? 'theme-surface shadow-sm' : 'theme-muted hover:opacity-80'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-1.5 rounded-lg transition-all ${
                  mode === 'signup' ? 'theme-surface shadow-sm' : 'theme-muted hover:opacity-80'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {/* Google Sign-In Button (Primary Recommended) */}
          {mode !== 'reset' && (
            <>
              <button
                type="button"
                disabled={googleBusy || busy}
                onClick={async () => {
                  resetMessages();
                  await onGoogleSignIn();
                }}
                className="w-full py-2.5 px-4 rounded-xl border theme-border theme-surface hover:opacity-90 flex items-center justify-center gap-2.5 text-sm font-semibold transition-all disabled:opacity-50"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                {googleBusy ? 'Connecting to Google...' : 'Continue with Google'}
              </button>

              <div className="flex items-center gap-3 text-[11px] theme-muted">
                <div className="flex-1 h-px bg-slate-300/60 dark:bg-slate-700" />
                <span>or with email</span>
                <div className="flex-1 h-px bg-slate-300/60 dark:bg-slate-700" />
              </div>
            </>
          )}

          {/* Error / Info Alerts */}
          {error && (
            <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          {/* Email/Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            {mode === 'signup' && (
              <div>
                <label className="block font-semibold mb-1">Full Name</label>
                <input
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">Password</label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="font-semibold hover:opacity-80"
                      style={{ color: 'var(--app-accent)' }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 theme-muted hover:opacity-100"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {mode === 'signup' && password.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1 rounded-full transition-all ${
                            strength.score >= lvl ? strength.colorClass : 'bg-slate-200 dark:bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-[11px] theme-muted">
                      Strength: <span className="font-semibold">{strength.label}</span> (use upper, lower, numbers & symbols)
                    </div>
                  </div>
                )}
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label className="block font-semibold mb-1">Confirm Password</label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || googleBusy}
              className="w-full py-2.5 px-4 rounded-xl theme-accent-bg text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 mt-1"
            >
              {mode === 'signin' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  {busy ? 'Signing in...' : 'Sign In'}
                </>
              ) : mode === 'signup' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  {busy ? 'Creating account...' : 'Create Account'}
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  {busy ? 'Sending link...' : 'Send Reset Link'}
                </>
              )}
            </button>
          </form>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="w-full text-center text-xs font-semibold theme-muted hover:opacity-100"
            >
              ← Back to Sign In
            </button>
          )}

          <p className="text-[11px] theme-muted text-center leading-relaxed">
            Strict owner-only database rules ensure nobody else can view, edit, or copy your study data.
          </p>
        </div>
      </div>
    </div>
  );
}
