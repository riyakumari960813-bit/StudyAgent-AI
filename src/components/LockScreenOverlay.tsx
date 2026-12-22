import React, { useState } from 'react';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { verifyPin } from '../lib/security';

interface LockScreenOverlayProps {
  locked: boolean;
  pinHash: string;
  pinSalt: string;
  ownerName: string;
  onUnlock: () => void;
  onSignOut: () => void;
  hasAccount: boolean;
}

export function LockScreenOverlay({
  locked,
  pinHash,
  pinSalt,
  ownerName,
  onUnlock,
  onSignOut,
  hasAccount,
}: LockScreenOverlayProps) {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (!locked) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.length < 4) {
      setError('Enter your 4–6 digit PIN.');
      return;
    }
    setChecking(true);
    setError(null);
    const ok = await verifyPin(pinInput, pinSalt, pinHash);
    setChecking(false);
    if (ok) {
      setPinInput('');
      onUnlock();
    } else {
      setError('Incorrect PIN. Please try again.');
      setPinInput('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/92 backdrop-blur-xl flex items-center justify-center p-4 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="w-full max-w-sm rounded-2xl theme-surface border shadow-2xl p-6 text-center space-y-5 animate-panel">
        <div className="w-14 h-14 mx-auto rounded-2xl theme-accent-soft flex items-center justify-center">
          <Lock className="w-7 h-7" style={{ color: 'var(--app-accent)' }} />
        </div>

        <div>
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold theme-muted mb-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Workspace Locked
          </div>
          <h2 className="text-lg font-extrabold font-display">{ownerName}’s Notes</h2>
          <p className="text-xs theme-muted mt-0.5">
            Enter your security PIN to view or edit your work.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            autoFocus
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
              if (error) setError(null);
            }}
            placeholder="••••"
            className="w-full text-center tracking-[0.6em] text-xl font-mono-nums py-3 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          />
          {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}
          <button
            type="submit"
            disabled={checking || pinInput.length < 4}
            className="w-full py-2.5 rounded-xl theme-accent-bg text-sm font-semibold disabled:opacity-50"
          >
            {checking ? 'Verifying...' : 'Unlock Workspace'}
          </button>
        </form>

        {hasAccount && (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 text-xs theme-muted hover:opacity-100"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out of this account
          </button>
        )}
      </div>
    </div>
  );
}
