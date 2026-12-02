export type Cell = { r: number; c: number };
export type Direction = "up" | "down" | "left" | "right";
export type Arrow = { id: number; cells: Cell[]; direction: Direction; color: string };
export type Puzzle = { size: number; width: number; height: number; arrows: Arrow[] };

const VECTORS: Record<Direction, readonly [number, number]> = {
  up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1],
};
const BOARD_WIDTH = 30;
const ARROW_COUNT = 12;
const BAND_HEIGHT = 4;
const BOARD_HEIGHT = ARROW_COUNT * BAND_HEIGHT;
const GLASS = "#126b49";
const key = (cell: Cell) => cell.r + ":" + cell.c;

function directionOf(a: Cell, b: Cell): Direction {
  if (b.r < a.r) return "up";
  if (b.r > a.r) return "down";
  if (b.c < a.c) return "left";
  return "right";
}

/**
 * One continuous, independently selectable glass arrow per horizontal band.
 * Each route has long straight runs and repeated 90-degree hairpin turns.
 * The one-cell gutters keep adjacent tubes visually separate.
 */
function makeArrow(id: number, level: number): Arrow {
  const seed = (id * 17 + level * 13) >>> 0;
  const leftToRight = ((id + level) % 2) === 0;
  const row = id * BAND_HEIGHT;
  const startColumn = leftToRight ? 0 : BOARD_WIDTH - 1;
  const farColumn = leftToRight ? BOARD_WIDTH - 1 : 0;
  const middleColumn = leftToRight ? 4 + (seed % 8) : BOARD_WIDTH - 5 - (seed % 8);
  const endColumn = leftToRight ? 17 + (seed % 9) : 12 - (seed % 9);
  const route: Cell[] = [{ r: row + 3, c: startColumn }];
  const appendTo = (target: Cell) => {
    let current = route[route.length - 1];
    while (current.r !== target.r || current.c !== target.c) {
      const next = current.r !== target.r
        ? { r: current.r + Math.sign(target.r - current.r), c: current.c }
        : { r: current.r, c: current.c + Math.sign(target.c - current.c) };
      route.push(next);
      current = next;
    }
  };
  // Three long horizontal runs connected by tight 90-degree bends.
  // The final stem points UP through earlier lanes, creating real blockers.
  appendTo({ r: row + 3, c: farColumn });
  appendTo({ r: row + 2, c: farColumn });
  appendTo({ r: row + 2, c: middleColumn });
  appendTo({ r: row + 1, c: middleColumn });
  appendTo({ r: row + 1, c: endColumn });
  appendTo({ r: row, c: endColumn });
  const last = route[route.length - 1];
  const previous = route[route.length - 2];
  return { id, cells: route, direction: directionOf(previous, last), color: GLASS };
}

export function createPuzzle(level: number): Puzzle {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const arrows = Array.from({ length: ARROW_COUNT }, (_, id) => makeArrow(id, safeLevel));
  // Change the layout at each level using safe whole-board reflections and
  // quarter turns. Every individual path remains orthogonal and separate.
  const rotations = (safeLevel - 1) % 4;
  const mirror = Math.floor((safeLevel - 1) / 4) % 2 === 1;
  const transformed = arrows.map((arrow) => {
    let cells = arrow.cells.map((cell) => ({ ...cell }));
    let width = BOARD_WIDTH;
    let height = BOARD_HEIGHT;
    if (mirror) cells = cells.map((cell) => ({ r: cell.r, c: width - 1 - cell.c }));
    for (let turn = 0; turn < rotations; turn += 1) {
      cells = cells.map((cell) => ({ r: cell.c, c: height - 1 - cell.r }));
      const oldWidth = width;
      width = height;
      height = oldWidth;
    }
    const last = cells[cells.length - 1];
    const previous = cells[cells.length - 2];
    return { ...arrow, cells, direction: directionOf(previous, last) };
  });
  const width = rotations % 2 === 0 ? BOARD_WIDTH : BOARD_HEIGHT;
  const height = rotations % 2 === 0 ? BOARD_HEIGHT : BOARD_WIDTH;
  const puzzle: Puzzle = { size: Math.max(width, height), width, height, arrows: transformed };
  if (!isPuzzleSolvable(puzzle)) throw new Error("Level " + safeLevel + " failed the solvability check");
  return puzzle;
}

export function isPathClear(arrow: Arrow, others: Arrow[], width: number, height = width): boolean {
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
  const removed = new Set<number>();
  const order: number[] = [];
  while (removed.size < puzzle.arrows.length) {
    const remaining = puzzle.arrows.filter((arrow) => !removed.has(arrow.id));
    const available = remaining.find((arrow) =>
      isPathClear(arrow, remaining.filter((other) => other.id !== arrow.id), puzzle.width, puzzle.height));
    if (!available) return null;
    removed.add(available.id);
    order.push(available.id);
  }
  return order;
}

export function isPuzzleSolvable(puzzle: Puzzle): boolean {
  return findSolvableOrder(puzzle) !== null;
}