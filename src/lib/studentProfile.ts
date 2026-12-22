export interface StudentProfileDetails {
  fullName: string;
  course: string;
  year: string;
  institution: string;
  goal: string;
  subjects: string;
  bio: string;
}

export const STUDENT_PROFILE_KEY = 'studyagent_student_profile_v1';

export const DEFAULT_STUDENT_PROFILE: StudentProfileDetails = {
  fullName: '',
  course: '',
  year: '',
  institution: '',
  goal: '',
  subjects: '',
  bio: '',
};

/** Capitalizes the first letter of every word while preserving trailing spaces as the user types. */
export function autoCapitalizeName(raw: string): string {
  return raw.replace(/(^|\s)([a-z])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

export function loadStudentProfile(): StudentProfileDetails {
  try {
    const raw = localStorage.getItem(STUDENT_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_STUDENT_PROFILE };
    const p = JSON.parse(raw) as Partial<StudentProfileDetails>;
    return {
      fullName: typeof p.fullName === 'string' ? p.fullName : '',
      course: typeof p.course === 'string' ? p.course : '',
      year: typeof p.year === 'string' ? p.year : '',
      institution: typeof p.institution === 'string' ? p.institution : '',
      goal: typeof p.goal === 'string' ? p.goal : '',
      subjects: typeof p.subjects === 'string' ? p.subjects : '',
      bio: typeof p.bio === 'string' ? p.bio : '',
    };
  } catch {
    return { ...DEFAULT_STUDENT_PROFILE };
  }
}

export function saveStudentProfile(details: StudentProfileDetails): void {
  try {
    localStorage.setItem(STUDENT_PROFILE_KEY, JSON.stringify(details));
  } catch {
    // Ignore storage write errors
  }
}

// ---------- Token Automation & Ledger ----------
export const DAILY_CHECKIN_REWARD = 1;
export const HOURLY_STUDY_REWARD = 5;
export const HOLIDAY_COUPON_COST = 5;
export const MISSED_DAY_PENALTY = 10;

export type TokenEventType =
  | 'checkin'
  | 'hourly'
  | 'holiday'
  | 'missed_day'
  | 'subject_done'
  | 'subject_missed'
  | 'focus';

export interface TokenLedgerEntry {
  id: string;
  date: string;
  delta: number;
  type: TokenEventType;
  label: string;
  timestamp: string;
}

export interface TokenTrackerState {
  lastCheckInDate: string; // YYYY-MM-DD
  activeMinutesToday: number;
  activeDate: string; // YYYY-MM-DD
  hourlyRewardsToday: number; // how many +5 bonuses awarded today
  holidayDates: string[]; // dates covered by -5 token holiday coupons
  penalizedDates: string[]; // past dates already charged -10 tokens
  lastActiveDate: string; // last calendar date the app was opened
  ledger: TokenLedgerEntry[];
}

const TOKEN_TRACKER_KEY = 'studyagent_token_tracker_v1';

export function createDefaultTokenTracker(todayIso: string): TokenTrackerState {
  return {
    lastCheckInDate: '',
    activeMinutesToday: 0,
    activeDate: todayIso,
    hourlyRewardsToday: 0,
    holidayDates: [],
    penalizedDates: [],
    lastActiveDate: todayIso,
    ledger: [],
  };
}

export function loadTokenTracker(todayIso: string): TokenTrackerState {
  try {
    const raw = localStorage.getItem(TOKEN_TRACKER_KEY);
    if (!raw) return createDefaultTokenTracker(todayIso);
    const p = JSON.parse(raw) as Partial<TokenTrackerState>;
    const isSameDay = p.activeDate === todayIso;
    return {
      lastCheckInDate: typeof p.lastCheckInDate === 'string' ? p.lastCheckInDate : '',
      activeMinutesToday: isSameDay && typeof p.activeMinutesToday === 'number' ? p.activeMinutesToday : 0,
      activeDate: todayIso,
      hourlyRewardsToday: isSameDay && typeof p.hourlyRewardsToday === 'number' ? p.hourlyRewardsToday : 0,
      holidayDates: Array.isArray(p.holidayDates) ? p.holidayDates.filter((d): d is string => typeof d === 'string').slice(-365) : [],
      penalizedDates: Array.isArray(p.penalizedDates) ? p.penalizedDates.filter((d): d is string => typeof d === 'string').slice(-365) : [],
      lastActiveDate: typeof p.lastActiveDate === 'string' ? p.lastActiveDate : todayIso,
      ledger: Array.isArray(p.ledger) ? p.ledger.slice(0, 60) : [],
    };
  } catch {
    return createDefaultTokenTracker(todayIso);
  }
}

export function saveTokenTracker(state: TokenTrackerState): void {
  try {
    localStorage.setItem(
      TOKEN_TRACKER_KEY,
      JSON.stringify({
        ...state,
        ledger: state.ledger.slice(0, 60),
      })
    );
  } catch {
    // Ignore storage write errors
  }
}

export function makeLedgerEntry(
  date: string,
  delta: number,
  type: TokenEventType,
  label: string
): TokenLedgerEntry {
  return {
    id: `tkn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    date,
    delta,
    type,
    label,
    timestamp: new Date().toISOString(),
  };
}
