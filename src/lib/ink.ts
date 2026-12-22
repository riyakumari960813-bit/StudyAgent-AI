import { LIMITS } from './types';

export interface InkPoint {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
}

export interface InkStroke {
  tool: 'pen' | 'highlight';
  color: string;
  width: number; // Logical px width at reference height
  points: InkPoint[];
}

/**
 * Compact line-oriented vector format (not JSON, not base64):
 * Each line: `p|#0f172a|2.5|0.123,0.456;0.130,0.460;...`
 */
export function serializeStrokes(strokes: InkStroke[]): string {
  const lines = strokes
    .filter((s) => s.points.length > 0)
    .map((s) => {
      const t = s.tool === 'highlight' ? 'h' : 'p';
      const pts = s.points
        .map((pt) => `${pt.x.toFixed(4)},${pt.y.toFixed(4)}`)
        .join(';');
      return `${t}|${s.color}|${s.width}|${pts}`;
    });
  const encoded = lines.join('\n');
  if (encoded.length <= LIMITS.PAGE_INK_MAX) {
    return encoded;
  }
  // Gracefully trim oldest strokes only if cap is hit
  let kept = lines;
  while (kept.length > 0 && kept.join('\n').length > LIMITS.PAGE_INK_MAX) {
    kept = kept.slice(1);
  }
  return kept.join('\n');
}

export function parseStrokes(raw: string): InkStroke[] {
  if (!raw || !raw.trim()) return [];
  const strokes: InkStroke[] = [];
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    const parts = line.split('|');
    if (parts.length !== 4) continue;
    const [t, color, wStr, ptsStr] = parts;
    const tool: 'pen' | 'highlight' = t === 'h' ? 'highlight' : 'pen';
    const width = Number(wStr);
    if (!Number.isFinite(width) || width <= 0 || width > 60) continue;
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) continue;
    const points: InkPoint[] = [];
    for (const pair of ptsStr.split(';')) {
      const [xs, ys] = pair.split(',');
      const x = Number(xs);
      const y = Number(ys);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        points.push({ x, y });
      }
    }
    if (points.length > 0) {
      strokes.push({ tool, color, width, points });
    }
  }
  return strokes;
}

export function drawStrokesOnCanvas(
  ctx: CanvasRenderingContext2D,
  strokes: InkStroke[],
  width: number,
  height: number
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    ctx.save();
    ctx.globalAlpha = stroke.tool === 'highlight' ? 0.32 : 1;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    const first = stroke.points[0];
    ctx.moveTo(first.x * width, first.y * height);
    if (stroke.points.length === 1) {
      ctx.lineTo(first.x * width + 0.5, first.y * height + 0.5);
    } else {
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
}

export function simplifyStrokePoints(points: InkPoint[], minDist = 0.002): InkPoint[] {
  if (points.length <= 2) return points;
  const result: InkPoint[] = [points[0]];
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const pt = points[i];
    const dx = pt.x - last.x;
    const dy = pt.y - last.y;
    if (dx * dx + dy * dy >= minDist * minDist) {
      result.push(pt);
      last = pt;
    }
  }
  result.push(points[points.length - 1]);
  return result;
}
