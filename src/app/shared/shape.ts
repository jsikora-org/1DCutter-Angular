/**
 * Kształt formatki, która nie jest prostokątem: narożniki [wzdłuż długości, wzdłuż szerokości] w mm, mierzone od rogu
 * prostokąta długość × szerokość, z którego jest wycinana. Optymalizator układa prostokąt, kształt docina się potem.
 */
export type Point = [number, number];
export type Outline = Point[];

export const MAX_OUTLINE_POINTS = 200;
/** Tyle może brakować do krawędzi prostokąta (zaokrąglenia wymiarów w pliku). */
const TOLERANCE = 0.6;

/** `0x0 510x0 510x300 0x510` -> narożniki; niepoprawny zapis -> null. */
export function parseShape(raw: string): Outline | null {
  const out: Outline = [];
  for (const token of raw.trim().split(/\s+/)) {
    const m = /^(\d+(?:[.,]\d+)?)[x×](\d+(?:[.,]\d+)?)$/i.exec(token);
    if (!m) return null;
    out.push([Number(m[1].replace(',', '.')), Number(m[2].replace(',', '.'))]);
  }
  return normalizeOutline(out);
}

export function formatShape(outline: Outline | null | undefined): string | null {
  return outline?.length ? outline.map((p) => p.join('x')).join(' ') : null;
}

/** Dane z zapisu projektu albo pliku: poprawna lista narożników albo null. */
export function normalizeOutline(v: unknown): Outline | null {
  if (!Array.isArray(v) || v.length < 3 || v.length > MAX_OUTLINE_POINTS) return null;
  const ok = v.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0));
  return ok && Math.abs(signedArea(v as Outline)) > 1 ? v.map((p) => [p[0], p[1]] as Point) : null;
}

export function signedArea(o: Outline): number {
  return o.reduce((s, [x, y], i) => {
    const [a, b] = o[(i + 1) % o.length];
    return s + x * b - a * y;
  }, 0) / 2;
}

/** Czy kształt jest wycięty z prostokąta o tych wymiarach (po ręcznej zmianie wymiaru przestaje pasować). */
export function outlineFits(o: Outline, length: number | null, width: number | null): boolean {
  if (length === null || width === null) return false;
  const near = (a: number, b: number) => Math.abs(a - b) <= TOLERANCE;
  const xs = o.map((p) => p[0]);
  const ys = o.map((p) => p[1]);
  return near(Math.min(...xs), 0) && near(Math.max(...xs), length) && near(Math.min(...ys), 0) && near(Math.max(...ys), width);
}

interface Shaped {
  length: number | null;
  width: number | null;
  outline?: Outline | null;
}

/** Kształt do narysowania: null dla prostokąta i dla kształtu, który nie pasuje do wymiarów. */
export function shapeOf(p: Shaped | undefined): Outline | null {
  return p?.outline && outlineFits(p.outline, p.length, p.width) ? p.outline : null;
}

export function shapeMismatch(p: Shaped): boolean {
  return !!p.outline && !outlineFits(p.outline, p.length, p.width);
}

export function svgPoints(o: Outline): string {
  return o.map((p) => p.map((n) => Math.round(n * 1000) / 1000).join(',')).join(' ');
}

/**
 * Kształt na płycie. Obrócona formatka jest przekręcona o 90°, a nie odbita: jej początek trafia na dół, a krawędź L1 na lewo.
 * Skala wyrównuje różnicę, gdy od wymiaru odjęto okleinę.
 */
export function placeOutline(
  o: Outline,
  part: { length: number; width: number },
  placed: { x: number; y: number; length: number; width: number; rotated: boolean },
): Outline {
  return o.map(([u, v]) => {
    const a = u / part.length;
    const b = v / part.width;
    return placed.rotated
      ? [placed.x + b * placed.length, placed.y + (1 - a) * placed.width]
      : [placed.x + a * placed.length, placed.y + b * placed.width];
  });
}

/** Fragmenty boku prostokąta, które zostają w kształcie (tylko tam jest krawędź do oklejenia). */
export function sideSegments(o: Outline, axis: 0 | 1, at: number): [Point, Point][] {
  return o
    .map((p, i): [Point, Point] => [p, o[(i + 1) % o.length]])
    .filter(([a, b]) => Math.abs(a[axis] - at) <= TOLERANCE && Math.abs(b[axis] - at) <= TOLERANCE);
}

/** Miejsce na numer: punkt wewnątrz kształtu możliwie daleko od krawędzi. */
export function labelPoint(o: Outline): Point {
  const xs = o.map((p) => p[0]);
  const ys = o.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let best: Point = [(x0 + x1) / 2, (y0 + y1) / 2];
  let far = -1;
  for (let i = 1; i < 16; i++) {
    for (let j = 1; j < 16; j++) {
      const p: Point = [x0 + ((x1 - x0) * i) / 16, y0 + ((y1 - y0) * j) / 16];
      if (!inside(o, p)) continue;
      const d = Math.min(...o.map((a, k) => distance(p, a, o[(k + 1) % o.length])));
      if (d > far + 1e-6) {
        far = d;
        best = p;
      }
    }
  }
  return best;
}

function inside(o: Outline, [x, y]: Point): boolean {
  let hit = false;
  o.forEach(([ax, ay], i) => {
    const [bx, by] = o[(i + 1) % o.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  });
  return hit;
}

function distance([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const l = (bx - ax) ** 2 + (by - ay) ** 2;
  const k = l === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l));
  return Math.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay));
}
