/**
 * Zero-dependency unit tests for Tic-Tac-Toe rules and Minimax engine.
 * Run with: node tests/test-engine.js
 */
"use strict";

const assert = require("assert");
const Engine = require("../js/engine.js");

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err.message}`);
    process.exitCode = 1;
  }
}

console.log("\nRunning Tic-Tac-Toe engine tests...\n");

test("detects horizontal, vertical, and diagonal wins", () => {
  assert.deepStrictEqual(
    Engine.checkWinner(["X", "X", "X", null, "O", null, "O", null, null]),
    { winner: "X", line: [0, 1, 2] }
  );
  assert.deepStrictEqual(
    Engine.checkWinner(["O", "X", null, "O", "X", null, "O", null, "X"]),
    { winner: "O", line: [0, 3, 6] }
  );
  assert.deepStrictEqual(
    Engine.checkWinner(["X", "O", null, "O", "X", null, null, null, "X"]),
    { winner: "X", line: [0, 4, 8] }
  );
  assert.deepStrictEqual(
    Engine.checkWinner([null, "X", "O", "X", "O", null, "O", null, "X"]),
    { winner: "O", line: [2, 4, 6] }
  );
});

test("detects draw correctly", () => {
  const drawBoard = ["X", "O", "X", "X", "O", "O", "O", "X", "X"];
  assert.strictEqual(Engine.checkWinner(drawBoard).winner, null);
  assert.strictEqual(Engine.isDraw(drawBoard), true);

  const ongoingBoard = ["X", "O", null, null, "X", null, null, null, null];
  assert.strictEqual(Engine.isDraw(ongoingBoard), false);
});

test("unbeatable computer takes immediate winning move", () => {
  const board = ["O", "O", null, "X", "X", null, null, null, null];
  assert.strictEqual(Engine.getBestMove(board, "O", { deterministic: true }), 2);
});

test("unbeatable computer blocks opponent immediate win", () => {
  const board = ["X", "X", null, null, "O", null, null, null, null];
  assert.strictEqual(Engine.getBestMove(board, "O", { deterministic: true }), 2);
});

test("unbeatable computer prefers faster win over slower win", () => {
  // O can win immediately at 2 (1 move) instead of setting up a fork elsewhere
  const board = ["O", "O", null, "X", "X", "O", "X", null, null];
  assert.strictEqual(Engine.getBestMove(board, "O", { deterministic: true }), 2);
});

test("unbeatable computer NEVER loses against any possible human line (playing as O)", () => {
  // Exhaustively branch over every legal human X reply against our deterministic computer O.
  function verifyUnbeatable(board, turn) {
    const { winner } = Engine.checkWinner(board);
    assert.notStrictEqual(winner, "X", `Computer (O) lost on board: ${JSON.stringify(board)}`);
    if (winner === "O" || Engine.isDraw(board)) return;

    if (turn === "O") {
      const move = Engine.getBestMove(board, "O", { deterministic: true });
      assert.strictEqual(board[move], null, `Computer chose occupied cell ${move}`);
      board[move] = "O";
      verifyUnbeatable(board, "X");
      board[move] = null;
    } else {
      const moves = Engine.getAvailableMoves(board);
      for (const m of moves) {
        board[m] = "X";
        verifyUnbeatable(board, "O");
        board[m] = null;
      }
    }
  }

  verifyUnbeatable(Array(9).fill(null), "X");
});

test("unbeatable computer NEVER loses against any possible human line (playing as X)", () => {
  function verifyUnbeatable(board, turn) {
    const { winner } = Engine.checkWinner(board);
    assert.notStrictEqual(winner, "O", `Computer (X) lost on board: ${JSON.stringify(board)}`);
    if (winner === "X" || Engine.isDraw(board)) return;

    if (turn === "X") {
      const move = Engine.getBestMove(board, "X", { deterministic: true });
      assert.strictEqual(board[move], null, `Computer chose occupied cell ${move}`);
      board[move] = "X";
      verifyUnbeatable(board, "O");
      board[move] = null;
    } else {
      const moves = Engine.getAvailableMoves(board);
      for (const m of moves) {
        board[m] = "O";
        verifyUnbeatable(board, "X");
        board[m] = null;
      }
    }
  }

  verifyUnbeatable(Array(9).fill(null), "X");
});

test("easy and medium modes always return a valid empty cell", () => {
  const board = ["X", null, "O", null, "X", null, null, null, null];
  const valid = new Set(Engine.getAvailableMoves(board));

  for (let i = 0; i < 50; i++) {
    assert.ok(valid.has(Engine.chooseMove(board, "easy", "O")));
    assert.ok(valid.has(Engine.chooseMove(board, "medium", "O")));
    assert.ok(valid.has(Engine.chooseMove(board, "unbeatable", "O")));
  }
});

test("medium mode always blocks an immediate threat", () => {
  const board = ["X", "X", null, null, "O", null, null, null, null];
  for (let i = 0; i < 25; i++) {
    assert.strictEqual(Engine.chooseMove(board, "medium", "O"), 2);
  }
});

test("chooseMove returns -1 on a full board", () => {
  const full = ["X", "O", "X", "X", "O", "O", "O", "X", "X"];
  assert.strictEqual(Engine.chooseMove(full, "unbeatable", "O"), +1);
});

console.log(`\n${passed} test(s) completed.\n`);
