const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const sourcePath = path.join(__dirname, "..", "src", "lib", "game.ts");
const output = ts.transpileModule(fs.readFileSync(sourcePath, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const loaded = new Module(sourcePath, module); loaded.filename = sourcePath; loaded.paths = module.paths; loaded._compile(output, sourcePath);
const { createPuzzle, isPuzzleSolvable, isPathClear, findSolvableOrder: requireSolvableOrder } = loaded.exports;
let total = 0, minCount = Infinity, maxCount = 0, uniqueLayouts = new Set();
for (let level = 1; level <= 1000; level++) {
  const puzzle = createPuzzle(level);
  assert.equal(puzzle.width, 32); assert.equal(puzzle.height, 32);
  assert.ok(puzzle.arrows.length >= 12, "too few arrows at level "+level);
  assert.ok(isPuzzleSolvable(puzzle));
  const occupied = new Set();
  for (const arrow of puzzle.arrows) {
    assert.ok(arrow.cells.length >= 7, "arrow route too short");
    assert.ok(arrow.cells.every(p => p.r>=0 && p.r<32 && p.c>=0 && p.c<32));
    let turns = 0;
    for(let i=0;i<arrow.cells.length;i++){
      const p=arrow.cells[i], k=p.r+":"+p.c;
      assert.ok(!occupied.has(k), "overlapping arrows at level "+level);
      occupied.add(k);
      if(i){
        const prev=arrow.cells[i-1], dr=p.r-prev.r, dc=p.c-prev.c;
        assert.equal(Math.abs(dr)+Math.abs(dc),1,"non-orthogonal segment");
        if(i>1){
          const before=arrow.cells[i-2];
          const d1=(prev.r-before.r)+":"+(prev.c-before.c);
          const d2=dr+":"+dc;
          if(d1!==d2) turns++;
        }
      }
    }
    assert.ok(turns>=2,"arrow needs multiple direction changes");
    const last=arrow.cells.at(-1);
    assert.ok(last.r===0||last.r===31||last.c===0||last.c===31,"arrow tip should reach board edge");
    assert.ok(["up","down","left","right"].includes(arrow.direction),"arrowhead must have a valid direction");
  }
  const initiallyBlocked=puzzle.arrows.filter(a=>!isPathClear(a,puzzle.arrows.filter(x=>x.id!==a.id),32,32)).length;
  assert.ok(initiallyBlocked>0,"each level should contain at least one blocked arrow");
  const order=requireSolvableOrder(puzzle);
  assert.equal(order.length,puzzle.arrows.length);
  assert.deepEqual(order,puzzle.arrows.map(a=>a.id),"blocker dependencies must resolve in creation order");
  const signature=puzzle.arrows.map(a=>a.cells.map(p=>p.r+","+p.c).join(";")).join("|");
  uniqueLayouts.add(signature); minCount=Math.min(minCount,puzzle.arrows.length); maxCount=Math.max(maxCount,puzzle.arrows.length); total+=puzzle.arrows.length;
}
assert.ok(uniqueLayouts.size>990,"level layouts should be distinct");
console.log("PASS "+total+" independently selectable arrows across 1000 levels; zero overlaps; multi-turn orthogonal paths; valid arrowhead directions; blocked paths unlock in a solvable order; unique layouts verified. Arrow count range "+minCount+"-"+maxCount+".");
