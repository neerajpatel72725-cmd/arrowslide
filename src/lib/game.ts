export type Cell = { r: number; c: number };
export type Direction = "up" | "down" | "left" | "right";
export type Arrow = { id: number; cells: Cell[]; direction: Direction };
export type Puzzle = { size: number; arrows: Arrow[] };

const VECTORS: Record<Direction, readonly [number, number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1]
};
const cellKey = (p: Cell): string => `${p.r}:${p.c}`;
const BASE_SIZE = 7;

// The layout is based on the supplied gameplay video: long, dark-navy,
// orthogonal snakes with several turns and arrowheads at their exit ends.
// The dependency order is D -> B -> C -> A, with a separate E -> F branch; the first four arrows
// are used for early levels and all five for later levels.
const BASE_PATHS: Cell[][] = [
  // A: blocked to the right by C.
  [{r:2,c:0},{r:3,c:0},{r:3,c:1},{r:2,c:1},{r:1,c:1},{r:1,c:2}],
  // B: blocked downward by D.
  [{r:0,c:6},{r:0,c:5},{r:0,c:4},{r:1,c:4},{r:1,c:5},{r:2,c:5}],
  // C: blocked to the right by D; it also blocks A.
  [{r:0,c:2},{r:0,c:3},{r:1,c:3},{r:2,c:3},{r:2,c:2},{r:3,c:2},{r:3,c:3}],
  // D: clear at the start; its body blocks B and C.
  [{r:4,c:4},{r:3,c:4},{r:3,c:5},{r:4,c:5},{r:5,c:5}],
  // E: an independent long route.
  [{r:4,c:0},{r:5,c:0},{r:5,c:1},{r:4,c:1},{r:4,c:2},{r:5,c:2},{r:6,c:2}],
  // F: a lower route whose left exit is blocked by E until E is cleared.
  [{r:4,c:3},{r:5,c:3},{r:5,c:4},{r:6,c:4},{r:6,c:3}]
];

function directionFromLastSegment(cells: Cell[]): Direction {
  const previous = cells[cells.length - 2];
  const last = cells[cells.length - 1];
  if (last.r < previous.r) return "up";
  if (last.r > previous.r) return "down";
  if (last.c < previous.c) return "left";
  return "right";
}

function transformCell(cell: Cell, rotations: number, mirrored: boolean, size: number): Cell {
  let r = cell.r;
  let c = mirrored ? size - 1 - cell.c : cell.c;
  for (let turn = 0; turn < rotations; turn += 1) {
    const nextR = c;
    const nextC = size - 1 - r;
    r = nextR;
    c = nextC;
  }
  return { r, c };
}

export function createPuzzle(level: number): Puzzle {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const rotations = Math.floor((safeLevel - 1) / 2) % 4;
  const mirrored = Math.floor((safeLevel - 1) / 8) % 2 === 1;
  const count = safeLevel >= 4 ? BASE_PATHS.length : safeLevel >= 3 ? 5 : 4;
  const arrows: Arrow[] = BASE_PATHS.slice(0, count).map((path, id) => {
    const cells = path.map(cell => transformCell(cell, rotations, mirrored, BASE_SIZE));
    return { id, cells, direction: directionFromLastSegment(cells) };
  });
  const puzzle: Puzzle = { size: BASE_SIZE, arrows };
  // Keep a deterministic, verified board even if a future edit breaks a path.
  if (!isPuzzleSolvable(puzzle)) {
    throw new Error(`Generated puzzle for level ${safeLevel} is not solvable`);
  }
  return puzzle;
}

export function isPathClear(arrow: Arrow, others: Arrow[], size: number): boolean {
  if (arrow.cells.length < 2) return false;
  const last = arrow.cells[arrow.cells.length - 1];
  const [dr, dc] = VECTORS[arrow.direction];
  const occupied = new Set(others.flatMap(other => other.cells.map(cellKey)));
  let r = last.r + dr;
  let c = last.c + dc;
  while (r >= 0 && r < size && c >= 0 && c < size) {
    if (occupied.has(cellKey({ r, c }))) return false;
    r += dr;
    c += dc;
  }
  return true;
}

export function findSolvableOrder(puzzle: Puzzle): number[] | null {
  const byId = new Map(puzzle.arrows.map(arrow => [arrow.id, arrow]));
  const fullMask = (1 << puzzle.arrows.length) - 1;
  const failed = new Set<number>();
  const search = (mask: number): number[] | null => {
    if (mask === fullMask) return [];
    if (failed.has(mask)) return null;
    const remaining = puzzle.arrows.filter((arrow, index) => (mask & (1 << index)) === 0);
    for (const arrow of remaining) {
      const others = remaining.filter(candidate => candidate.id !== arrow.id);
      if (!isPathClear(arrow, others, puzzle.size)) continue;
      const index = puzzle.arrows.findIndex(candidate => candidate.id === arrow.id);
      const tail = search(mask | (1 << index));
      if (tail) return [arrow.id, ...tail];
    }
    failed.add(mask);
    return null;
  };
  // Read the map as a consistency check; duplicate ids are invalid puzzles.
  if (byId.size !== puzzle.arrows.length) return null;
  return search(0);
}

export function isPuzzleSolvable(puzzle: Puzzle): boolean {
  return findSolvableOrder(puzzle) !== null;
}
