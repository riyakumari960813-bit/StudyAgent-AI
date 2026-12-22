import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import {
  BLOCK_COMPLETE_REWARD,
  BLOCK_MISSED_PENALTY,
  formatDateHeading,
  getTodayIso,
  type NotePage,
  type StudyBlock,
} from '../lib/types';

interface CalendarPanelProps {
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  blocks: StudyBlock[];
  notePages: NotePage[];
  dailyGoalHours: number;
  onOpenAiRoutine: () => void;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function addDaysToIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getWeekDatesFor(selectedDate: string): string[] {
  const [sy, sm, sd] = selectedDate.split('-').map(Number);
  const selObj = new Date(sy, (sm || 1) - 1, sd || 1);
  const sundayIso = addDaysToIso(selectedDate, -selObj.getDay());
  return Array.from({ length: 7 }, (_, i) => addDaysToIso(sundayIso, i));
}

export function CalendarPanel({
  selectedDate,
  onSelectDate,
  blocks,
  notePages,
  dailyGoalHours,
  onOpenAiRoutine,
}: CalendarPanelProps) {
  const todayIso = getTodayIso();
  const weekIsos = getWeekDatesFor(selectedDate);

  const weekDates = weekIsos.map((iso, i) => {
    const dayNum = Number(iso.split('-')[2]);
    const dayBlocks = blocks
      .filter((b) => b.date === iso)
      .sort((a, b) => a.time.localeCompare(b.time));
    const hasNotes = notePages.some(
      (p) => p.date === iso && (p.content.trim().length > 0 || p.inkPaths.length > 0)
    );
    return {
      iso,
      dayName: DAY_NAMES[i],
      dayNum,
      blocks: dayBlocks,
      hasNotes,
      isSelected: iso === selectedDate,
      isToday: iso === todayIso,
    };
  });

  const dayBlocks = blocks.filter((b) => b.date === selectedDate);
  const plannedHours = dayBlocks.reduce((sum, b) => sum + Number(b.hours || 0), 0);
  const doneHours = dayBlocks
    .filter((b) => b.status === 'done')
    .reduce((sum, b) => sum + Number(b.hours || 0), 0);
  const doneCount = dayBlocks.filter((b) => b.status === 'done').length;
  const missedCount = dayBlocks.filter((b) => b.status === 'missed').length;
  const goalPct = dailyGoalHours > 0 ? Math.min(100, Math.round((doneHours / dailyGoalHours) * 100)) : 0;

  return (
    <section className="theme-surface rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-tight">Weekly Study Calendar</h2>
          <p className="text-xs theme-muted mt-0.5 truncate">
            {formatDateHeading(selectedDate)} · Follow: +{BLOCK_COMPLETE_REWARD} token · Missed: -{BLOCK_MISSED_PENALTY} tokens
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onOpenAiRoutine}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg theme-accent-bg text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Routine
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectDate(addDaysToIso(selectedDate, -7))}
              aria-label="Previous week"
              className="p-1.5 rounded-lg border theme-border hover:opacity-80 transition-opacity"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(todayIso)}
              className="px-2.5 py-1.5 rounded-lg theme-accent-soft text-xs font-semibold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(addDaysToIso(selectedDate, 7))}
              aria-label="Next week"
              className="p-1.5 rounded-lg border theme-border hover:opacity-80 transition-opacity"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 7-day calendar displaying scheduled subjects directly inside each day */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {weekDates.map((d) => {
          const shownBlocks = d.blocks.slice(0, 3);
          const extra = d.blocks.length - shownBlocks.length;
          return (
            <button
              key={d.iso}
              type="button"
              onClick={() => onSelectDate(d.iso)}
              className={`p-2.5 rounded-lg border text-left transition-all flex flex-col gap-1.5 min-h-[104px] ${
                d.isSelected
                  ? 'border-2 shadow-sm'
                  : d.isToday
                    ? 'theme-accent-soft border-current/30'
                    : 'theme-border hover:opacity-85'
              }`}
              style={d.isSelected ? { borderColor: 'var(--app-accent)' } : undefined}
            >
              <div className="flex items-baseline justify-between gap-1 w-full">
                <span className="text-[11px] font-semibold theme-muted">{d.dayName}</span>
                <span
                  className={`text-sm font-bold font-mono-nums ${
                    d.isSelected ? 'underline underline-offset-4 decoration-2' : ''
                  }`}
                >
                  {d.dayNum}
                </span>
              </div>

              <div className="flex-1 w-full space-y-1 text-[11px] leading-tight">
                {shownBlocks.length === 0 ? (
                  <span className="theme-muted opacity-60 italic">
                    {d.hasNotes ? 'Notes saved' : 'Free'}
                  </span>
                ) : (
                  shownBlocks.map((b) => {
                    const label = (b.subject || b.title).trim();
                    const prefix = b.status === 'done' ? '✓ ' : b.status === 'missed' ? '✕ ' : '';
                    return (
                      <div
                        key={b.id}
                        className={`truncate font-medium ${
                          b.status === 'done'
                            ? 'line-through text-emerald-700 dark:text-emerald-400'
                            : b.status === 'missed'
                              ? 'line-through text-rose-600 dark:text-rose-400'
                              : ''
                        }`}
                        title={`${b.time} · ${b.title} (${b.status})`}
                      >
                        {prefix}
                        {label}
                      </div>
                    );
                  })
                )}
                {extra > 0 && (
                  <div className="text-[10px] theme-muted font-mono-nums">+{extra} more</div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected date summary bar */}
      <div className="pt-3 border-t theme-border flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-5 text-xs flex-wrap">
          <div>
            <span className="font-bold font-mono-nums text-sm">{plannedHours.toFixed(plannedHours % 1 === 0 ? 0 : 1)}h</span>{' '}
            <span className="theme-muted">planned</span>
          </div>
          <div>
            <span className="font-bold font-mono-nums text-sm text-emerald-700 dark:text-emerald-400">
              {doneCount}
            </span>{' '}
            <span className="theme-muted">done</span>
          </div>
          <div>
            <span className="font-bold font-mono-nums text-sm text-rose-600 dark:text-rose-400">
              {missedCount}
            </span>{' '}
            <span className="theme-muted">missed</span>
          </div>
          <div>
            <span className="font-bold font-mono-nums text-sm">{dailyGoalHours}h</span>{' '}
            <span className="theme-muted">daily goal</span>
          </div>
        </div>
        <div className="flex items-center gap-2.5 min-w-[180px] flex-1 max-w-xs">
          <div className="h-1.5 flex-1 rounded-full theme-subtle overflow-hidden">
            <div
              className="h-full rounded-full theme-accent-bg transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
          <span className="text-xs font-mono-nums font-semibold">{goalPct}%</span>
        </div>
      </div>
    </section>
  );
}
