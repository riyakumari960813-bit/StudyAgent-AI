export interface SecurityPrefs {
  pinHash: string;
  pinSalt: string;
  autoLockMinutes: 0 | 2 | 5 | 15;
  copyProtection: boolean;
  spellcheckEnabled: boolean;
}

const SECURITY_PREFS_KEY = 'studyagent_security_prefs_v1';
const IGNORED_WORDS_KEY = 'studyagent_ignored_words_v1';

export const DEFAULT_SECURITY_PREFS: SecurityPrefs = {
  pinHash: '',
  pinSalt: '',
  autoLockMinutes: 0,
  copyProtection: true,
  spellcheckEnabled: true,
};

export function loadSecurityPrefs(): SecurityPrefs {
  try {
    const raw = localStorage.getItem(SECURITY_PREFS_KEY);
    if (!raw) return { ...DEFAULT_SECURITY_PREFS };
    const parsed = JSON.parse(raw) as Partial<SecurityPrefs>;
    const autoLock =
      parsed.autoLockMinutes === 2 || parsed.autoLockMinutes === 5 || parsed.autoLockMinutes === 15
        ? parsed.autoLockMinutes
        : 0;
    return {
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : '',
      pinSalt: typeof parsed.pinSalt === 'string' ? parsed.pinSalt : '',
      autoLockMinutes: autoLock,
      copyProtection: typeof parsed.copyProtection === 'boolean' ? parsed.copyProtection : true,
      spellcheckEnabled: typeof parsed.spellcheckEnabled === 'boolean' ? parsed.spellcheckEnabled : true,
    };
  } catch {
    return { ...DEFAULT_SECURITY_PREFS };
  }
}

export function saveSecurityPrefs(prefs: SecurityPrefs): void {
  try {
    localStorage.setItem(SECURITY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota restrictions
  }
}

export function loadIgnoredWords(): string[] {
  try {
    const raw = localStorage.getItem(IGNORED_WORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((w): w is string => typeof w === 'string').slice(0, 500)
      : [];
  } catch {
    return [];
  }
}

export function saveIgnoredWords(words: string[]): void {
  try {
    localStorage.setItem(IGNORED_WORDS_KEY, JSON.stringify(Array.from(new Set(words)).slice(0, 500)));
  } catch {
    // Ignore quota restrictions
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateSalt(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}:studyagent-lock`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export async function verifyPin(pin: string, salt: string, expectedHash: string): Promise<boolean> {
  if (!salt || !expectedHash) return false;
  const candidate = await hashPin(pin, salt);
  if (candidate.length !== expectedHash.length) return false;
  // Constant-time comparison
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  colorClass: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: 'Enter a password', colorClass: 'bg-slate-300 dark:bg-slate-700' };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  const clamped = Math.min(4, Math.max(1, score)) as 1 | 2 | 3 | 4;
  switch (clamped) {
    case 1: return { score: 1, label: 'Weak', colorClass: 'bg-rose-500' };
    case 2: return { score: 2, label: 'Fair', colorClass: 'bg-amber-500' };
    case 3: return { score: 3, label: 'Good', colorClass: 'bg-sky-500' };
    case 4: return { score: 4, label: 'Strong', colorClass: 'bg-emerald-500' };
  }
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function mapAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with numbers and symbols.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Browser blocked the sign-in popup. Please allow popups for this site.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console yet. Use Continue with Google, or enable Email/Password under Authentication > Sign-in method.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign out and sign back in before changing your password.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    default:
      return 'Authentication failed. Please try again.';
  }
}
