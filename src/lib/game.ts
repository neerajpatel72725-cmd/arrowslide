export type Cell = { r: number; c: number };
export type Direction = "up" | "down" | "left" | "right";
export type Arrow = { id: number; cells: Cell[]; direction: Direction; color: string };
export type Puzzle = { size: number; width: number; height: number; arrows: Arrow[] };

const VECTORS: Record<Direction, readonly [number, number]> = {
  up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1],
};
const key = (cell: Cell) => cell.r + ":" + cell.c;
const TILE = 7;
const TILES = 7;
const WIDTH = TILE * TILES;
const HEIGHT = TILE * TILES;
const GLASS_GREEN = "#0d6846";

function directionOf(a: Cell, b: Cell): Direction {
  if (b.r < a.r) return "up";
  if (b.r > a.r) return "down";
  if (b.c < a.c) return "left";
  return "right";
}

// A self-contained glass-tube route. Every path is a separate arrow; it never
// joins a neighbouring route. Per-level transforms make each board layout vary.
function makeIndividualArrow(id: number, tileRow: number, tileColumn: number, level: number): Arrow {
  const seed = (id * 11 + level * 7 + tileRow * 3 + tileColumn * 5) >>> 0;
  const mirror = (seed & 1) === 1;
  const turns = 5 + (seed % 3);
  const points: Cell[] = [
    { r: 0, c: 1 },
    { r: 0, c: 5 },
    { r: 2, c: 5 },
    { r: 2, c: 1 },
    { r: 4, c: 1 },
    { r: 4, c: 5 },
    { r: 6, c: 5 },
    { r: 6, c: 0 },
  ];
  const shift = seed % 4;
  const route = points.map((point, index) => {
    let r = point.r;
    let c = point.c;
    if (mirror) c = TILE - 1 - c;
    // Small deterministic route variation while preserving the outer tube
    // corridor and orthogonal, non-self-intersecting turns.
    if (index === 2 || index === 3) c = Math.max(1, Math.min(5, c + (shift % 2 ? 1 : -1)));
    if (index === 4 || index === 5) c = Math.max(1, Math.min(5, c + (shift > 1 ? 1 : 0)));
    return { r, c };
  });
  const cells: Cell[] = [];
  route.forEach((point, index) => {
    if (index === 0) {
      cells.push({ r: tileRow * TILE + point.r, c: tileColumn * TILE + point.c });
      return;
    }
    const previous = route[index - 1];
    const verticalFirst = ((id + level + index) % 2) === 0;
    let r = previous.r;
    let c = previous.c;
    const addLine = (targetR: number, targetC: number) => {
      const dr = Math.sign(targetR - r);
      const dc = Math.sign(targetC - c);
      while (r !== targetR || c !== targetC) {
        r += dr;
        c += dc;
        const next = { r: tileRow * TILE + r, c: tileColumn * TILE + c };
        const last = cells[cells.length - 1];
        if (!last || last.r !== next.r || last.c !== next.c) cells.push(next);
      }
    };
    if (verticalFirst) {
      addLine(point.r, c);
      addLine(point.r, point.c);
    } else {
      addLine(r, point.c);
      addLine(point.r, point.c);
    }
  });
  const last = cells[cells.length - 1];
  const previous = cells[cells.length - 2];
  return { id, cells, direction: directionOf(previous, last), color: GLASS_GREEN };
}

/** Dense square board of individually selectable, closely spaced glass arrows. */
export function createPuzzle(level: number): Puzzle {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const arrows: Arrow[] = [];
  for (let row = 0; row < TILES; row += 1) {
    for (let column = 0; column < TILES; column += 1) {
      const id = row * TILES + column;
      arrows.push(makeIndividualArrow(id, row, column, safeLevel));
    }
  }
  const puzzle: Puzzle = { size: WIDTH, width: WIDTH, height: HEIGHT, arrows };
  if (!isPuzzleSolvable(puzzle)) throw new Error("Generated puzzle for level " + safeLevel + " is not solvable");
  return puzzle;
}

export function isPathClear(arrow: Arrow, others: Arrow[], width: number, height = width): boolean {
  if (arrow.cells.length < 2) return false;
  const last = arrow.cells[arrow.cells.length - 1];
  const [dr, dc] = VECTORS[arrow.direction];
  const occupied = new Set(others.flatMap((other) => other.cells.map(key)));
  let r = last.r + dr;
  let c = last.c + dc;
  while (r >= 0 && r < height && c >= 0 && c < width) {
    if (occupied.has(key({ r, c }))) return false;
    r += dr;
    c += dc;
  }
  return true;
}

export function findSolvableOrder(puzzle: Puzzle): number[] | null {
  const failed = new Set<string>();
  const search = (removed: Set<number>): number[] | null => {
    if (removed.size === puzzle.arrows.length) return [];
    const stateKey = [...removed].sort((a, b) => a - b).join(",");
    if (failed.has(stateKey)) return null;
    const remaining = puzzle.arrows.filter((arrow) => !removed.has(arrow.id));
    for (const arrow of remaining) {
      const others = remaining.filter((other) => other.id !== arrow.id);
      if (!isPathClear(arrow, others, puzzle.width, puzzle.height)) continue;
      const next = new Set(removed);
      next.add(arrow.id);
      const tail = search(next);
      if (tail) return [arrow.id, ...tail];
    }
    failed.add(stateKey);
    return null;
  };
  return search(new Set<number>());
}

export function isPuzzleSolvable(puzzle: Puzzle): boolean {
  return findSolvableOrder(puzzle) !== null;
}