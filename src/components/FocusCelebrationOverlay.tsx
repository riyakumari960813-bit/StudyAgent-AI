import { useEffect, useMemo } from 'react';
import { BookOpen, CheckCircle2, Clock, Coins, Coffee, FilePenLine, Play, X } from 'lucide-react';

interface FocusCelebrationOverlayProps {
  open: boolean;
  mode: 'focus' | 'break';
  completedMinutes: number;
  baseTokens: number;
  todaySessions: number;
  todayMinutes: number;
  onStartBreak: () => void;
  onStartNextFocus: () => void;
  onOpenNotes: () => void;
  onClose: () => void;
}

const STUDY_PROMPTS = [
  'Quick recall: jot down 2 key concepts from memory before taking a break.',
  'Pause for a moment — summarize what you just studied in one short sentence.',
  'Stand up, stretch, and hydrate for 2 minutes to keep your focus sharp.',
  'Note one tricky question you want to revisit during your next session.',
];

export function FocusCelebrationOverlay({
  open,
  mode,
  completedMinutes,
  baseTokens,
  todaySessions,
  todayMinutes,
  onStartBreak,
  onStartNextFocus,
  onOpenNotes,
  onClose,
}: FocusCelebrationOverlayProps) {
  const prompt = useMemo(() => {
    const idx = (todaySessions + completedMinutes) % STUDY_PROMPTS.length;
    return STUDY_PROMPTS[idx];
  }, [todaySessions, completedMinutes]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isFocus = mode === 'focus';
  const formattedToday =
    todayMinutes >= 60
      ? `${Math.floor(todayMinutes / 60)}h ${todayMinutes % 60}m`
      : `${todayMinutes}m`;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isFocus ? 'Study session complete' : 'Break complete'}
    >
      <div className="relative w-full max-w-md rounded-2xl theme-surface border shadow-2xl p-6 space-y-5 animate-panel">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close session summary"
          className="absolute top-4 right-4 p-1.5 rounded-lg theme-muted hover:opacity-100"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Status Header */}
        <div className="flex items-start gap-3.5 pr-8">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isFocus
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
            }`}
          >
            {isFocus ? <CheckCircle2 className="w-6 h-6" /> : <BookOpen className="w-6 h-6" />}
          </div>
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide theme-muted">
              {isFocus ? 'Study Session Complete' : 'Break Finished'}
            </p>
            <h2 className="text-xl font-extrabold font-display tracking-tight leading-snug">
              {isFocus ? 'Time is up — good focus!' : 'Ready to get back to studying?'}
            </h2>
          </div>
        </div>

        {/* Clean Study Stats */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl theme-subtle border theme-border p-3 space-y-1">
            <Clock className="w-4 h-4 mx-auto theme-muted" />
            <div className="text-sm font-bold font-mono-nums">{completedMinutes}m</div>
            <div className="text-[10px] theme-muted">This session</div>
          </div>

          <div className="rounded-xl theme-subtle border theme-border p-3 space-y-1">
            <BookOpen className="w-4 h-4 mx-auto theme-muted" />
            <div className="text-sm font-bold font-mono-nums">{formattedToday}</div>
            <div className="text-[10px] theme-muted">
              Today ({todaySessions})
            </div>
          </div>

          <div className="rounded-xl theme-subtle border theme-border p-3 space-y-1">
            {isFocus ? (
              <>
                <Coins className="w-4 h-4 mx-auto text-amber-500" />
                <div className="text-sm font-bold font-mono-nums text-emerald-600 dark:text-emerald-400">
                  +{baseTokens}
                </div>
                <div className="text-[10px] theme-muted">Tokens earned</div>
              </>
            ) : (
              <>
                <Coffee className="w-4 h-4 mx-auto text-sky-500" />
                <div className="text-sm font-bold">Done</div>
                <div className="text-[10px] theme-muted">Break over</div>
              </>
            )}
          </div>
        </div>

        {/* Study Reflection Prompt */}
        <div className="rounded-xl border theme-border theme-subtle px-4 py-3 text-xs leading-relaxed theme-muted">
          <span className="font-semibold text-[var(--app-text)]">Study check: </span>
          {prompt}
        </div>

        {/* Purposeful Study Next-Step Actions */}
        <div className="space-y-2">
          {isFocus ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onStartBreak}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl theme-accent-bg text-xs font-semibold"
                >
                  <Coffee className="w-3.5 h-3.5" />
                  Start 5m Break
                </button>
                <button
                  type="button"
                  onClick={onOpenNotes}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border theme-border theme-surface text-xs font-semibold hover:bg-slate-500/5"
                >
                  <FilePenLine className="w-3.5 h-3.5" />
                  Open Notepad
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 rounded-xl text-xs font-semibold theme-muted hover:opacity-100"
              >
                Done
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onStartNextFocus}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl theme-accent-bg text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                Start Focus
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-2.5 px-3 rounded-xl border theme-border theme-surface text-xs font-semibold hover:bg-slate-500/5"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
