export type Cell = { r: number; c: number };
export type Direction = "up" | "down" | "left" | "right";
export type Arrow = { id: number; cells: Cell[]; direction: Direction; color: string };
export type Puzzle = { size: number; width: number; height: number; arrows: Arrow[] };

const WIDTH = 26;
const HEIGHT = 40;
const DARK = "#172033";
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
function makeCandidate(id: number, random: () => number, occupied: Set<string>, reserved: Set<string>): Arrow | null {
  for (let attempt = 0; attempt < 260; attempt++) {
    const route: Cell[] = [{ r: 2 + Math.floor(random() * (HEIGHT - 4)), c: 2 + Math.floor(random() * (WIDTH - 4)) }];
    if (occupied.has(key(route[0])) || reserved.has(key(route[0]))) continue;
    const own = new Set<string>([key(route[0])]);
    let previous: Direction | null = null;
    const targetLength = 6 + Math.floor(random() * 5);
    for (let step = 0; step < targetLength + 12; step++) {
      const current = route[route.length - 1];
      const options = directions.map((dir) => {
        const [dr, dc] = VECTORS[dir];
        return { dir, next: { r: current.r + dr, c: current.c + dc } };
      }).filter(({ next }) => inside(next) && !occupied.has(key(next)) && !reserved.has(key(next)) && !own.has(key(next)));
      const edgeOptions = options.filter(({ next }) =>
        (next.r === 0 || next.r === HEIGHT - 1 || next.c === 0 || next.c === HEIGHT - 1));
      if (route.length >= targetLength && edgeOptions.length && turnsIn(route) >= 2 && random() < 0.82) {
        const chosen = edgeOptions[Math.floor(random() * edgeOptions.length)];
        route.push(chosen.next);
        const last = route[route.length - 1], before = route[route.length - 2];
        const outward = directionOf(before, last);
        const inward: Record<Direction, Direction> = { up: "down", down: "up", left: "right", right: "left" };
        const exitDirection = inward[outward];
        const [dr, dc] = VECTORS[exitDirection];
        let r = last.r + dr, c = last.c + dc, isBlockedByEarlierArrow = false;
        while (r >= 0 && r < HEIGHT && c >= 0 && c < WIDTH) {
          if (occupied.has(key({ r, c }))) { isBlockedByEarlierArrow = true; break; }
          r += dr; c += dc;
        }
        // An inward exit ray can be blocked by an earlier arrow. Removing
        // earlier arrows first guarantees every generated puzzle is solvable.
        return { id, cells: route, direction: isBlockedByEarlierArrow ? exitDirection : outward, color: DARK };
      }
      const safe = options.filter(({ next }) =>
        next.r > 0 && next.r < HEIGHT - 1 && next.c > 0 && next.c < HEIGHT - 1);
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
  const count = Math.min(74, 22 + Math.floor(Math.min(safeLevel - 1, 80) * 0.7));
  const occupied = new Set<string>();
  const reserved = new Set<string>();
  const arrows: Arrow[] = [];
  // Randomized path packing: each arrow is its own orthogonal polyline and
  // ends at the board edge with its arrowhead pointing outwards.
  for (let id = 0; id < count; id++) {
    let candidate: Arrow | null = null;
    for (let retry = 0; retry < 4 && !candidate; retry++) candidate = makeCandidate(id, random, occupied, reserved);
    if (!candidate) break;
    candidate.cells.forEach((cell) => occupied.add(key(cell)));
    const tip = candidate.cells[candidate.cells.length - 1];
    const [dr, dc] = VECTORS[candidate.direction];
    let r = tip.r + dr, c = tip.c + dc;
    while (r >= 0 && r < HEIGHT && c >= 0 && c < WIDTH) {
      reserved.add(key({ r, c }));
      r += dr; c += dc;
    }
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
