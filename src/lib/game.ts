export type Cell = { r: number; c: number };
export type Direction = "up" | "down" | "left" | "right";
export type Arrow = { id: number; cells: Cell[]; direction: Direction; color: string };
export type Puzzle = { size: number; width: number; height: number; arrows: Arrow[] };
const VECTORS: Record<Direction, readonly [number, number]> = { up: [-1,0], down: [1,0], left: [0,-1], right: [0,1] };
const cellKey = (p: Cell): string => p.r + ":" + p.c;
const WIDTH = 24, LANE_HEIGHT = 5, LANE_GAP = 1, ARROW_COUNT = 6;
const HEIGHT = ARROW_COUNT * LANE_HEIGHT + (ARROW_COUNT - 1) * LANE_GAP;
const COLORS = ["#17613d","#e97832","#171717","#593b35","#efc7b1","#17613d"];
function directionFromLastSegment(cells: Cell[]): Direction { const a=cells[cells.length-2], b=cells[cells.length-1]; if(b.r<a.r)return "up"; if(b.r>a.r)return "down"; if(b.c<a.c)return "left"; return "right"; }
export function createPuzzle(level: number): Puzzle {
 const safeLevel = Number.isFinite(level) ? Math.max(1,Math.floor(level)) : 1;
 const arrows: Arrow[] = Array.from({length:ARROW_COUNT},(_,id)=>{
  const cells: Cell[] = []; const top=id*(LANE_HEIGHT+LANE_GAP); const forward=(id+safeLevel)%2===0;
  for(let row=0;row<LANE_HEIGHT;row++){
   const ltr=row%2===0?forward:!forward; const start=ltr?0:WIDTH-1; const end=ltr?WIDTH-1:0; const step=ltr?1:-1;
   if(row>0) cells.push({r:top+row,c:cells[cells.length-1].c});
   for(let col=start;ltr?col<=end:col>=end;col+=step){if(row>0&&col===start)continue;cells.push({r:top+row,c:col});}
  }
  // The first five snakes point down into the next lane, so that lane blocks
  // their exit until it is cleared. The final snake exits directly off-board.
  if (id < ARROW_COUNT - 1) {
    cells.push({r:top + LANE_HEIGHT, c:cells[cells.length - 1].c});
  }
  return {id,cells,direction:directionFromLastSegment(cells),color:COLORS[(id+safeLevel-1)%COLORS.length]};
 });
 const puzzle: Puzzle={size:WIDTH,width:WIDTH,height:HEIGHT,arrows};
 if(!isPuzzleSolvable(puzzle)) throw new Error("Generated puzzle for level "+safeLevel+" is not solvable");
 return puzzle;
}
export function isPathClear(arrow: Arrow, others: Arrow[], width: number, height=width): boolean {
 if(arrow.cells.length<2)return false; const last=arrow.cells[arrow.cells.length-1]; const v=VECTORS[arrow.direction];
 const occupied=new Set(others.flatMap(other=>other.cells.map(cellKey))); let r=last.r+v[0],c=last.c+v[1];
 while(r>=0&&r<height&&c>=0&&c<width){if(occupied.has(cellKey({r,c})))return false;r+=v[0];c+=v[1];} return true;
}
export function findSolvableOrder(puzzle: Puzzle): number[] | null {
 const byId=new Map(puzzle.arrows.map(a=>[a.id,a])); const full=(1<<puzzle.arrows.length)-1; const failed=new Set<number>();
 const search=(mask:number):number[]|null=>{if(mask===full)return [];if(failed.has(mask))return null;
  const remaining=puzzle.arrows.filter((a,i)=>(mask&(1<<i))===0);
  for(const arrow of remaining){const others=remaining.filter(a=>a.id!==arrow.id);if(!isPathClear(arrow,others,puzzle.width,puzzle.height))continue;
   const index=puzzle.arrows.findIndex(a=>a.id===arrow.id);const tail=search(mask|(1<<index));if(tail)return [arrow.id,...tail];}
  failed.add(mask);return null;
 }; if(byId.size!==puzzle.arrows.length)return null;return search(0);
}
export function isPuzzleSolvable(puzzle: Puzzle): boolean { return findSolvableOrder(puzzle)!==null; }