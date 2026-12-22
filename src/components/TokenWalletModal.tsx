import { useState } from 'react';
import {
  CalendarCheck,
  Clock,
  Coins,
  Palmtree,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  DAILY_CHECKIN_REWARD,
  HOLIDAY_COUPON_COST,
  HOURLY_STUDY_REWARD,
  MISSED_DAY_PENALTY,
  type TokenTrackerState,
} from '../lib/studentProfile';

interface TokenWalletModalProps {
  open: boolean;
  onClose: () => void;
  tokens: number;
  todayIso: string;
  tracker: TokenTrackerState;
  onBuyHolidayCoupon: (date: string) => void;
}

export function TokenWalletModal({
  open,
  onClose,
  tokens,
  todayIso,
  tracker,
  onBuyHolidayCoupon,
}: TokenWalletModalProps) {
  const [couponDate, setCouponDate] = useState(todayIso);

  if (!open) return null;

  const minutesTowardNext = tracker.activeMinutesToday % 60;
  const hourlyPct = Math.min(100, Math.round((minutesTowardNext / 60) * 100));
  const checkedInToday = tracker.lastCheckInDate === todayIso;
  const isCouponDateUsed = tracker.holidayDates.includes(couponDate);
  const canBuyCoupon = tokens >= HOLIDAY_COUPON_COST && !isCouponDateUsed;

  const todayEarned = tracker.ledger
    .filter((e) => e.date === todayIso && e.delta > 0)
    .reduce((sum, e) => sum + e.delta, 0);
  const todaySpent = tracker.ledger
    .filter((e) => e.date === todayIso && e.delta < 0)
    .reduce((sum, e) => sum + Math.abs(e.delta), 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Your Tokens"
    >
      <div className="w-full max-w-md rounded-2xl theme-surface border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-panel">
        {/* Header */}
        <div className="px-5 py-4 border-b theme-border flex items-center justify-between theme-subtle">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h2 className="text-base font-extrabold font-display">My Tokens</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tokens window"
            className="p-1.5 rounded-lg theme-muted hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
          {/* Balance Hero */}
          <div className="rounded-2xl theme-accent-soft p-5 flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold opacity-80">Current Balance</div>
              <div className="text-4xl font-extrabold font-mono-nums mt-1">{tokens}</div>
              <div className="flex items-center gap-3 mt-2 text-[11px] font-mono-nums">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <TrendingUp className="w-3.5 h-3.5" />+{todayEarned} today
                </span>
                {todaySpent > 0 && (
                  <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
                    <TrendingDown className="w-3.5 h-3.5" />-{todaySpent} today
                  </span>
                )}
              </div>
            </div>
            <div className="w-14 h-14 rounded-2xl theme-surface flex items-center justify-center shadow-sm shrink-0">
              <Coins className="w-8 h-8 text-amber-500" />
            </div>
          </div>

          {/* Live Daily & Hourly Progress */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border theme-border theme-surface space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <CalendarCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Daily Open
              </div>
              <div className="font-mono-nums font-bold text-sm">
                +{DAILY_CHECKIN_REWARD} token
              </div>
              <div className="text-[11px] theme-muted">
                {checkedInToday ? 'Claimed today' : 'Awards on open'}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border theme-border theme-surface space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <Clock className="w-3.5 h-3.5" style={{ color: 'var(--app-accent)' }} />
                Hourly Bonus
              </div>
              <div className="font-mono-nums font-bold text-sm">
                +{HOURLY_STUDY_REWARD} / hour
              </div>
              <div className="text-[11px] theme-muted font-mono-nums">
                {minutesTowardNext} / 60 min
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-1">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${hourlyPct}%`, backgroundColor: 'var(--app-accent)' }}
                />
              </div>
            </div>
          </div>

          {/* Use Tokens as Holiday Coupon (-5 tokens) */}
          <div className="p-4 rounded-xl border theme-border theme-surface space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palmtree className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <div className="font-bold text-sm">Holiday Coupon (-{HOLIDAY_COUPON_COST} tokens)</div>
                  <div className="theme-muted">
                    Take a break day without losing -{MISSED_DAY_PENALTY} tokens for missing timetable.
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={couponDate}
                min={todayIso}
                onChange={(e) => {
                  if (e.target.value) setCouponDate(e.target.value);
                }}
                aria-label="Holiday coupon date"
                className="flex-1 px-3 py-2 rounded-lg border theme-border theme-surface font-mono-nums"
              />
              <button
                type="button"
                disabled={!canBuyCoupon}
                onClick={() => onBuyHolidayCoupon(couponDate)}
                className="px-3.5 py-2 rounded-lg theme-accent-bg font-semibold whitespace-nowrap disabled:opacity-40"
              >
                {isCouponDateUsed ? 'Active' : `Use -${HOLIDAY_COUPON_COST}`}
              </button>
            </div>

            {tracker.holidayDates.length > 0 && (
              <div className="text-[11px] theme-muted">
                Saved holidays:{' '}
                <span className="font-mono-nums font-medium">
                  {tracker.holidayDates.slice(-4).join(', ')}
                </span>
              </div>
            )}
          </div>

          {/* Compact Token Rules */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 px-1 text-[11px] theme-muted">
            <span>Open app daily: <strong className="text-emerald-600 dark:text-emerald-400">+{DAILY_CHECKIN_REWARD}</strong></span>
            <span>Active 1 hour: <strong className="text-emerald-600 dark:text-emerald-400">+{HOURLY_STUDY_REWARD}</strong></span>
            <span>Holiday coupon: <strong className="text-amber-600 dark:text-amber-400">-{HOLIDAY_COUPON_COST}</strong></span>
            <span>Missed day / plan: <strong className="text-rose-600 dark:text-rose-400">-{MISSED_DAY_PENALTY}</strong></span>
          </div>

          {/* Recent Activity Log */}
          <div className="space-y-2 pt-2 border-t theme-border">
            <div className="font-bold">Recent Activity</div>
            {tracker.ledger.length === 0 ? (
              <p className="theme-muted py-2">Token changes will appear here as you study.</p>
            ) : (
              <div className="divide-y theme-border max-h-40 overflow-y-auto">
                {tracker.ledger.slice(0, 20).map((entry) => (
                  <div key={entry.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{entry.label}</div>
                      <div className="text-[10px] theme-muted font-mono-nums">{entry.date}</div>
                    </div>
                    <span
                      className={`font-mono-nums font-bold shrink-0 ${
                        entry.delta >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
