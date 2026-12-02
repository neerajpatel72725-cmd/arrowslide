export type Cell = { r: number; c: number };
export type Arrow = { id: number; cells: Cell[]; direction: "up" | "down" | "left" | "right" };
export type Puzzle = { size: number; arrows: Arrow[] };
const VECTORS = { up: [-1,0], down: [1,0], left: [0,-1], right: [0,1] } as const;
const key = (p: Cell): string => p.r + ":" + p.c;
export function createPuzzle(level: number): Puzzle {
  // Hand-authored orthogonal arrow paths. Each arrowhead follows the final
  // segment. The dependency chain A <- B <- D is intentional: D must leave
  // before B, and B before A. C and E are independently removable.
  const shapes: Cell[][] = [
    [{r:2,c:0},{r:2,c:1},{r:1,c:1},{r:1,c:2}], // A: right, blocked by B
    [{r:0,c:4},{r:0,c:5},{r:1,c:5},{r:2,c:5}], // B: down, blocked by D
    [{r:0,c:2},{r:0,c:3},{r:1,c:3},{r:2,c:3},{r:3,c:3}], // C: down, clear
    [{r:3,c:4},{r:3,c:5},{r:4,c:5},{r:5,c:5}], // D: down, clear
    [{r:3,c:0},{r:4,c:0},{r:4,c:1},{r:5,c:1},{r:6,c:1}] // E: down, clear
  ];
  const baseDirections: Arrow["direction"][] = shapes.map(cells => {
    const a=cells[cells.length-2], b=cells[cells.length-1];
    if(b.r<a.r) return "up";
    if(b.r>a.r) return "down";
    if(b.c<a.c) return "left";
    return "right";
  });
  const count = Math.min(3 + Math.floor(Math.max(1,level) / 2), shapes.length);
  // Rotate and mirror the verified base layout by level so later levels do not
  // present the exact same board orientation. These transforms preserve solvability.
  const levelNumber = Math.max(1, Math.floor(level));
  const rotations = levelNumber % 4;
  const mirrored = Math.floor(levelNumber / 4) % 2 === 1;
  const rotateDirection = (direction: Arrow["direction"]): Arrow["direction"] => {
    const order: Arrow["direction"][] = ["up", "right", "down", "left"];
    return order[(order.indexOf(direction) + rotations) % 4];
  };
  const arrows = shapes.slice(0,count).map((cells,id) => {
    // Transform the heading once per arrow (not once per cell).
    let direction = baseDirections[id];
    if (mirrored) {
      if (direction === "left") direction = "right";
      else if (direction === "right") direction = "left";
    }
    const transformed = cells.map(({r,c}) => {
      let row = r, col = c;
      if (mirrored) col = 6 - col;
      for (let turn = 0; turn < rotations; turn++) {
        const nextRow = col;
        const nextCol = 6 - row;
        row = nextRow;
        col = nextCol;
      }
      return {r:row,c:col};
    });
    return { id, cells: transformed, direction: rotateDirection(direction) };
  });
  const puzzle = { size: 7, arrows };
  return isPuzzleSolvable(puzzle) ? puzzle : { size: 7, arrows: arrows.slice(0,4) };
}
export function isPathClear(arrow: Arrow, others: Arrow[], size: number): boolean {
  const last = arrow.cells[arrow.cells.length - 1];
  const [dr,dc] = VECTORS[arrow.direction];
  const occupied = new Set(others.flatMap(a => a.cells.map(key)));
  let r = last.r + dr, c = last.c + dc;
  while (r >= 0 && r < size && c >= 0 && c < size) {
    if (occupied.has(key({r,c}))) return false;
    r += dr; c += dc;
  }
  return true;
}
export function isPuzzleSolvable(puzzle: Puzzle): boolean {
  let remaining = [...puzzle.arrows];
  for (let i=0;i<puzzle.arrows.length;i++) {
    const next = remaining.find(a => isPathClear(a, remaining.filter(x => x.id !== a.id), puzzle.size));
    if (!next) return false;
    remaining = remaining.filter(a => a.id !== next.id);
  }
  return remaining.length === 0;
}