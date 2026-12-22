import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  getHolidaysForDate,
  getHolidaysMapForMonth,
  type HolidayRegion,
} from '../lib/holidays';
import {
  BLOCK_COMPLETE_REWARD,
  BLOCK_MISSED_PENALTY,
  countWords,
  formatDateHeading,
  type NotePage,
  type StudyBlock,
} from '../lib/types';

interface FullCalendarViewProps {
  todayIso: string;
  selectedDate: string;
  blocks: StudyBlock[];
  notePages: NotePage[];
  holidayRegion: HolidayRegion;
  onChangeHolidayRegion: (region: HolidayRegion) => void;
  onSelectDate: (iso: string) => void;
  onOpenInStudySheet: (iso: string) => void;
  onAddBlockForDate: (iso: string) => void;
  onEditBlock: (block: StudyBlock) => void;
  onToggleDone: (block: StudyBlock) => void;
  onMarkMissed: (block: StudyBlock) => void;
  onDeleteBlock: (blockId: string) => void;
  onOpenAiPlanForDate: (iso: string) => void;
  onOpenAiRoutineForWeek: (iso: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function toIso(year: number, monthIndex: number, day: number): string {
  const dt = new Date(year, monthIndex, day);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function FullCalendarView({
  todayIso,
  selectedDate,
  blocks,
  notePages,
  holidayRegion,
  onChangeHolidayRegion,
  onSelectDate,
  onOpenInStudySheet,
  onAddBlockForDate,
  onEditBlock,
  onToggleDone,
  onMarkMissed,
  onDeleteBlock,
  onOpenAiPlanForDate,
  onOpenAiRoutineForWeek,
}: FullCalendarViewProps) {
  const [viewYear, setViewYear] = useState<number>(() => Number(selectedDate.slice(0, 4)) || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => (Number(selectedDate.slice(5, 7)) || 1) - 1);

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const jumpToToday = () => {
    const [ty, tm] = todayIso.split('-').map(Number);
    setViewYear(ty);
    setViewMonth((tm || 1) - 1);
    onSelectDate(todayIso);
  };

  // Build 35 or 42 calendar cells covering Sun-Sat rows
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = firstDay + daysInMonth > 35 ? 42 : 35;

    const cells: Array<{
      iso: string;
      day: number;
      inCurrentMonth: boolean;
      isSunday: boolean;
    }> = [];

    for (let i = 0; i < totalCells; i++) {
      const offset = i - firstDay + 1;
      const dt = new Date(viewYear, viewMonth, offset);
      const iso = toIso(dt.getFullYear(), dt.getMonth(), dt.getDate());
      cells.push({
        iso,
        day: dt.getDate(),
        inCurrentMonth: dt.getMonth() === viewMonth,
        isSunday: dt.getDay() === 0,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  // Holidays across visible cells (prev/current/next month if shown)
  const holidayMap = useMemo(() => {
    const combined = new Map<string, ReturnType<typeof getHolidaysForDate>>();
    const seenMonths = new Set<string>();
    for (const cell of calendarCells) {
      const key = cell.iso.slice(0, 7);
      if (seenMonths.has(key)) continue;
      seenMonths.add(key);
      const y = Number(cell.iso.slice(0, 4));
      const m = Number(cell.iso.slice(5, 7)) - 1;
      const mMap = getHolidaysMapForMonth(y, m, holidayRegion);
      for (const [d, items] of mMap.entries()) {
        combined.set(d, items);
      }
    }
    return combined;
  }, [calendarCells, holidayRegion]);

  // Upcoming holidays this month
  const monthHolidays = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    return Array.from(holidayMap.entries())
      .filter(([date]) => date.startsWith(prefix))
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([, items]) => items);
  }, [holidayMap, viewYear, viewMonth]);

  // Month study stats
  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
  const monthBlocks = blocks.filter((b) => b.date.startsWith(monthPrefix));
  const monthDone = monthBlocks.filter((b) => b.status === 'done').length;
  const monthMissed = monthBlocks.filter((b) => b.status === 'missed').length;
  const monthPlannedHours = monthBlocks.reduce((s, b) => s + Number(b.hours || 0), 0);

  // Selected day inspector data
  const selectedBlocks = blocks
    .filter((b) => b.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));
  const selectedHolidays = getHolidaysForDate(selectedDate, holidayRegion);
  const selectedPages = notePages.filter((p) => p.date === selectedDate);
  const selectedWordCount = selectedPages.reduce((s, p) => s + countWords(p.content), 0);

  const baseYear = Number(todayIso.slice(0, 4)) || new Date().getFullYear();
  const yearOptions = Array.from({ length: 11 }, (_, i) => baseYear - 5 + i);

  return (
    <div className="space-y-5 animate-panel">
      {/* Calendar Header & Controls */}
      <section className="theme-surface rounded-xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5" style={{ color: 'var(--app-accent)' }} />
            <select
              value={viewMonth}
              onChange={(e) => setViewMonth(Number(e.target.value))}
              aria-label="Select month"
              className="text-lg font-bold font-display bg-transparent cursor-pointer focus:outline-none"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx} className="text-slate-900 bg-white">
                  {m}
                </option>
              ))}
            </select>
            <select
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              aria-label="Select year"
              className="text-lg font-bold font-display font-mono-nums bg-transparent cursor-pointer focus:outline-none"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y} className="text-slate-900 bg-white">
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="p-1.5 rounded-lg border theme-border hover:opacity-80"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="px-3 py-1.5 rounded-lg theme-accent-soft text-xs font-semibold whitespace-nowrap"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="p-1.5 rounded-lg border theme-border hover:opacity-80"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap text-xs">
          <span className="theme-muted font-mono-nums hidden sm:inline">
            {monthPlannedHours.toFixed(monthPlannedHours % 1 === 0 ? 0 : 1)}h · {monthDone} done · {monthMissed} missed
          </span>

          <select
            value={holidayRegion}
            onChange={(e) => onChangeHolidayRegion(e.target.value as HolidayRegion)}
            aria-label="Holiday calendar region"
            className="px-2.5 py-1.5 rounded-lg border theme-border theme-surface text-xs font-medium"
          >
            <option value="all">Holidays: India + US + Global</option>
            <option value="india">Holidays: India</option>
            <option value="us">Holidays: United States</option>
            <option value="global">Holidays: Global</option>
            <option value="none">Hide Holidays</option>
          </select>

          <button
            type="button"
            onClick={() => onOpenAiRoutineForWeek(selectedDate)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg theme-accent-bg text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Routine
          </button>
        </div>
      </section>

      {/* Main Split: Full Monthly Grid + Selected Day Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Monthly Grid */}
        <section className="xl:col-span-8 theme-surface rounded-xl border overflow-hidden">
          <div className="grid grid-cols-7 border-b theme-border theme-subtle">
            {WEEKDAYS.map((day, idx) => (
              <div
                key={day}
                className={`py-2 px-1 sm:py-2.5 sm:px-2 text-center text-[11px] sm:text-xs font-semibold ${
                  idx === 0 ? 'text-rose-600 dark:text-rose-400' : 'theme-muted'
                }`}
              >
                <span className="sm:hidden">{day.slice(0, 1)}</span>
                <span className="hidden sm:inline">{day}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {calendarCells.map((cell, idx) => {
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDate;
              const dayHolidays = holidayMap.get(cell.iso) ?? [];
              const dayBlocks = blocks
                .filter((b) => b.date === cell.iso)
                .sort((a, b) => a.time.localeCompare(b.time));
              const hasNotes = notePages.some(
                (p) => p.date === cell.iso && (p.content.trim().length > 0 || p.inkPaths.length > 0)
              );
              const isPublicHoliday = dayHolidays.some((h) => h.kind === 'public');

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onSelectDate(cell.iso);
                    if (!cell.inCurrentMonth) {
                      setViewYear(Number(cell.iso.slice(0, 4)));
                      setViewMonth(Number(cell.iso.slice(5, 7)) - 1);
                    }
                  }}
                  className={`min-h-[58px] sm:min-h-[112px] p-1 sm:p-2 border-b border-r theme-border text-left flex flex-col gap-0.5 sm:gap-1 transition-colors relative ${
                    (idx + 1) % 7 === 0 ? 'border-r-0' : ''
                  } ${
                    !cell.inCurrentMonth
                      ? 'opacity-40 theme-subtle'
                      : isSelected
                        ? 'theme-accent-soft'
                        : 'hover:bg-slate-500/5'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span
                      className={`text-[11px] sm:text-xs font-bold font-mono-nums w-5 h-5 sm:w-6 sm:h-6 rounded-full inline-flex items-center justify-center ${
                        isToday
                          ? 'theme-accent-bg'
                          : isPublicHoliday || cell.isSunday
                            ? 'text-rose-600 dark:text-rose-400'
                            : ''
                      }`}
                    >
                      {cell.day}
                    </span>
                    {hasNotes && (
                      <span className="text-[10px] theme-muted hidden sm:inline">Note</span>
                    )}
                  </div>

                  {/* Mobile compact dots */}
                  {(dayHolidays.length > 0 || dayBlocks.length > 0 || hasNotes) && (
                    <div className="flex sm:hidden items-center gap-0.5 mt-auto flex-wrap">
                      {dayHolidays.length > 0 && (
                        <span className={`w-1.5 h-1.5 rounded-full ${isPublicHoliday ? 'bg-rose-500' : 'bg-amber-500'}`} />
                      )}
                      {dayBlocks.slice(0, 3).map((b) => (
                        <span
                          key={b.id}
                          className={`w-1.5 h-1.5 rounded-full ${b.status === 'done' ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                        />
                      ))}
                      {hasNotes && <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />}
                    </div>
                  )}

                  {/* Desktop/tablet holiday labels */}
                  <div className="hidden sm:block space-y-0.5 w-full">
                    {dayHolidays.slice(0, 2).map((h) => (
                      <div
                        key={`${h.date}-${h.name}`}
                        title={h.name}
                        className={`text-[10px] leading-tight truncate font-medium ${
                          h.kind === 'public'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {h.name}
                      </div>
                    ))}
                  </div>

                  {/* Scheduled subjects (desktop/tablet) */}
                  <div className="hidden sm:block space-y-0.5 w-full mt-auto">
                    {dayBlocks.slice(0, 2).map((b) => (
                      <div
                        key={b.id}
                        title={`${b.time} · ${b.title}`}
                        className={`text-[10px] leading-tight truncate font-medium ${
                          b.status === 'done'
                            ? 'line-through text-emerald-700 dark:text-emerald-400'
                            : b.status === 'missed'
                              ? 'line-through text-rose-600 dark:text-rose-400'
                              : ''
                        }`}
                      >
                        {b.status === 'done' ? '✓ ' : b.status === 'missed' ? '✕ ' : ''}
                        {b.subject || b.title}
                      </div>
                    ))}
                    {dayBlocks.length > 2 && (
                      <div className="text-[10px] theme-muted font-mono-nums">
                        +{dayBlocks.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Side: Selected Date Inspector + Month Holidays List */}
        <aside className="xl:col-span-4 space-y-5">
          {/* Selected Day Details */}
          <section className="theme-surface rounded-xl border p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs theme-muted font-mono-nums">
                  {selectedDate === todayIso ? `Today · ${selectedDate}` : selectedDate}
                </div>
                <h3 className="text-base font-bold leading-snug mt-0.5">
                  {formatDateHeading(selectedDate)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onOpenInStudySheet(selectedDate)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border theme-border text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0"
              >
                Notes
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {selectedHolidays.length > 0 && (
              <div className="p-3 rounded-lg theme-subtle space-y-1">
                {selectedHolidays.map((h) => (
                  <div key={h.name} className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        h.kind === 'public'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {h.name}
                    </span>
                    <span className="theme-muted capitalize">{h.kind}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Day quick actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onAddBlockForDate(selectedDate)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg theme-accent-bg text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Subject
              </button>
              <button
                type="button"
                onClick={() => onOpenAiPlanForDate(selectedDate)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border theme-border text-xs font-semibold hover:opacity-80 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI Plan Day
              </button>
            </div>

            {/* Day subjects list */}
            <div className="divide-y theme-border max-h-64 overflow-y-auto">
              {selectedBlocks.length === 0 ? (
                <p className="py-5 text-center text-xs theme-muted">
                  No study subjects scheduled for this date.
                </p>
              ) : (
                selectedBlocks.map((b) => {
                  const isDone = b.status === 'done';
                  const isMissed = b.status === 'missed';
                  return (
                    <div key={b.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleDone(b)}
                          aria-label={isDone ? 'Mark as planned' : 'Mark as complete'}
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isDone
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : isMissed
                                ? 'bg-rose-600 border-rose-600 text-white'
                                : 'theme-border hover:border-emerald-600'
                          }`}
                        >
                          {isDone && <Check className="w-3.5 h-3.5" />}
                          {isMissed && <X className="w-3.5 h-3.5" />}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-semibold leading-snug ${
                              isDone
                                ? 'line-through theme-muted'
                                : isMissed
                                  ? 'line-through text-rose-600 dark:text-rose-400'
                                  : ''
                            }`}
                          >
                            {b.title}
                          </div>
                          <div className="text-[11px] theme-muted font-mono-nums mt-0.5">
                            {b.time} · {b.hours}h
                            {b.subject ? ` · ${b.subject}` : ''}
                            {b.rewardClaimed ? ` · +${BLOCK_COMPLETE_REWARD}` : ''}
                            {b.penaltyApplied ? ` · -${BLOCK_MISSED_PENALTY}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {b.status === 'planned' && (
                          <button
                            type="button"
                            onClick={() => onMarkMissed(b)}
                            className="px-1.5 py-0.5 rounded border theme-border text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                          >
                            Miss
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditBlock(b)}
                          aria-label="Edit block"
                          className="p-1 rounded theme-muted hover:opacity-100"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBlock(b.id)}
                          aria-label="Delete block"
                          className="p-1 rounded text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {selectedWordCount > 0 && (
              <div className="pt-2.5 border-t theme-border flex items-center justify-between text-xs theme-muted">
                <span className="font-mono-nums">
                  {selectedPages.length} {selectedPages.length === 1 ? 'note page' : 'note pages'} · {selectedWordCount} words
                </span>
                <button
                  type="button"
                  onClick={() => onOpenInStudySheet(selectedDate)}
                  className="font-semibold hover:opacity-80"
                  style={{ color: 'var(--app-accent)' }}
                >
                  Open sheet →
                </button>
              </div>
            )}
          </section>

          {/* Month Holidays List */}
          {holidayRegion !== 'none' && (
            <section className="theme-surface rounded-xl border p-4 sm:p-5 space-y-3">
              <h3 className="text-sm font-bold">
                Holidays in {MONTHS[viewMonth]} {viewYear}
              </h3>
              {monthHolidays.length === 0 ? (
                <p className="text-xs theme-muted">No holidays listed for this month.</p>
              ) : (
                <div className="divide-y theme-border max-h-56 overflow-y-auto">
                  {monthHolidays.map((h) => (
                    <button
                      key={`${h.date}-${h.name}`}
                      type="button"
                      onClick={() => onSelectDate(h.date)}
                      className="w-full py-2 flex items-center justify-between gap-3 text-left text-xs hover:opacity-80"
                    >
                      <span
                        className={`font-medium truncate ${
                          h.kind === 'public' ? 'text-rose-600 dark:text-rose-400' : ''
                        }`}
                      >
                        {h.name}
                      </span>
                      <span className="font-mono-nums theme-muted shrink-0">
                        {h.date.slice(5)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
