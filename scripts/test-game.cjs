const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const sourcePath = path.join(__dirname, "..", "src", "lib", "game.ts");
const output = ts.transpileModule(fs.readFileSync(sourcePath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
const loaded = new Module(sourcePath, module);
loaded.filename = sourcePath;
loaded.paths = module.paths;
loaded._compile(output, sourcePath);
const { createPuzzle, isPuzzleSolvable, isPathClear, findSolvableOrder } = loaded.exports;
let total = 0;
for (let level = 1; level <= 1000; level += 1) {
  const puzzle = createPuzzle(level);
  assert.equal(puzzle.arrows.length, 12);
  assert.ok(puzzle.width === 30 || puzzle.width === 48);
  assert.ok(puzzle.height === 30 || puzzle.height === 48);
  assert.ok(isPuzzleSolvable(puzzle));
  const occupied = new Set();
  for (const arrow of puzzle.arrows) {
    assert.ok(arrow.cells.length >= 50, "arrow should be a long multi-turn route");
    let turns = 0;
    let lastDirection = "";
    for (let i = 0; i < arrow.cells.length; i += 1) {
      const cell = arrow.cells[i];
      assert.ok(cell.r >= 0 && cell.r < puzzle.height && cell.c >= 0 && cell.c < puzzle.width);
      const cellKey = cell.r + ":" + cell.c;
      assert.ok(!occupied.has(cellKey), "two independent arrows overlap");
      occupied.add(cellKey);
      if (i) {
        const prev = arrow.cells[i - 1];
        const dr = cell.r - prev.r, dc = cell.c - prev.c;
        assert.equal(Math.abs(dr) + Math.abs(dc), 1, "path must be orthogonal");
        const dir = dr ? (dr < 0 ? "up" : "down") : (dc < 0 ? "left" : "right");
        if (lastDirection && lastDirection !== dir) turns += 1;
        lastDirection = dir;
      }
    }
    assert.ok(turns >= 4, "arrow must have several 90-degree turns");
    const a = arrow.cells.at(-2), b = arrow.cells.at(-1);
    const direction = b.r < a.r ? "up" : b.r > a.r ? "down" : b.c < a.c ? "left" : "right";
    assert.equal(arrow.direction, direction, "arrowhead direction must match its last segment");
    assert.ok(isPathClear(arrow, puzzle.arrows.filter(x => x.id !== arrow.id), puzzle.width, puzzle.height));
  }
  const available = puzzle.arrows.filter(arrow => isPathClear(arrow, puzzle.arrows.filter(other => other.id !== arrow.id), puzzle.width, puzzle.height));
  assert.equal(available.length, 1, "only the leading arrow should be initially unlocked");
  const order = findSolvableOrder(puzzle);
  assert.deepEqual(order, puzzle.arrows.map(arrow => arrow.id), "arrows should unlock in their top-to-bottom order");
  total += puzzle.arrows.length;
}
console.log("PASS: " + total + " independent arrows across 1000 levels; no overlaps, real blockers, sequential unlocks, orthogonal multi-turn routes, correct arrowheads, and all levels are solvable.");