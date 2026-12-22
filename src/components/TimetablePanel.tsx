import { useState } from 'react';
import { Check, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { BLOCK_COMPLETE_REWARD, BLOCK_MISSED_PENALTY, type StudyBlock } from '../lib/types';

interface TimetablePanelProps {
  selectedDate: string;
  blocks: StudyBlock[];
  onAddBlock: () => void;
  onEditBlock: (block: StudyBlock) => void;
  onToggleDone: (block: StudyBlock) => void;
  onMarkMissed: (block: StudyBlock) => void;
  onDeleteBlock: (blockId: string) => void;
  onOpenAiPlan: () => void;
  compactRow?: boolean;
}

export function TimetablePanel({
  selectedDate,
  blocks,
  onAddBlock,
  onEditBlock,
  onToggleDone,
  onMarkMissed,
  onDeleteBlock,
  onOpenAiPlan,
  compactRow = false,
}: TimetablePanelProps) {
  const [filter, setFilter] = useState<'all' | 'planned' | 'done' | 'missed'>('all');

  const dayBlocks = blocks
    .filter((b) => b.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));

  const visibleBlocks = dayBlocks.filter((b) => (filter === 'all' ? true : b.status === filter));
  const earnedToday = dayBlocks.filter((b) => b.rewardClaimed).length * BLOCK_COMPLETE_REWARD;
  const penaltyToday = dayBlocks.filter((b) => b.penaltyApplied).length * BLOCK_MISSED_PENALTY;
  const netToday = earnedToday - penaltyToday;

  return (
    <section className="theme-surface rounded-xl border p-4 sm:p-5 flex flex-col gap-3.5 h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-tight">Daily Timetable</h2>
          <p className="text-xs theme-muted mt-0.5 font-mono-nums">{selectedDate}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAiPlan}
            title="Plan today's blocks with AI"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border theme-border text-xs font-semibold hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Plan
          </button>
          <button
            type="button"
            onClick={onAddBlock}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg theme-accent-bg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </div>

      {/* Filter segmented bar */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg theme-subtle">
        {(['all', 'planned', 'done', 'missed'] as const).map((key) => {
          const count = key === 'all' ? dayBlocks.length : dayBlocks.filter((b) => b.status === key).length;
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`py-1 px-1.5 rounded-md text-[11px] font-semibold capitalize transition-all whitespace-nowrap text-center ${
                active ? 'theme-surface shadow-sm' : 'theme-muted hover:opacity-80'
              }`}
            >
              {key} <span className="font-mono-nums opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Blocks list */}
      <div
        className={`divide-y theme-border overflow-y-auto pr-1 flex-1 ${
          compactRow ? 'max-h-48 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-0 divide-y-0' : 'min-h-[260px] max-h-[420px]'
        }`}
      >
        {visibleBlocks.length === 0 ? (
          <div className="py-10 text-center space-y-2 col-span-full">
            <p className="text-sm theme-muted">
              {dayBlocks.length === 0
                ? 'No subjects scheduled for this day.'
                : `No ${filter} subjects for this day.`}
            </p>
            {dayBlocks.length === 0 && (
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onAddBlock}
                  className="text-xs font-semibold underline underline-offset-2 hover:opacity-80"
                >
                  Add a subject
                </button>
                <span className="theme-muted text-xs">·</span>
                <button
                  type="button"
                  onClick={onOpenAiPlan}
                  className="text-xs font-semibold underline underline-offset-2 hover:opacity-80"
                >
                  Plan with AI
                </button>
              </div>
            )}
          </div>
        ) : (
          visibleBlocks.map((b) => {
            const isDone = b.status === 'done';
            const isMissed = b.status === 'missed';
            return (
              <div
                key={b.id}
                className={`py-2.5 flex items-start justify-between gap-2.5 ${compactRow ? 'border-b theme-border' : ''}`}
              >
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
                      className={`text-sm font-semibold leading-snug line-clamp-2 ${
                        isDone
                          ? 'line-through theme-muted'
                          : isMissed
                            ? 'line-through text-rose-600 dark:text-rose-400'
                            : ''
                      }`}
                    >
                      {b.title}
                    </div>
                    <div className="text-[11px] theme-muted flex items-center gap-1.5 flex-wrap mt-0.5 font-mono-nums">
                      <span>{b.time}</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.hours}h</span>
                      {b.subject && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-sans">{b.subject}</span>
                        </>
                      )}
                      {b.rewardClaimed && (
                        <span className="font-sans text-emerald-700 dark:text-emerald-400">
                          · +{BLOCK_COMPLETE_REWARD}
                        </span>
                      )}
                      {b.penaltyApplied && (
                        <span className="font-sans text-rose-600 dark:text-rose-400">
                          · -{BLOCK_MISSED_PENALTY}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  {b.status === 'planned' && (
                    <button
                      type="button"
                      onClick={() => onMarkMissed(b)}
                      title={`Mark as missed (-${BLOCK_MISSED_PENALTY} tokens)`}
                      className="px-1.5 py-1 rounded border theme-border text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 whitespace-nowrap"
                    >
                      Miss
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onEditBlock(b)}
                    aria-label="Edit block"
                    className="p-1 rounded-md theme-muted hover:opacity-100 opacity-70 transition-opacity"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBlock(b.id)}
                    aria-label="Delete block"
                    className="p-1 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Calm summary footer */}
      <div className="pt-2.5 border-t theme-border flex items-center justify-between text-xs">
        <span className="theme-muted">Day token score</span>
        <span className="font-mono-nums font-semibold">
          <span className="text-emerald-700 dark:text-emerald-400">+{earnedToday}</span>
          <span className="theme-muted mx-1.5">·</span>
          <span className="text-rose-600 dark:text-rose-400">-{penaltyToday}</span>
          <span className="theme-muted mx-1.5">=</span>
          <span>{netToday >= 0 ? `+${netToday}` : netToday}</span>
        </span>
      </div>
    </section>
  );
}
