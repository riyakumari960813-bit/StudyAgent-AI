import { useState } from 'react';
import {
  Archive,
  CalendarDays,
  ChevronRight,
  Clock,
  Coins,
  FilePenLine,
  Lock,
  MessageSquare,
  RefreshCw,
  Settings,
  Timer,
} from 'lucide-react';
import { formatDateHeading } from '../lib/types';

export type AppPage = 'home' | 'tutor' | 'calendar' | 'notepad' | 'timetable' | 'notes' | 'settings';

const QUOTE_INDEX_KEY = 'studyagent_last_quote_idx';

const MOTIVATIONAL_QUOTES: ReadonlyArray<{ text: string; author: string }> = [
  { text: 'The future belongs to those who believe in the beauty of their dreams.', author: 'Eleanor Roosevelt' },
  { text: 'Your future is created by what you do today, not tomorrow.', author: 'Robert Kiyosaki' },
  { text: 'Dream big, start small, and stay consistent every single day.', author: 'StudyAgent' },
  { text: 'Small daily improvements over time lead to stunning results.', author: 'Robin Sharma' },
  { text: 'Do not wait for the perfect moment. Take the moment and make it perfect.', author: 'Zoey Sayward' },
  { text: 'Discipline is choosing between what you want now and what you want most.', author: 'Abraham Lincoln' },
  { text: 'It always seems impossible until it is done.', author: 'Nelson Mandela' },
  { text: 'You do not have to be great to start, but you have to start to be great.', author: 'Zig Ziglar' },
  { text: 'Focus on your goal. Do not look in any direction but ahead.', author: 'Unknown' },
  { text: 'Believe you can and you are halfway there.', author: 'Theodore Roosevelt' },
  { text: 'Education is the passport to the future, for tomorrow belongs to those who prepare for it today.', author: 'Malcolm X' },
  { text: 'Success is the sum of small efforts repeated day in and day out.', author: 'Robert Collier' },
  { text: 'A dream written down with a date becomes a goal. A goal backed by action becomes reality.', author: 'Greg Reid' },
  { text: 'Push yourself, because no one else is going to do it for you.', author: 'Unknown' },
  { text: 'Build habits today that your future self will thank you for.', author: 'Unknown' },
];

function getNextQuoteIndex(): number {
  const total = MOTIVATIONAL_QUOTES.length;
  try {
    const prevRaw = localStorage.getItem(QUOTE_INDEX_KEY);
    const prev = prevRaw !== null ? Number(prevRaw) : -1;
    let next = Math.floor(Math.random() * total);
    if (total > 1 && next === prev) {
      next = (prev + 1) % total;
    }
    localStorage.setItem(QUOTE_INDEX_KEY, String(next));
    return next;
  } catch {
    return Math.floor(Math.random() * total);
  }
}

interface HomeLauncherViewProps {
  displayName: string;
  todayIso: string;
  tokens: number;
  todayBlockCount: number;
  todayDoneCount: number;
  notePageCount: number;
  isSignedIn: boolean;
  isPinLockedEnabled: boolean;
  onNavigate: (page: AppPage) => void;
  onOpenTimer: () => void;
  onOpenTutor: () => void;
  onOpenTokens: () => void;
  onOpenAuth: () => void;
  onLockNow: () => void;
}

export function HomeLauncherView({
  todayIso,
  tokens,
  todayBlockCount,
  todayDoneCount,
  notePageCount,
  isPinLockedEnabled,
  onNavigate,
  onOpenTimer,
  onOpenTutor,
  onOpenTokens,
  onLockNow,
}: HomeLauncherViewProps) {
  const [quoteIdx, setQuoteIdx] = useState<number>(() => getNextQuoteIndex());
  const quote = MOTIVATIONAL_QUOTES[quoteIdx];

  const cycleQuote = () => {
    setQuoteIdx((prev) => {
      const next = (prev + 1) % MOTIVATIONAL_QUOTES.length;
      try {
        localStorage.setItem(QUOTE_INDEX_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const destinations = [
    {
      id: 'tutor',
      title: 'AI Tutor',
      subtitle: 'Ask questions, summarize notes, or quiz yourself',
      icon: MessageSquare,
      iconBg: 'bg-[#e9eec9] text-[#3d4127] dark:bg-[#636b2f]/40 dark:text-[#d4de95]',
      meta: 'Chat',
      onClick: onOpenTutor,
    },
    {
      id: 'timer',
      title: 'Focus Timer',
      subtitle: 'Timed focus & break loop (+5 tokens / hour)',
      icon: Timer,
      iconBg: 'bg-[#f4ecd0] text-[#6d5419] dark:bg-amber-500/20 dark:text-amber-200',
      meta: 'Pomodoro',
      onClick: onOpenTimer,
    },
    {
      id: 'calendar',
      title: 'Calendar',
      subtitle: 'Monthly calendar, real holidays, and scheduled subjects',
      icon: CalendarDays,
      iconBg: 'bg-[#f3e4de] text-[#7c3d2d] dark:bg-rose-500/20 dark:text-rose-200',
      meta: formatDateHeading(todayIso).split(',')[0],
      onClick: () => onNavigate('calendar'),
    },
    {
      id: 'notepad',
      title: 'Notepad',
      subtitle: 'Full-screen notes with red spellcheck, pen & PDF viewer',
      icon: FilePenLine,
      iconBg: 'bg-[#dde8d8] text-[#2f4d2e] dark:bg-emerald-500/20 dark:text-emerald-200',
      meta: `${notePageCount} ${notePageCount === 1 ? 'page' : 'pages'}`,
      onClick: () => onNavigate('notepad'),
    },
    {
      id: 'timetable',
      title: 'Timetable',
      subtitle: 'Daily schedule, AI routine planner & subject tracker',
      icon: Clock,
      iconBg: 'bg-[#dde8ed] text-[#294d5f] dark:bg-sky-500/20 dark:text-sky-200',
      meta: `${todayDoneCount}/${todayBlockCount} done today`,
      onClick: () => onNavigate('timetable'),
    },
    {
      id: 'notes',
      title: 'Notes History',
      subtitle: 'Search, review, and export past study sheets',
      icon: Archive,
      iconBg: 'bg-[#e6e2dc] text-[#4b4338] dark:bg-stone-500/25 dark:text-stone-200',
      meta: 'Archive',
      onClick: () => onNavigate('notes'),
    },
    {
      id: 'settings',
      title: 'Settings',
      subtitle: 'Student profile, goals, theme, PIN lock & backups',
      icon: Settings,
      iconBg: 'bg-[#e1e4d4] text-[#3d4127] dark:bg-[#636b2f]/35 dark:text-[#d4de95]',
      meta: 'Preferences',
      onClick: () => onNavigate('settings'),
    },
  ];

  return (
    <div className="max-w-5xl mx-auto py-4 sm:py-8 space-y-8 animate-panel">
      {/* Motivational Quote Header */}
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono-nums theme-muted">
            <span>{formatDateHeading(todayIso)}</span>
            <button
              type="button"
              onClick={cycleQuote}
              title="Next quote"
              aria-label="Show another motivational quote"
              className="p-1 rounded hover:bg-slate-500/10 theme-muted hover:opacity-100"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold font-display tracking-tight leading-snug">
            “{quote.text}”
          </h1>
          <p className="text-xs font-medium theme-muted">— {quote.author}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={onOpenTokens}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border theme-border theme-surface text-xs font-semibold hover:opacity-80"
          >
            <Coins className="w-4 h-4 text-amber-500" />
            <span className="font-mono-nums">{tokens}</span>
            <span>tokens</span>
          </button>

          {isPinLockedEnabled && (
            <button
              type="button"
              onClick={onLockNow}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border theme-border theme-surface text-xs font-semibold hover:opacity-80"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock
            </button>
          )}
        </div>
      </section>

      {/* Uniform-Size Destinations Grid (1-col full-width on phone, 2-col tablet, 3-col desktop) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
        {destinations.map((item, idx) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              style={{ animationDelay: `${idx * 38}ms` }}
              className="group h-full min-h-[176px] elevated-card animate-card-in border rounded-2xl p-6 text-left flex flex-col justify-between gap-6 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs ${item.iconBg}`}>
                  <Icon className="w-7 h-7" strokeWidth={2} />
                </div>
                <span className="text-xs font-mono-nums theme-muted text-right">{item.meta}</span>
              </div>
              <div className="flex items-end justify-between gap-3 w-full">
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold font-display leading-tight">{item.title}</h2>
                  <p className="text-xs theme-muted mt-1 leading-relaxed">{item.subtitle}</p>
                </div>
                <ChevronRight className="w-5 h-5 theme-muted group-hover:translate-x-1 transition-transform duration-200 shrink-0" />
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
}
