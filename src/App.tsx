import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signInWithPopup, signOut } from 'firebase/auth';
import { ArrowLeft, Coins, Lock, LogIn, MailCheck, MessageSquare, Shield, Timer } from 'lucide-react';
import { AiTutorDrawer } from './components/AiTutorDrawer';
import { AuthModal } from './components/AuthModal';
import { AiPlanModal, AiRoutineModal, BlockModal } from './components/BlockModal';
import { CalendarPanel, getWeekDatesFor } from './components/CalendarPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FocusCelebrationOverlay } from './components/FocusCelebrationOverlay';
import { FocusTimerDrawer } from './components/FocusTimerDrawer';
import { FullCalendarView } from './components/FullCalendarView';
import { HomeLauncherView, type AppPage } from './components/HomeLauncherView';
import { LockScreenOverlay } from './components/LockScreenOverlay';
import { NotesHistoryView } from './components/NotesHistoryView';
import { SettingsView, type SettingsSection } from './components/SettingsView';
import { StudySheetPanel } from './components/StudySheetPanel';
import { TimetablePanel } from './components/TimetablePanel';
import { TokenWalletModal } from './components/TokenWalletModal';
import { WelcomeAuthModal } from './components/WelcomeAuthModal';
import { auth, googleProvider } from './lib/firebase';
import { loadAiPrefs, saveAiPrefs, type AiTutorPrefs } from './lib/aiPrefs';
import type { HolidayRegion } from './lib/holidays';
import {
  loadIgnoredWords,
  loadSecurityPrefs,
  mapAuthError,
  saveIgnoredWords,
  saveSecurityPrefs,
  type SecurityPrefs,
} from './lib/security';
import {
  DAILY_CHECKIN_REWARD,
  HOLIDAY_COUPON_COST,
  HOURLY_STUDY_REWARD,
  MISSED_DAY_PENALTY,
  loadStudentProfile,
  loadTokenTracker,
  makeLedgerEntry,
  saveStudentProfile,
  saveTokenTracker,
  type StudentProfileDetails,
  type TokenEventType,
  type TokenTrackerState,
} from './lib/studentProfile';
import {
  adjustUserTokens,
  clearChatMessages,
  fetchAllBlocks,
  fetchAllNotePages,
  fetchChatMessages,
  fetchFocusSessions,
  fetchRedemptions,
  loadOrCreateUserProfile,
  recordFocusSession,
  recordRedemption,
  removeBlock,
  removeNotePage,
  saveChatMessage,
  saveNewBlock,
  updateBlockCompletion,
  updateBlockDetails,
  updateUserSettings,
  upsertNotePage,
} from './lib/firestoreStore';
import {
  BLOCK_COMPLETE_REWARD,
  BLOCK_MISSED_PENALTY,
  FOCUS_COMPLETE_REWARD,
  getTodayIso,
  makePageId,
  type AppTheme,
  type ChatMessage,
  type FocusSession,
  type NotePage,
  type PaperColor,
  type PaperStyle,
  type Redemption,
  type StudyBlock,
  type UserProfile,
} from './lib/types';

const LOCAL_STORAGE_KEY = 'studyagent_ai_workspace_v5';
const HOLIDAY_REGION_KEY = 'studyagent_holiday_region';

interface LocalSnapshot {
  theme: AppTheme;
  displayName: string;
  dailyGoalHours: number;
  timerMinutes: number;
  tokens: number;
  paperStyle: PaperStyle;
  paperColor: PaperColor;
  selectedDate: string;
  blocks: StudyBlock[];
  notePages: NotePage[];
  redemptions: Redemption[];
  focusSessions: FocusSession[];
  chatMessages: ChatMessage[];
}

function createDefaultSnapshot(): LocalSnapshot {
  const today = getTodayIso();
  return {
    theme: 'light',
    displayName: 'Student',
    dailyGoalHours: 4,
    timerMinutes: 25,
    tokens: 120,
    paperStyle: 'lined',
    paperColor: '#ffffff',
    selectedDate: today,
    blocks: [
      {
        id: 'block-starter-1',
        userId: 'local',
        date: today,
        time: '09:00',
        hours: 1.5,
        title: 'Python — Core Concepts & Loops',
        subject: 'Python',
        status: 'planned',
        rewardClaimed: false,
      },
      {
        id: 'block-starter-2',
        userId: 'local',
        date: today,
        time: '11:00',
        hours: 1,
        title: 'C++ — Pointers & Practice Recall',
        subject: 'C++',
        status: 'done',
        rewardClaimed: true,
      },
    ],
    notePages: [
      {
        id: makePageId(today, 1),
        userId: 'local',
        date: today,
        pageNumber: 1,
        title: 'Today’s Study Notes',
        content: '# Welcome to StudyAgent AI\n\nUse this sheet to write Markdown notes, sketch with the **Pen** or **Highlighters**, or open a **PDF** right inside this dashboard.\n\n- [ ] Generate your weekly routine with **AI Routine**\n- [ ] Complete each scheduled subject (+1 token)\n- [ ] Avoid missed subjects (-2 tokens each)\n- [ ] Finish a Focus Timer session (+25 tokens)\n',
        inkPaths: '',
        paperStyle: 'lined',
        paperColor: '#ffffff',
      },
    ],
    redemptions: [],
    focusSessions: [],
    chatMessages: [],
  };
}

function loadLocalSnapshot(): LocalSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createDefaultSnapshot();
    const parsed = JSON.parse(raw) as Partial<LocalSnapshot>;
    const defaults = createDefaultSnapshot();
    return {
      ...defaults,
      ...parsed,
      blocks: Array.isArray(parsed.blocks) ? parsed.blocks : defaults.blocks,
      notePages: Array.isArray(parsed.notePages) && parsed.notePages.length > 0 ? parsed.notePages : defaults.notePages,
      redemptions: Array.isArray(parsed.redemptions) ? parsed.redemptions : [],
      focusSessions: Array.isArray(parsed.focusSessions) ? parsed.focusSessions : [],
      chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
    };
  } catch {
    return createDefaultSnapshot();
  }
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function playCompletionChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.45);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

function downloadMarkdown(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function StudyAgentApp() {
  const initialLocal = useMemo(() => loadLocalSnapshot(), []);

  const [activePageView, setActivePageView] = useState<AppPage>('home');
  const [navDirection, setNavDirection] = useState<'none' | 'open' | 'back'>('none');
  const navigatePage = useCallback((next: AppPage) => {
    setNavDirection(next === 'home' ? 'back' : 'open');
    setActivePageView(next);
  }, []);
  const pageAnimClass =
    navDirection === 'back' ? 'animate-page-back' : navDirection === 'open' ? 'animate-page-open' : '';
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('account');
  const [todayIso, setTodayIso] = useState<string>(() => getTodayIso());
  const [holidayRegion, setHolidayRegion] = useState<HolidayRegion>(() => {
    try {
      const saved = localStorage.getItem(HOLIDAY_REGION_KEY);
      if (saved === 'all' || saved === 'india' || saved === 'us' || saved === 'global' || saved === 'none') {
        return saved;
      }
    } catch {
      // Ignore storage read errors
    }
    return 'all';
  });
  const [securityPrefs, setSecurityPrefs] = useState<SecurityPrefs>(() => loadSecurityPrefs());
  const [ignoredWords, setIgnoredWords] = useState<string[]>(() => loadIgnoredWords());
  const [workspaceLocked, setWorkspaceLocked] = useState<boolean>(() => {
    const p = loadSecurityPrefs();
    return Boolean(p.pinHash && p.pinSalt);
  });
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [authRemindAt, setAuthRemindAt] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('studyagent_auth_remind_at'));
      return Number.isFinite(saved) && saved > Date.now() ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [studentDetails, setStudentDetails] = useState<StudentProfileDetails>(() => loadStudentProfile());
  const [tokenTracker, setTokenTracker] = useState<TokenTrackerState>(() => loadTokenTracker(getTodayIso()));

  const [theme, setTheme] = useState<AppTheme>(initialLocal.theme);
  const [displayName, setDisplayName] = useState(initialLocal.displayName);
  const [dailyGoalHours, setDailyGoalHours] = useState(initialLocal.dailyGoalHours);
  const [timerMinutes, setTimerMinutes] = useState(initialLocal.timerMinutes);
  const [tokens, setTokens] = useState(initialLocal.tokens);
  const [defaultPaperStyle, setDefaultPaperStyle] = useState<PaperStyle>(initialLocal.paperStyle);
  const [defaultPaperColor, setDefaultPaperColor] = useState<PaperColor>(initialLocal.paperColor);
  const [selectedDate, setSelectedDate] = useState(initialLocal.selectedDate || getTodayIso());
  const [activePageIndex, setActivePageIndex] = useState(0);

  const [blocks, setBlocks] = useState<StudyBlock[]>(initialLocal.blocks);
  const [notePages, setNotePages] = useState<NotePage[]>(initialLocal.notePages);
  const [redemptions, setRedemptions] = useState<Redemption[]>(initialLocal.redemptions);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>(initialLocal.focusSessions);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(initialLocal.chatMessages);

  // Auth state
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'local'>('local');

  // UI overlays
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<StudyBlock | null>(null);
  const [aiPlanOpen, setAiPlanOpen] = useState(false);
  const [aiRoutineOpen, setAiRoutineOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);

  // Streaming AI chat state
  const [aiPrefs, setAiPrefs] = useState<AiTutorPrefs>(() => loadAiPrefs());
  const [chatStreaming, setChatStreaming] = useState(false);
  const [chatStreamText, setChatStreamText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);

  const handleChangeAiPrefs = (next: AiTutorPrefs) => {
    setAiPrefs(next);
    saveAiPrefs(next);
  };

  const handleStopChat = () => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
  };

  // Focus timer state
  const [timerMode, setTimerMode] = useState<'focus' | 'break'>('focus');
  const [timerTotalSeconds, setTimerTotalSeconds] = useState(initialLocal.timerMinutes * 60);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(initialLocal.timerMinutes * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [celebration, setCelebration] = useState<{
    open: boolean;
    mode: 'focus' | 'break';
    completedMinutes: number;
  }>({ open: false, mode: 'focus', completedMinutes: 25 });

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Track which notePage IDs exist in Firestore and debounce/serialize page writes
  const knownCloudPagesRef = useRef<Set<string>>(new Set());
  const pendingPageTimersRef = useRef<Map<string, number>>(new Map());
  const inFlightPageSavesRef = useRef<Map<string, Promise<void>>>(new Map());
  const userRef = useRef<UserProfile | null>(null);
  userRef.current = user;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Apply theme attribute & Tailwind dark class together
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Keep today's date live if the clock passes midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const next = getTodayIso();
      setTodayIso((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Persist security prefs, student profile, token tracker & ignored words locally
  useEffect(() => {
    saveSecurityPrefs(securityPrefs);
  }, [securityPrefs]);

  useEffect(() => {
    saveStudentProfile(studentDetails);
  }, [studentDetails]);

  useEffect(() => {
    saveTokenTracker(tokenTracker);
  }, [tokenTracker]);

  useEffect(() => {
    saveIgnoredWords(ignoredWords);
  }, [ignoredWords]);

  const recordTokenChange = useCallback(
    (delta: number, type: TokenEventType, label: string, date?: string) => {
      const targetDate = date || getTodayIso();
      const entry = makeLedgerEntry(targetDate, delta, type, label);
      setTokenTracker((prev) => ({
        ...prev,
        ledger: [entry, ...prev.ledger].slice(0, 60),
      }));
    },
    []
  );

  // Daily check-in reward (+1 token once per calendar day when opening the app)
  const checkInFiredRef = useRef<string>('');
  useEffect(() => {
    if (!authReady || syncing) return;
    if (tokenTracker.lastCheckInDate === todayIso || checkInFiredRef.current === todayIso) return;
    checkInFiredRef.current = todayIso;

    setTokens((prev) => prev + DAILY_CHECKIN_REWARD);
    setTokenTracker((prev) => ({
      ...prev,
      lastCheckInDate: todayIso,
      lastActiveDate: todayIso,
      activeDate: todayIso,
      activeMinutesToday: prev.activeDate === todayIso ? prev.activeMinutesToday : 0,
      hourlyRewardsToday: prev.activeDate === todayIso ? prev.hourlyRewardsToday : 0,
      ledger: [makeLedgerEntry(todayIso, DAILY_CHECKIN_REWARD, 'checkin', 'Daily app check-in'), ...prev.ledger].slice(0, 60),
    }));

    const currentUser = userRef.current;
    if (currentUser) {
      void adjustUserTokens(currentUser.uid, DAILY_CHECKIN_REWARD).catch(() => {});
    }
    showToast(`Daily check-in! +${DAILY_CHECKIN_REWARD} token`);
  }, [authReady, syncing, todayIso, tokenTracker.lastCheckInDate, showToast]);

  // Hourly active study bonus (+5 tokens per full hour in the app)
  useEffect(() => {
    if (!authReady) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setTokenTracker((prev) => {
        const isSameDay = prev.activeDate === todayIso;
        const nextMinutes = (isSameDay ? prev.activeMinutesToday : 0) + 1;
        const prevRewards = isSameDay ? prev.hourlyRewardsToday : 0;
        const earnedHours = Math.floor(nextMinutes / 60);
        if (earnedHours > prevRewards) {
          setTokens((t) => t + HOURLY_STUDY_REWARD);
          const currentUser = userRef.current;
          if (currentUser) {
            void adjustUserTokens(currentUser.uid, HOURLY_STUDY_REWARD).catch(() => {});
          }
          showToast(`1 hour studied! +${HOURLY_STUDY_REWARD} tokens`);
          return {
            ...prev,
            activeDate: todayIso,
            activeMinutesToday: nextMinutes,
            hourlyRewardsToday: earnedHours,
            ledger: [makeLedgerEntry(todayIso, HOURLY_STUDY_REWARD, 'hourly', '1 hour study bonus'), ...prev.ledger].slice(0, 60),
          };
        }
        return {
          ...prev,
          activeDate: todayIso,
          activeMinutesToday: nextMinutes,
          hourlyRewardsToday: prevRewards,
        };
      });
    }, 60_000);
    return () => window.clearInterval(id);
  }, [authReady, todayIso, showToast]);

  // Auto-lock workspace after inactivity when PIN lock is configured
  useEffect(() => {
    const hasPin = Boolean(securityPrefs.pinHash && securityPrefs.pinSalt);
    if (!hasPin || securityPrefs.autoLockMinutes <= 0 || workspaceLocked) return;
    let timer = window.setTimeout(() => setWorkspaceLocked(true), securityPrefs.autoLockMinutes * 60_000);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setWorkspaceLocked(true), securityPrefs.autoLockMinutes * 60_000);
    };
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [securityPrefs.pinHash, securityPrefs.pinSalt, securityPrefs.autoLockMinutes, workspaceLocked]);

  // Persist holiday region preference locally
  useEffect(() => {
    try {
      localStorage.setItem(HOLIDAY_REGION_KEY, holidayRegion);
    } catch {
      // Ignore storage write errors
    }
  }, [holidayRegion]);

  // Persist local snapshot when not signed in (and keep a local theme cache)
  useEffect(() => {
    if (!authReady) return;
    if (user) return;
    const snap: LocalSnapshot = {
      theme,
      displayName,
      dailyGoalHours,
      timerMinutes,
      tokens,
      paperStyle: defaultPaperStyle,
      paperColor: defaultPaperColor,
      selectedDate,
      blocks,
      notePages,
      redemptions,
      focusSessions,
      chatMessages,
    };
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // Ignore storage quota warnings
    }
  }, [
    authReady,
    user,
    theme,
    displayName,
    dailyGoalHours,
    timerMinutes,
    tokens,
    defaultPaperStyle,
    defaultPaperColor,
    selectedDate,
    blocks,
    notePages,
    redemptions,
    focusSessions,
    chatMessages,
  ]);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setPendingVerifyEmail(null);
        knownCloudPagesRef.current.clear();
        setSaveStatus('local');
        setAuthReady(true);
        return;
      }

      if (!fbUser.emailVerified) {
        setUser(null);
        setPendingVerifyEmail(fbUser.email || 'your email');
        setSaveStatus('local');
        setAuthReady(true);
        return;
      }

      setPendingVerifyEmail(null);
      setSyncing(true);
      try {
        const localSeed = loadLocalSnapshot();
        const profile = await loadOrCreateUserProfile(
          fbUser.uid,
          fbUser.email || '',
          fbUser.displayName || '',
          {
            theme: localSeed.theme,
            dailyGoalHours: localSeed.dailyGoalHours,
            timerMinutes: localSeed.timerMinutes,
            tokens: localSeed.tokens,
            paperStyle: localSeed.paperStyle,
            paperColor: localSeed.paperColor,
          }
        );

        const [cloudBlocks, cloudPages, cloudRedemptions, cloudSessions, cloudChat] = await Promise.all([
          fetchAllBlocks(fbUser.uid),
          fetchAllNotePages(fbUser.uid),
          fetchRedemptions(fbUser.uid),
          fetchFocusSessions(fbUser.uid),
          fetchChatMessages(fbUser.uid),
        ]);

        setUser(profile);
        setTheme(profile.theme);
        setDisplayName(profile.displayName);
        setDailyGoalHours(profile.dailyGoalHours);
        setTimerMinutes(profile.timerMinutes);
        setTokens(profile.tokens);
        setDefaultPaperStyle(profile.paperStyle);
        setDefaultPaperColor(profile.paperColor);
        setTimerTotalSeconds(profile.timerMinutes * 60);
        setTimerSecondsLeft(profile.timerMinutes * 60);
        setTimerRunning(false);

        knownCloudPagesRef.current = new Set(cloudPages.map((p) => p.id));
        setBlocks(cloudBlocks);
        setNotePages(cloudPages);
        setRedemptions(cloudRedemptions);
        setFocusSessions(cloudSessions);
        setChatMessages(cloudChat);
        setSaveStatus('saved');
      } catch (err) {
        showToast(err instanceof Error ? 'Cloud sync failed. Using local view.' : 'Unable to sync account.');
      } finally {
        setSyncing(false);
        setAuthReady(true);
      }
    });

    return unsub;
  }, [showToast]);

  // Ensure selectedDate always has at least 1 local note page object
  const datePages = useMemo(() => {
    const existing = notePages
      .filter((p) => p.date === selectedDate)
      .sort((a, b) => a.pageNumber - b.pageNumber);
    if (existing.length > 0) return existing;
    return [
      {
        id: makePageId(selectedDate, 1),
        userId: user?.uid || 'local',
        date: selectedDate,
        pageNumber: 1,
        title: '',
        content: '',
        inkPaths: '',
        paperStyle: defaultPaperStyle,
        paperColor: defaultPaperColor,
      },
    ];
  }, [notePages, selectedDate, user?.uid, defaultPaperStyle, defaultPaperColor]);

  useEffect(() => {
    if (activePageIndex >= datePages.length) {
      setActivePageIndex(Math.max(0, datePages.length - 1));
    }
  }, [datePages.length, activePageIndex]);

  const activePage = datePages[activePageIndex] ?? datePages[0];
  const dayBlocks = useMemo(
    () => blocks.filter((b) => b.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time)),
    [blocks, selectedDate]
  );

  // Automatically penalize (-10 tokens/day) missed past timetable days without a holiday coupon
  const overdueDaysRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!authReady || syncing) return;

    const holidaySet = new Set(tokenTracker.holidayDates);
    const penalizedSet = new Set(tokenTracker.penalizedDates);

    // Find past days that had unfinished planned blocks OR skipped opening the app since lastActiveDate
    const missedDateSet = new Set<string>();
    for (const b of blocks) {
      if (b.date < todayIso && b.status === 'planned' && !holidaySet.has(b.date) && !penalizedSet.has(b.date) && !overdueDaysRef.current.has(b.date)) {
        missedDateSet.add(b.date);
      }
    }

    // Also penalize if user skipped the previous day completely (didn't open app) without a holiday coupon
    if (tokenTracker.lastActiveDate && tokenTracker.lastActiveDate < todayIso) {
      const [ly, lm, ld] = tokenTracker.lastActiveDate.split('-').map(Number);
      const cursor = new Date(ly, (lm || 1) - 1, (ld || 1) + 1);
      const todayParts = todayIso.split('-').map(Number);
      const todayDt = new Date(todayParts[0], (todayParts[1] || 1) - 1, todayParts[2] || 1);
      let safety = 0;
      while (cursor < todayDt && safety < 7) {
        const dIso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
        if (!holidaySet.has(dIso) && !penalizedSet.has(dIso) && !overdueDaysRef.current.has(dIso)) {
          missedDateSet.add(dIso);
        }
        cursor.setDate(cursor.getDate() + 1);
        safety++;
      }
    }

    const missedDates = Array.from(missedDateSet).sort();
    if (missedDates.length === 0) return;

    missedDates.forEach((d) => overdueDaysRef.current.add(d));
    const totalPenalty = missedDates.length * MISSED_DAY_PENALTY;
    const overdueBlocks = blocks.filter((b) => missedDateSet.has(b.date) && b.status === 'planned' && !b.penaltyApplied);
    const overdueBlockIds = new Set(overdueBlocks.map((b) => b.id));

    if (overdueBlockIds.size > 0) {
      setBlocks((prev) =>
        prev.map((b) => (overdueBlockIds.has(b.id) ? { ...b, status: 'missed', penaltyApplied: true } : b))
      );
    }

    let actualDeduction = 0;
    setTokens((prev) => {
      const next = Math.max(0, prev - totalPenalty);
      actualDeduction = prev - next;
      return next;
    });

    setTokenTracker((prev) => ({
      ...prev,
      lastActiveDate: todayIso,
      penalizedDates: Array.from(new Set([...prev.penalizedDates, ...missedDates])).slice(-365),
      ledger: [
        ...missedDates.map((d) => makeLedgerEntry(d, -MISSED_DAY_PENALTY, 'missed_day', `Missed day (${d})`)),
        ...prev.ledger,
      ].slice(0, 60),
    }));

    const currentUser = userRef.current;
    if (currentUser) {
      Promise.all(
        overdueBlocks.map((b) =>
          updateBlockCompletion(currentUser.uid, b.id, 'missed', Boolean(b.rewardClaimed), true).catch(() => {})
        )
      ).then(() => {
        if (actualDeduction > 0) {
          void adjustUserTokens(currentUser.uid, -actualDeduction).catch(() => {});
        }
      });
    }

    showToast(
      `Missed ${missedDates.length} ${missedDates.length === 1 ? 'day' : 'days'} (-${totalPenalty} tokens)`
    );
  }, [authReady, syncing, blocks, todayIso, tokenTracker.holidayDates, tokenTracker.penalizedDates, tokenTracker.lastActiveDate, showToast]);

  // Focus Timer loop
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        window.clearInterval(id);
        setTimerRunning(false);
        playCompletionChime();
        const completedMins = Math.max(1, Math.round(timerTotalSeconds / 60));
        if (timerMode === 'focus') {
          const sessionId = makeId('focus');
          const session: FocusSession = {
            id: sessionId,
            userId: userRef.current?.uid || 'local',
            date: getTodayIso(),
            durationMinutes: completedMins,
            tokensEarned: FOCUS_COMPLETE_REWARD,
            completedAt: new Date().toISOString(),
          };
          setFocusSessions((prevList) => [session, ...prevList]);
          setTokens((t) => t + FOCUS_COMPLETE_REWARD);
          recordTokenChange(FOCUS_COMPLETE_REWARD, 'focus', `Focus session (${completedMins}m)`);
          setCelebration({ open: true, mode: 'focus', completedMinutes: completedMins });
          const currentUser = userRef.current;
          if (currentUser) {
            void adjustUserTokens(currentUser.uid, FOCUS_COMPLETE_REWARD).catch(() => {});
            void recordFocusSession(currentUser.uid, sessionId, session.date, completedMins, FOCUS_COMPLETE_REWARD).catch(() => {});
          }
        } else {
          setCelebration({ open: true, mode: 'break', completedMinutes: completedMins });
        }
        return timerTotalSeconds;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerTotalSeconds, timerMode, recordTokenChange]);

  // Re-show Welcome Sign-In prompt after the user's chosen "Sign in later" delay
  useEffect(() => {
    if (user) {
      if (authRemindAt !== 0) {
        setAuthRemindAt(0);
        try {
          localStorage.removeItem('studyagent_auth_remind_at');
        } catch {
          // Ignore storage errors
        }
      }
      return;
    }
    if (!authReady || authRemindAt <= 0) return;

    const checkExpiry = () => {
      if (Date.now() >= authRemindAt) {
        setAuthRemindAt(0);
        try {
          localStorage.removeItem('studyagent_auth_remind_at');
        } catch {
          // Ignore storage errors
        }
      }
    };

    const delayMs = authRemindAt - Date.now();
    if (delayMs <= 0) {
      checkExpiry();
      return;
    }

    const timeoutId = window.setTimeout(checkExpiry, Math.min(delayMs, 2_147_483_647));
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkExpiry();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authReady, user, authRemindAt]);

  // Auth actions
  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
      showToast('Signed in securely with Google');
    } catch (err) {
      const msg = mapAuthError(err);
      if (!msg.includes('closed before completing')) {
        showToast(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      // Cancel pending cloud note timers before signing out
      pendingPageTimersRef.current.forEach((t) => window.clearTimeout(t));
      pendingPageTimersRef.current.clear();
      knownCloudPagesRef.current.clear();
      await signOut(auth);
      // Clear private session data from memory so shared-device visitors cannot see it
      const fresh = createDefaultSnapshot();
      setUser(null);
      setPendingVerifyEmail(null);
      setAuthRemindAt(0);
      try {
        localStorage.removeItem('studyagent_auth_remind_at');
      } catch {
        // Ignore storage errors
      }
      setDisplayName(fresh.displayName);
      setBlocks([]);
      setNotePages(fresh.notePages);
      setRedemptions([]);
      setFocusSessions([]);
      setChatMessages([]);
      setTokens(0);
      navigatePage('home');
      setWorkspaceLocked(false);
      showToast('Signed out & session cleared');
    } catch {
      showToast('Unable to sign out right now.');
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification email sent. Please check your inbox.');
    } catch (err) {
      showToast(mapAuthError(err));
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        setPendingVerifyEmail(null);
        // Trigger clean token refresh so Firestore rules see email_verified == true
        await auth.currentUser.getIdToken(true);
        showToast('Email verified! Reloading your account...');
        window.location.reload();
      } else {
        showToast('Email is not verified yet. Please click the link in your inbox.');
      }
    } catch {
      showToast('Unable to refresh verification status.');
    }
  };

  // Theme & Settings
  const handleSelectThemeImmediate = (nextTheme: AppTheme) => {
    setTheme(nextTheme);
    if (user) {
      void updateUserSettings(user.uid, { theme: nextTheme }).catch(() => {});
    }
  };

  const handleSaveProfileSettings = async (patch: {
    displayName: string;
    studentDetails: StudentProfileDetails;
    dailyGoalHours: number;
    timerMinutes: number;
    paperStyle: PaperStyle;
    paperColor: PaperColor;
  }) => {
    setDisplayName(patch.displayName);
    setStudentDetails(patch.studentDetails);
    setDailyGoalHours(patch.dailyGoalHours);
    setTimerMinutes(patch.timerMinutes);
    setDefaultPaperStyle(patch.paperStyle);
    setDefaultPaperColor(patch.paperColor);
    if (!timerRunning && timerMode === 'focus') {
      setTimerTotalSeconds(patch.timerMinutes * 60);
      setTimerSecondsLeft(patch.timerMinutes * 60);
    }
    if (user) {
      try {
        await updateUserSettings(user.uid, {
          displayName: patch.displayName,
          dailyGoalHours: patch.dailyGoalHours,
          timerMinutes: patch.timerMinutes,
          paperStyle: patch.paperStyle,
          paperColor: patch.paperColor,
        });
        showToast('Profile & settings saved');
      } catch {
        showToast('Failed to save settings to cloud');
      }
    } else {
      showToast('Settings saved locally');
    }
  };

  const handleExportBackupJson = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      displayName,
      theme,
      dailyGoalHours,
      timerMinutes,
      blocks,
      notePages,
      redemptions,
      focusSessions,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studyagent-backup-${getTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded');
  };

  const handleResetLocalData = () => {
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      localStorage.removeItem(HOLIDAY_REGION_KEY);
    } catch {
      // Ignore storage errors
    }
    if (!user) {
      const fresh = createDefaultSnapshot();
      setBlocks(fresh.blocks);
      setNotePages(fresh.notePages);
      setRedemptions([]);
      setFocusSessions([]);
      setChatMessages([]);
      setTokens(fresh.tokens);
      setDisplayName(fresh.displayName);
    }
    showToast('Local workspace data cleared');
  };

  const handleIgnoreWord = (word: string) => {
    const clean = word.trim().toLowerCase();
    if (!clean) return;
    setIgnoredWords((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    showToast(`Ignored "${word}"`);
  };

  // Block actions
  const handleSaveBlockModal = async (payload: {
    date: string;
    time: string;
    hours: number;
    title: string;
    subject: string;
  }) => {
    if (editingBlock) {
      const updated: StudyBlock = { ...editingBlock, ...payload };
      setBlocks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      if (user) {
        try {
          await updateBlockDetails(user.uid, updated.id, payload);
        } catch {
          showToast('Cloud update failed');
        }
      }
      showToast('Block updated');
    } else {
      const newBlock: StudyBlock = {
        id: makeId('blk'),
        userId: user?.uid || 'local',
        ...payload,
        status: 'planned',
        rewardClaimed: false,
      };
      setBlocks((prev) => [...prev, newBlock]);
      if (user) {
        try {
          await saveNewBlock(user.uid, newBlock);
        } catch {
          showToast('Cloud save failed');
        }
      }
      showToast('Study block added');
    }
  };

  const handleInsertAiBlocks = async (
    items: Array<{ title: string; subject: string; time: string; hours: number }>
  ) => {
    const newBlocks: StudyBlock[] = items.map((item) => ({
      id: makeId('ai'),
      userId: user?.uid || 'local',
      date: selectedDate,
      title: item.title,
      subject: item.subject,
      time: item.time,
      hours: item.hours,
      status: 'planned',
      rewardClaimed: false,
    }));
    setBlocks((prev) => [...prev, ...newBlocks]);
    if (user) {
      await Promise.all(newBlocks.map((b) => saveNewBlock(user.uid, b).catch(() => {})));
    }
    showToast(`Added ${newBlocks.length} AI-planned study blocks`);
  };

  const handleInsertAiRoutine = async (
    items: Array<{ date: string; title: string; subject: string; time: string; hours: number }>
  ) => {
    const newBlocks: StudyBlock[] = items.map((item) => ({
      id: makeId('rtn'),
      userId: user?.uid || 'local',
      date: item.date,
      title: item.title,
      subject: item.subject,
      time: item.time,
      hours: item.hours,
      status: 'planned',
      rewardClaimed: false,
      penaltyApplied: false,
    }));
    setBlocks((prev) => [...prev, ...newBlocks]);
    if (user) {
      await Promise.all(newBlocks.map((b) => saveNewBlock(user.uid, b).catch(() => {})));
    }
    showToast(`Added ${newBlocks.length} routine sessions to your calendar`);
  };

  const handleToggleBlockDone = async (block: StudyBlock) => {
    const nextStatus = block.status === 'done' ? 'planned' : 'done';
    const shouldAward = nextStatus === 'done' && !block.rewardClaimed;
    const nextRewardClaimed = block.rewardClaimed || shouldAward;
    const nextPenaltyApplied = Boolean(block.penaltyApplied);

    setBlocks((prev) =>
      prev.map((b) =>
        b.id === block.id
          ? { ...b, status: nextStatus, rewardClaimed: nextRewardClaimed, penaltyApplied: nextPenaltyApplied }
          : b
      )
    );
    if (shouldAward) {
      setTokens((t) => t + BLOCK_COMPLETE_REWARD);
      recordTokenChange(BLOCK_COMPLETE_REWARD, 'subject_done', `Completed: ${block.subject || block.title}`, block.date);
      showToast(`Subject completed! +${BLOCK_COMPLETE_REWARD} token`);
    }

    if (user) {
      try {
        await updateBlockCompletion(user.uid, block.id, nextStatus, nextRewardClaimed, nextPenaltyApplied);
        if (shouldAward) {
          await adjustUserTokens(user.uid, BLOCK_COMPLETE_REWARD);
        }
      } catch {
        showToast('Cloud sync failed for block update');
      }
    }
  };

  const handleMarkBlockMissed = async (block: StudyBlock) => {
    const shouldPenalize = !block.penaltyApplied;
    const nextPenaltyApplied = true;

    setBlocks((prev) =>
      prev.map((b) =>
        b.id === block.id ? { ...b, status: 'missed', penaltyApplied: nextPenaltyApplied } : b
      )
    );

    let actualDeduction = 0;
    if (shouldPenalize) {
      setTokens((prev) => {
        const next = Math.max(0, prev - BLOCK_MISSED_PENALTY);
        actualDeduction = prev - next;
        return next;
      });
      recordTokenChange(-BLOCK_MISSED_PENALTY, 'subject_missed', `Missed: ${block.subject || block.title}`, block.date);
      showToast(`Subject marked missed (-${BLOCK_MISSED_PENALTY} tokens)`);
    }

    if (user) {
      try {
        await updateBlockCompletion(user.uid, block.id, 'missed', Boolean(block.rewardClaimed), nextPenaltyApplied);
        if (shouldPenalize && actualDeduction > 0) {
          await adjustUserTokens(user.uid, -actualDeduction);
        }
      } catch {
        showToast('Cloud sync failed for missed block');
      }
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== blockId));
    if (user) {
      try {
        await removeBlock(user.uid, blockId);
      } catch {
        showToast('Failed to delete block from cloud');
      }
    }
    showToast('Block deleted');
  };

  // Note page actions (debounced Firestore saves)
  const schedulePageSave = useCallback((pageToSave: NotePage) => {
    const currentUser = userRef.current;
    if (!currentUser) {
      setSaveStatus('local');
      return;
    }
    setSaveStatus('saving');
    const timers = pendingPageTimersRef.current;
    const prevTimer = timers.get(pageToSave.id);
    if (prevTimer) window.clearTimeout(prevTimer);

    const timerId = window.setTimeout(() => {
      timers.delete(pageToSave.id);
      const prevSave = inFlightPageSavesRef.current.get(pageToSave.id) ?? Promise.resolve();
      const nextSave = prevSave
        .catch(() => {})
        .then(async () => {
          try {
            const exists = knownCloudPagesRef.current.has(pageToSave.id);
            await upsertNotePage(currentUser.uid, pageToSave, exists);
            knownCloudPagesRef.current.add(pageToSave.id);
            setSaveStatus('saved');
          } catch {
            setSaveStatus('local');
          }
        });
      inFlightPageSavesRef.current.set(pageToSave.id, nextSave);
    }, 1000);
    timers.set(pageToSave.id, timerId);
  }, []);

  const handleUpdatePage = useCallback(
    (
      pageId: string,
      patch: Partial<Pick<NotePage, 'title' | 'content' | 'inkPaths' | 'paperStyle' | 'paperColor'>>
    ) => {
      if (patch.paperStyle) setDefaultPaperStyle(patch.paperStyle);
      if (patch.paperColor) setDefaultPaperColor(patch.paperColor);

      setNotePages((prev) => {
        const idx = prev.findIndex((p) => p.id === pageId);
        let updatedPage: NotePage;
        let nextList: NotePage[];
        if (idx >= 0) {
          updatedPage = { ...prev[idx], ...patch, updatedAt: new Date().toISOString() };
          nextList = [...prev];
          nextList[idx] = updatedPage;
        } else {
          // Materialize the virtual default page for selectedDate
          const pageNumMatch = pageId.match(/_p(\d+)$/);
          const pageNumber = pageNumMatch ? Number(pageNumMatch[1]) : 1;
          updatedPage = {
            id: pageId,
            userId: userRef.current?.uid || 'local',
            date: selectedDate,
            pageNumber,
            title: '',
            content: '',
            inkPaths: '',
            paperStyle: defaultPaperStyle,
            paperColor: defaultPaperColor,
            ...patch,
            updatedAt: new Date().toISOString(),
          };
          nextList = [...prev, updatedPage];
        }
        schedulePageSave(updatedPage);
        return nextList;
      });
    },
    [selectedDate, defaultPaperStyle, defaultPaperColor, schedulePageSave]
  );

  const handleAddPage = async () => {
    const maxPageNum = datePages.reduce((m, p) => Math.max(m, p.pageNumber), 0);
    const nextNum = maxPageNum + 1;
    const newPage: NotePage = {
      id: makePageId(selectedDate, nextNum),
      userId: user?.uid || 'local',
      date: selectedDate,
      pageNumber: nextNum,
      title: '',
      content: '',
      inkPaths: '',
      paperStyle: activePage?.paperStyle || defaultPaperStyle,
      paperColor: activePage?.paperColor || defaultPaperColor,
      updatedAt: new Date().toISOString(),
    };

    // Ensure current page exists in state too if it was virtual
    setNotePages((prev) => {
      const hasActive = prev.some((p) => p.id === activePage.id);
      return hasActive ? [...prev, newPage] : [...prev, activePage, newPage];
    });
    setActivePageIndex(datePages.length);
    if (user) {
      try {
        await upsertNotePage(user.uid, newPage, false);
        knownCloudPagesRef.current.add(newPage.id);
      } catch {
        // Debounced fallback on next edit
      }
    }
    showToast(`Added Page ${nextNum}`);
  };

  const handleDeletePage = async (pageId: string) => {
    if (datePages.length <= 1) return;
    setNotePages((prev) => prev.filter((p) => p.id !== pageId));
    setActivePageIndex((idx) => Math.max(0, idx - 1));
    if (user && knownCloudPagesRef.current.has(pageId)) {
      knownCloudPagesRef.current.delete(pageId);
      try {
        await removeNotePage(user.uid, pageId);
      } catch {
        showToast('Failed to delete page from cloud');
      }
    }
    showToast('Page deleted');
  };

  const handleDeleteDateNotes = async (date: string) => {
    const toRemove = notePages.filter((p) => p.date === date);
    setNotePages((prev) => prev.filter((p) => p.date !== date));
    if (user) {
      await Promise.all(
        toRemove
          .filter((p) => knownCloudPagesRef.current.has(p.id))
          .map((p) => {
            knownCloudPagesRef.current.delete(p.id);
            return removeNotePage(user.uid, p.id).catch(() => {});
          })
      );
    }
    showToast(`Deleted notes for ${date}`);
  };

  // Export Markdown
  const handleExportCurrentMd = () => {
    const md =
      `# StudyAgent Notes — ${selectedDate}\n\n` +
      datePages
        .map((p) => `## Page ${p.pageNumber}${p.title ? ` — ${p.title}` : ''}\n\n${p.content || '*(empty)*'}`)
        .join('\n\n---\n\n');
    downloadMarkdown(`study-notes-${selectedDate}.md`, md);
    showToast(`Exported study-notes-${selectedDate}.md`);
  };

  const handleExportAllMd = () => {
    const dates = Array.from(new Set(notePages.map((p) => p.date))).sort();
    const md = dates
      .map((d) => {
        const pgs = notePages
          .filter((p) => p.date === d)
          .sort((a, b) => a.pageNumber - b.pageNumber);
        return (
          `# ${d}\n\n` +
          pgs.map((p) => `## Page ${p.pageNumber}${p.title ? ` — ${p.title}` : ''}\n\n${p.content || ''}`).join('\n\n')
        );
      })
      .join('\n\n===\n\n');
    downloadMarkdown('studyagent-all-notes.md', md);
    showToast('Exported all notes as .md');
  };

  // Rewards
  const handleRedeemReward = async (name: string, cost: number) => {
    if (tokens < cost) {
      showToast('Not enough tokens yet');
      return;
    }
    const id = makeId('rdm');
    const entry: Redemption = {
      id,
      userId: user?.uid || 'local',
      rewardName: name,
      cost,
      redeemedAt: new Date().toISOString(),
    };
    setTokens((t) => t - cost);
    setRedemptions((prev) => [entry, ...prev]);
    if (user) {
      try {
        await adjustUserTokens(user.uid, -cost);
        await recordRedemption(user.uid, id, name, cost);
      } catch {
        showToast('Cloud sync failed for redemption');
      }
    }
    showToast(`Redeemed: ${name}`);
  };

  // Real streaming Gemini AI Tutor chat
  const handleSendChat = async (text: string, overrideBaseMessages?: ChatMessage[]) => {
    if (chatStreaming) return;
    navigatePage('tutor');
    setChatError(null);

    const baseMessages = overrideBaseMessages ?? chatMessages;
    const userMsg: ChatMessage = {
      id: makeId('msg-u'),
      userId: user?.uid || 'local',
      role: 'user',
      text,
      createdAt: new Date().toISOString(),
    };
    const historyLimit = aiPrefs.speed === 'fast' ? -4 : aiPrefs.speed === 'balanced' ? -8 : -12;
    const historyMaxChars = aiPrefs.speed === 'fast' ? 1200 : 2500;
    const historyToSend = baseMessages
      .slice(historyLimit)
      .map((m) => ({ role: m.role, text: m.text.slice(0, historyMaxChars) }));
    setChatMessages([...baseMessages, userMsg]);
    setChatStreaming(true);
    setChatStreamText('');

    if (user) {
      void saveChatMessage(user.uid, userMsg.id, 'user', userMsg.text).catch(() => {});
    }

    const controller = new AbortController();
    chatAbortRef.current = controller;
    let accumulated = '';
    let rafId: number | null = null;
    const scheduleStreamRender = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        setChatStreamText(accumulated);
      });
    };

    const noteCharLimit = aiPrefs.speed === 'fast' ? 3500 : 8000;
    const processSseChunk = (chunk: string) => {
      for (const rawLine of chunk.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        const parsed = JSON.parse(payload) as { delta?: string; error?: string };
        if (parsed.error) throw new Error(parsed.error);
        if (parsed.delta) {
          accumulated += parsed.delta;
          scheduleStreamRender();
        }
      }
    };

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: text,
          history: historyToSend,
          prefs: aiPrefs,
          context: {
            selectedDate,
            dailyGoalHours,
            blocks: aiPrefs.includeTimetable
              ? dayBlocks.slice(0, aiPrefs.speed === 'fast' ? 8 : 15).map((b) => ({
                  time: b.time,
                  hours: b.hours,
                  title: b.title,
                  subject: b.subject,
                  status: b.status,
                }))
              : [],
            activePageNumber: activePage.pageNumber,
            activePageTitle: activePage.title,
            activePageContent: aiPrefs.includeNotes ? activePage.content.slice(0, noteCharLimit) : '',
          },
        }),
      });

      if (!resp.ok || !resp.body) {
        const errBody = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || `Tutor request failed (${resp.status}).`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop() || '';
        for (const chunk of parts) {
          processSseChunk(chunk);
        }
      }
      if (buffer.trim()) {
        processSseChunk(buffer);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setChatError(err instanceof Error ? err.message : 'Unable to reach StudyAgent Tutor.');
      }
    } finally {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (accumulated.trim()) {
        const assistantMsg: ChatMessage = {
          id: makeId('msg-a'),
          userId: user?.uid || 'local',
          role: 'assistant',
          text: accumulated.trim(),
          createdAt: new Date().toISOString(),
        };
        setChatMessages((prev) => [...prev, assistantMsg]);
        if (user) {
          void saveChatMessage(user.uid, assistantMsg.id, 'assistant', assistantMsg.text).catch(() => {});
        }
      }
      chatAbortRef.current = null;
      setChatStreaming(false);
      setChatStreamText('');
    }
  };

  const handleEditChatMessage = async (messageId: string, newText: string, resend: boolean) => {
    const idx = chatMessages.findIndex((m) => m.id === messageId);
    if (idx === -1) return;
    const trimmed = newText.trim();
    if (!trimmed) return;

    if (resend) {
      const removedIds = chatMessages.slice(idx).map((m) => m.id);
      const historyBefore = chatMessages.slice(0, idx);
      if (user && removedIds.length > 0) {
        void clearChatMessages(user.uid, removedIds).catch(() => {});
      }
      await handleSendChat(trimmed, historyBefore);
      return;
    }

    const oldMsg = chatMessages[idx];
    const replacementId = makeId(oldMsg.role === 'user' ? 'msg-u' : 'msg-a');
    setChatMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, id: replacementId, text: trimmed } : m))
    );
    if (user) {
      void clearChatMessages(user.uid, [messageId])
        .then(() => saveChatMessage(user.uid, replacementId, oldMsg.role, trimmed))
        .catch(() => {});
    }
    showToast('Message updated');
  };

  const handleDeleteChatMessage = async (messageId: string) => {
    setChatMessages((prev) => prev.filter((m) => m.id !== messageId));
    if (user) {
      try {
        await clearChatMessages(user.uid, [messageId]);
      } catch {
        showToast('Failed to delete message from cloud');
      }
    }
  };

  const handleClearChat = async () => {
    const ids = chatMessages.map((m) => m.id);
    setChatMessages([]);
    setChatError(null);
    if (user && ids.length > 0) {
      try {
        await clearChatMessages(user.uid, ids);
      } catch {
        showToast('Failed to clear cloud chat history');
      }
    }
  };

  const timerDisplay = `${String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0')}:${String(timerSecondsLeft % 60).padStart(2, '0')}`;
  const hasPinLock = Boolean(securityPrefs.pinHash && securityPrefs.pinSalt);
  const todayBlocksAll = blocks.filter((b) => b.date === todayIso);
  const todayDoneCount = todayBlocksAll.filter((b) => b.status === 'done').length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navigation Bar — minimal 2-zone header */}
      <header className="sticky top-0 z-40 border-b theme-surface/92 backdrop-blur-md shadow-[0_2px_16px_rgba(61,65,39,0.06)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Brand Wordmark (returns Home) */}
          <button
            type="button"
            onClick={() => navigatePage('home')}
            className="text-base sm:text-lg font-extrabold font-display tracking-tight whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
          >
            StudyAgent AI
          </button>

          {/* Security Lock & Account */}
          <div className="flex items-center gap-2 shrink-0">
            {hasPinLock && (
              <button
                type="button"
                onClick={() => setWorkspaceLocked(true)}
                aria-label="Lock workspace"
                title="Lock workspace"
                className="p-1.5 rounded-lg border theme-border theme-surface hover:opacity-80"
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setSettingsSection('account');
                  navigatePage('settings');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border theme-border text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0 max-w-[140px]"
              >
                <Shield className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{syncing ? 'Syncing...' : displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg theme-accent-bg text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-5 space-y-4 sm:space-y-5 flex-1">
        {/* Email Verification Gate Banner */}
        {pendingVerifyEmail && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
              <MailCheck className="w-4 h-4 shrink-0" />
              <span>
                Verify your email (<strong>{pendingVerifyEmail}</strong>) to unlock cloud sync and protect your data.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleResendVerification()}
                className="px-2.5 py-1 rounded-lg border border-amber-400/70 font-semibold text-amber-800 dark:text-amber-200 hover:opacity-80"
              >
                Resend
              </button>
              <button
                type="button"
                onClick={() => void handleRefreshVerification()}
                className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700"
              >
                I Verified
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="px-2 py-1 text-amber-800 dark:text-amber-300 underline"
              >
                Sign out
              </button>
            </div>
          </div>
        )}

        {/* Quick Utility Strip on working views (hidden on clean Home launcher, Settings, AI Tutor, and mobile Notepad) */}
        {activePageView !== 'home' && activePageView !== 'settings' && activePageView !== 'tutor' && (
          <div className={`${activePageView === 'notepad' ? 'hidden md:flex' : 'flex'} flex-wrap items-center justify-between gap-2 sm:gap-3`}>
            <div className="flex items-center gap-3">
              {activePageView !== 'notepad' && (
                <button
                  type="button"
                  onClick={() => navigatePage('home')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border theme-border theme-surface text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0 transition-transform active:scale-95"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Home
                </button>
              )}
              <div className="text-xs theme-muted">
                {user ? `Synced · ${user.email}` : 'Local mode · Sign in to back up & lock your work'}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setTokenModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border theme-border theme-surface text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0"
              >
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                <span className="font-mono-nums">{tokens}</span>
              </button>
              <button
                type="button"
                onClick={() => setTimerOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${
                  timerRunning ? 'theme-accent-bg border-transparent' : 'theme-border theme-surface hover:opacity-80'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                <span className="font-mono-nums">{timerDisplay}</span>
              </button>
              <button
                type="button"
                onClick={() => navigatePage('tutor')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg theme-accent-bg text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                AI Tutor
              </button>
            </div>
          </div>
        )}

        {/* Views */}
        {activePageView === 'home' && (
          <div key="home" className={navDirection === 'back' ? 'animate-page-back' : ''}>
            <HomeLauncherView
              displayName={displayName}
              todayIso={todayIso}
              tokens={tokens}
              todayBlockCount={todayBlocksAll.length}
              todayDoneCount={todayDoneCount}
              notePageCount={notePages.length}
              isSignedIn={Boolean(user)}
              isPinLockedEnabled={hasPinLock}
              onNavigate={(dest) => {
                if (dest === 'settings') setSettingsSection('account');
                navigatePage(dest);
              }}
              onOpenTimer={() => setTimerOpen(true)}
              onOpenTutor={() => navigatePage('tutor')}
              onOpenTokens={() => setTokenModalOpen(true)}
              onOpenAuth={() => setAuthModalOpen(true)}
              onLockNow={() => setWorkspaceLocked(true)}
            />
          </div>
        )}

        {activePageView === 'tutor' && (
          <div key="tutor" className={pageAnimClass}>
            <AiTutorDrawer
              open
              fullPageMode
              onBackHome={() => navigatePage('home')}
              onClose={() => navigatePage('home')}
              messages={chatMessages}
              isStreaming={chatStreaming}
              streamingText={chatStreamText}
              errorText={chatError}
              contextSummary={`${selectedDate} · Page ${activePage.pageNumber} · ${dayBlocks.length} blocks`}
              aiPrefs={aiPrefs}
              onChangeAiPrefs={handleChangeAiPrefs}
              onSendMessage={(msg) => void handleSendChat(msg)}
              onEditMessage={(id, text, resend) => void handleEditChatMessage(id, text, resend)}
              onDeleteMessage={(id) => void handleDeleteChatMessage(id)}
              onStopStreaming={handleStopChat}
              onClearChat={() => void handleClearChat()}
            />
          </div>
        )}

        {activePageView === 'notepad' && (
          <div key="notepad" className={pageAnimClass}>
            <StudySheetPanel
              fullPageMode
              selectedDate={selectedDate}
              pages={datePages}
              activePageIndex={activePageIndex}
              saveStatus={user ? saveStatus : 'local'}
              spellcheckEnabled={securityPrefs.spellcheckEnabled}
              onToggleSpellcheck={(enabled) =>
                setSecurityPrefs((prev) => ({ ...prev, spellcheckEnabled: enabled }))
              }
              ignoredWords={ignoredWords}
              onIgnoreWord={handleIgnoreWord}
              copyProtection={securityPrefs.copyProtection}
              ownerLabel={user ? user.email : displayName}
              onBackHome={() => navigatePage('home')}
              onChangeDate={(iso) => {
                setSelectedDate(iso);
                setActivePageIndex(0);
              }}
              onChangePageIndex={setActivePageIndex}
              onAddPage={() => void handleAddPage()}
              onDeletePage={(id) => void handleDeletePage(id)}
              onUpdatePage={handleUpdatePage}
              onExportMd={handleExportCurrentMd}
              onAskAiAboutPage={(prompt) => void handleSendChat(prompt)}
            />
          </div>
        )}

        {activePageView === 'timetable' && (
          <div key="timetable" className={`space-y-5 ${pageAnimClass}`}>
            <CalendarPanel
              selectedDate={selectedDate}
              onSelectDate={(iso) => {
                setSelectedDate(iso);
                setActivePageIndex(0);
              }}
              blocks={blocks}
              notePages={notePages}
              dailyGoalHours={dailyGoalHours}
              onOpenAiRoutine={() => setAiRoutineOpen(true)}
            />
            <TimetablePanel
              selectedDate={selectedDate}
              blocks={blocks}
              onAddBlock={() => {
                setEditingBlock(null);
                setBlockModalOpen(true);
              }}
              onEditBlock={(b) => {
                setEditingBlock(b);
                setBlockModalOpen(true);
              }}
              onToggleDone={(b) => void handleToggleBlockDone(b)}
              onMarkMissed={(b) => void handleMarkBlockMissed(b)}
              onDeleteBlock={(id) => void handleDeleteBlock(id)}
              onOpenAiPlan={() => setAiPlanOpen(true)}
            />
          </div>
        )}

        {activePageView === 'calendar' && (
          <div key="calendar" className={pageAnimClass}>
            <FullCalendarView
              todayIso={todayIso}
              selectedDate={selectedDate}
              blocks={blocks}
              notePages={notePages}
              holidayRegion={holidayRegion}
              onChangeHolidayRegion={setHolidayRegion}
              onSelectDate={(iso) => {
                setSelectedDate(iso);
                setActivePageIndex(0);
              }}
              onOpenInStudySheet={(iso) => {
                setSelectedDate(iso);
                setActivePageIndex(0);
                navigatePage('notepad');
              }}
              onAddBlockForDate={(iso) => {
                setSelectedDate(iso);
                setEditingBlock(null);
                setBlockModalOpen(true);
              }}
              onEditBlock={(b) => {
                setEditingBlock(b);
                setBlockModalOpen(true);
              }}
              onToggleDone={(b) => void handleToggleBlockDone(b)}
              onMarkMissed={(b) => void handleMarkBlockMissed(b)}
              onDeleteBlock={(id) => void handleDeleteBlock(id)}
              onOpenAiPlanForDate={(iso) => {
                setSelectedDate(iso);
                setAiPlanOpen(true);
              }}
              onOpenAiRoutineForWeek={(iso) => {
                setSelectedDate(iso);
                setAiRoutineOpen(true);
              }}
            />
          </div>
        )}

        {activePageView === 'notes' && (
          <div key="notes" className={pageAnimClass}>
            <NotesHistoryView
              notePages={notePages}
              onOpenDate={(date, pageIdx = 0) => {
                setSelectedDate(date);
                setActivePageIndex(pageIdx);
                navigatePage('notepad');
              }}
              onDeleteDate={(date) => void handleDeleteDateNotes(date)}
              onExportAllMd={handleExportAllMd}
            />
          </div>
        )}

        {activePageView === 'settings' && (
          <div key="settings" className={pageAnimClass}>
            <SettingsView
              initialSection={settingsSection}
              theme={theme}
              defaultPaperStyle={defaultPaperStyle}
              defaultPaperColor={defaultPaperColor}
              dailyGoalHours={dailyGoalHours}
              timerMinutes={timerMinutes}
              displayName={displayName}
              studentDetails={studentDetails}
              holidayRegion={holidayRegion}
              securityPrefs={securityPrefs}
              ignoredWordCount={ignoredWords.length}
              user={user}
              onBackHome={() => navigatePage('home')}
            onSaveProfile={(patch) => void handleSaveProfileSettings(patch)}
            onSelectTheme={handleSelectThemeImmediate}
            onChangeHolidayRegion={setHolidayRegion}
            onUpdateSecurityPrefs={setSecurityPrefs}
            onClearIgnoredWords={() => {
              setIgnoredWords([]);
              showToast('Ignored spelling list cleared');
            }}
            onLockNow={() => setWorkspaceLocked(true)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onSignOut={() => void handleSignOut()}
            onExportAllMd={handleExportAllMd}
            onExportBackupJson={handleExportBackupJson}
            onResetLocalData={handleResetLocalData}
            onNotify={showToast}
          />
          </div>
        )}
      </main>

      {/* Overlays */}
      <FocusTimerDrawer
        open={timerOpen}
        onClose={() => setTimerOpen(false)}
        secondsLeft={timerSecondsLeft}
        totalSeconds={timerTotalSeconds}
        isRunning={timerRunning}
        mode={timerMode}
        recentSessions={focusSessions}
        onToggleRun={() => setTimerRunning((v) => !v)}
        onReset={() => {
          setTimerRunning(false);
          setTimerSecondsLeft(timerTotalSeconds);
        }}
        onSelectPreset={(mins, nextMode) => {
          setTimerRunning(false);
          setTimerMode(nextMode);
          setTimerTotalSeconds(mins * 60);
          setTimerSecondsLeft(mins * 60);
        }}
        onSetCustomSeconds={(secs) => {
          setTimerRunning(false);
          setTimerTotalSeconds(secs);
          setTimerSecondsLeft(secs);
        }}
      />

      <FocusCelebrationOverlay
        open={celebration.open}
        mode={celebration.mode}
        completedMinutes={celebration.completedMinutes}
        baseTokens={FOCUS_COMPLETE_REWARD}
        todaySessions={focusSessions.filter((s) => s.date === todayIso).length}
        todayMinutes={focusSessions
          .filter((s) => s.date === todayIso)
          .reduce((sum, s) => sum + s.durationMinutes, 0)}
        onStartBreak={() => {
          setCelebration((c) => ({ ...c, open: false }));
          setTimerMode('break');
          setTimerTotalSeconds(5 * 60);
          setTimerSecondsLeft(5 * 60);
          setTimerRunning(true);
          setTimerOpen(true);
        }}
        onStartNextFocus={() => {
          const mins = Math.max(5, Math.round(timerMinutes || 25));
          setCelebration((c) => ({ ...c, open: false }));
          setTimerMode('focus');
          setTimerTotalSeconds(mins * 60);
          setTimerSecondsLeft(mins * 60);
          setTimerRunning(true);
          setTimerOpen(true);
        }}
        onOpenNotes={() => {
          setCelebration((c) => ({ ...c, open: false }));
          navigatePage('notepad');
        }}
        onClose={() => setCelebration((c) => ({ ...c, open: false }))}
      />

      <WelcomeAuthModal
        open={authReady && !user && authRemindAt <= Date.now() && !authModalOpen && !(workspaceLocked && hasPinLock)}
        googleBusy={authBusy}
        onGoogleSignIn={async () => {
          await handleSignIn();
        }}
        onOpenSignIn={() => {
          setAuthModalMode('signin');
          setAuthModalOpen(true);
        }}
        onOpenSignUp={() => {
          setAuthModalMode('signup');
          setAuthModalOpen(true);
        }}
        onRemindLater={(minutes) => {
          const remindTs = Date.now() + minutes * 60 * 1000;
          setAuthRemindAt(remindTs);
          try {
            localStorage.setItem('studyagent_auth_remind_at', String(remindTs));
          } catch {
            // Ignore storage errors
          }
          showToast(`Okay! We will remind you to sign in after ${minutes >= 60 ? '1 hour' : `${minutes} min`}.`);
        }}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={handleSignIn}
        googleBusy={authBusy}
        onNotify={showToast}
        onVerificationNeeded={(email) => setPendingVerifyEmail(email)}
      />

      <LockScreenOverlay
        locked={workspaceLocked && hasPinLock}
        pinHash={securityPrefs.pinHash}
        pinSalt={securityPrefs.pinSalt}
        ownerName={displayName}
        onUnlock={() => setWorkspaceLocked(false)}
        onSignOut={() => void handleSignOut()}
        hasAccount={Boolean(user)}
      />

      <BlockModal
        open={blockModalOpen}
        editingBlock={editingBlock}
        defaultDate={selectedDate}
        onClose={() => setBlockModalOpen(false)}
        onSave={(payload) => void handleSaveBlockModal(payload)}
      />

      <AiPlanModal
        open={aiPlanOpen}
        selectedDate={selectedDate}
        defaultGoalHours={dailyGoalHours}
        existingBlocks={dayBlocks}
        onClose={() => setAiPlanOpen(false)}
        onInsertBlocks={(items) => void handleInsertAiBlocks(items)}
      />

      <AiRoutineModal
        open={aiRoutineOpen}
        weekDates={getWeekDatesFor(selectedDate)}
        defaultDailyHours={dailyGoalHours}
        onClose={() => setAiRoutineOpen(false)}
        onInsertRoutine={(items) => void handleInsertAiRoutine(items)}
      />

      <TokenWalletModal
        open={tokenModalOpen}
        onClose={() => setTokenModalOpen(false)}
        tokens={tokens}
        todayIso={todayIso}
        tracker={tokenTracker}
        onBuyHolidayCoupon={(date) => {
          if (tokenTracker.holidayDates.includes(date)) {
            showToast('Holiday coupon already active for that date');
            return;
          }
          if (tokens < HOLIDAY_COUPON_COST) {
            showToast(`Need ${HOLIDAY_COUPON_COST} tokens for a holiday coupon`);
            return;
          }
          setTokens((t) => Math.max(0, t - HOLIDAY_COUPON_COST));
          setTokenTracker((prev) => ({
            ...prev,
            holidayDates: Array.from(new Set([...prev.holidayDates, date])).slice(-365),
            ledger: [makeLedgerEntry(date, -HOLIDAY_COUPON_COST, 'holiday', `Holiday coupon (${date})`), ...prev.ledger].slice(0, 60),
          }));
          if (user) {
            void adjustUserTokens(user.uid, -HOLIDAY_COUPON_COST).catch(() => {});
          }
          showToast(`Holiday booked for ${date} (-${HOLIDAY_COUPON_COST} tokens)`);
        }}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-lg animate-panel whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudyAgentApp />
    </ErrorBoundary>
  );
}
