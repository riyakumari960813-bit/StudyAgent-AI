import { useMemo, useState } from 'react';
import { ArrowRight, Download, Search, Trash2 } from 'lucide-react';
import { countWords, formatDateHeading, type NotePage } from '../lib/types';

interface NotesHistoryViewProps {
  notePages: NotePage[];
  onOpenDate: (date: string, pageIndex?: number) => void;
  onDeleteDate: (date: string) => void;
  onExportAllMd: () => void;
}

export function NotesHistoryView({
  notePages,
  onOpenDate,
  onDeleteDate,
  onExportAllMd,
}: NotesHistoryViewProps) {
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => {
    const map = new Map<string, NotePage[]>();
    for (const page of notePages) {
      const existing = map.get(page.date) ?? [];
      existing.push(page);
      map.set(page.date, existing);
    }

    const items = Array.from(map.entries())
      .map(([date, pages]) => {
        const sorted = [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
        const totalWords = sorted.reduce((s, p) => s + countWords(p.content), 0);
        const hasInk = sorted.some((p) => p.inkPaths.trim().length > 0);
        const firstWithText = sorted.find((p) => p.content.trim().length > 0 || p.title.trim().length > 0) ?? sorted[0];
        const preview = (firstWithText?.content || '').trim().slice(0, 180);
        const searchBlob = `${date} ${sorted.map((p) => `${p.title} ${p.content}`).join(' ')}`.toLowerCase();
        return {
          date,
          pages: sorted,
          totalWords,
          hasInk,
          headline: firstWithText?.title || formatDateHeading(date),
          preview,
          searchBlob,
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.searchBlob.includes(q));
  }, [notePages, query]);

  return (
    <div className="space-y-4 animate-panel">
      <section className="theme-surface rounded-xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Notes History</h2>
          <p className="text-xs theme-muted mt-0.5">
            Search and revisit all saved Study Sheets across dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 theme-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search notes or dates..."
              className="pl-8 pr-3 py-1.5 rounded-lg border theme-border theme-surface text-xs w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
          <button
            type="button"
            onClick={onExportAllMd}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg theme-accent-bg text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export All .md
          </button>
        </div>
      </section>

      {grouped.length === 0 ? (
        <div className="theme-surface rounded-xl border p-10 text-center space-y-2">
          <p className="text-sm font-semibold">No matching notes found</p>
          <p className="text-xs theme-muted">
            {query ? 'Try a different search keyword or clear your filter.' : 'Start writing on your Study Sheet to build your archive.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {grouped.map((entry) => (
            <article
              key={entry.date}
              className="theme-surface rounded-xl border p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="text-xs theme-muted font-mono-nums">
                  {entry.date} · {entry.pages.length} {entry.pages.length === 1 ? 'page' : 'pages'} · {entry.totalWords} words
                  {entry.hasInk ? ' · Ink' : ''}
                </div>
                <h3 className="text-sm font-bold leading-snug line-clamp-1">{entry.headline}</h3>
                <p className="text-xs theme-muted line-clamp-3 leading-relaxed">
                  {entry.preview || 'Blank page ready for your notes or ink annotations.'}
                </p>
              </div>
              <div className="pt-2 border-t theme-border flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onOpenDate(entry.date, 0)}
                  className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
                  style={{ color: 'var(--app-accent)' }}
                >
                  Open in Study Sheet
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteDate(entry.date)}
                  aria-label={`Delete notes for ${entry.date}`}
                  className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
