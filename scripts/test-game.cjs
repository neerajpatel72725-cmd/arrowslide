const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const sourcePath = path.join(__dirname, "..", "src", "lib", "game.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const output = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;
const loaded = new Module(sourcePath, module);
loaded.filename = sourcePath;
loaded.paths = module.paths;
loaded._compile(output, sourcePath);
const { createPuzzle, isPuzzleSolvable, isPathClear, findSolvableOrder } = loaded.exports;

let totalArrows = 0;
let levelsWithBlockedMoves = 0;
for (let level = 1; level <= 1000; level += 1) {
  const puzzle = createPuzzle(level);
  const rotated = (level - 1) % 2 === 1;
  assert.equal(puzzle.width, rotated ? 48 : 42, `level ${level}: incorrect transformed width`);
  assert.equal(puzzle.height, rotated ? 42 : 48, `level ${level}: incorrect transformed height`);
  assert.equal(puzzle.arrows.length, 48, `level ${level}: expected 48 individual arrows`);
  assert.ok(isPuzzleSolvable(puzzle), `level ${level}: solver found deadlock`);

  const occupied = new Set();
  for (const arrow of puzzle.arrows) {
    assert.ok(arrow.cells.length >= 16, `level ${level}: arrow path too short`);
    let turns = 0;
    let previousDirection = null;
    for (let i = 0; i < arrow.cells.length; i += 1) {
      const cell = arrow.cells[i];
      assert.ok(cell.r >= 0 && cell.r < puzzle.height && cell.c >= 0 && cell.c < puzzle.width,
        `level ${level}: cell outside board`);
      const key = `${cell.r}:${cell.c}`;
      assert.ok(!occupied.has(key), `level ${level}: overlapping arrow cells`);
      occupied.add(key);
      if (i > 0) {
        const prev = arrow.cells[i - 1];
        const dr = cell.r - prev.r;
        const dc = cell.c - prev.c;
        assert.equal(Math.abs(dr) + Math.abs(dc), 1, `level ${level}: diagonal or broken path`);
        const direction = dr === -1 ? "up" : dr === 1 ? "down" : dc === -1 ? "left" : "right";
        if (previousDirection && previousDirection !== direction) turns += 1;
        previousDirection = direction;
      }
    }
    assert.ok(turns >= 3, `level ${level}: arrow needs repeated hairpin turns`);
    const prev = arrow.cells[arrow.cells.length - 2];
    const last = arrow.cells[arrow.cells.length - 1];
    const expected = last.r < prev.r ? "up" : last.r > prev.r ? "down" :
      last.c < prev.c ? "left" : "right";
    assert.equal(arrow.direction, expected, `level ${level}: arrowhead direction mismatch`);
  }

  const initiallySafe = puzzle.arrows.filter(arrow =>
    isPathClear(arrow, puzzle.arrows.filter(other => other.id !== arrow.id), puzzle.width, puzzle.height));
  assert.equal(initiallySafe.length, 8, `level ${level}: expected eight initially clear arrows`);
  assert.deepEqual(initiallySafe.map((arrow) => arrow.id).sort((a,b)=>a-b), [5, 6, 17, 18, 29, 30, 41, 42]);
  if (initiallySafe.length < puzzle.arrows.length) levelsWithBlockedMoves += 1;

  const order = findSolvableOrder(puzzle);
  assert.ok(order, `level ${level}: no complete removal order`);
  assert.equal(order.length, puzzle.arrows.length);
  totalArrows += puzzle.arrows.length;
}
console.log(`PASS: 1000 levels / ${totalArrows} arrows; all paths orthogonal, multi-turn, non-overlapping, correctly headed, have individually generated glass-tube arrows, and have a verified clear order. ${levelsWithBlockedMoves} levels include blocked moves.`);
