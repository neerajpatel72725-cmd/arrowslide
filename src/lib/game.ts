export type Cell = { r: number; c: number };
export type Direction = "up" | "down" | "left" | "right";
export type Arrow = { id: number; cells: Cell[]; direction: Direction; color: string };
export type Puzzle = { size: number; width: number; height: number; arrows: Arrow[] };

const WIDTH = 38;
const HEIGHT = 38;
const DARK = "#151515";
const VECTORS: Record<Direction, readonly [number, number]> = {
  up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1],
};
const key = (p: Cell) => p.r + ":" + p.c;
const directions: Direction[] = ["up", "right", "down", "left"];

function directionOf(a: Cell, b: Cell): Direction {
  if (b.r < a.r) return "up";
  if (b.r > a.r) return "down";
  if (b.c < a.c) return "left";
  return "right";
}
function mulberry32(seed: number): () => number {
  return () => {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}
function inside(p: Cell): boolean { return p.r >= 0 && p.r < HEIGHT && p.c >= 0 && p.c < WIDTH; }
function turnsIn(path: Cell[]): number {
  let turns = 0;
  for (let i = 2; i < path.length; i++) {
    if (directionOf(path[i - 2], path[i - 1]) !== directionOf(path[i - 1], path[i])) turns++;
  }
  return turns;
}
function makeCandidate(id: number, random: () => number, occupied: Set<string>, startCell?: Cell): Arrow | null {
  for (let attempt = 0; attempt < 900; attempt++) {
    const route: Cell[] = [startCell ?? { r: 2 + Math.floor(random() * (HEIGHT - 4)), c: 2 + Math.floor(random() * (WIDTH - 4)) }];
    if (occupied.has(key(route[0]))) continue;
    const own = new Set<string>([key(route[0])]);
    let previous: Direction | null = null;
    const targetLength = 9 + Math.floor(random() * 7);
    for (let step = 0; step < targetLength + 24; step++) {
      const current = route[route.length - 1];
      const options = directions.map((dir) => {
        const [dr, dc] = VECTORS[dir];
        return { dir, next: { r: current.r + dr, c: current.c + dc } };
      }).filter(({ next }) => inside(next) && !occupied.has(key(next)) && !own.has(key(next)));
      const edgeOptions = options.filter(({ next }) =>
        (next.r === 0 || next.r === HEIGHT - 1 || next.c === 0 || next.c === WIDTH - 1));
      if (route.length >= targetLength && edgeOptions.length && turnsIn(route) >= 1 && random() < 0.82) {
        const chosen = edgeOptions[Math.floor(random() * edgeOptions.length)];
        route.push(chosen.next);
        const last = route[route.length - 1], before = route[route.length - 2];
        const outward = directionOf(before, last);
        const [dr, dc] = VECTORS[outward];
        let r = last.r + dr, c = last.c + dc;
        let exitBlocked = false;
        while (r >= 0 && r < HEIGHT && c >= 0 && c < WIDTH) {
          if (occupied.has(key({ r, c }))) { exitBlocked = true; break; }
          r += dr; c += dc;
        }
        // New paths never block their own exit. Later paths may block earlier
        // arrows, creating a fair tap-away puzzle with a guaranteed reverse build order.
        if (exitBlocked) break;
        return { id, cells: route, direction: outward, color: DARK };
      }
      const safe = options.filter(({ next }) =>
        next.r > 0 && next.r < HEIGHT - 1 && next.c > 0 && next.c < WIDTH - 1);
      if (!safe.length) break;
      // Frequent turns create the irregular, compact, independent maze-like paths
      // in the supplied reference instead of parallel horizontal rows.
      const weighted = safe.map((option) => ({
        ...option,
        weight: (previous === option.dir ? 0.55 : 2.1) + random() * 2.4,
      })).sort((a, b) => b.weight - a.weight);
      const choicePool = weighted.slice(0, Math.min(3, weighted.length));
      const chosen = choicePool[Math.floor(random() * choicePool.length)];
      route.push(chosen.next);
      own.add(key(chosen.next));
      previous = chosen.dir;
    }
  }
  return null;
}

export function createPuzzle(level: number): Puzzle {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const random = mulberry32((safeLevel * 0x9E3779B1) >>> 0);
  const count = Math.min(100, 22 + Math.floor(Math.min(safeLevel - 1, 80) * 1.35));
  const occupied = new Set<string>();
    const arrows: Arrow[] = [];
  // Fill the board evenly: choose a start cell from one of the least-used
  // regions so the centre and edges both receive paths instead of leaving a hole.
  const regionRows = 6, regionCols = 6;
  const regionCounts = Array.from({length: regionRows * regionCols}, () => 0);
  const pickBalancedStart = (): Cell => {
    const minimum = Math.min(...regionCounts);
    const candidates = regionCounts.map((value, index) => value === minimum ? index : -1).filter(index => index >= 0);
    const region = candidates[Math.floor(random() * candidates.length)];
    const rr = Math.floor(region / regionCols), cc = region % regionCols;
    const r0 = Math.floor(rr * HEIGHT / regionRows), r1 = Math.floor((rr + 1) * HEIGHT / regionRows) - 1;
    const c0 = Math.floor(cc * WIDTH / regionCols), c1 = Math.floor((cc + 1) * WIDTH / regionCols) - 1;
    for (let attempt = 0; attempt < 80; attempt++) {
      const cell = {r: r0 + Math.floor(random() * (r1-r0+1)), c: c0 + Math.floor(random() * (c1-c0+1))};
      if (!occupied.has(key(cell))) return cell;
    }
    return {r: 2 + Math.floor(random() * (HEIGHT - 4)), c: 2 + Math.floor(random() * (WIDTH - 4))};
  };
  // Every arrow is an independent orthogonal tube. The balanced start
  // distribution deliberately fills empty middle regions as difficulty rises.
  for (let id = 0; id < count; id++) {
    let candidate: Arrow | null = null;
    for (let retry = 0; retry < 8 && !candidate; retry++) candidate = makeCandidate(id, random, occupied, pickBalancedStart());
    if (!candidate) break;
    // Tutorial levels 1–5 stay genuinely easy: each new tube is rejected
    // if it blocks the straight exit ray of any arrow already on the board.
    if (safeLevel <= 5 && arrows.some((existing) =>
      !isPathClear(existing, [...arrows.filter((item) => item.id !== existing.id), candidate!], WIDTH, HEIGHT)
    )) continue;
    candidate.cells.forEach((cell) => {
      occupied.add(key(cell));
      const rr = Math.min(regionRows-1, Math.floor(cell.r * regionRows / HEIGHT));
      const cc = Math.min(regionCols-1, Math.floor(cell.c * regionCols / WIDTH));
      regionCounts[rr * regionCols + cc]++;
    });
    arrows.push(candidate);
  }
  const puzzle: Puzzle = { size: Math.max(WIDTH, HEIGHT), width: WIDTH, height: HEIGHT, arrows };
  if (arrows.length < Math.min(12, count) || !isPuzzleSolvable(puzzle)) {
    throw new Error("Could not generate a valid puzzle for level " + safeLevel);
  }
  return puzzle;
}

export function isPathClear(arrow: Arrow, others: Arrow[], width: number, height = width): boolean {
  const last = arrow.cells[arrow.cells.length - 1];
  const [dr, dc] = VECTORS[arrow.direction];
  const occupied = new Set(others.flatMap((other) => other.cells.map(key)));
  let r = last.r + dr, c = last.c + dc;
  while (r >= 0 && r < height && c >= 0 && c < width) {
    if (occupied.has(key({ r, c }))) return false;
    r += dr; c += dc;
  }
  return true;
}
export function findSolvableOrder(puzzle: Puzzle): number[] | null {
  const removed = new Set<number>(), order: number[] = [];
  while (removed.size < puzzle.arrows.length) {
    const remaining = puzzle.arrows.filter((arrow) => !removed.has(arrow.id));
    const available = remaining.find((arrow) => isPathClear(arrow, remaining.filter((other) => other.id !== arrow.id), puzzle.width, puzzle.height));
    if (!available) return null;
    removed.add(available.id); order.push(available.id);
  }
  return order;
}
export function isPuzzleSolvable(puzzle: Puzzle): boolean { return findSolvableOrder(puzzle) !== null; }
