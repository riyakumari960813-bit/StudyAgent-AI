import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft,
  Bold,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Code,
  Download,
  Eraser,
  FileText,
  GripVertical,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  PenTool,
  Plus,
  Quote,
  Shield,
  Sparkles,
  SpellCheck2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { PdfCanvasViewer } from './PdfCanvasViewer';
import {
  drawStrokesOnCanvas,
  parseStrokes,
  serializeStrokes,
  simplifyStrokePoints,
  type InkPoint,
  type InkStroke,
} from '../lib/ink';
import { checkSpelling, type SpellIssue } from '../lib/spellcheck';
import {
  ALLOWED_PAPER_COLORS,
  HIGHLIGHTER_COLORS,
  LIMITS,
  PEN_COLORS,
  countWords,
  type NotePage,
  type PaperColor,
  type PaperStyle,
  type SheetMode,
  type SheetTool,
} from '../lib/types';

interface StudySheetPanelProps {
  selectedDate: string;
  pages: NotePage[];
  activePageIndex: number;
  saveStatus: 'saved' | 'saving' | 'local';
  spellcheckEnabled?: boolean;
  onToggleSpellcheck?: (enabled: boolean) => void;
  ignoredWords?: string[];
  onIgnoreWord?: (word: string) => void;
  copyProtection?: boolean;
  ownerLabel?: string;
  fullPageMode?: boolean;
  onBackHome?: () => void;
  onChangeDate?: (iso: string) => void;
  onChangePageIndex: (index: number) => void;
  onAddPage: () => void;
  onDeletePage: (pageId: string) => void;
  onUpdatePage: (pageId: string, patch: Partial<Pick<NotePage, 'title' | 'content' | 'inkPaths' | 'paperStyle' | 'paperColor'>>) => void;
  onExportMd: () => void;
  onAskAiAboutPage: (prompt: string) => void;
  onPdfOpenChange?: (isOpen: boolean) => void;
}

export function StudySheetPanel({
  selectedDate,
  pages,
  activePageIndex,
  saveStatus,
  spellcheckEnabled = true,
  onToggleSpellcheck,
  ignoredWords = [],
  onIgnoreWord,
  copyProtection = false,
  ownerLabel = 'StudyAgent AI',
  fullPageMode = false,
  onBackHome,
  onChangeDate,
  onChangePageIndex,
  onAddPage,
  onDeletePage,
  onUpdatePage,
  onExportMd,
  onAskAiAboutPage,
  onPdfOpenChange,
}: StudySheetPanelProps) {
  const page = pages[activePageIndex] ?? pages[0];
  const [sheetMode, setSheetMode] = useState<SheetMode>('edit');
  const [tool, setTool] = useState<SheetTool>('type');
  const [inkColor, setInkColor] = useState<string>('#0f172a');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [splitPercent, setSplitPercent] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('studyagent_pdf_split_pct'));
      if (Number.isFinite(saved) && saved >= 25 && saved <= 75) return saved;
    } catch {
      // Ignore storage errors
    }
    return 50;
  });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [mobileDockTab, setMobileDockTab] = useState<'none' | 'format' | 'draw' | 'paper' | 'ai' | 'more'>('none');
  const [caretPos, setCaretPos] = useState(0);
  const [selectedIssueIdx, setSelectedIssueIdx] = useState(0);

  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mirrorRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const strokesRef = useRef<InkStroke[]>([]);
  const activeStrokeRef = useRef<InkStroke | null>(null);
  const isDrawingRef = useRef(false);

  const updateSplitPercent = (next: number) => {
    const clamped = Math.round(Math.min(75, Math.max(25, next)) * 10) / 10;
    setSplitPercent(clamped);
    try {
      localStorage.setItem('studyagent_pdf_split_pct', String(clamped));
    } catch {
      // Ignore storage errors
    }
  };

  const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSplit(true);
  };

  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplit || !splitContainerRef.current) return;
    const rect = splitContainerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPct = ((e.clientX - rect.left) / rect.width) * 100;
    updateSplitPercent(rawPct);
  };

  const handleSplitPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSplit) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDraggingSplit(false);
  };

  const isDarkPaper = page?.paperColor === '#1e293b';

  // Live spellcheck scanning
  const ignoredSet = useMemo(
    () => new Set(ignoredWords.map((w) => w.toLowerCase())),
    [ignoredWords]
  );

  const spellIssues = useMemo<SpellIssue[]>(() => {
    if (!spellcheckEnabled || !page?.content) return [];
    return checkSpelling(page.content, ignoredSet);
  }, [spellcheckEnabled, page?.content, ignoredSet]);

  // Prefer the issue near the caret, otherwise fall back to selectedIssueIdx
  const activeIssue = useMemo<SpellIssue | null>(() => {
    if (spellIssues.length === 0) return null;
    const atCaret = spellIssues.find((iss) => caretPos >= iss.start && caretPos <= iss.end);
    if (atCaret) return atCaret;
    return spellIssues[selectedIssueIdx % spellIssues.length] ?? spellIssues[0];
  }, [spellIssues, caretPos, selectedIssueIdx]);

  // Build highlighted mirror nodes for crisp red wavy underlines beneath exact words
  const mirrorNodes = useMemo(() => {
    const content = page?.content ?? '';
    if (!spellcheckEnabled || spellIssues.length === 0) return null;
    const nodes: React.ReactNode[] = [];
    let cursor = 0;
    for (let i = 0; i < spellIssues.length; i++) {
      const iss = spellIssues[i];
      if (iss.start > cursor) {
        nodes.push(content.slice(cursor, iss.start));
      }
      nodes.push(
        <mark
          key={`${iss.start}-${iss.word}`}
          className="spell-wave bg-transparent text-transparent"
          style={{ color: 'transparent' }}
        >
          {content.slice(iss.start, iss.end)}
        </mark>
      );
      cursor = iss.end;
    }
    if (cursor < content.length) {
      nodes.push(content.slice(cursor));
    }
    // Preserve trailing newline height
    nodes.push('\n');
    return nodes;
  }, [page?.content, spellIssues, spellcheckEnabled]);

  const syncMirrorScroll = () => {
    if (textareaRef.current && mirrorRef.current) {
      mirrorRef.current.scrollTop = textareaRef.current.scrollTop;
      mirrorRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  const applySpellFix = (issue: SpellIssue, replacement: string) => {
    if (!page) return;
    const next = page.content.slice(0, issue.start) + replacement + page.content.slice(issue.end);
    onUpdatePage(page.id, { content: next.slice(0, LIMITS.PAGE_CONTENT_MAX) });
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const pos = issue.start + replacement.length;
        textareaRef.current.setSelectionRange(pos, pos);
        setCaretPos(pos);
      }
    });
  };

  const applyFixAll = () => {
    if (!page || spellIssues.length === 0) return;
    let next = page.content;
    // Apply from end to start so character offsets stay valid
    for (let i = spellIssues.length - 1; i >= 0; i--) {
      const iss = spellIssues[i];
      if (iss.suggestions[0]) {
        next = next.slice(0, iss.start) + iss.suggestions[0] + next.slice(iss.end);
      }
    }
    onUpdatePage(page.id, { content: next.slice(0, LIMITS.PAGE_CONTENT_MAX) });
  };

  // Close fullscreen on Escape
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  // Sync canvas size & redraw normalized strokes whenever page, layout, or ink changes
  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    const paper = paperRef.current;
    if (!canvas || !paper) return;
    const rect = paper.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const list = activeStrokeRef.current
      ? [...strokesRef.current, activeStrokeRef.current]
      : strokesRef.current;
    drawStrokesOnCanvas(ctx, list, rect.width, rect.height);
  };

  useEffect(() => {
    strokesRef.current = parseStrokes(page?.inkPaths || '');
    redrawCanvas();
  }, [page?.id, page?.inkPaths, sheetMode, isFullscreen, pdfFile, fullPageMode]);

  useEffect(() => {
    const paper = paperRef.current;
    if (!paper) return;
    const observer = new ResizeObserver(() => redrawCanvas());
    observer.observe(paper);
    return () => observer.disconnect();
  }, [page?.id, sheetMode, fullPageMode]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): InkPoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.min(Math.max((e.clientX - rect.left) / (rect.width || 1), 0), 1),
      y: Math.min(Math.max((e.clientY - rect.top) / (rect.height || 1), 0), 1),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'type' || !page) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const pt = getNormalizedPoint(e);
    const strokeColor =
      tool === 'pen' && isDarkPaper && inkColor === '#0f172a' ? '#f8fafc' : inkColor;
    activeStrokeRef.current = {
      tool,
      color: strokeColor,
      width: tool === 'highlight' ? 18 : 2.5,
      points: [pt],
    };
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getNormalizedPoint(e);
    activeStrokeRef.current.points.push(pt);
    redrawCanvas();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current || !page) return;
    isDrawingRef.current = false;
    const finished: InkStroke = {
      ...activeStrokeRef.current,
      points: simplifyStrokePoints(activeStrokeRef.current.points),
    };
    activeStrokeRef.current = null;
    strokesRef.current = [...strokesRef.current, finished];
    onUpdatePage(page.id, { inkPaths: serializeStrokes(strokesRef.current) });
    redrawCanvas();
  };

  const handleUndoStroke = () => {
    if (!page || strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    onUpdatePage(page.id, { inkPaths: serializeStrokes(strokesRef.current) });
    redrawCanvas();
  };

  const handleClearInk = () => {
    if (!page) return;
    strokesRef.current = [];
    onUpdatePage(page.id, { inkPaths: '' });
    redrawCanvas();
  };

  const insertFormat = (kind: string) => {
    const ta = textareaRef.current;
    if (!ta || !page) return;
    if (tool !== 'type') setTool('type');
    if (sheetMode === 'preview') setSheetMode('edit');

    const start = ta.selectionStart ?? page.content.length;
    const end = ta.selectionEnd ?? start;
    const selected = page.content.slice(start, end) || 'text';
    let insertion = selected;
    switch (kind) {
      case 'bold': insertion = `**${selected}**`; break;
      case 'italic': insertion = `*${selected}*`; break;
      case 'h1': insertion = `\n# ${selected}\n`; break;
      case 'h2': insertion = `\n## ${selected}\n`; break;
      case 'h3': insertion = `\n### ${selected}\n`; break;
      case 'bullet': insertion = `\n- ${selected}`; break;
      case 'ordered': insertion = `\n1. ${selected}`; break;
      case 'check': insertion = `\n- [ ] ${selected}`; break;
      case 'quote': insertion = `\n> ${selected}`; break;
      case 'code': insertion = selected.includes('\n') ? `\n\`\`\`\n${selected}\n\`\`\`\n` : `\`${selected}\``; break;
      default: break;
    }
    const next = page.content.slice(0, start) + insertion + page.content.slice(end);
    onUpdatePage(page.id, { content: next.slice(0, LIMITS.PAGE_CONTENT_MAX) });
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + insertion.length;
      ta.setSelectionRange(pos, pos);
    });
  };

  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfFile(file);
    onPdfOpenChange?.(true);
    e.target.value = '';
  };

  const closePdf = () => {
    setPdfFile(null);
    onPdfOpenChange?.(false);
  };

  const getPaperClass = () => {
    const style = page?.paperStyle ?? 'lined';
    if (style === 'blank') return 'paper-blank';
    return isDarkPaper ? `paper-${style}-dark` : `paper-${style}`;
  };

  const blockProtectedAction = (e: React.SyntheticEvent) => {
    if (copyProtection) {
      e.preventDefault();
    }
  };

  if (!page) return null;
  const wordCount = countWords(page.content);
  const strokeCount = strokesRef.current.length;
  const paddingClass = page.paperStyle === 'lined' ? 'pl-14' : 'pl-4';
  const expandedLayout = isFullscreen || fullPageMode;

  return (
    <section
      className={`theme-surface border flex flex-col overflow-hidden ${
        isFullscreen
          ? 'fixed inset-0 z-50 rounded-none h-[100dvh] w-screen border-0'
          : fullPageMode
            ? 'fixed inset-0 z-[45] rounded-none h-[100dvh] w-screen border-0 md:static md:z-auto md:w-auto md:rounded-2xl md:border md:h-auto md:min-h-[calc(100vh-112px)]'
            : 'rounded-xl h-full'
      }`}
    >
      {/* Toolbar Row 1 (always locked at top; slim single-row on phone) */}
      <div className="shrink-0 px-2.5 sm:px-4 py-2 sm:py-2.5 border-b theme-border flex items-center justify-between gap-2 theme-subtle">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-wrap md:flex-nowrap">
          {fullPageMode && onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Back to Home"
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 sm:py-1 rounded-lg border theme-border theme-surface text-xs font-semibold hover:opacity-80 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Home</span>
            </button>
          )}

          <h2 className="hidden sm:block text-sm font-bold whitespace-nowrap shrink-0">
            {fullPageMode ? 'Notepad' : 'Study Sheet'}
          </h2>

          {fullPageMode && onChangeDate && (
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              aria-label="Note date"
              className="hidden md:block px-2 py-1 rounded-lg border theme-border theme-surface text-xs font-mono-nums"
            />
          )}

          {/* Multi-page Controls */}
          <div className="flex items-center gap-0.5 theme-surface border theme-border rounded-lg p-0.5 shrink-0">
            <button
              type="button"
              disabled={activePageIndex === 0}
              onClick={() => onChangePageIndex(activePageIndex - 1)}
              aria-label="Previous page"
              className="p-1 rounded hover:opacity-75 disabled:opacity-30"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] sm:text-xs font-mono-nums font-semibold px-1.5 sm:px-2 whitespace-nowrap">
              <span className="hidden sm:inline">Page </span>
              {activePageIndex + 1}/{pages.length}
            </span>
            <button
              type="button"
              disabled={activePageIndex >= pages.length - 1}
              onClick={() => onChangePageIndex(activePageIndex + 1)}
              aria-label="Next page"
              className="p-1 rounded hover:opacity-75 disabled:opacity-30"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onAddPage}
              aria-label="Add page"
              className="ml-0.5 inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded theme-accent-bg text-[11px] font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span className="hidden sm:inline">Page</span>
            </button>
          </div>

          {pages.length > 1 && (
            <button
              type="button"
              onClick={() => onDeletePage(page.id)}
              title="Delete current page"
              className="hidden md:inline-flex p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Edit / Split / Preview (desktop top bar; mobile sits inside footer Tools) */}
          <div className="hidden md:flex items-center p-0.5 rounded-lg theme-surface border theme-border">
            {(['edit', 'split', 'preview'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSheetMode(m)}
                className={`px-2 py-1 rounded-md text-xs font-semibold capitalize whitespace-nowrap shrink-0 transition-all ${
                  sheetMode === m ? 'theme-accent-soft' : 'theme-muted hover:opacity-80'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={handlePdfUpload}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg border theme-border theme-surface text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open PDF</span>
            <span className="sm:hidden">PDF</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border theme-border theme-surface text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {isFullscreen ? 'Exit' : 'Full Screen'}
          </button>

          <button
            type="button"
            onClick={onExportMd}
            aria-label="Export Markdown"
            className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg theme-accent-bg text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export .md</span>
          </button>
        </div>
      </div>

      {/* Toolbar Row 2: Desktop top ribbon (hidden on phone — moved to fixed footer dock) */}
      <div className="hidden md:flex shrink-0 px-4 py-2 border-b theme-border flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Formatting */}
          <div className="flex items-center gap-0.5 pr-2 border-r theme-border">
            <button type="button" onClick={() => insertFormat('bold')} title="Bold" className="p-1.5 rounded hover:bg-slate-500/10"><Bold className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('italic')} title="Italic" className="p-1.5 rounded hover:bg-slate-500/10"><Italic className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('h1')} title="Heading 1" className="px-1.5 py-1 rounded hover:bg-slate-500/10 font-bold">H1</button>
            <button type="button" onClick={() => insertFormat('h2')} title="Heading 2" className="px-1.5 py-1 rounded hover:bg-slate-500/10 font-bold">H2</button>
            <button type="button" onClick={() => insertFormat('bullet')} title="Bullet List" className="p-1.5 rounded hover:bg-slate-500/10"><List className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('ordered')} title="Numbered List" className="p-1.5 rounded hover:bg-slate-500/10"><ListOrdered className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('check')} title="Checklist" className="p-1.5 rounded hover:bg-slate-500/10"><CheckSquare className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('quote')} title="Quote" className="p-1.5 rounded hover:bg-slate-500/10"><Quote className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('code')} title="Code" className="p-1.5 rounded hover:bg-slate-500/10"><Code className="w-3.5 h-3.5" /></button>
          </div>

          {/* Pen & Highlighters */}
          <div className="flex items-center gap-1 pr-2 border-r theme-border">
            <button
              type="button"
              onClick={() => {
                const next = tool === 'pen' ? 'type' : 'pen';
                setTool(next);
                if (next === 'pen' && !PEN_COLORS.some((c) => c.value === inkColor)) {
                  setInkColor('#0f172a');
                }
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border font-semibold whitespace-nowrap ${
                tool === 'pen' ? 'theme-accent-bg border-transparent' : 'theme-border hover:opacity-80'
              }`}
            >
              <PenTool className="w-3 h-3" />
              Pen
            </button>
            <button
              type="button"
              onClick={() => {
                const next = tool === 'highlight' ? 'type' : 'highlight';
                setTool(next);
                if (next === 'highlight' && !HIGHLIGHTER_COLORS.some((c) => c.value === inkColor)) {
                  setInkColor('#facc15');
                }
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border font-semibold whitespace-nowrap ${
                tool === 'highlight' ? 'bg-amber-400 text-slate-900 border-amber-500' : 'theme-border hover:opacity-80'
              }`}
            >
              <Highlighter className="w-3 h-3" />
              Highlight
            </button>
            <div className="flex items-center gap-1 ml-0.5">
              {(tool === 'pen' ? PEN_COLORS : HIGHLIGHTER_COLORS).map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={`${tool === 'pen' ? 'Pen' : 'Highlighter'}: ${c.label}`}
                  onClick={() => {
                    setInkColor(c.value);
                    if (tool === 'type') setTool('highlight');
                  }}
                  className={`w-4 h-4 rounded-full border transition-transform ${
                    inkColor === c.value && tool !== 'type' ? 'scale-125 border-slate-900 dark:border-white' : 'border-slate-400/70'
                  }`}
                  style={{ backgroundColor: c.value }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={handleUndoStroke}
              disabled={strokeCount === 0}
              title="Undo last stroke"
              className="p-1 rounded hover:bg-slate-500/10 disabled:opacity-30"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClearInk}
              disabled={strokeCount === 0}
              title="Clear all ink"
              className="p-1 rounded text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Paper Style & Color */}
          <div className="flex items-center gap-1.5 pr-2 border-r theme-border">
            <select
              value={page.paperStyle}
              onChange={(e) => onUpdatePage(page.id, { paperStyle: e.target.value as PaperStyle })}
              aria-label="Paper style"
              className="px-2 py-1 rounded-md border theme-border theme-surface text-xs font-medium"
            >
              <option value="lined">Lined</option>
              <option value="grid">Grid</option>
              <option value="dots">Dots</option>
              <option value="blank">Blank</option>
            </select>
            {ALLOWED_PAPER_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={`Paper: ${c.label}`}
                onClick={() => onUpdatePage(page.id, { paperColor: c.value as PaperColor })}
                className={`w-4 h-4 rounded-full border ${
                  page.paperColor === c.value ? 'ring-2 ring-indigo-500 ring-offset-1' : 'border-slate-400/60'
                }`}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>

          {/* Spellcheck Toggle */}
          {onToggleSpellcheck && (
            <button
              type="button"
              onClick={() => onToggleSpellcheck(!spellcheckEnabled)}
              title="Toggle live spelling check"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border font-semibold whitespace-nowrap ${
                spellcheckEnabled ? 'theme-accent-soft border-transparent' : 'theme-border theme-muted'
              }`}
            >
              <SpellCheck2 className="w-3.5 h-3.5" />
              Spellcheck
            </button>
          )}
        </div>

        {/* AI Page Helpers */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onAskAiAboutPage(`Summarize my note page (${selectedDate}, Page ${page.pageNumber}${page.title ? `: ${page.title}` : ''}) into concise bullet takeaways and highlight any gaps.`)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md theme-accent-soft font-semibold whitespace-nowrap hover:opacity-85"
          >
            <Sparkles className="w-3 h-3" />
            Summarize
          </button>
          <button
            type="button"
            onClick={() => onAskAiAboutPage(`Create a 4-question active recall quiz based on my note page (${selectedDate}, Page ${page.pageNumber}${page.title ? `: ${page.title}` : ''}). Put answers at the bottom.`)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md theme-accent-soft font-semibold whitespace-nowrap hover:opacity-85"
          >
            Quiz Me
          </button>
        </div>
      </div>

      {/* Page Title Input (locked at top) */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 border-b theme-border flex items-center gap-2">
        <input
          type="text"
          value={page.title}
          onChange={(e) => onUpdatePage(page.id, { title: e.target.value.slice(0, LIMITS.PAGE_TITLE_MAX) })}
          placeholder="Title..."
          className="w-full bg-transparent text-sm font-semibold focus:outline-none placeholder:opacity-50"
        />
        <span className="md:hidden text-[10px] font-mono-nums theme-muted whitespace-nowrap shrink-0">
          {wordCount}w · {saveStatus === 'saving' ? '...' : saveStatus === 'saved' ? 'Synced' : 'Local'}
        </span>
        {tool !== 'type' && (
          <button
            type="button"
            onClick={() => setTool('type')}
            className="text-xs font-semibold theme-accent-soft px-2 py-0.5 rounded whitespace-nowrap shrink-0"
          >
            Back to typing
          </button>
        )}
      </div>

      {/* Compact Live Spellcheck Suggestion Strip (shows only when a typo is found) */}
      {spellcheckEnabled && activeIssue && (
        <div className="px-4 py-1.5 border-b theme-border bg-rose-500/8 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              {spellIssues.length} {spellIssues.length === 1 ? 'typo' : 'typos'}
            </span>
            <span className="line-through text-rose-600 dark:text-rose-400 font-mono-nums">
              {activeIssue.word}
            </span>
            <span className="theme-muted">→</span>
            {activeIssue.suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => applySpellFix(activeIssue, suggestion)}
                className="px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
              >
                {suggestion}
              </button>
            ))}
            {onIgnoreWord && (
              <button
                type="button"
                onClick={() => onIgnoreWord(activeIssue.word)}
                className="px-2 py-0.5 rounded border theme-border theme-muted hover:opacity-100"
              >
                Ignore
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {spellIssues.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedIssueIdx((i) => (i - 1 + spellIssues.length) % spellIssues.length)}
                  className="p-0.5 rounded border theme-border hover:opacity-80"
                  aria-label="Previous typo"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIssueIdx((i) => (i + 1) % spellIssues.length)}
                  className="p-0.5 rounded border theme-border hover:opacity-80"
                  aria-label="Next typo"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={applyFixAll}
                  className="px-2 py-0.5 rounded theme-accent-bg font-semibold whitespace-nowrap"
                >
                  Fix all
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Optional Split Resize Presets Bar (only visible when PDF + Notepad are open together) */}
      {pdfFile && (
        <div className="hidden lg:flex items-center justify-between px-4 py-1.5 border-b theme-border theme-subtle text-[11px]">
          <span className="theme-muted font-medium">
            Split View: <span className="font-mono-nums font-semibold text-[var(--app-text)]">PDF {Math.round(splitPercent)}%</span>
            {' · '}
            <span className="font-mono-nums font-semibold text-[var(--app-text)]">Notepad {Math.round(100 - splitPercent)}%</span>
            <span className="ml-2 opacity-70">(drag divider to resize)</span>
          </span>
          <div className="flex items-center gap-1">
            {[
              { label: '35 / 65', value: 35 },
              { label: '50 / 50', value: 50 },
              { label: '65 / 35', value: 65 },
            ].map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => updateSplitPercent(preset.value)}
                className={`px-2 py-0.5 rounded font-mono-nums font-semibold transition-colors ${
                  Math.abs(splitPercent - preset.value) < 1
                    ? 'theme-accent-soft'
                    : 'border theme-border theme-surface theme-muted hover:opacity-90'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Body: Optional Inline PDF Viewer + Resizable Divider + Paper Editor / Markdown Preview */}
      <div
        ref={splitContainerRef}
        style={pdfFile ? ({ '--pdf-split': `${splitPercent}%` } as React.CSSProperties) : undefined}
        className={`flex flex-col lg:flex-row gap-2.5 sm:gap-3 ${pdfFile ? 'lg:gap-0' : ''} p-2 sm:p-4 flex-1 min-h-0 overflow-y-auto md:overflow-visible ${
          isDraggingSplit ? 'select-none cursor-col-resize' : ''
        } ${
          pdfFile
            ? expandedLayout
              ? 'lg:h-[calc(100vh-230px)] lg:max-h-[calc(100vh-160px)]'
              : 'lg:h-[70vh] lg:max-h-[780px]'
            : ''
        }`}
      >
        {pdfFile && (
          <>
            <div
              className={`relative w-full lg:w-[var(--pdf-split)] lg:shrink-0 min-w-0 h-[55vh] lg:h-full ${
                copyProtection ? 'protected-no-copy' : ''
              }`}
              onContextMenu={blockProtectedAction}
              onCopy={blockProtectedAction}
            >
              <PdfCanvasViewer file={pdfFile} onClose={closePdf} />
              {copyProtection && (
                <div className="pointer-events-none absolute bottom-2 right-3 text-[10px] font-semibold opacity-35 select-none">
                  {ownerLabel}
                </div>
              )}
            </div>

            {/* Draggable vertical resize handle (desktop) */}
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label="Resize PDF and Notepad split"
              aria-valuemin={25}
              aria-valuemax={75}
              aria-valuenow={Math.round(splitPercent)}
              title="Drag to resize · Double-click for 50/50"
              onPointerDown={handleSplitPointerDown}
              onPointerMove={handleSplitPointerMove}
              onPointerUp={handleSplitPointerUp}
              onPointerCancel={handleSplitPointerUp}
              onDoubleClick={() => updateSplitPercent(50)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  updateSplitPercent(splitPercent - 2);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  updateSplitPercent(splitPercent + 2);
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  updateSplitPercent(50);
                }
              }}
              className="hidden lg:flex w-3.5 shrink-0 cursor-col-resize items-center justify-center group select-none touch-none focus:outline-none"
            >
              <div
                className={`h-full w-1 rounded-full flex items-center justify-center transition-colors ${
                  isDraggingSplit
                    ? 'bg-indigo-500'
                    : 'bg-slate-300/70 dark:bg-slate-600/70 group-hover:bg-indigo-400'
                }`}
              >
                <div
                  className={`w-3.5 h-10 rounded-full flex items-center justify-center border theme-border theme-surface shadow-sm transition-transform ${
                    isDraggingSplit ? 'scale-110 border-indigo-500 text-indigo-500' : 'text-slate-400 group-hover:text-indigo-500'
                  }`}
                >
                  <GripVertical className="w-2.5 h-2.5" />
                </div>
              </div>
            </div>
          </>
        )}

        <div
          className={`flex-1 min-w-0 grid gap-3 ${
            pdfFile ? 'min-h-[380px] lg:h-full lg:min-h-0' : expandedLayout ? 'min-h-[58vh]' : 'min-h-[380px]'
          } ${
            sheetMode === 'split' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {(sheetMode === 'edit' || sheetMode === 'split') && (
            <div
              ref={paperRef}
              onContextMenu={blockProtectedAction}
              className={`relative rounded-lg border overflow-hidden min-h-0 ${pdfFile ? 'h-full' : ''} ${getPaperClass()} ${
                isDarkPaper ? 'border-slate-700' : 'border-slate-300/80'
              }`}
              style={{ backgroundColor: page.paperColor }}
            >
              {/* Synchronized Mirror Layer rendering crisp red wavy underlines */}
              {mirrorNodes && (
                <div
                  ref={mirrorRef}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words pr-4 py-3 text-sm leading-7 font-sans text-transparent ${paddingClass}`}
                >
                  {mirrorNodes}
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={page.content}
                spellCheck={spellcheckEnabled}
                onScroll={syncMirrorScroll}
                onClick={(e) => setCaretPos(e.currentTarget.selectionStart ?? 0)}
                onKeyUp={(e) => setCaretPos(e.currentTarget.selectionStart ?? 0)}
                onChange={(e) => {
                  onUpdatePage(page.id, { content: e.target.value.slice(0, LIMITS.PAGE_CONTENT_MAX) });
                  setCaretPos(e.currentTarget.selectionStart ?? 0);
                }}
                onCopy={blockProtectedAction}
                onCut={blockProtectedAction}
                placeholder="Start writing..."
                className={`relative z-10 w-full h-full bg-transparent pr-4 py-3 text-sm leading-7 font-sans resize-none focus:outline-none ${
                  pdfFile ? 'min-h-[360px] lg:min-h-0' : expandedLayout ? 'min-h-[58vh]' : 'min-h-[380px]'
                } ${paddingClass} ${
                  isDarkPaper ? 'text-slate-100 placeholder:text-slate-400' : 'text-slate-800 placeholder:text-slate-400'
                }`}
              />

              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`absolute inset-0 z-20 w-full h-full touch-none ${
                  tool === 'type' ? 'pointer-events-none' : 'cursor-crosshair'
                }`}
              />
            </div>
          )}

          {(sheetMode === 'preview' || sheetMode === 'split') && (
            <div
              onContextMenu={blockProtectedAction}
              onCopy={blockProtectedAction}
              className={`relative rounded-lg border p-5 overflow-y-auto study-prose ${
                pdfFile ? 'h-full min-h-[360px] lg:min-h-0' : expandedLayout ? 'min-h-[58vh]' : 'min-h-[380px]'
              } ${copyProtection ? 'protected-no-copy' : ''} ${
                isDarkPaper ? 'border-slate-700 text-slate-100' : 'border-slate-300/80 text-slate-800'
              }`}
              style={{ backgroundColor: page.paperColor }}
            >
              {page.content.trim() ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{page.content}</ReactMarkdown>
              ) : (
                <p className="text-sm opacity-50 italic">No notes yet.</p>
              )}
              {copyProtection && (
                <div className="pointer-events-none sticky bottom-0 pt-4 text-right text-[10px] font-semibold opacity-35 select-none">
                  Protected · {ownerLabel}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Docked Footer Ribbon (always fixed at bottom, never scrolls away) */}
      <div className="md:hidden shrink-0 border-t theme-border theme-subtle">
        {/* Expandable Sub-Ribbon for the active tool tab */}
        {mobileDockTab === 'format' && (
          <div className="px-2.5 py-2 border-b theme-border flex items-center gap-1 overflow-x-auto no-scrollbar text-xs">
            <button type="button" onClick={() => insertFormat('bold')} aria-label="Bold" className="p-2 rounded-lg theme-surface border theme-border shrink-0"><Bold className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('italic')} aria-label="Italic" className="p-2 rounded-lg theme-surface border theme-border shrink-0"><Italic className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('h1')} className="px-2.5 py-1.5 rounded-lg theme-surface border theme-border font-bold shrink-0">H1</button>
            <button type="button" onClick={() => insertFormat('h2')} className="px-2.5 py-1.5 rounded-lg theme-surface border theme-border font-bold shrink-0">H2</button>
            <button type="button" onClick={() => insertFormat('bullet')} aria-label="Bullet list" className="p-2 rounded-lg theme-surface border theme-border shrink-0"><List className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('ordered')} aria-label="Numbered list" className="p-2 rounded-lg theme-surface border theme-border shrink-0"><ListOrdered className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('check')} aria-label="Checklist" className="p-2 rounded-lg theme-surface border theme-border shrink-0"><CheckSquare className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('quote')} aria-label="Quote" className="p-2 rounded-lg theme-surface border theme-border shrink-0"><Quote className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => insertFormat('code')} aria-label="Code" className="p-2 rounded-lg theme-surface border theme-border shrink-0"><Code className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {mobileDockTab === 'draw' && (
          <div className="px-2.5 py-2 border-b theme-border flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
            <button
              type="button"
              onClick={() => {
                const next = tool === 'pen' ? 'type' : 'pen';
                setTool(next);
                if (next === 'pen' && !PEN_COLORS.some((c) => c.value === inkColor)) setInkColor('#0f172a');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold shrink-0 ${
                tool === 'pen' ? 'theme-accent-bg border-transparent' : 'theme-surface theme-border'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              Pen
            </button>
            <button
              type="button"
              onClick={() => {
                const next = tool === 'highlight' ? 'type' : 'highlight';
                setTool(next);
                if (next === 'highlight' && !HIGHLIGHTER_COLORS.some((c) => c.value === inkColor)) setInkColor('#facc15');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold shrink-0 ${
                tool === 'highlight' ? 'bg-amber-400 text-slate-900 border-amber-500' : 'theme-surface theme-border'
              }`}
            >
              <Highlighter className="w-3.5 h-3.5" />
              Highlight
            </button>
            {(tool === 'pen' ? PEN_COLORS : HIGHLIGHTER_COLORS).map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={c.label}
                onClick={() => {
                  setInkColor(c.value);
                  if (tool === 'type') setTool('highlight');
                }}
                className={`w-6 h-6 rounded-full border shrink-0 ${
                  inkColor === c.value && tool !== 'type' ? 'scale-110 ring-2 ring-indigo-500' : 'border-slate-400/70'
                }`}
                style={{ backgroundColor: c.value }}
              />
            ))}
            <button type="button" onClick={handleUndoStroke} disabled={strokeCount === 0} aria-label="Undo ink" className="p-2 rounded-lg theme-surface border theme-border disabled:opacity-30 shrink-0"><Undo2 className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={handleClearInk} disabled={strokeCount === 0} aria-label="Clear ink" className="p-2 rounded-lg theme-surface border theme-border text-rose-500 disabled:opacity-30 shrink-0"><Eraser className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {mobileDockTab === 'paper' && (
          <div className="px-2.5 py-2 border-b theme-border flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
            <select
              value={page.paperStyle}
              onChange={(e) => onUpdatePage(page.id, { paperStyle: e.target.value as PaperStyle })}
              aria-label="Paper style"
              className="px-2.5 py-1.5 rounded-lg border theme-border theme-surface text-xs font-semibold shrink-0"
            >
              <option value="lined">Lined</option>
              <option value="grid">Grid</option>
              <option value="dots">Dots</option>
              <option value="blank">Blank</option>
            </select>
            {ALLOWED_PAPER_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={c.label}
                onClick={() => onUpdatePage(page.id, { paperColor: c.value as PaperColor })}
                className={`w-6 h-6 rounded-full border shrink-0 ${
                  page.paperColor === c.value ? 'ring-2 ring-indigo-500 ring-offset-1' : 'border-slate-400/60'
                }`}
                style={{ backgroundColor: c.value }}
              />
            ))}
          </div>
        )}

        {mobileDockTab === 'ai' && (
          <div className="px-2.5 py-2 border-b theme-border flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
            <button
              type="button"
              onClick={() => {
                setMobileDockTab('none');
                onAskAiAboutPage(`Summarize my note page (${selectedDate}, Page ${page.pageNumber}${page.title ? `: ${page.title}` : ''}) into concise bullet takeaways.`);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg theme-accent-soft font-semibold whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Summarize Notes
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileDockTab('none');
                onAskAiAboutPage(`Create a 4-question active recall quiz based on my note page (${selectedDate}, Page ${page.pageNumber}${page.title ? `: ${page.title}` : ''}). Put answers at the bottom.`);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg theme-accent-soft font-semibold whitespace-nowrap"
            >
              Quiz Me
            </button>
          </div>
        )}

        {mobileDockTab === 'more' && (
          <div className="px-2.5 py-2 border-b theme-border flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
            <div className="flex items-center p-0.5 rounded-lg theme-surface border theme-border shrink-0">
              {(['edit', 'split', 'preview'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSheetMode(m)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold capitalize ${
                    sheetMode === m ? 'theme-accent-soft' : 'theme-muted'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            {fullPageMode && onChangeDate && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) onChangeDate(e.target.value);
                }}
                aria-label="Note date"
                className="px-2 py-1 rounded-lg border theme-border theme-surface text-[11px] font-mono-nums shrink-0"
              />
            )}
            {onToggleSpellcheck && (
              <button
                type="button"
                onClick={() => onToggleSpellcheck(!spellcheckEnabled)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold whitespace-nowrap shrink-0 ${
                  spellcheckEnabled ? 'theme-accent-soft border-transparent' : 'theme-surface theme-border theme-muted'
                }`}
              >
                <SpellCheck2 className="w-3.5 h-3.5" />
                Spell
              </button>
            )}
            {pages.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  onDeletePage(page.id);
                  setMobileDockTab('none');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>
        )}

        {/* Fixed 5-tab Footer Icon Bar */}
        <div className="grid grid-cols-5 px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] gap-1">
          {[
            { id: 'format' as const, label: 'Format', icon: Bold },
            { id: 'draw' as const, label: tool === 'pen' ? 'Pen' : tool === 'highlight' ? 'Mark' : 'Draw', icon: PenTool },
            { id: 'paper' as const, label: 'Paper', icon: FileText },
            { id: 'ai' as const, label: 'AI', icon: Sparkles },
            { id: 'more' as const, label: 'More', icon: MoreHorizontal },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mobileDockTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileDockTab(active ? 'none' : tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-semibold transition-colors ${
                  active ? 'theme-accent-soft' : 'theme-muted'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Status Footer */}
      <div className="hidden md:flex shrink-0 px-4 py-2 border-t theme-border theme-subtle items-center justify-between gap-2 text-xs theme-muted">
        <span className="font-mono-nums whitespace-nowrap">
          {wordCount} words · Page {activePageIndex + 1}/{pages.length} ·{' '}
          <span className="font-sans">
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Synced' : 'Local'}
          </span>
        </span>
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          {copyProtection && (
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
              <Shield className="w-3 h-3" />
              Protected
            </span>
          )}
          <span>{tool === 'type' ? 'Typing' : tool === 'pen' ? 'Pen' : 'Highlighter'}</span>
        </span>
      </div>
    </section>
  );
}
