import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { LIMITS, type StudyBlock } from '../lib/types';

interface BlockModalProps {
  open: boolean;
  editingBlock: StudyBlock | null;
  defaultDate: string;
  onClose: () => void;
  onSave: (payload: { date: string; time: string; hours: number; title: string; subject: string }) => void;
}

export function BlockModal({ open, editingBlock, defaultDate, onClose, onSave }: BlockModalProps) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('09:00');
  const [hours, setHours] = useState('1.5');

  useEffect(() => {
    if (!open) return;
    if (editingBlock) {
      setTitle(editingBlock.title);
      setSubject(editingBlock.subject);
      setDate(editingBlock.date);
      setTime(editingBlock.time);
      setHours(String(editingBlock.hours));
    } else {
      setTitle('');
      setSubject('');
      setDate(defaultDate);
      setTime('09:00');
      setHours('1.5');
    }
  }, [open, editingBlock, defaultDate]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const h = Math.min(Math.max(parseFloat(hours) || 1.5, LIMITS.BLOCK_HOURS_MIN), LIMITS.BLOCK_HOURS_MAX);
    onSave({
      date: date || defaultDate,
      time: /^[0-9]{2}:[0-9]{2}$/.test(time) ? time : '09:00',
      hours: h,
      title: trimmed.slice(0, LIMITS.BLOCK_TITLE_MAX),
      subject: subject.trim().slice(0, LIMITS.BLOCK_SUBJECT_MAX),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl theme-surface border shadow-2xl p-5 space-y-4 text-xs animate-panel"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">{editingBlock ? 'Edit Study Block' : 'Add Study Block'}</h3>
          <button type="button" onClick={onClose} aria-label="Close modal" className="p-1 rounded-lg theme-muted hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block font-semibold mb-1">Topic</label>
            <input
              type="text"
              required
              autoFocus
              maxLength={LIMITS.BLOCK_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Python Loops & List Comprehensions"
              className="w-full px-3 py-2 rounded-lg border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Subject (optional)</label>
            <input
              type="text"
              maxLength={LIMITS.BLOCK_SUBJECT_MAX}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Python, Calculus, History"
              className="w-full px-3 py-2 rounded-lg border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2 py-2 rounded-lg border theme-border theme-surface font-mono-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Start</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-2 py-2 rounded-lg border theme-border theme-surface font-mono-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Hours</label>
              <input
                type="number"
                step="0.25"
                min={LIMITS.BLOCK_HOURS_MIN}
                max={LIMITS.BLOCK_HOURS_MAX}
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full px-2 py-2 rounded-lg border theme-border theme-surface font-mono-nums"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border theme-border font-semibold hover:opacity-80"
          >
            Cancel
          </button>
          <button type="submit" className="px-4 py-1.5 rounded-lg theme-accent-bg font-semibold">
            {editingBlock ? 'Save Changes' : 'Add Block'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface AiPlanModalProps {
  open: boolean;
  selectedDate: string;
  defaultGoalHours: number;
  existingBlocks: StudyBlock[];
  onClose: () => void;
  onInsertBlocks: (blocks: Array<{ title: string; subject: string; time: string; hours: number }>) => void;
}

export function AiPlanModal({
  open,
  selectedDate,
  defaultGoalHours,
  existingBlocks,
  onClose,
  onInsertBlocks,
}: AiPlanModalProps) {
  const [topics, setTopics] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [goalHours, setGoalHours] = useState(String(defaultGoalHours));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setGoalHours(String(defaultGoalHours));
      setError(null);
    }
  }, [open, defaultGoalHours]);

  if (!open) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/plan-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: selectedDate,
          goalHours: parseFloat(goalHours) || defaultGoalHours,
          focusTopics: topics,
          startTime,
          existingBlocks: existingBlocks.map((b) => ({
            time: b.time,
            hours: b.hours,
            title: b.title,
            subject: b.subject,
            status: b.status,
          })),
        }),
      });
      const data = (await resp.json()) as {
        blocks?: Array<{ title: string; subject: string; time: string; hours: number }>;
        error?: string;
      };
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'Failed to generate study plan.');
      }
      if (!data.blocks || data.blocks.length === 0) {
        throw new Error('No blocks returned. Try describing your topics more clearly.');
      }
      onInsertBlocks(data.blocks);
      setTopics('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate plan right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleGenerate}
        className="w-full max-w-md rounded-xl theme-surface border shadow-2xl p-5 space-y-4 text-xs animate-panel"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <h3 className="text-sm font-bold">AI Plan Day ({selectedDate})</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="p-1 rounded-lg theme-muted hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="theme-muted leading-relaxed">
          Describe what you want to study and Gemini will schedule realistic blocks around anything already on your timetable.
        </p>

        <div className="space-y-3">
          <div>
            <label className="block font-semibold mb-1">Topics & Goals</label>
            <textarea
              rows={3}
              value={topics}
              onChange={(e) => setTopics(e.target.value)}
              placeholder="e.g., Revise C++ pointers, practice 5 LeetCode array problems, summarize Biology chapter 4"
              className="w-full px-3 py-2 rounded-lg border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border theme-border theme-surface font-mono-nums"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Total Hours</label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="10"
                value={goalHours}
                onChange={(e) => setGoalHours(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border theme-border theme-surface font-mono-nums"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border theme-border font-semibold hover:opacity-80"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg theme-accent-bg font-semibold disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loading ? 'Planning...' : 'Generate Blocks'}
          </button>
        </div>
      </form>
    </div>
  );
}

interface AiRoutineModalProps {
  open: boolean;
  weekDates: string[];
  defaultDailyHours: number;
  onClose: () => void;
  onInsertRoutine: (
    blocks: Array<{ date: string; title: string; subject: string; time: string; hours: number }>
  ) => void;
}

export function AiRoutineModal({
  open,
  weekDates,
  defaultDailyHours,
  onClose,
  onInsertRoutine,
}: AiRoutineModalProps) {
  const [subjects, setSubjects] = useState('Python, C++, DSA, Math');
  const [dailyHours, setDailyHours] = useState(String(defaultDailyHours));
  const [startTime, setStartTime] = useState('09:00');
  const [daysMode, setDaysMode] = useState<'week' | 'weekdays' | 'mon-sat'>('mon-sat');
  const [goal, setGoal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDailyHours(String(defaultDailyHours));
      setError(null);
    }
  }, [open, defaultDailyHours]);

  if (!open) return null;

  const targetDates =
    daysMode === 'week'
      ? weekDates
      : daysMode === 'mon-sat'
        ? weekDates.slice(1, 7)
        : weekDates.slice(1, 6);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjects.trim()) {
      setError('Enter at least one subject to build your routine.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/plan-routine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dates: targetDates,
          subjects: subjects.trim(),
          dailyHours: parseFloat(dailyHours) || defaultDailyHours,
          startTime,
          goal: goal.trim(),
        }),
      });
      const data = (await resp.json()) as {
        blocks?: Array<{ date: string; title: string; subject: string; time: string; hours: number }>;
        error?: string;
      };
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'Failed to generate weekly routine.');
      }
      if (!data.blocks || data.blocks.length === 0) {
        throw new Error('No study blocks returned. Please try again.');
      }
      onInsertRoutine(data.blocks);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate routine right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleGenerate}
        className="w-full max-w-md rounded-xl theme-surface border shadow-2xl p-5 space-y-4 text-xs animate-panel"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <h3 className="text-sm font-bold">Generate Weekly AI Routine</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-lg theme-muted hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="theme-muted leading-relaxed">
          Gemini will schedule your subjects across this week&apos;s calendar. Following each subject earns <strong>+1 token</strong>; missing one costs <strong>-2 tokens</strong>.
        </p>

        <div className="space-y-3">
          <div>
            <label className="block font-semibold mb-1">Subjects (comma-separated)</label>
            <input
              type="text"
              required
              value={subjects}
              onChange={(e) => setSubjects(e.target.value)}
              placeholder="e.g., Physics, Chemistry, Calculus, English"
              className="w-full px-3 py-2 rounded-lg border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Days to schedule</label>
              <select
                value={daysMode}
                onChange={(e) => setDaysMode(e.target.value as 'week' | 'weekdays' | 'mon-sat')}
                className="w-full px-2.5 py-2 rounded-lg border theme-border theme-surface"
              >
                <option value="mon-sat">Mon – Sat (Sun rest)</option>
                <option value="weekdays">Mon – Fri (Weekdays)</option>
                <option value="week">Sun – Sat (All 7 days)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Start time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border theme-border theme-surface font-mono-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Hours per day</label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="10"
                value={dailyHours}
                onChange={(e) => setDailyHours(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border theme-border theme-surface font-mono-nums"
              />
            </div>
            <div className="flex items-end pb-2 theme-muted font-mono-nums">
              {targetDates.length} days ({targetDates[0]?.slice(5)} → {targetDates[targetDates.length - 1]?.slice(5)})
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Goal or exam note (optional)</label>
            <textarea
              rows={2}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Focus more on weak topics like DSA recursion and Math integrals"
              className="w-full px-3 py-2 rounded-lg border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
            />
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border theme-border font-semibold hover:opacity-80"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg theme-accent-bg font-semibold disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loading ? 'Generating Routine...' : 'Generate Routine'}
          </button>
        </div>
      </form>
    </div>
  );
}
