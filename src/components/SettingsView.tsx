import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  GraduationCap,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Palette,
  School,
  Shield,
  ShieldCheck,
  Target,
  Trash2,
  User,
} from 'lucide-react';
import {
  sendPasswordResetEmail,
  updatePassword,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import type { HolidayRegion } from '../lib/holidays';
import {
  generateSalt,
  hashPin,
  mapAuthError,
  verifyPin,
  type SecurityPrefs,
} from '../lib/security';
import {
  autoCapitalizeName,
  type StudentProfileDetails,
} from '../lib/studentProfile';
import {
  ALLOWED_PAPER_COLORS,
  ALLOWED_THEMES,
  LIMITS,
  type AppTheme,
  type PaperColor,
  type PaperStyle,
  type UserProfile,
} from '../lib/types';

export type SettingsSection = 'account' | 'appearance' | 'study' | 'security' | 'data';

interface SettingsViewProps {
  initialSection?: SettingsSection;
  theme: AppTheme;
  defaultPaperStyle: PaperStyle;
  defaultPaperColor: PaperColor;
  dailyGoalHours: number;
  timerMinutes: number;
  displayName: string;
  studentDetails: StudentProfileDetails;
  holidayRegion: HolidayRegion;
  securityPrefs: SecurityPrefs;
  ignoredWordCount: number;
  user: UserProfile | null;
  onBackHome: () => void;
  onSaveProfile: (patch: {
    displayName: string;
    studentDetails: StudentProfileDetails;
    dailyGoalHours: number;
    timerMinutes: number;
    paperStyle: PaperStyle;
    paperColor: PaperColor;
  }) => void;
  onSelectTheme: (theme: AppTheme) => void;
  onChangeHolidayRegion: (region: HolidayRegion) => void;
  onUpdateSecurityPrefs: (next: SecurityPrefs) => void;
  onClearIgnoredWords: () => void;
  onLockNow: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onExportAllMd: () => void;
  onExportBackupJson: () => void;
  onResetLocalData: () => void;
  onNotify: (msg: string) => void;
}

const SECTIONS: ReadonlyArray<{ id: SettingsSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'account', label: 'Account & Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'study', label: 'Study & Goals', icon: Target },
  { id: 'security', label: 'Security & Privacy', icon: Shield },
  { id: 'data', label: 'Data & Export', icon: Database },
];

export function SettingsView({
  initialSection = 'account',
  theme,
  defaultPaperStyle,
  defaultPaperColor,
  dailyGoalHours,
  timerMinutes,
  displayName,
  studentDetails,
  holidayRegion,
  securityPrefs,
  ignoredWordCount,
  user,
  onBackHome,
  onSaveProfile,
  onSelectTheme,
  onChangeHolidayRegion,
  onUpdateSecurityPrefs,
  onClearIgnoredWords,
  onLockNow,
  onOpenAuth,
  onSignOut,
  onExportAllMd,
  onExportBackupJson,
  onResetLocalData,
  onNotify,
}: SettingsViewProps) {
  const [section, setSection] = useState<SettingsSection>(initialSection);

  // Smart name & full student profile inputs
  const [nameInput, setNameInput] = useState(() =>
    displayName.trim().toLowerCase() === 'student' ? '' : autoCapitalizeName(displayName)
  );
  const [courseInput, setCourseInput] = useState(studentDetails.course);
  const [yearInput, setYearInput] = useState(studentDetails.year);
  const [institutionInput, setInstitutionInput] = useState(studentDetails.institution);
  const [goalTextInput, setGoalTextInput] = useState(studentDetails.goal);
  const [subjectsInput, setSubjectsInput] = useState(studentDetails.subjects);
  const [bioInput, setBioInput] = useState(studentDetails.bio);

  const [goalHoursInput, setGoalHoursInput] = useState(String(dailyGoalHours));
  const [timerInput, setTimerInput] = useState(String(timerMinutes));
  const [paperStyleInput, setPaperStyleInput] = useState<PaperStyle>(defaultPaperStyle);
  const [paperColorInput, setPaperColorInput] = useState<PaperColor>(defaultPaperColor);

  // PIN management
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Password change (for email/password accounts)
  const [newPassword, setNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  // Reset confirmation
  const [confirmReset, setConfirmReset] = useState(false);

  const hasPin = Boolean(securityPrefs.pinHash && securityPrefs.pinSalt);
  const fbUser = auth.currentUser;
  const isPasswordProvider = Boolean(
    fbUser?.providerData.some((p) => p.providerId === 'password')
  );
  const providerLabel = fbUser?.providerData[0]?.providerId === 'google.com'
    ? 'Google Account'
    : isPasswordProvider
      ? 'Email & Password'
      : 'Local Device';

  const shownName = nameInput.trim() || (displayName.trim().toLowerCase() === 'student' ? 'Your Name' : displayName);
  const initials = shownName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleNameChange = (raw: string) => {
    // Automatically strip default "Student" prefix if someone types directly into it
    const cleaned = raw.replace(/^student\s*/i, (m) => (raw.length > m.length && m.toLowerCase().trim() === 'student' ? '' : m));
    setNameInput(autoCapitalizeName(cleaned));
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = autoCapitalizeName(nameInput.trim()) || displayName || 'Student';
    const goal = Math.min(Math.max(parseFloat(goalHoursInput) || 4, LIMITS.DAILY_GOAL_MIN), LIMITS.DAILY_GOAL_MAX);
    const mins = Math.min(Math.max(parseInt(timerInput, 10) || 25, LIMITS.TIMER_MINS_MIN), LIMITS.TIMER_MINS_MAX);
    onSaveProfile({
      displayName: finalName,
      studentDetails: {
        fullName: finalName === 'Student' ? '' : finalName,
        course: courseInput.trim().slice(0, 100),
        year: yearInput.trim().slice(0, 40),
        institution: institutionInput.trim().slice(0, 120),
        goal: goalTextInput.trim().slice(0, 160),
        subjects: subjectsInput.trim().slice(0, 200),
        bio: bioInput.trim().slice(0, 240),
      },
      dailyGoalHours: goal,
      timerMinutes: mins,
      paperStyle: paperStyleInput,
      paperColor: paperColorInput,
    });
  };

  const handleSetOrChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (hasPin) {
      const ok = await verifyPin(currentPin, securityPrefs.pinSalt, securityPrefs.pinHash);
      if (!ok) {
        setPinError('Current PIN is incorrect.');
        return;
      }
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinError('PIN must be 4 to 6 digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('New PINs do not match.');
      return;
    }
    const salt = generateSalt();
    const pinHash = await hashPin(newPin, salt);
    onUpdateSecurityPrefs({
      ...securityPrefs,
      pinSalt: salt,
      pinHash,
    });
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    onNotify(hasPin ? 'Security PIN updated' : 'Workspace PIN lock enabled');
  };

  const handleRemovePin = async () => {
    setPinError(null);
    const ok = await verifyPin(currentPin, securityPrefs.pinSalt, securityPrefs.pinHash);
    if (!ok) {
      setPinError('Enter your current PIN to disable the lock.');
      return;
    }
    onUpdateSecurityPrefs({
      ...securityPrefs,
      pinHash: '',
      pinSalt: '',
      autoLockMinutes: 0,
    });
    setCurrentPin('');
    onNotify('PIN lock removed');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser || newPassword.length < 8) {
      onNotify('Password must be at least 8 characters.');
      return;
    }
    setPwBusy(true);
    try {
      await updatePassword(fbUser, newPassword);
      setNewPassword('');
      onNotify('Password updated securely');
    } catch (err) {
      onNotify(mapAuthError(err));
    } finally {
      setPwBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!fbUser?.email) return;
    setPwBusy(true);
    try {
      await sendPasswordResetEmail(auth, fbUser.email);
      onNotify('Password reset email sent');
    } catch (err) {
      onNotify(mapAuthError(err));
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 animate-panel">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border theme-border theme-surface text-xs font-semibold hover:opacity-80"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>
          <div>
            <h1 className="text-xl font-extrabold font-display">Settings</h1>
            <p className="text-xs theme-muted">Manage your profile, goals, appearance, security, and backups.</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Sidebar Navigation */}
        <aside className="md:col-span-4 lg:col-span-3 theme-surface border rounded-2xl p-2 space-y-1">
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-colors ${
                  active ? 'theme-accent-soft' : 'theme-muted hover:bg-slate-500/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </aside>

        {/* Main Settings Panel */}
        <section className="md:col-span-8 lg:col-span-9 theme-surface border rounded-2xl p-5 sm:p-6 space-y-6 text-xs">
          {/* ACCOUNT & FULL STUDENT PROFILE */}
          {section === 'account' && (
            <div className="space-y-6">
              {/* Profile Overview Card */}
              <div className="p-4 rounded-2xl theme-subtle border theme-border space-y-4">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl theme-accent-bg flex items-center justify-center text-base font-extrabold font-display shrink-0">
                      {initials || 'S'}
                    </div>
                    <div>
                      <div className="text-base font-extrabold font-display">{shownName}</div>
                      <div className="theme-muted flex items-center gap-1.5 mt-0.5">
                        <span>{user ? user.email : 'Local mode (not signed in)'}</span>
                        {user && fbUser?.emailVerified && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verified
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {user ? (
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border theme-border theme-surface font-semibold hover:opacity-80"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl theme-accent-bg font-semibold"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign In
                    </button>
                  )}
                </div>

                {/* Displayed Summary Details */}
                {(courseInput || yearInput || institutionInput || goalTextInput || subjectsInput) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t theme-border">
                    {(courseInput || yearInput) && (
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
                        <span>
                          <strong>{courseInput || 'Course'}</strong>
                          {yearInput ? ` · ${yearInput}` : ''}
                        </span>
                      </div>
                    )}
                    {institutionInput && (
                      <div className="flex items-center gap-2">
                        <School className="w-4 h-4 shrink-0" style={{ color: 'var(--app-accent)' }} />
                        <span className="truncate">{institutionInput}</span>
                      </div>
                    )}
                    {goalTextInput && (
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <Target className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>Goal: <strong>{goalTextInput}</strong></span>
                      </div>
                    )}
                    {subjectsInput && (
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <BookOpen className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span className="truncate">Subjects: {subjectsInput}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Editable Profile Form */}
              <form onSubmit={handleSaveGeneral} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Full Name</label>
                    <input
                      type="text"
                      value={nameInput}
                      maxLength={LIMITS.DISPLAY_NAME_MAX}
                      onFocus={() => {
                        if (nameInput.trim().toLowerCase() === 'student') setNameInput('');
                      }}
                      onChange={(e) => handleNameChange(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div>
                    <label className="block font-bold mb-1">Course / Degree / Class</label>
                    <input
                      type="text"
                      value={courseInput}
                      maxLength={100}
                      onChange={(e) => setCourseInput(e.target.value)}
                      placeholder="e.g., B.Tech CSE, Class 12"
                      className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div>
                    <label className="block font-bold mb-1">Year / Semester / Grade</label>
                    <input
                      type="text"
                      value={yearInput}
                      maxLength={40}
                      onChange={(e) => setYearInput(e.target.value)}
                      placeholder="e.g., 2nd Year, Sem 4"
                      className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">School / College / University</label>
                    <input
                      type="text"
                      value={institutionInput}
                      maxLength={120}
                      onChange={(e) => setInstitutionInput(e.target.value)}
                      placeholder="Enter your school or college name"
                      className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Main Goal / Target Exam</label>
                    <input
                      type="text"
                      value={goalTextInput}
                      maxLength={160}
                      onChange={(e) => setGoalTextInput(e.target.value)}
                      placeholder="e.g., GATE 2027, Placement Prep, 95% Board Exams"
                      className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">Current Subjects</label>
                    <input
                      type="text"
                      value={subjectsInput}
                      maxLength={200}
                      onChange={(e) => setSubjectsInput(e.target.value)}
                      placeholder="e.g., Python, C++, Data Structures, Math"
                      className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-bold mb-1">About / Dream Note</label>
                    <textarea
                      rows={2}
                      value={bioInput}
                      maxLength={240}
                      onChange={(e) => setBioInput(e.target.value)}
                      placeholder="Short note about your dream or motivation..."
                      className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl theme-accent-bg font-semibold"
                >
                  Save Profile
                </button>
              </form>
            </div>
          )}

          {/* APPEARANCE */}
          {section === 'appearance' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold">Theme</h2>
                <p className="theme-muted mt-0.5">Choose your workspace color theme.</p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-3">
                  {ALLOWED_THEMES.map((t) => {
                    const active = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTheme(t.id)}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          active ? 'border-transparent ring-2 shadow-sm' : 'theme-border hover:opacity-90'
                        }`}
                        style={active ? ({ '--tw-ring-color': 'var(--app-accent)' } as React.CSSProperties) : undefined}
                      >
                        <div
                          className="w-full h-8 rounded-lg mb-2 border border-black/10"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span className="font-semibold text-xs">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-5 border-t theme-border space-y-3">
                <h2 className="text-base font-bold">Default Notepad Paper</h2>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={paperStyleInput}
                    onChange={(e) => setPaperStyleInput(e.target.value as PaperStyle)}
                    className="px-3 py-2 rounded-xl border theme-border theme-surface font-medium"
                  >
                    <option value="lined">Lined Paper</option>
                    <option value="grid">Grid Paper</option>
                    <option value="dots">Dot Grid</option>
                    <option value="blank">Blank Sheet</option>
                  </select>
                  <div className="flex items-center gap-2">
                    {ALLOWED_PAPER_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        title={c.label}
                        onClick={() => setPaperColorInput(c.value as PaperColor)}
                        className={`w-6 h-6 rounded-full border ${
                          paperColorInput === c.value ? 'ring-2 ring-indigo-500 ring-offset-2' : 'border-slate-400/60'
                        }`}
                        style={{ backgroundColor: c.value }}
                      />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSaveGeneral}
                  className="px-4 py-2 rounded-xl theme-accent-bg font-semibold"
                >
                  Save Paper Defaults
                </button>
              </div>
            </div>
          )}

          {/* STUDY & GOALS */}
          {section === 'study' && (
            <form onSubmit={handleSaveGeneral} className="space-y-5">
              <div>
                <h2 className="text-base font-bold">Study Targets & Preferences</h2>
                <p className="theme-muted mt-0.5">Adjust your daily goal, timer, holidays, and spellcheck.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1">Daily Study Goal (hours)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={LIMITS.DAILY_GOAL_MIN}
                    max={LIMITS.DAILY_GOAL_MAX}
                    value={goalHoursInput}
                    onChange={(e) => setGoalHoursInput(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Default Focus Timer (minutes)</label>
                  <input
                    type="number"
                    min={LIMITS.TIMER_MINS_MIN}
                    max={LIMITS.TIMER_MINS_MAX}
                    value={timerInput}
                    onChange={(e) => setTimerInput(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border theme-border theme-surface font-mono-nums"
                  />
                </div>
              </div>

              <div className="pt-4 border-t theme-border space-y-3">
                <label className="block font-semibold">Calendar Holiday Region</label>
                <select
                  value={holidayRegion}
                  onChange={(e) => onChangeHolidayRegion(e.target.value as HolidayRegion)}
                  className="w-full max-w-xs px-3 py-2.5 rounded-xl border theme-border theme-surface font-medium"
                >
                  <option value="all">India + United States + Global</option>
                  <option value="india">India Only</option>
                  <option value="us">United States Only</option>
                  <option value="global">Global Only</option>
                  <option value="none">Hide Holidays</option>
                </select>
              </div>

              <div className="pt-4 border-t theme-border flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <div className="font-bold">Live Notepad Spellcheck</div>
                  <div className="theme-muted">Marks typos with a red wavy underline and suggests fixes.</div>
                </div>
                <div className="flex items-center gap-2">
                  {ignoredWordCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearIgnoredWords}
                      className="px-2.5 py-1.5 rounded-lg border theme-border theme-muted hover:opacity-100"
                    >
                      Reset ignored ({ignoredWordCount})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSecurityPrefs({
                        ...securityPrefs,
                        spellcheckEnabled: !securityPrefs.spellcheckEnabled,
                      })
                    }
                    className={`px-3 py-1.5 rounded-lg font-semibold ${
                      securityPrefs.spellcheckEnabled ? 'theme-accent-bg' : 'border theme-border theme-muted'
                    }`}
                  >
                    {securityPrefs.spellcheckEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              <button type="submit" className="px-4 py-2 rounded-xl theme-accent-bg font-semibold">
                Save Study Settings
              </button>
            </form>
          )}

          {/* SECURITY & PRIVACY */}
          {section === 'security' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  Security & Work Protection
                </h2>
                <p className="theme-muted mt-0.5">
                  Owner-only cloud rules, local PIN locking, and anti-copy safeguards protect your work.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl theme-subtle border theme-border">
                <div>
                  <div className="theme-muted">Sign-in Method</div>
                  <div className="font-bold mt-0.5">{providerLabel}</div>
                </div>
                <div>
                  <div className="theme-muted">Email Verification</div>
                  <div className="font-bold mt-0.5">
                    {user ? (fbUser?.emailVerified ? 'Verified' : 'Pending') : 'Not signed in'}
                  </div>
                </div>
                <div>
                  <div className="theme-muted">Database Access</div>
                  <div className="font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">Owner-only</div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 py-3 border-b theme-border">
                <div>
                  <div className="font-bold">Work Copy Protection</div>
                  <div className="theme-muted mt-0.5">
                    Blocks right-click, copying, and cutting on notes & PDFs and shows a subtle owner watermark.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSecurityPrefs({
                      ...securityPrefs,
                      copyProtection: !securityPrefs.copyProtection,
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-lg font-semibold shrink-0 ${
                    securityPrefs.copyProtection ? 'bg-emerald-600 text-white' : 'border theme-border theme-muted'
                  }`}
                >
                  {securityPrefs.copyProtection ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="space-y-3 py-2 border-b theme-border pb-5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <Lock className="w-4 h-4" />
                      Screen Lock PIN {hasPin && <span className="text-emerald-600 dark:text-emerald-400">(Active)</span>}
                    </div>
                    <div className="theme-muted mt-0.5">
                      Locks your notes behind a hashed 4–6 digit PIN when you step away.
                    </div>
                  </div>
                  {hasPin && (
                    <button
                      type="button"
                      onClick={onLockNow}
                      className="px-3 py-1.5 rounded-lg border theme-border font-semibold hover:opacity-80"
                    >
                      Lock Now
                    </button>
                  )}
                </div>

                {hasPin && (
                  <div className="flex items-center gap-3 pt-1">
                    <label className="font-semibold theme-muted">Auto-lock after inactivity:</label>
                    <select
                      value={securityPrefs.autoLockMinutes}
                      onChange={(e) =>
                        onUpdateSecurityPrefs({
                          ...securityPrefs,
                          autoLockMinutes: Number(e.target.value) as 0 | 2 | 5 | 15,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg border theme-border theme-surface font-medium"
                    >
                      <option value={0}>Off</option>
                      <option value={2}>2 minutes</option>
                      <option value={5}>5 minutes</option>
                      <option value={15}>15 minutes</option>
                    </select>
                  </div>
                )}

                <form onSubmit={handleSetOrChangePin} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-w-xl pt-1">
                  {hasPin && (
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Current PIN"
                      className="px-3 py-2 rounded-xl border theme-border theme-surface font-mono-nums"
                    />
                  )}
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="New 4–6 digit PIN"
                    className="px-3 py-2 rounded-xl border theme-border theme-surface font-mono-nums"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Confirm PIN"
                    className="px-3 py-2 rounded-xl border theme-border theme-surface font-mono-nums"
                  />
                  <div className="sm:col-span-3 flex items-center gap-2 flex-wrap">
                    <button type="submit" className="px-4 py-2 rounded-xl theme-accent-bg font-semibold">
                      {hasPin ? 'Update PIN' : 'Enable PIN Lock'}
                    </button>
                    {hasPin && (
                      <button
                        type="button"
                        onClick={() => void handleRemovePin()}
                        className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold hover:bg-rose-500/10"
                      >
                        Remove PIN
                      </button>
                    )}
                    {pinError && <span className="text-rose-600 dark:text-rose-400 font-medium">{pinError}</span>}
                  </div>
                </form>
              </div>

              {user && isPasswordProvider && (
                <div className="space-y-3">
                  <div className="font-bold flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4" />
                    Account Password
                  </div>
                  <form onSubmit={(e) => void handlePasswordChange(e)} className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 8 chars)"
                      className="px-3 py-2 rounded-xl border theme-border theme-surface w-64"
                    />
                    <button
                      type="submit"
                      disabled={pwBusy || newPassword.length < 8}
                      className="px-4 py-2 rounded-xl theme-accent-bg font-semibold disabled:opacity-45"
                    >
                      Change Password
                    </button>
                    <button
                      type="button"
                      disabled={pwBusy}
                      onClick={() => void handleSendResetEmail()}
                      className="px-3.5 py-2 rounded-xl border theme-border font-semibold hover:opacity-80"
                    >
                      Email Reset Link
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* DATA & EXPORT */}
          {section === 'data' && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-bold">Data & Backups</h2>
                <p className="theme-muted mt-0.5">Download your notes or clear local browser data on shared devices.</p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onExportAllMd}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl theme-accent-bg font-semibold"
                >
                  <Download className="w-4 h-4" />
                  Export All Notes (.md)
                </button>
                <button
                  type="button"
                  onClick={onExportBackupJson}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border theme-border font-semibold hover:opacity-80"
                >
                  <Download className="w-4 h-4" />
                  Download Backup (.json)
                </button>
              </div>

              <div className="pt-5 border-t theme-border space-y-2.5">
                <div className="font-bold text-rose-600 dark:text-rose-400">Clear Local Device Data</div>
                <p className="theme-muted">
                  Removes locally cached notes, blocks, and preferences from this browser. Your cloud account data stays safe.
                </p>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Reset Local Workspace
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetLocalData();
                        setConfirmReset(false);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-semibold"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3.5 py-2 rounded-xl border theme-border font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
