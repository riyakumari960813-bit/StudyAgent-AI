import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  LIMITS,
  type AppTheme,
  type ChatMessage,
  type FocusSession,
  type NotePage,
  type PaperColor,
  type PaperStyle,
  type Redemption,
  type StudyBlock,
  type UserProfile,
} from './types';

function tsToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return typeof val === 'string' ? val : new Date().toISOString();
}

export async function loadOrCreateUserProfile(
  uid: string,
  email: string,
  displayName: string,
  seedPrefs?: {
    theme?: AppTheme;
    dailyGoalHours?: number;
    timerMinutes?: number;
    tokens?: number;
    paperStyle?: PaperStyle;
    paperColor?: PaperColor;
  }
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        displayName: data.displayName,
        email: data.email,
        theme: data.theme,
        dailyGoalHours: data.dailyGoalHours,
        timerMinutes: data.timerMinutes,
        tokens: data.tokens,
        paperStyle: data.paperStyle,
        paperColor: data.paperColor,
      };
    }

    const safeName = (displayName || email.split('@')[0] || 'Student').slice(0, LIMITS.DISPLAY_NAME_MAX);
    const safeEmail = (email || 'student@studyagent.local').slice(0, LIMITS.EMAIL_MAX);
    const initialTokens = Math.min(Math.max(Math.round(seedPrefs?.tokens ?? 120), 0), 500);
    const profile: UserProfile = {
      uid,
      displayName: safeName,
      email: safeEmail,
      theme: seedPrefs?.theme ?? 'light',
      dailyGoalHours: Math.min(Math.max(Number(seedPrefs?.dailyGoalHours ?? 4), LIMITS.DAILY_GOAL_MIN), LIMITS.DAILY_GOAL_MAX),
      timerMinutes: Math.min(Math.max(Math.round(seedPrefs?.timerMinutes ?? 25), LIMITS.TIMER_MINS_MIN), LIMITS.TIMER_MINS_MAX),
      tokens: initialTokens,
      paperStyle: seedPrefs?.paperStyle ?? 'lined',
      paperColor: seedPrefs?.paperColor ?? '#ffffff',
    };

    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserSettings(
  uid: string,
  patch: Partial<Pick<UserProfile, 'displayName' | 'theme' | 'dailyGoalHours' | 'timerMinutes' | 'paperStyle' | 'paperColor'>>
): Promise<void> {
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.displayName !== undefined) clean.displayName = patch.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX) || 'Student';
  if (patch.theme !== undefined) clean.theme = patch.theme;
  if (patch.dailyGoalHours !== undefined) {
    clean.dailyGoalHours = Math.min(Math.max(Number(patch.dailyGoalHours), LIMITS.DAILY_GOAL_MIN), LIMITS.DAILY_GOAL_MAX);
  }
  if (patch.timerMinutes !== undefined) {
    clean.timerMinutes = Math.min(Math.max(Math.round(patch.timerMinutes), LIMITS.TIMER_MINS_MIN), LIMITS.TIMER_MINS_MAX);
  }
  if (patch.paperStyle !== undefined) clean.paperStyle = patch.paperStyle;
  if (patch.paperColor !== undefined) clean.paperColor = patch.paperColor;

  try {
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adjustUserTokens(uid: string, delta: number): Promise<void> {
  const path = `users/${uid}`;
  const rounded = Math.round(delta);
  if (rounded === 0) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      tokens: increment(rounded),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- Study Blocks ----------
export async function fetchAllBlocks(uid: string): Promise<StudyBlock[]> {
  const path = `users/${uid}/blocks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'blocks'),
      where('userId', '==', uid),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: data.userId,
        date: data.date,
        time: data.time,
        hours: data.hours,
        title: data.title,
        subject: data.subject || '',
        status: data.status,
        rewardClaimed: Boolean(data.rewardClaimed),
        penaltyApplied: Boolean(data.penaltyApplied),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveNewBlock(uid: string, block: StudyBlock): Promise<void> {
  const path = `users/${uid}/blocks/${block.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'blocks', block.id), {
      userId: uid,
      date: block.date,
      time: block.time,
      hours: Math.min(Math.max(Number(block.hours), LIMITS.BLOCK_HOURS_MIN), LIMITS.BLOCK_HOURS_MAX),
      title: block.title.trim().slice(0, LIMITS.BLOCK_TITLE_MAX),
      subject: block.subject.trim().slice(0, LIMITS.BLOCK_SUBJECT_MAX),
      status: block.status,
      rewardClaimed: Boolean(block.rewardClaimed),
      penaltyApplied: Boolean(block.penaltyApplied),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBlockDetails(
  uid: string,
  blockId: string,
  details: Pick<StudyBlock, 'date' | 'time' | 'hours' | 'title' | 'subject'>
): Promise<void> {
  const path = `users/${uid}/blocks/${blockId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'blocks', blockId), {
      date: details.date,
      time: details.time,
      hours: Math.min(Math.max(Number(details.hours), LIMITS.BLOCK_HOURS_MIN), LIMITS.BLOCK_HOURS_MAX),
      title: details.title.trim().slice(0, LIMITS.BLOCK_TITLE_MAX),
      subject: details.subject.trim().slice(0, LIMITS.BLOCK_SUBJECT_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBlockCompletion(
  uid: string,
  blockId: string,
  status: 'planned' | 'done' | 'missed',
  rewardClaimed: boolean,
  penaltyApplied: boolean
): Promise<void> {
  const path = `users/${uid}/blocks/${blockId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'blocks', blockId), {
      status,
      rewardClaimed,
      penaltyApplied,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeBlock(uid: string, blockId: string): Promise<void> {
  const path = `users/${uid}/blocks/${blockId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'blocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Note Pages ----------
export async function fetchAllNotePages(uid: string): Promise<NotePage[]> {
  const path = `users/${uid}/notePages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'notePages'),
      where('userId', '==', uid),
      limit(300)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: data.userId,
        date: data.date,
        pageNumber: data.pageNumber,
        title: data.title || '',
        content: data.content || '',
        inkPaths: data.inkPaths || '',
        paperStyle: data.paperStyle || 'lined',
        paperColor: data.paperColor || '#ffffff',
        updatedAt: tsToIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertNotePage(uid: string, page: NotePage, existsInCloud: boolean): Promise<void> {
  const path = `users/${uid}/notePages/${page.id}`;
  const ref = doc(db, 'users', uid, 'notePages', page.id);
  const title = page.title.slice(0, LIMITS.PAGE_TITLE_MAX);
  const content = page.content.slice(0, LIMITS.PAGE_CONTENT_MAX);
  const inkPaths = page.inkPaths.slice(0, LIMITS.PAGE_INK_MAX);

  try {
    if (existsInCloud) {
      await updateDoc(ref, {
        title,
        content,
        inkPaths,
        paperStyle: page.paperStyle,
        paperColor: page.paperColor,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        date: page.date,
        pageNumber: Math.min(Math.max(Math.round(page.pageNumber), 1), LIMITS.PAGE_NUM_MAX),
        title,
        content,
        inkPaths,
        paperStyle: page.paperStyle,
        paperColor: page.paperColor,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsInCloud ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeNotePage(uid: string, pageId: string): Promise<void> {
  const path = `users/${uid}/notePages/${pageId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notePages', pageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Redemptions ----------
export async function fetchRedemptions(uid: string): Promise<Redemption[]> {
  const path = `users/${uid}/redemptions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'redemptions'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          rewardName: data.rewardName,
          cost: data.cost,
          redeemedAt: tsToIso(data.redeemedAt),
        };
      })
      .sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordRedemption(uid: string, id: string, rewardName: string, cost: number): Promise<void> {
  const path = `users/${uid}/redemptions/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'redemptions', id), {
      userId: uid,
      rewardName: rewardName.trim().slice(0, LIMITS.REWARD_NAME_MAX),
      cost: Math.min(Math.max(Math.round(cost), LIMITS.REWARD_COST_MIN), LIMITS.REWARD_COST_MAX),
      redeemedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------- Focus Sessions ----------
export async function fetchFocusSessions(uid: string): Promise<FocusSession[]> {
  const path = `users/${uid}/focusSessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'focusSessions'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          date: data.date,
          durationMinutes: data.durationMinutes,
          tokensEarned: data.tokensEarned,
          completedAt: tsToIso(data.completedAt),
        };
      })
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordFocusSession(
  uid: string,
  id: string,
  date: string,
  durationMinutes: number,
  tokensEarned: number
): Promise<void> {
  const path = `users/${uid}/focusSessions/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'focusSessions', id), {
      userId: uid,
      date,
      durationMinutes: Math.min(Math.max(Math.round(durationMinutes), 1), 180),
      tokensEarned: Math.min(Math.max(Math.round(tokensEarned), 0), 100),
      completedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------- Chat Messages ----------
export async function fetchChatMessages(uid: string): Promise<ChatMessage[]> {
  const path = `users/${uid}/chatMessages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'chatMessages'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: data.userId,
          role: data.role,
          text: data.text,
          createdAt: tsToIso(data.createdAt),
        };
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChatMessage(uid: string, id: string, role: 'user' | 'assistant', text: string): Promise<void> {
  const path = `users/${uid}/chatMessages/${id}`;
  const trimmed = text.trim().slice(0, LIMITS.CHAT_TEXT_MAX);
  if (!trimmed) return;
  try {
    await setDoc(doc(db, 'users', uid, 'chatMessages', id), {
      userId: uid,
      role,
      text: trimmed,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearChatMessages(uid: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const path = `users/${uid}/chatMessages`;
  try {
    const batch = writeBatch(db);
    for (const id of ids.slice(0, 400)) {
      batch.delete(doc(db, 'users', uid, 'chatMessages', id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
