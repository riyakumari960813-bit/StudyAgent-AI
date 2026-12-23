export type AppTheme = 'light' | 'ocean' | 'warm' | 'sage' | 'dark';
export type PaperStyle = 'lined' | 'grid' | 'dots' | 'blank';
export type PaperColor = '#ffffff' | '#fefce8' | '#f0f9ff' | '#f0fdf4' | '#fff1f2' | '#1e293b';
export type BlockStatus = 'planned' | 'done' | 'missed';
export type SheetTool = 'type' | 'pen' | 'highlight';
export type SheetMode = 'edit' | 'split' | 'preview';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  theme: AppTheme;
  dailyGoalHours: number;
  timerMinutes: number;
  tokens: number;
  paperStyle: PaperStyle;
  paperColor: PaperColor;
}

export interface StudyBlock {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  hours: number;
  title: string;
  subject: string;
  status: BlockStatus;
  rewardClaimed: boolean;
  penaltyApplied?: boolean;
}

export interface NotePage {
  id: string; // `${date}_p${pageNumber}`
  userId: string;
  date: string; // YYYY-MM-DD
  pageNumber: number;
  title: string;
  content: string;
  inkPaths: string; // Normalized compact vector strokes
  paperStyle: PaperStyle;
  paperColor: PaperColor;
  updatedAt?: string;
}

export interface Redemption {
  id: string;
  userId: string;
  rewardName: string;
  cost: number;
  redeemedAt: string;
}

export interface FocusSession {
  id: string;
  userId: string;
  date: string;
  durationMinutes: number;
  tokensEarned: number;
  completedAt: string;
}

export interface ChatMessage {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface RewardOption {
  id: string;
  name: string;
  cost: number;
  description: string;
}

export const BLOCK_COMPLETE_REWARD = 1;
export const BLOCK_MISSED_PENALTY = 2;
export const FOCUS_COMPLETE_REWARD = 25;

// Validation bounds synchronized verbatim with firebase-blueprint.json
export const LIMITS = {
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 200,
  BLOCK_TITLE_MAX: 160,
  BLOCK_SUBJECT_MAX: 60,
  BLOCK_HOURS_MIN: 0.25,
  BLOCK_HOURS_MAX: 12,
  DAILY_GOAL_MIN: 0.5,
  DAILY_GOAL_MAX: 16,
  TIMER_MINS_MIN: 5,
  TIMER_MINS_MAX: 120,
  PAGE_TITLE_MAX: 140,
  PAGE_CONTENT_MAX: 50000,
  PAGE_INK_MAX: 80000,
  PAGE_NUM_MAX: 500,
  REWARD_NAME_MAX: 100,
  REWARD_COST_MIN: 1,
  REWARD_COST_MAX: 10000,
  CHAT_TEXT_MAX: 12000,
  TOKENS_MAX: 1000000,
} as const;

export const ALLOWED_THEMES: ReadonlyArray<{ id: AppTheme; label: string; swatch: string }> = [
  { id: 'light', label: 'Mossy Hollow', swatch: '#636B2F' },
  { id: 'sage', label: 'Fresh Sage', swatch: '#BAC095' },
  { id: 'ocean', label: 'Ocean', swatch: '#0369a1' },
  { id: 'warm', label: 'Warm', swatch: '#b45309' },
  { id: 'dark', label: 'Forest Dark', swatch: '#212519' },
];

export const ALLOWED_PAPER_COLORS: ReadonlyArray<{ value: PaperColor; label: string }> = [
  { value: '#ffffff', label: 'White' },
  { value: '#fefce8', label: 'Cream' },
  { value: '#f0f9ff', label: 'Sky' },
  { value: '#f0fdf4', label: 'Mint' },
  { value: '#fff1f2', label: 'Rose' },
  { value: '#1e293b', label: 'Slate' },
];

export const DEFAULT_REWARDS: ReadonlyArray<RewardOption> = [
  { id: 'break-15', name: '15-min Break Pass', cost: 30, description: 'Guilt-free stretch, walk, or music break.' },
  { id: 'coffee', name: 'Favorite Drink Treat', cost: 40, description: 'Grab a coffee, chai, or smoothie after focus.' },
  { id: 'rest-badge', name: 'Sunday Rest Badge', cost: 50, description: 'Bank a full rest evening once targets are hit.' },
  { id: 'movie-night', name: 'Episode / Movie Pass', cost: 80, description: 'Unwind with a show after a strong study streak.' },
];

export const HIGHLIGHTER_COLORS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '#facc15', label: 'Yellow' },
  { value: '#4ade80', label: 'Green' },
  { value: '#60a5fa', label: 'Blue' },
  { value: '#f472b6', label: 'Pink' },
];

export const PEN_COLORS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '#0f172a', label: 'Ink' },
  { value: '#4338ca', label: 'Indigo' },
  { value: '#059669', label: 'Emerald' },
  { value: '#e11d48', label: 'Crimson' },
];

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateHeading(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function makePageId(date: string, pageNumber: number): string {
  return `${date}_p${pageNumber}`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
