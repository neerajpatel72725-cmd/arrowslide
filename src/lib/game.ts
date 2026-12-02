export type Cell = { r: number; c: number };
export type Direction = "up" | "down" | "left" | "right";
export type Arrow = { id: number; cells: Cell[]; direction: Direction; color: string };
export type Puzzle = { size: number; width: number; height: number; arrows: Arrow[] };

const VECTORS: Record<Direction, readonly [number, number]> = {
  up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1],
};
const key = (cell: Cell) => cell.r + ":" + cell.c;
const TILE_WIDTH = 7;
const TILE_HEIGHT = 6;
const TILE_COLUMNS = 6;
const TILE_ROWS = 8;
const WIDTH = TILE_WIDTH * TILE_COLUMNS;
const HEIGHT = TILE_HEIGHT * TILE_ROWS;
const COLORS = ["#174f3b", "#e66b27", "#151515", "#583a34", "#efc6ad", "#167447", "#292929", "#d96c2b"];

function directionOf(a: Cell, b: Cell): Direction {
  if (b.r < a.r) return "up";
  if (b.r > a.r) return "down";
  if (b.c < a.c) return "left";
  return "right";
}

function makeIndividualArrow(id: number, tileRow: number, tileColumn: number, level: number): Arrow {
  // A compact, independent four-turn arrow. Neighbouring arrows sit directly
  // beside it; they never join into one continuous board-wide snake.
  const base: Cell[] = [
    { r: 1, c: 0 },
    { r: 1, c: 5 },
    { r: 2, c: 5 },
    { r: 2, c: 1 },
    { r: 4, c: 1 },
    { r: 4, c: 6 },
  ];
  const points = tileRow % 2 === 0
    ? base
    : base.map((cell) => ({ r: cell.r, c: TILE_WIDTH - 1 - cell.c }));
  const cells: Cell[] = [];
  points.forEach((point, index) => {
    if (index === 0) {
      cells.push({ r: tileRow * TILE_HEIGHT + point.r, c: tileColumn * TILE_WIDTH + point.c });
      return;
    }
    const previous = points[index - 1];
    const dr = Math.sign(point.r - previous.r);
    const dc = Math.sign(point.c - previous.c);
    let r = previous.r;
    let c = previous.c;
    while (r !== point.r || c !== point.c) {
      r += dr;
      c += dc;
      cells.push({ r: tileRow * TILE_HEIGHT + r, c: tileColumn * TILE_WIDTH + c });
    }
  });
  const last = cells[cells.length - 1];
  const previous = cells[cells.length - 2];
  return {
    id,
    cells,
    direction: directionOf(previous, last),
    color: COLORS[(id + Math.max(0, level - 1)) % COLORS.length],
  };
}

/** Eight tightly packed rows of six separate, short, multi-turn arrows. */
export function createPuzzle(level: number): Puzzle {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const arrows: Arrow[] = [];
  for (let row = 0; row < TILE_ROWS; row += 1) {
    for (let column = 0; column < TILE_COLUMNS; column += 1) {
      const id = row * TILE_COLUMNS + column;
      arrows.push(makeIndividualArrow(id, row, column, safeLevel));
    }
  }
  const puzzle: Puzzle = { size: Math.max(WIDTH, HEIGHT), width: WIDTH, height: HEIGHT, arrows };
  if (!isPuzzleSolvable(puzzle)) {
    throw new Error("Generated puzzle for level " + safeLevel + " is not solvable");
  }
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
  const fullMask = (1n << BigInt(puzzle.arrows.length)) - 1n;
  const failed = new Set<bigint>();
  const search = (mask: bigint): number[] | null => {
    if (mask === fullMask) return [];
    if (failed.has(mask)) return null;
    const remaining = puzzle.arrows.filter((_, index) => (mask & (1n << BigInt(index))) === 0n);
    for (const arrow of remaining) {
      const others = remaining.filter((other) => other.id !== arrow.id);
      if (!isPathClear(arrow, others, puzzle.width, puzzle.height)) continue;
      const index = puzzle.arrows.findIndex((item) => item.id === arrow.id);
      const tail = search(mask | (1n << BigInt(index)));
      if (tail) return [arrow.id, ...tail];
    }
    failed.add(mask);
    return null;
  };
  return search(0n);
}

export function isPuzzleSolvable(puzzle: Puzzle): boolean {
  return findSolvableOrder(puzzle) !== null;
}