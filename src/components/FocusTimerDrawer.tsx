import React, { useEffect, useRef, useState } from 'react';
import { Check, Minus, Pause, Pencil, Play, Plus, RotateCcw, X } from 'lucide-react';
import { FOCUS_COMPLETE_REWARD, type FocusSession } from '../lib/types';

interface FocusTimerDrawerProps {
  open: boolean;
  onClose: () => void;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  mode: 'focus' | 'break';
  recentSessions: FocusSession[];
  onToggleRun: () => void;
  onReset: () => void;
  onSelectPreset: (minutes: number, mode: 'focus' | 'break') => void;
  onSetCustomSeconds: (seconds: number) => void;
}

function formatTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function parseTimerInput(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  if (cleaned.includes(':')) {
    const [mPart, sPart = '0'] = cleaned.split(':');
    const mins = Number(mPart);
    const secs = Number(sPart);
    if (!Number.isFinite(mins) || !Number.isFinite(secs) || mins < 0 || secs < 0) return null;
    const total = Math.round(mins * 60 + secs);
    return Math.min(360 * 60, Math.max(10, total));
  }
  const mins = Number(cleaned);
  if (!Number.isFinite(mins) || mins <= 0) return null;
  return Math.min(360 * 60, Math.max(10, Math.round(mins * 60)));
}

export function FocusTimerDrawer({
  open,
  onClose,
  secondsLeft,
  totalSeconds,
  isRunning,
  mode,
  recentSessions,
  onToggleRun,
  onReset,
  onSelectPreset,
  onSetCustomSeconds,
}: FocusTimerDrawerProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing) {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [editing]);

  useEffect(() => {
    if (!open) setEditing(false);
  }, [open]);

  if (!open) return null;

  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const startEdit = () => {
    setDraft(formatTimer(secondsLeft));
    setEditing(true);
  };

  const commitEdit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const parsed = parseTimerInput(draft);
    if (parsed !== null) {
      onSetCustomSeconds(parsed);
    }
    setEditing(false);
  };

  const adjustByMinutes = (deltaMins: number) => {
    const next = Math.min(360 * 60, Math.max(60, totalSeconds + deltaMins * 60));
    onSetCustomSeconds(next);
  };

  return (
    <div className="fixed top-16 right-4 z-50 w-76 max-w-[calc(100vw-2rem)] rounded-xl theme-surface border shadow-xl p-4 space-y-4 animate-panel">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold leading-tight">Focus Timer</h3>
          <p className="text-[11px] theme-muted">
            {mode === 'focus' ? `Complete for +${FOCUS_COMPLETE_REWARD} tokens & gift` : 'Short recovery break'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close timer"
          className="p-1 rounded-lg theme-muted hover:opacity-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Circular progress ring with clickable editable time */}
      <div className="flex flex-col items-center gap-2">
        <div className="relative w-36 h-36 flex items-center justify-center">
          <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128">
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="opacity-15"
            />
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke="var(--app-accent)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-300"
            />
          </svg>

          {editing ? (
            <form onSubmit={commitEdit} className="absolute flex flex-col items-center gap-1">
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setEditing(false);
                }}
                placeholder="110:00"
                aria-label="Custom timer duration"
                className="w-24 text-center text-lg font-bold font-mono-nums rounded-lg border theme-border theme-surface px-1.5 py-0.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded theme-accent-bg text-[10px] font-semibold"
              >
                <Check className="w-3 h-3" />
                Set
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={startEdit}
              title="Click to edit time (e.g. 45 or 110:00)"
              className="absolute flex flex-col items-center justify-center rounded-full w-24 h-24 group hover:bg-slate-500/10 transition-colors cursor-pointer"
            >
              <span className="text-2xl font-bold font-mono-nums tracking-tight">
                {formatTimer(secondsLeft)}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[10px] theme-muted group-hover:opacity-100 opacity-65 mt-0.5">
                <Pencil className="w-2.5 h-2.5" />
                Edit
              </span>
            </button>
          )}
        </div>

        {/* Quick -5m / +5m adjust buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => adjustByMinutes(-5)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border theme-border theme-subtle text-[11px] font-semibold hover:opacity-80"
          >
            <Minus className="w-3 h-3" />
            5m
          </button>
          <span className="text-[10px] theme-muted">Tap clock to type any time</span>
          <button
            type="button"
            onClick={() => adjustByMinutes(5)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border theme-border theme-subtle text-[11px] font-semibold hover:opacity-80"
          >
            <Plus className="w-3 h-3" />
            5m
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg theme-subtle text-xs">
        {[
          { label: '5m', mins: 5, m: 'break' as const },
          { label: '25m', mins: 25, m: 'focus' as const },
          { label: '60m', mins: 60, m: 'focus' as const },
          { label: '110m', mins: 110, m: 'focus' as const },
        ].map((p) => {
          const active = Math.round(totalSeconds / 60) === p.mins && mode === p.m;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setEditing(false);
                onSelectPreset(p.mins, p.m);
              }}
              className={`py-1 rounded-md font-mono-nums font-semibold transition-all ${
                active ? 'theme-surface shadow-sm' : 'theme-muted hover:opacity-80'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (editing) commitEdit();
            onToggleRun();
          }}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg theme-accent-bg text-xs font-semibold"
        >
          {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {isRunning ? 'Pause' : 'Start'}
        </button>
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            onReset();
          }}
          aria-label="Reset timer"
          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border theme-border text-xs font-semibold hover:opacity-80"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {recentSessions.length > 0 && (
        <div className="pt-2 border-t theme-border space-y-1">
          <div className="text-[11px] font-semibold theme-muted">Recent completed sessions</div>
          <div className="space-y-1 max-h-20 overflow-y-auto text-[11px] theme-muted font-mono-nums">
            {recentSessions.slice(0, 3).map((s) => (
              <div key={s.id} className="flex items-center justify-between">
                <span>{s.date} · {s.durationMinutes}m</span>
                <span>+{s.tokensEarned}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
