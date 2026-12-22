export type AiSpeedMode = 'fast' | 'balanced' | 'deep';
export type AiLengthMode = 'short' | 'normal' | 'detailed';
export type AiToneMode = 'friendly' | 'exam' | 'simple';

export interface AiTutorPrefs {
  speed: AiSpeedMode;
  length: AiLengthMode;
  tone: AiToneMode;
  customInstruction: string;
  includeNotes: boolean;
  includeTimetable: boolean;
}

const AI_PREFS_STORAGE_KEY = 'studyagent_ai_prefs_v1';

export const DEFAULT_AI_PREFS: AiTutorPrefs = {
  speed: 'fast',
  length: 'normal',
  tone: 'friendly',
  customInstruction: '',
  includeNotes: true,
  includeTimetable: true,
};

export function loadAiPrefs(): AiTutorPrefs {
  try {
    const raw = localStorage.getItem(AI_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_PREFS;
    const parsed = JSON.parse(raw) as Partial<AiTutorPrefs>;
    const speed: AiSpeedMode =
      parsed.speed === 'fast' || parsed.speed === 'balanced' || parsed.speed === 'deep'
        ? parsed.speed
        : DEFAULT_AI_PREFS.speed;
    const length: AiLengthMode =
      parsed.length === 'short' || parsed.length === 'normal' || parsed.length === 'detailed'
        ? parsed.length
        : DEFAULT_AI_PREFS.length;
    const tone: AiToneMode =
      parsed.tone === 'friendly' || parsed.tone === 'exam' || parsed.tone === 'simple'
        ? parsed.tone
        : DEFAULT_AI_PREFS.tone;
    return {
      speed,
      length,
      tone,
      customInstruction:
        typeof parsed.customInstruction === 'string' ? parsed.customInstruction.slice(0, 300) : '',
      includeNotes: typeof parsed.includeNotes === 'boolean' ? parsed.includeNotes : true,
      includeTimetable:
        typeof parsed.includeTimetable === 'boolean' ? parsed.includeTimetable : true,
    };
  } catch {
    return DEFAULT_AI_PREFS;
  }
}

export function saveAiPrefs(prefs: AiTutorPrefs): void {
  try {
    localStorage.setItem(AI_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
