export type Cell = { r: number; c: number };
export type Direction = "up" | "down" | "left" | "right";
export type Arrow = { id: number; cells: Cell[]; direction: Direction; color: string };
export type Puzzle = { size: number; width: number; height: number; arrows: Arrow[] };

const VECTORS: Record<Direction, readonly [number, number]> = {
  up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1],
};
const key = (cell: Cell) => cell.r + ":" + cell.c;
const TILE_WIDTH = 12;
const TILE_HEIGHT = 13;
const TILE_COLUMNS = 3;
const TILE_ROWS = 4;
const WIDTH = TILE_WIDTH * TILE_COLUMNS;
const HEIGHT = TILE_HEIGHT * TILE_ROWS;
const COLORS = ["#174f3b", "#e66b27", "#151515", "#583a34", "#efc6ad", "#167447", "#292929", "#d96c2b"];

function directionOf(a: Cell, b: Cell): Direction {
  if (b.r < a.r) return "up";
  if (b.r > a.r) return "down";
  if (b.c < a.c) return "left";
  return "right";
}

/**
 * Builds a dense, maze-like board from twelve long orthogonal snakes.
 * Each snake fills a compact rectangular region with repeated hairpin turns.
 * The four horizontal chains point alternately right and left, so the outer
 * snake in each chain leaves first and unlocks the next one.
 */
export function createPuzzle(level: number): Puzzle {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const arrows: Arrow[] = [];

  for (let tileRow = 0; tileRow < TILE_ROWS; tileRow += 1) {
    const direction = tileRow % 2 === 0 ? 1 : -1;
    for (let tileColumn = 0; tileColumn < TILE_COLUMNS; tileColumn += 1) {
      const cells: Cell[] = [];
      const startColumn = direction === 1
        ? tileColumn * TILE_WIDTH
        : (tileColumn + 1) * TILE_WIDTH - 1;

      for (let localRow = 0; localRow < TILE_HEIGHT; localRow += 1) {
        const leftToRight = (localRow % 2 === 0) === (direction === 1);
        const row = tileRow * TILE_HEIGHT + localRow;
        const first = leftToRight ? tileColumn * TILE_WIDTH : (tileColumn + 1) * TILE_WIDTH - 1;
        const last = leftToRight ? (tileColumn + 1) * TILE_WIDTH - 1 : tileColumn * TILE_WIDTH;
        const step = leftToRight ? 1 : -1;

        if (localRow > 0) {
          cells.push({ r: row, c: cells[cells.length - 1].c });
        }
        for (let col = first; leftToRight ? col <= last : col >= last; col += step) {
          if (localRow > 0 && col === first) continue;
          cells.push({ r: row, c: col });
        }
      }

      const id = tileRow * TILE_COLUMNS + tileColumn;
      const last = cells[cells.length - 1];
      const previous = cells[cells.length - 2];
      // The final cell is on the side facing the next snake in this chain.
      arrows.push({
        id,
        cells,
        direction: directionOf(previous, last),
        color: COLORS[(id + safeLevel - 1) % COLORS.length],
      });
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
  const fullMask = (1 << puzzle.arrows.length) - 1;
  const failed = new Set<number>();
  const search = (mask: number): number[] | null => {
    if (mask === fullMask) return [];
    if (failed.has(mask)) return null;
    const remaining = puzzle.arrows.filter((_, index) => (mask & (1 << index)) === 0);
    for (const arrow of remaining) {
      const others = remaining.filter((other) => other.id !== arrow.id);
      if (!isPathClear(arrow, others, puzzle.width, puzzle.height)) continue;
      const index = puzzle.arrows.findIndex((item) => item.id === arrow.id);
      const tail = search(mask | (1 << index));
      if (tail) return [arrow.id, ...tail];
    }
    failed.add(mask);
    return null;
  };
  return search(0);
}

export function isPuzzleSolvable(puzzle: Puzzle): boolean {
  return findSolvableOrder(puzzle) !== null;
}