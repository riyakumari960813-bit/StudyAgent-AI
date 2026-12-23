import React, { memo, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  Check,
  Maximize2,
  Minimize2,
  Pencil,
  Send,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { ChatMessage } from '../lib/types';
import type {
  AiLengthMode,
  AiSpeedMode,
  AiToneMode,
  AiTutorPrefs,
} from '../lib/aiPrefs';

interface AiTutorDrawerProps {
  open: boolean;
  fullPageMode?: boolean;
  onBackHome?: () => void;
  onClose: () => void;
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingText: string;
  errorText: string | null;
  contextSummary: string;
  aiPrefs: AiTutorPrefs;
  onChangeAiPrefs: (next: AiTutorPrefs) => void;
  onSendMessage: (text: string) => void;
  onEditMessage: (messageId: string, newText: string, resend: boolean) => void;
  onDeleteMessage: (messageId: string) => void;
  onStopStreaming: () => void;
  onClearChat: () => void;
}

const QUICK_PROMPTS = [
  'Quiz me on this page',
  'Summarize my notes',
  'What should I focus on next?',
  'Explain the hardest concept simply',
];

const SPEED_OPTIONS: Array<{ id: AiSpeedMode; label: string; hint: string }> = [
  { id: 'fast', label: 'Fast', hint: 'Quickest replies' },
  { id: 'balanced', label: 'Balanced', hint: 'Smarter & brisk' },
  { id: 'deep', label: 'Deep', hint: 'More reasoning' },
];

const LENGTH_OPTIONS: Array<{ id: AiLengthMode; label: string }> = [
  { id: 'short', label: 'Short' },
  { id: 'normal', label: 'Normal' },
  { id: 'detailed', label: 'Detailed' },
];

const TONE_OPTIONS: Array<{ id: AiToneMode; label: string }> = [
  { id: 'friendly', label: 'Friendly' },
  { id: 'exam', label: 'Exam Coach' },
  { id: 'simple', label: 'Simple' },
];

const MessageBody = memo(function MessageBody({
  isUser,
  text,
}: {
  isUser: boolean;
  text: string;
}) {
  if (isUser) return <>{text}</>;
  return <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>;
});

export function AiTutorDrawer({
  open,
  fullPageMode = false,
  onBackHome,
  onClose,
  messages,
  isStreaming,
  streamingText,
  errorText,
  contextSummary,
  aiPrefs,
  onChangeAiPrefs,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onStopStreaming,
  onClearChat,
}: AiTutorDrawerProps) {
  const [input, setInput] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const editRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (editingId) return;
    const container = scrollRef.current;
    const nearBottom = !container || container.scrollHeight - container.scrollTop - container.clientHeight < 180;
    if (nearBottom) {
      endRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
    }
  }, [messages.length, streamingText, open, editingId, isStreaming]);

  useEffect(() => {
    if (editingId) {
      requestAnimationFrame(() => {
        editRef.current?.focus();
        const len = editRef.current?.value.length ?? 0;
        editRef.current?.setSelectionRange(len, len);
      });
    }
  }, [editingId]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  if (!open && !fullPageMode) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const startEdit = (msg: ChatMessage) => {
    setEditingId(msg.id);
    setEditDraft(msg.text);
  };

  const commitEdit = (resend: boolean) => {
    if (!editingId) return;
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    onEditMessage(editingId, trimmed, resend);
    setEditingId(null);
    setEditDraft('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft('');
  };

  const containerClass = isFullscreen
    ? 'fixed inset-0 z-50 w-screen h-[100dvh] rounded-none border-0'
    : fullPageMode
      ? 'fixed inset-0 z-[45] w-screen h-[100dvh] rounded-none border-0 md:static md:z-auto md:w-full md:h-[calc(100vh-112px)] md:min-h-[560px] md:rounded-2xl md:border shadow-elevated'
      : 'fixed bottom-4 right-4 z-50 w-[94vw] max-w-md h-[560px] max-h-[84vh] rounded-xl border shadow-2xl';

  const wideContent = fullPageMode || isFullscreen;
  const contentWidthClass = wideContent ? 'w-full max-w-3xl mx-auto' : 'w-full';

  return (
    <section className={`${containerClass} theme-surface flex flex-col overflow-hidden animate-panel`}>
      {/* Header */}
      <div className="shrink-0 px-3 sm:px-5 py-2.5 sm:py-3 border-b theme-border flex items-center justify-between gap-2 theme-subtle">
        <div className="flex items-center gap-2.5 min-w-0">
          {fullPageMode && onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Back to Home"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border theme-border theme-surface text-xs font-semibold hover:opacity-80 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Home</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-extrabold font-display leading-tight truncate">
                AI Tutor
              </h2>
              <button
                type="button"
                onClick={() => setShowPrefs((v) => !v)}
                title="Change AI speed and style"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded theme-accent-soft text-[10px] font-semibold capitalize shrink-0 hover:opacity-80 transition-opacity"
              >
                <Zap className="w-2.5 h-2.5" />
                {aiPrefs.speed}
              </button>
            </div>
            <p className="text-[11px] theme-muted truncate">
              {TONE_OPTIONS.find((t) => t.id === aiPrefs.tone)?.label} · {LENGTH_OPTIONS.find((l) => l.id === aiPrefs.length)?.label}
              <span className="hidden sm:inline"> · {contextSummary}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowPrefs((v) => !v)}
            title="Customize AI Tutor"
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
              showPrefs ? 'theme-accent-bg border-transparent' : 'theme-border theme-surface theme-muted hover:opacity-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Adjust</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            title={isFullscreen ? 'Exit full screen' : 'Full screen'}
            aria-label={isFullscreen ? 'Exit full screen' : 'Open AI Tutor in full screen'}
            className="hidden md:inline-flex p-1.5 rounded-lg border theme-border theme-surface theme-muted hover:opacity-100"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              disabled={isStreaming}
              title="Clear all messages"
              aria-label="Clear chat history"
              className="p-1.5 rounded-lg theme-muted hover:text-rose-600 hover:bg-rose-500/10 disabled:opacity-40"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          {!fullPageMode && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Tutor"
              className="p-1.5 rounded-lg theme-muted hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Customization Panel */}
      {showPrefs && (
        <div className="shrink-0 border-b theme-border theme-surface px-4 py-3">
          <div className={`${contentWidthClass} space-y-3 text-xs`}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <p className="font-semibold mb-1.5 theme-muted text-[11px] uppercase tracking-wide">
                  Speed
                </p>
                <div className="flex gap-1">
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.hint}
                      onClick={() => onChangeAiPrefs({ ...aiPrefs, speed: opt.id })}
                      className={`flex-1 px-2 py-1 rounded-md font-semibold transition-colors ${
                        aiPrefs.speed === opt.id
                          ? 'theme-accent-bg'
                          : 'border theme-border theme-subtle theme-muted hover:opacity-90'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-semibold mb-1.5 theme-muted text-[11px] uppercase tracking-wide">
                  Answer Length
                </p>
                <div className="flex gap-1">
                  {LENGTH_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeAiPrefs({ ...aiPrefs, length: opt.id })}
                      className={`flex-1 px-2 py-1 rounded-md font-semibold transition-colors ${
                        aiPrefs.length === opt.id
                          ? 'theme-accent-bg'
                          : 'border theme-border theme-subtle theme-muted hover:opacity-90'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-semibold mb-1.5 theme-muted text-[11px] uppercase tracking-wide">
                  Tutor Style
                </p>
                <div className="flex gap-1">
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeAiPrefs({ ...aiPrefs, tone: opt.id })}
                      className={`flex-1 px-1.5 py-1 rounded-md font-semibold whitespace-nowrap transition-colors ${
                        aiPrefs.tone === opt.id
                          ? 'theme-accent-bg'
                          : 'border theme-border theme-subtle theme-muted hover:opacity-90'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                type="text"
                value={aiPrefs.customInstruction}
                onChange={(e) =>
                  onChangeAiPrefs({
                    ...aiPrefs,
                    customInstruction: e.target.value.slice(0, 300),
                  })
                }
                placeholder="Custom instruction (e.g. explain in simple Hinglish, focus on formulas)..."
                className="flex-1 px-3 py-1.5 rounded-lg border theme-border theme-subtle text-xs focus:outline-none focus:ring-2 focus:ring-[#636b2f]/35"
              />
              <div className="flex items-center gap-3 shrink-0">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={aiPrefs.includeNotes}
                    onChange={(e) => onChangeAiPrefs({ ...aiPrefs, includeNotes: e.target.checked })}
                    className="rounded accent-[#636b2f]"
                  />
                  <span className="font-medium">Use Notes</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={aiPrefs.includeTimetable}
                    onChange={(e) =>
                      onChangeAiPrefs({ ...aiPrefs, includeTimetable: e.target.checked })
                    }
                    className="rounded accent-[#636b2f]"
                  />
                  <span className="font-medium">Use Timetable</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scrollable Messages */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-4">
        <div className={`${contentWidthClass} space-y-4`}>
          {messages.length === 0 && !isStreaming && (
            <div className="space-y-4 pt-4 sm:pt-10 text-center">
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-lg sm:text-xl font-extrabold font-display">
                  What would you like to learn?
                </h3>
                <p className="text-xs sm:text-sm theme-muted leading-relaxed">
                  Ask anything, summarize your active study sheet, or quiz yourself. Tap <strong>Adjust</strong> anytime to tune speed and style.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 max-w-lg mx-auto">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    className="px-3.5 py-2 rounded-xl border theme-border theme-subtle text-xs font-medium hover:opacity-80"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => {
            const isEditing = editingId === m.id;
            const isUser = m.role === 'user';

            return (
              <div
                key={m.id}
                className={`group flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}
              >
                {isEditing ? (
                  <div className="w-full max-w-[92%] sm:max-w-[82%] rounded-2xl border theme-border theme-subtle p-3 space-y-2 shadow-sm">
                    <textarea
                      ref={editRef}
                      rows={3}
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          cancelEdit();
                        } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                          e.preventDefault();
                          commitEdit(true);
                        }
                      }}
                      className="w-full bg-transparent text-sm leading-relaxed focus:outline-none resize-y"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className="px-2.5 py-1 rounded-lg border theme-border theme-surface font-semibold theme-muted hover:opacity-90"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!editDraft.trim()}
                        onClick={() => commitEdit(false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border theme-border theme-surface font-semibold disabled:opacity-40"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        disabled={!editDraft.trim() || isStreaming}
                        onClick={() => commitEdit(true)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg theme-accent-bg font-semibold disabled:opacity-40"
                      >
                        <Send className="w-3 h-3" />
                        Save & Resend
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-2.5 leading-relaxed ${
                      wideContent ? 'text-sm' : 'text-xs'
                    } ${
                      isUser
                        ? 'theme-accent-bg whitespace-pre-wrap'
                        : `theme-subtle study-prose ${wideContent ? '!text-sm' : '!text-xs'}`
                    }`}
                  >
                    <MessageBody isUser={isUser} text={m.text} />
                  </div>
                )}

                {/* Edit / Delete actions on sent messages */}
                {!isEditing && (
                  <div className="flex items-center gap-2 px-1 text-[11px] theme-muted opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    {isUser && (
                      <button
                        type="button"
                        disabled={isStreaming}
                        onClick={() => startEdit(m)}
                        className="inline-flex items-center gap-1 hover:opacity-100 disabled:opacity-30"
                      >
                        <Pencil className="w-3 h-3" />
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isStreaming}
                      onClick={() => onDeleteMessage(m.id)}
                      className="inline-flex items-center gap-1 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-30"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {isStreaming && (
            <div className="flex justify-start">
              <div
                className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-2.5 leading-relaxed theme-subtle study-prose ${
                  wideContent ? '!text-sm' : '!text-xs'
                }`}
              >
                {streamingText ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingText}</ReactMarkdown>
                ) : (
                  <span className="inline-flex items-center gap-1.5 theme-muted">
                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse [animation-delay:120ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse [animation-delay:240ms]" />
                    <span className="ml-1 text-xs">Answering...</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {errorText && (
            <div className="p-3 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs">
              {errorText}
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {/* Docked Bottom Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 px-3 sm:px-5 pt-2.5 pb-[max(0.7rem,env(safe-area-inset-bottom))] border-t theme-border theme-surface"
      >
        <div className={`${contentWidthClass} flex items-center gap-2`}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isStreaming}
            placeholder="Ask StudyAgent anything..."
            className="flex-1 px-4 py-2.5 rounded-xl border theme-border theme-subtle text-sm focus:outline-none focus:ring-2 focus:ring-[#636b2f]/35 disabled:opacity-60"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              aria-label="Stop generating"
              title="Stop reply"
              className="p-2.5 rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors shrink-0"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="p-2.5 rounded-xl theme-accent-bg disabled:opacity-40 transition-opacity shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
