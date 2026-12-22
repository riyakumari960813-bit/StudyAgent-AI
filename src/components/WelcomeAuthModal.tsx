import { LogIn, ShieldCheck, Smartphone, UserPlus } from 'lucide-react';

interface WelcomeAuthModalProps {
  open: boolean;
  googleBusy: boolean;
  onGoogleSignIn: () => Promise<void>;
  onOpenSignIn: () => void;
  onOpenSignUp: () => void;
  onRemindLater: (minutes: number) => void;
}

export function WelcomeAuthModal({
  open,
  googleBusy,
  onGoogleSignIn,
  onOpenSignIn,
  onOpenSignUp,
  onRemindLater,
}: WelcomeAuthModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{ backgroundColor: 'var(--app-bg)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to StudyAgent AI"
    >
      <div className="w-full max-w-md rounded-3xl theme-surface border shadow-2xl p-6 sm:p-8 space-y-6 animate-panel">
        {/* Brand & Intro */}
        <div className="text-center space-y-2.5">
          <div className="mx-auto w-14 h-14 rounded-2xl theme-accent-soft flex items-center justify-center">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight">
            StudyAgent AI
          </h1>
          <p className="text-xs sm:text-sm theme-muted leading-relaxed">
            Sync your notes, timetable, calendar, and tokens securely across your phone and laptop.
          </p>
        </div>

        {/* Device Sync Note */}
        <div className="rounded-2xl theme-subtle border theme-border p-3.5 flex items-center gap-3 text-xs">
          <Smartphone className="w-5 h-5 shrink-0" style={{ color: 'var(--app-accent)' }} />
          <span className="theme-muted leading-snug">
            New device or signed out? Sign in to restore your saved study workspace, or create a new account.
          </span>
        </div>

        {/* Primary Choices */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onOpenSignIn}
            className="w-full py-3 px-4 rounded-xl theme-accent-bg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95"
          >
            <LogIn className="w-4 h-4" />
            Already have an account? Sign In
          </button>

          <button
            type="button"
            onClick={onOpenSignUp}
            className="w-full py-3 px-4 rounded-xl border theme-border theme-surface text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors hover:bg-slate-500/5"
          >
            <UserPlus className="w-4 h-4" />
            Create New Account
          </button>

          <div className="flex items-center gap-3 py-1 text-[11px] theme-muted">
            <div className="flex-1 h-px bg-slate-300/60 dark:bg-slate-700" />
            <span>or quick sign in</span>
            <div className="flex-1 h-px bg-slate-300/60 dark:bg-slate-700" />
          </div>

          <button
            type="button"
            disabled={googleBusy}
            onClick={() => void onGoogleSignIn()}
            className="w-full py-2.5 px-4 rounded-xl border theme-border theme-subtle hover:opacity-90 flex items-center justify-center gap-2.5 text-sm font-semibold transition-all disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {googleBusy ? 'Connecting to Google...' : 'Continue with Google'}
          </button>
        </div>

        {/* Sign in later / remind me again options */}
        <div className="pt-2 border-t theme-border space-y-2 text-center">
          <button
            type="button"
            onClick={() => onRemindLater(15)}
            className="text-xs font-semibold hover:underline"
            style={{ color: 'var(--app-accent)' }}
          >
            Sign in later (remind me in 15 min)
          </button>
          <div className="flex items-center justify-center gap-1.5 text-[11px] theme-muted">
            <span>Remind again in:</span>
            {[
              { label: '5m', mins: 5 },
              { label: '15m', mins: 15 },
              { label: '1h', mins: 60 },
            ].map((opt) => (
              <button
                key={opt.mins}
                type="button"
                onClick={() => onRemindLater(opt.mins)}
                className="px-2 py-0.5 rounded-md border theme-border theme-subtle font-mono-nums font-semibold hover:opacity-90"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
