import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, Layers, Minus, Plus, X } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasViewerProps {
  file: File;
  onClose: () => void;
}

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
}

function PdfPageCanvas({ pdfDoc, pageNumber, scale }: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function render() {
      try {
        setError(null);
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale });
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewport.width, viewport.height);

        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('cancel')) return;
        setError('Unable to render this page.');
      }
    }

    void render();
    return () => {
      cancelled = true;
      try {
        renderTask?.cancel();
      } catch {
        // Ignore cancel race
      }
    };
  }, [pdfDoc, pageNumber, scale]);

  if (error) {
    return (
      <div className="p-4 text-xs text-rose-600 dark:text-rose-400 text-center bg-white rounded shadow-sm">
        Page {pageNumber}: {error}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <canvas
        ref={canvasRef}
        className="max-w-full h-auto bg-white shadow-sm rounded border border-slate-200"
      />
      <span className="text-[10px] theme-muted font-mono-nums">Page {pageNumber}</span>
    </div>
  );
}

export function PdfCanvasViewer({ file, onClose }: PdfCanvasViewerProps) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.1);
  const [viewAll, setViewAll] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function load() {
      setLoading(true);
      setLoadError(null);
      setPdfDoc(null);
      setCurrentPage(1);
      setNumPages(0);
      try {
        const buffer = await file.arrayBuffer();
        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const loadedDoc = await loadingTask.promise;
        if (!active) {
          void loadingTask.destroy();
          return;
        }
        setPdfDoc(loadedDoc);
        setNumPages(loadedDoc.numPages);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to open PDF file.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
      if (loadingTask) void loadingTask.destroy();
    };
  }, [file]);

  const pagesToShow = viewAll
    ? Array.from({ length: Math.min(numPages, 40) }, (_, i) => i + 1)
    : [currentPage];

  return (
    <div className="w-full h-full flex flex-col rounded-lg border theme-border overflow-hidden theme-subtle min-h-[380px]">
      {/* PDF Toolbar */}
      <div className="px-3 py-2 border-b theme-border theme-surface flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold truncate max-w-[160px]" title={file.name}>
          {file.name}
        </span>

        <div className="flex items-center gap-1.5 flex-wrap">
          {numPages > 0 && !viewAll && (
            <div className="flex items-center gap-0.5 border theme-border rounded-md px-1 py-0.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Previous PDF page"
                className="p-0.5 disabled:opacity-30"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono-nums px-1 whitespace-nowrap">
                {currentPage} / {numPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= numPages}
                onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                aria-label="Next PDF page"
                className="p-0.5 disabled:opacity-30"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {numPages > 1 && (
            <button
              type="button"
              onClick={() => setViewAll((v) => !v)}
              title={viewAll ? 'Switch to single page view' : 'Show all pages'}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                viewAll ? 'theme-accent-soft border-transparent' : 'theme-border'
              }`}
            >
              <Layers className="w-3 h-3" />
              {viewAll ? `All (${numPages})` : 'Single'}
            </button>
          )}

          {/* Zoom */}
          <div className="flex items-center gap-0.5 border theme-border rounded-md px-1 py-0.5">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.6, +(s - 0.15).toFixed(2)))}
              aria-label="Zoom out PDF"
              className="p-0.5 hover:opacity-75"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setScale(1.1)}
              className="font-mono-nums text-[11px] px-1 hover:opacity-75"
              title="Reset zoom"
            >
              {Math.round((scale / 1.1) * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))}
              aria-label="Zoom in PDF"
              className="p-0.5 hover:opacity-75"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF"
            className="p-1 rounded hover:bg-rose-500/10 text-rose-600 dark:text-rose-400"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Rendered PDF Pages Canvas Area */}
      <div className="flex-1 overflow-auto p-3 space-y-4">
        {loading && (
          <div className="h-full min-h-[260px] flex items-center justify-center text-xs theme-muted">
            Rendering PDF inside dashboard...
          </div>
        )}
        {loadError && (
          <div className="p-6 text-center text-xs text-rose-600 dark:text-rose-400 space-y-2">
            <p className="font-semibold">Could not read this PDF.</p>
            <p className="opacity-80">{loadError}</p>
          </div>
        )}
        {!loading && !loadError && pdfDoc && (
          <>
            {pagesToShow.map((pageNum) => (
              <PdfPageCanvas key={`${pageNum}-${scale}`} pdfDoc={pdfDoc} pageNumber={pageNum} scale={scale} />
            ))}
            {viewAll && numPages > 40 && (
              <div className="text-center text-xs theme-muted pb-2">
                Showing first 40 of {numPages} pages. Switch to Single page mode to browse all {numPages} pages.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
