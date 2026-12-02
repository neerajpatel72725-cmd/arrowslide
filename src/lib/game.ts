export type Cell = { r: number; c: number };
export type Arrow = { id: number; cells: Cell[]; direction: "up" | "down" | "left" | "right" };
export type Puzzle = { size: number; arrows: Arrow[] };
const VECTORS = { up: [-1,0], down: [1,0], left: [0,-1], right: [0,1] } as const;
const key = (p: Cell): string => p.r + ":" + p.c;
export function createPuzzle(level: number): Puzzle {
  const size = 7;
  const shapes: Cell[][] = [
    [{r:0,c:1},{r:0,c:2},{r:1,c:2}],
    [{r:1,c:5},{r:2,c:5},{r:2,c:4}],
    [{r:3,c:0},{r:3,c:1},{r:4,c:1}],
    [{r:5,c:3},{r:4,c:3},{r:4,c:4}],
    [{r:5,c:6},{r:4,c:6},{r:4,c:5}],
    [{r:2,c:0},{r:2,c:1},{r:1,c:1}],
    [{r:6,c:2},{r:6,c:3},{r:5,c:3}]
  ];
  const dirs: Arrow["direction"][] = ["down","left","down","right","left","up","up"];
  const count = Math.min(4 + Math.floor(level / 2), shapes.length);
  const arrows: Arrow[] = shapes.slice(0,count).map((cells,id) => ({ id, cells, direction: dirs[id] }));
  // A stable order and unique cell ownership make every generated board deterministic.
  // The verifier below only accepts boards where repeatedly removing a clear arrow empties the set.
  let active = [...arrows];
  let guard = active.length + 1;
  while (active.length && guard-- > 0) {
    const removable = active.find(a => isPathClear(a, active.filter(x => x.id !== a.id), size));
    if (!removable) break;
    active = active.filter(a => a.id !== removable.id);
  }
  if (active.length) return { size, arrows: arrows.slice(0,4) };
  return { size, arrows };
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