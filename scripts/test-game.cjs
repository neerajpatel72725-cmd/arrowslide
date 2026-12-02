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
const { createPuzzle, isPuzzleSolvable, isPathClear } = loaded.exports;

let totalArrows = 0;
let puzzlesWithBlockedMoves = 0;
for (let level = 1; level <= 500; level += 1) {
  const puzzle = createPuzzle(level);
  assert.equal(puzzle.size, 7, `level ${level}: expected 7x7 board`);
  assert.ok(puzzle.arrows.length >= 3, `level ${level}: too few arrows`);
  assert.ok(isPuzzleSolvable(puzzle), `level ${level}: solver found deadlock`);

  const occupied = new Set();
  for (const arrow of puzzle.arrows) {
    assert.ok(arrow.cells.length >= 4, `level ${level}: arrow path too short`);
    for (let i = 0; i < arrow.cells.length; i += 1) {
      const cell = arrow.cells[i];
      assert.ok(cell.r >= 0 && cell.r < puzzle.size && cell.c >= 0 && cell.c < puzzle.size,
        `level ${level}: cell outside board`);
      const key = `${cell.r}:${cell.c}`;
      assert.ok(!occupied.has(key), `level ${level}: overlapping arrow cells`);
      occupied.add(key);
      if (i > 0) {
        const prev = arrow.cells[i - 1];
        assert.equal(Math.abs(cell.r - prev.r) + Math.abs(cell.c - prev.c), 1,
          `level ${level}: path contains a diagonal or gap`);
      }
    }
    const prev = arrow.cells[arrow.cells.length - 2];
    const last = arrow.cells[arrow.cells.length - 1];
    const expected = last.r < prev.r ? "up" : last.r > prev.r ? "down" :
      last.c < prev.c ? "left" : "right";
    assert.equal(arrow.direction, expected, `level ${level}: arrowhead direction mismatch`);
  }

  let remaining = [...puzzle.arrows];
  const initiallySafe = remaining.filter(a =>
    isPathClear(a, remaining.filter(other => other.id !== a.id), puzzle.size));
  assert.ok(initiallySafe.length > 0, `level ${level}: no legal first move`);
  if (initiallySafe.length < remaining.length) puzzlesWithBlockedMoves += 1;

  let moves = 0;
  while (remaining.length) {
    const next = remaining.find(a =>
      isPathClear(a, remaining.filter(other => other.id !== a.id), puzzle.size));
    assert.ok(next, `level ${level}: got stuck after ${moves} moves`);
    remaining = remaining.filter(a => a.id !== next.id);
    moves += 1;
  }
  assert.equal(moves, puzzle.arrows.length, `level ${level}: did not clear all arrows`);
  totalArrows += puzzle.arrows.length;
}
console.log(`PASS: 500 levels, ${totalArrows} arrows; no overlap, bad turns, invalid cells or deadlocks. ${puzzlesWithBlockedMoves} levels contain at least one blocked arrow.`);
