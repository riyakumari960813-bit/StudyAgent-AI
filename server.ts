import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

// Security headers (iframe-safe: omits X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  next();
});

// Lightweight in-memory sliding-window rate limiter for /api/* routes
const apiRateBuckets = new Map<string, number[]>();
const API_WINDOW_MS = 60_000;
const API_MAX_REQUESTS = 30;

app.use('/api', (req, res, next) => {
  // Reject mismatched cross-origin browser requests to protect API quota
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      const originHost = new URL(origin).host;
      const expectedHost = host.split(',')[0].trim();
      if (originHost !== expectedHost) {
        res.status(403).json({ error: 'Cross-origin API request blocked.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  const now = Date.now();
  const timestamps = (apiRateBuckets.get(clientIp) || []).filter((t) => now - t < API_WINDOW_MS);
  if (timestamps.length >= API_MAX_REQUESTS) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }
  timestamps.push(now);
  apiRateBuckets.set(clientIp, timestamps);
  if (apiRateBuckets.size > 500) {
    for (const [k, v] of apiRateBuckets.entries()) {
      if (v.every((t) => now - t >= API_WINDOW_MS)) apiRateBuckets.delete(k);
    }
  }
  next();
});

let cachedAiClient: GoogleGenAI | null = null;
let cachedAiKey = '';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment. Please configure it in Settings > Secrets.');
  }
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedAiKey = apiKey;
  }
  return cachedAiClient;
}

const NOTE_CONTEXT_RE = /\b(note|notes|page|sheet|summari[sz]e|quiz|above|this|these|highlight|written|pdf|document|chapter|lesson|topic)\b/i;
const SCHEDULE_CONTEXT_RE = /\b(timetable|schedule|plan|block|today|next|focus|routine|hour|hours|time|goal|done|missed|pending)\b/i;

function compactText(input: string, maxChars: number): string {
  return input.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, maxChars);
}

function sanitizeHistory(raw: unknown, maxTurns: number, maxCharsPerTurn: number): ChatHistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: ChatHistoryTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role === 'assistant' ? 'assistant' : 'user';
    const text = compactText(String((item as { text?: unknown }).text ?? ''), maxCharsPerTurn);
    if (!text) continue;
    if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === role) {
      cleaned[cleaned.length - 1] = {
        role,
        text: `${cleaned[cleaned.length - 1].text}\n${text}`.slice(-maxCharsPerTurn),
      };
    } else {
      cleaned.push({ role, text });
    }
  }
  const sliced = cleaned.slice(-maxTurns);
  while (sliced.length > 0 && sliced[0].role === 'assistant') {
    sliced.shift();
  }
  return sliced;
}

function getApiErrorInfo(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('400')) {
    return { status: 400, message: 'Invalid Gemini API key or request. Please check your key in Settings > Secrets.' };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return { status: 403, message: 'Gemini API access denied. Please verify your key in Settings > Secrets.' };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return { status: 429, message: 'Gemini API rate limit or quota reached. Please wait a moment and try again.' };
  }
  return { status: 502, message: raw || 'Upstream Gemini API request failed.' };
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface BlockSummary {
  time: string;
  hours: number;
  title: string;
  subject: string;
  status: string;
}

// POST /api/chat — Real streaming StudyAgent AI Tutor via Gemini Interactions API
app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      message?: string;
      history?: ChatHistoryTurn[];
      prefs?: {
        speed?: 'fast' | 'balanced' | 'deep';
        length?: 'short' | 'normal' | 'detailed';
        tone?: 'friendly' | 'exam' | 'simple';
        customInstruction?: string;
        includeNotes?: boolean;
        includeTimetable?: boolean;
      };
      context?: {
        selectedDate?: string;
        blocks?: BlockSummary[];
        activePageTitle?: string;
        activePageNumber?: number;
        activePageContent?: string;
        dailyGoalHours?: number;
      };
    };

    const userMessage = typeof body.message === 'string' ? body.message.trim() : '';
    if (!userMessage) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }
    if (userMessage.length > 6000) {
      res.status(400).json({ error: 'Message exceeds 6,000 character limit.' });
      return;
    }

    const prefs = body.prefs ?? {};
    const speed = prefs.speed === 'balanced' || prefs.speed === 'deep' ? prefs.speed : 'fast';
    const thinkingLevel = speed === 'deep' ? 'medium' : speed === 'balanced' ? 'low' : 'minimal';
    const lengthMode = prefs.length === 'short' || prefs.length === 'detailed' ? prefs.length : 'normal';
    const toneMode = prefs.tone === 'exam' || prefs.tone === 'simple' ? prefs.tone : 'friendly';
    const includeNotes = prefs.includeNotes !== false;
    const includeTimetable = prefs.includeTimetable !== false;
    const customInstruction =
      typeof prefs.customInstruction === 'string' ? prefs.customInstruction.trim().slice(0, 300) : '';

    const toneGuidance =
      toneMode === 'exam'
        ? 'Act like a focused exam coach: prioritize high-yield facts, definitions, formulas, and likely test traps.'
        : toneMode === 'simple'
          ? 'Explain like teaching a complete beginner: plain words, everyday analogies, zero jargon without explaining it first.'
          : 'Act like a sharp, accurate, encouraging study tutor.';

    const lengthGuidance =
      lengthMode === 'short'
        ? 'Keep answers ultra-concise (3–6 short bullet points or under 100 words unless asked for more).'
        : lengthMode === 'detailed'
          ? 'Give a thorough step-by-step explanation with clear headings, worked examples, and key takeaways.'
          : 'Give direct, well-structured Markdown answers with one short example when helpful.';

    const ctx = body.context ?? {};
    const wantsNotes = NOTE_CONTEXT_RE.test(userMessage);
    const wantsSchedule = SCHEDULE_CONTEXT_RE.test(userMessage);
    const contextLines: string[] = [];

    if (includeTimetable && (wantsSchedule || speed !== 'fast')) {
      const blocksText = Array.isArray(ctx.blocks) && ctx.blocks.length > 0
        ? ctx.blocks
            .slice(0, speed === 'fast' ? 8 : 15)
            .map((b) => `- ${b.time} (${b.hours}h) [${b.status}] ${b.subject ? `${b.subject}: ` : ''}${b.title}`)
            .join('\n')
        : 'No study blocks scheduled yet.';
      contextLines.push(`Date: ${ctx.selectedDate || 'today'} | Daily goal: ${ctx.dailyGoalHours ?? 4}h`);
      contextLines.push(`Timetable:\n${blocksText}`);
    }

    if (includeNotes && typeof ctx.activePageContent === 'string' && ctx.activePageContent.trim()) {
      const noteLimit = wantsNotes
        ? (speed === 'fast' ? 3500 : 8000)
        : (speed === 'fast' ? 1200 : 4000);
      if (wantsNotes || speed !== 'fast' || ctx.activePageContent.trim().length <= 1500) {
        const noteSnippet = compactText(ctx.activePageContent, noteLimit);
        contextLines.push(
          `Active Study Sheet (Page ${ctx.activePageNumber ?? 1}${ctx.activePageTitle ? ` — ${ctx.activePageTitle}` : ''}):\n${noteSnippet}`
        );
      }
    }

    const systemInstruction = [
      'You are StudyAgent, an accurate personal study tutor.',
      toneGuidance,
      lengthGuidance,
      'Accuracy rules: Answer directly and verify math steps, formulas, code syntax, dates, and definitions before writing them. If a question is ambiguous or missing details, briefly ask or state what is missing instead of guessing. Only use the study sheet or timetable context when it is relevant to the question—never let unrelated notes alter a general factual answer.',
      'When asked to quiz the learner, write 3–5 concrete questions with answers in a compact "Answers" section at the bottom.',
      customInstruction ? `User preference: ${customInstruction}` : '',
      contextLines.length > 0 ? '' : '',
      ...contextLines,
    ].filter(Boolean).join('\n');

    const historyLimit = speed === 'fast' ? 4 : speed === 'balanced' ? 8 : 12;
    const historyCharLimit = speed === 'fast' ? 1200 : 2500;
    const history = sanitizeHistory(body.history, historyLimit, historyCharLimit);
    const formattedInput = history.length > 0
      ? [
          ...history.map((turn) => ({
            type: turn.role === 'user' ? ('user_input' as const) : ('model_output' as const),
            content: [{ type: 'text' as const, text: turn.text }],
          })),
          {
            type: 'user_input' as const,
            content: [{ type: 'text' as const, text: userMessage }],
          },
        ]
      : userMessage;

    const ai = getAiClient();

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const stream = await ai.interactions.create({
      model: 'gemini-helium',
      input: formattedInput,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: thinkingLevel,
      },
      stream: true,
      store: false,
    });

    let emittedAny = false;
    for await (const event of stream) {
      if (clientClosed) break;
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        emittedAny = true;
        res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
      }
    }

    if (!clientClosed) {
      if (!emittedAny) {
        res.write(`data: ${JSON.stringify({ error: 'No response generated. Please try rephrasing or switching Speed to Balanced.' })}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (err) {
    const { status, message } = getApiErrorInfo(err);
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    } else if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  }
});

// POST /api/plan-day — Generate structured study blocks for a date via Gemini JSON schema
app.post('/api/plan-day', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      date?: string;
      goalHours?: number;
      focusTopics?: string;
      startTime?: string;
      existingBlocks?: BlockSummary[];
    };

    const goalHours = Math.min(Math.max(Number(body.goalHours) || 4, 1), 12);
    const focusTopics = typeof body.focusTopics === 'string' && body.focusTopics.trim()
      ? body.focusTopics.trim().slice(0, 600)
      : 'Core programming, active recall review, and practice exercises';
    const startTime = typeof body.startTime === 'string' && /^[0-9]{2}:[0-9]{2}$/.test(body.startTime)
      ? body.startTime
      : '09:00';
    const existingList = Array.isArray(body.existingBlocks) && body.existingBlocks.length > 0
      ? body.existingBlocks.map((b) => `${b.time} (${b.hours}h): ${b.title}`).join('; ')
      : 'None';

    const prompt = [
      `Plan a realistic study timetable for ${body.date || 'today'} totaling approximately ${goalHours} hours.`,
      `Preferred start time: ${startTime}.`,
      `Focus topics / goals: ${focusTopics}.`,
      `Already scheduled blocks (avoid overlapping): ${existingList}.`,
      'Return 2 to 5 focused study blocks with clear actionable titles, realistic 24-hour HH:MM start times, duration in hours (0.5 to 2.5 in 0.5 increments), and a short subject label (1–2 words).',
    ].join('\n');

    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: 'You are an expert study scheduler. Produce practical, spaced study blocks with built-in short breaks between sessions.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            blocks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string', description: 'Short actionable topic title.' },
                  subject: { type: 'string', description: '1-2 word subject label.' },
                  time: { type: 'string', description: 'Start time in 24-hour HH:MM format.' },
                  hours: { type: 'number', description: 'Duration in hours (e.g., 1, 1.5, 2).' },
                },
                required: ['title', 'subject', 'time', 'hours'],
              },
            },
          },
          required: ['blocks'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim() || '{"blocks":[]}';
    const parsed = JSON.parse(jsonText) as { blocks?: Array<{ title: string; subject: string; time: string; hours: number }> };
    const safeBlocks = (parsed.blocks ?? [])
      .slice(0, 6)
      .map((b) => ({
        title: String(b.title || 'Study Session').slice(0, 140),
        subject: String(b.subject || 'Study').slice(0, 40),
        time: /^[0-9]{2}:[0-9]{2}$/.test(String(b.time)) ? String(b.time) : '09:00',
        hours: Math.min(Math.max(Number(b.hours) || 1, 0.5), 4),
      }));

    res.json({ blocks: safeBlocks });
  } catch (err) {
    const { status, message } = getApiErrorInfo(err);
    res.status(status).json({ error: message });
  }
});

// POST /api/plan-routine — Generate a multi-day weekly study routine across calendar dates
app.post('/api/plan-routine', async (req: Request, res: Response) => {
  try {
    const body = req.body as {
      startDate?: string;
      dates?: string[];
      subjects?: string;
      dailyHours?: number;
      startTime?: string;
      goal?: string;
    };

    const validDates = Array.isArray(body.dates)
      ? body.dates.filter((d) => typeof d === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d)).slice(0, 7)
      : [];
    if (validDates.length === 0) {
      res.status(400).json({ error: 'At least one valid target date is required.' });
      return;
    }

    const subjects = typeof body.subjects === 'string' && body.subjects.trim()
      ? body.subjects.trim().slice(0, 400)
      : 'Python, C++, Data Structures, Math';
    const dailyHours = Math.min(Math.max(Number(body.dailyHours) || 3, 1), 10);
    const startTime = typeof body.startTime === 'string' && /^[0-9]{2}:[0-9]{2}$/.test(body.startTime)
      ? body.startTime
      : '09:00';
    const goal = typeof body.goal === 'string' ? body.goal.trim().slice(0, 400) : '';

    const prompt = [
      `Create a balanced study routine across these exact dates: ${validDates.join(', ')}.`,
      `Subjects to rotate and cover evenly: ${subjects}.`,
      `Target study hours per day: approximately ${dailyHours} hours.`,
      `Preferred daily start time: ${startTime}.`,
      goal ? `Additional goal / notes: ${goal}` : '',
      'For each date, schedule 1 to 3 concrete subject study sessions with realistic non-overlapping 24-hour HH:MM start times, duration in hours (0.5 to 2.5 in 0.5 increments), short subject name (1–2 words), and actionable topic title.',
      'Only use dates from the exact list provided.',
    ].filter(Boolean).join('\n');

    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: 'You are an expert study routine planner. Balance cognitive load across days, include short gaps between sessions, and ensure every listed subject gets fair weekly coverage.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            blocks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  date: { type: 'string', description: 'Exact YYYY-MM-DD date from the requested list.' },
                  subject: { type: 'string', description: 'Short 1-2 word subject label.' },
                  title: { type: 'string', description: 'Specific study topic for that session.' },
                  time: { type: 'string', description: 'Start time in 24-hour HH:MM format.' },
                  hours: { type: 'number', description: 'Duration in hours (e.g., 1, 1.5, 2).' },
                },
                required: ['date', 'subject', 'title', 'time', 'hours'],
              },
            },
          },
          required: ['blocks'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim() || '{"blocks":[]}';
    const parsed = JSON.parse(jsonText) as {
      blocks?: Array<{ date: string; subject: string; title: string; time: string; hours: number }>;
    };
    const allowedSet = new Set(validDates);
    const safeBlocks = (parsed.blocks ?? [])
      .filter((b) => allowedSet.has(String(b.date)))
      .slice(0, 28)
      .map((b) => ({
        date: String(b.date),
        subject: String(b.subject || 'Study').slice(0, 40),
        title: String(b.title || 'Study Session').slice(0, 140),
        time: /^[0-9]{2}:[0-9]{2}$/.test(String(b.time)) ? String(b.time) : '09:00',
        hours: Math.min(Math.max(Number(b.hours) || 1, 0.5), 4),
      }));

    res.json({ blocks: safeBlocks });
  } catch (err) {
    const { status, message } = getApiErrorInfo(err);
    res.status(status).json({ error: message });
  }
});

// Serve Vite in dev or built dist/ in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyAgent AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
