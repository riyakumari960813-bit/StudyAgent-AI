import { useEffect, useMemo, useState } from 'react';
import { Gift, Sparkles, X } from 'lucide-react';

interface FocusCelebrationOverlayProps {
  open: boolean;
  mode: 'focus' | 'break';
  completedMinutes: number;
  baseTokens: number;
  onClaimGift: (bonusTokens: number) => void;
  onStartBreak: () => void;
  onClose: () => void;
}

const BALLOON_COLORS = [
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
];

const CONFETTI_COLORS = [
  '#f43f5e',
  '#eab308',
  '#22c55e',
  '#3b82f6',
  '#a855f7',
  '#fb923c',
];

const GIFT_MESSAGES = [
  'Awesome focus! Keep that streak alive.',
  'Bonus reward unlocked for finishing strong!',
  'Your future self is proud of this session.',
  'Deep work champion — enjoy this extra boost!',
];

export function FocusCelebrationOverlay({
  open,
  mode,
  completedMinutes,
  baseTokens,
  onClaimGift,
  onStartBreak,
  onClose,
}: FocusCelebrationOverlayProps) {
  const [poppedIds, setPoppedIds] = useState<number[]>([]);
  const [giftOpened, setGiftOpened] = useState(false);
  const [giftBonus, setGiftBonus] = useState(0);
  const [giftMessage, setGiftMessage] = useState('');

  useEffect(() => {
    if (open) {
      setPoppedIds([]);
      setGiftOpened(false);
      setGiftBonus(0);
      setGiftMessage('');
    }
  }, [open]);

  const balloons = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) => ({
        id: idx,
        left: `${4 + (idx * 8.1) % 88}%`,
        color: BALLOON_COLORS[idx % BALLOON_COLORS.length],
        dur: `${5.6 + (idx % 4) * 1.15}s`,
        delay: `${(idx % 6) * 0.45}s`,
        size: idx % 3 === 0 ? 54 : idx % 3 === 1 ? 46 : 40,
      })),
    []
  );

  const confetti = useMemo(
    () =>
      Array.from({ length: 26 }, (_, idx) => ({
        id: idx,
        left: `${(idx * 3.9) % 98}%`,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        dur: `${2.8 + (idx % 5) * 0.55}s`,
        delay: `${(idx % 7) * 0.25}s`,
        w: idx % 2 === 0 ? 8 : 6,
        h: idx % 2 === 0 ? 12 : 6,
      })),
    []
  );

  if (!open) return null;

  const handlePop = (id: number) => {
    if (poppedIds.includes(id)) return;
    setPoppedIds((prev) => [...prev, id]);
    // Gentle pop chime using Web Audio API
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch {
      // Audio unavailable — ignore
    }
  };

  const handleOpenGift = () => {
    if (giftOpened) return;
    const pool = [5, 10, 15];
    const bonus = mode === 'focus' ? pool[Math.floor(Math.random() * pool.length)] : 0;
    const msg = GIFT_MESSAGES[Math.floor(Math.random() * GIFT_MESSAGES.length)];
    setGiftBonus(bonus);
    setGiftMessage(msg);
    setGiftOpened(true);
    if (bonus > 0) {
      onClaimGift(bonus);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm overflow-hidden p-4">
      {/* Confetti */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {confetti.map((c) => (
          <span
            key={c.id}
            className="absolute top-0 rounded-sm animate-confetti-fall"
            style={
              {
                left: c.left,
                width: `${c.w}px`,
                height: `${c.h}px`,
                backgroundColor: c.color,
                '--dur': c.dur,
                '--delay': c.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Interactive Rising Balloons — click or tap to pop! */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        {balloons.map((b) => {
          const isPopped = poppedIds.includes(b.id);
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => handlePop(b.id)}
              aria-label="Pop balloon"
              className={`pointer-events-auto absolute bottom-0 focus:outline-none cursor-pointer ${
                isPopped ? 'animate-balloon-pop pointer-events-none' : 'animate-balloon-rise'
              }`}
              style={
                {
                  left: b.left,
                  '--dur': b.dur,
                  '--delay': b.delay,
                } as React.CSSProperties
              }
            >
              <svg
                width={b.size}
                height={Math.round(b.size * 1.35)}
                viewBox="0 0 60 82"
                fill="none"
              >
                <path
                  d="M30 56 C30 66, 25 70, 30 80"
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="1.5"
                />
                <ellipse cx="30" cy="27" rx="22" ry="26" fill={b.color} />
                <path d="M26 52 L34 52 L30 58 Z" fill={b.color} />
                <ellipse
                  cx="22"
                  cy="19"
                  rx="5"
                  ry="9"
                  transform="rotate(-18 22 19)"
                  fill="rgba(255,255,255,0.38)"
                />
              </svg>
            </button>
          );
        })}
      </div>

      {/* Center Celebration & Gift Card */}
      <div className="relative z-10 w-full max-w-sm rounded-3xl theme-surface border shadow-2xl p-6 text-center space-y-4 animate-panel">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close celebration"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg theme-muted hover:opacity-100"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full theme-accent-soft text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            {mode === 'focus' ? `${completedMinutes} Min Complete!` : 'Break Finished!'}
          </div>
          <h2 className="text-xl font-bold tracking-tight pt-1">
            {mode === 'focus' ? 'Amazing Focus Session!' : 'Ready to Dive Back In?'}
          </h2>
          {mode === 'focus' && (
            <p className="text-xs theme-muted">
              You earned <strong className="font-mono-nums">+{baseTokens} tokens</strong>
              {poppedIds.length > 0 && ` · ${poppedIds.length} balloons popped!`}
            </p>
          )}
          {mode === 'break' && poppedIds.length > 0 && (
            <p className="text-xs theme-muted">{poppedIds.length} balloons popped!</p>
          )}
        </div>

        {/* Gift Box */}
        {mode === 'focus' && (
          <div className="rounded-2xl theme-subtle border theme-border p-4 flex flex-col items-center gap-2.5">
            {!giftOpened ? (
              <>
                <button
                  type="button"
                  onClick={handleOpenGift}
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-lg flex items-center justify-center animate-gift-wobble hover:scale-105 transition-transform cursor-pointer"
                  aria-label="Open bonus gift"
                >
                  <Gift className="w-8 h-8" />
                </button>
                <p className="text-xs font-semibold">Tap the gift box for a surprise bonus!</p>
                <button
                  type="button"
                  onClick={handleOpenGift}
                  className="px-4 py-1.5 rounded-lg theme-accent-bg text-xs font-semibold"
                >
                  Open Gift
                </button>
              </>
            ) : (
              <>
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Sparkles className="w-7 h-7" />
                </div>
                <p className="text-lg font-bold font-mono-nums text-emerald-600 dark:text-emerald-400">
                  +{giftBonus} Bonus Tokens!
                </p>
                <p className="text-xs theme-muted">{giftMessage}</p>
              </>
            )}
          </div>
        )}

        <p className="text-[11px] theme-muted">
          Tip: Tap the floating balloons around the screen to pop them!
        </p>

        <div className="flex items-center gap-2 pt-1">
          {mode === 'focus' && (
            <button
              type="button"
              onClick={onStartBreak}
              className="flex-1 py-2.5 rounded-xl border theme-border text-xs font-semibold hover:opacity-85"
            >
              Start 5m Break
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl theme-accent-bg text-xs font-semibold"
          >
            {mode === 'focus' ? 'Done' : 'Back to Focus'}
          </button>
        </div>
      </div>
    </div>
  );
}
