/**
 * Pure Tic-Tac-Toe rules and computer opponent engine.
 *
 * Works both in the browser (attaches `window.TicTacToeEngine`)
 * and in Node.js (`module.exports`) so unit tests can import it directly
 * with zero build steps.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TicTacToeEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const WIN_LINES = [
    [0, 1, 2], // Rows
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6], // Columns
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8], // Diagonals
    [2, 4, 6],
  ];

  const CORNER_AND_CENTER_OPENINGS = [0, 2, 4, 6, 8];

  /**
   * Returns the winning mark and matching line indices, or nulls if no winner yet.
   * @param {Array<'X'|'O'|null>} board
   * @returns {{ winner: 'X'|'O'|null, line: number[]|null }}
   */
  function checkWinner(board) {
    for (let i = 0; i < WIN_LINES.length; i++) {
      const [a, b, c] = WIN_LINES[i];
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], line: WIN_LINES[i] };
      }
    }
    return { winner: null, line: null };
  }

  /**
   * @param {Array<'X'|'O'|null>} board
   * @returns {boolean}
   */
  function isDraw(board) {
    return !checkWinner(board).winner && board.every((cell) => cell !== null);
  }

  /**
   * @param {Array<'X'|'O'|null>} board
   * @returns {number[]}
   */
  function getAvailableMoves(board) {
    const moves = [];
    for (let i = 0; i < board.length; i++) {
      if (board[i] === null) moves.push(i);
    }
    return moves;
  }

  /**
   * @param {'X'|'O'} player
   * @returns {'X'|'O'}
   */
  function opponentOf(player) {
    return player === "X" ? "O" : "X";
  }

  /**
   * Finds an immediate winning index for `player`, or -1 if none exists.
   * @param {Array<'X'|'O'|null>} board
   * @param {'X'|'O'} player
   * @returns {number}
   */
  function findImmediateWin(board, player) {
    const moves = getAvailableMoves(board);
    for (let i = 0; i < moves.length; i++) {
      const idx = moves[i];
      board[idx] = player;
      const won = checkWinner(board).winner === player;
      board[idx] = null;
      if (won) return idx;
    }
    return -1;
  }

  /**
   * Minimax search with alpha-beta pruning.
   *
   * Scoring uses search depth so the computer:
   *  - Prefers faster wins:    +(10 - depth)
   *  - Delays inevitable loss: -(10 - depth)
   *  - Treats draws neutrally:  0
   *
   * @param {Array<'X'|'O'|null>} board
   * @param {number} depth
   * @param {boolean} isMaximizing
   * @param {'X'|'O'} computerPlayer
   * @param {'X'|'O'} humanPlayer
   * @param {number} alpha
   * @param {number} beta
   * @returns {number}
   */
  function minimax(board, depth, isMaximizing, computerPlayer, humanPlayer, alpha, beta) {
    const { winner } = checkWinner(board);
    if (winner === computerPlayer) return 10 - depth;
    if (winner === humanPlayer) return depth - 10;

    const moves = getAvailableMoves(board);
    if (moves.length === 0) return 0;

    if (isMaximizing) {
      let bestScore = -Infinity;
      for (let i = 0; i < moves.length; i++) {
        const idx = moves[i];
        board[idx] = computerPlayer;
        const score = minimax(board, depth + 1, false, computerPlayer, humanPlayer, alpha, beta);
        board[idx] = null;
        if (score > bestScore) bestScore = score;
        if (score > alpha) alpha = score;
        if (beta <= alpha) break; // Beta cut-off
      }
      return bestScore;
    } else {
      let bestScore = Infinity;
      for (let i = 0; i < moves.length; i++) {
        const idx = moves[i];
        board[idx] = humanPlayer;
        const score = minimax(board, depth + 1, true, computerPlayer, humanPlayer, alpha, beta);
        board[idx] = null;
        if (score < bestScore) bestScore = score;
        if (score < beta) beta = score;
        if (beta <= alpha) break; // Alpha cut-off
      }
      return bestScore;
    }
  }

  /**
   * Returns the optimal move index using Minimax with alpha-beta pruning.
   * When multiple moves tie for the best score, picks randomly among them
   * so repeated games stay varied while remaining mathematically unbeatable.
   *
   * @param {Array<'X'|'O'|null>} board
   * @param {'X'|'O'} computerPlayer
   * @param {{ deterministic?: boolean }} [options]
   * @returns {number}
   */
  function getBestMove(board, computerPlayer, options) {
    const deterministic = Boolean(options && options.deterministic);
    const copy = board.slice();
    const moves = getAvailableMoves(copy);
    if (moves.length === 0) return -1;

    // On a completely empty board, every corner and center is optimal (score 0).
    // Short-circuit to avoid unnecessary search depth.
    if (moves.length === 9) {
      return deterministic
        ? 0
        : CORNER_AND_CENTER_OPENINGS[Math.floor(Math.random() * CORNER_AND_CENTER_OPENINGS.length)];
    }

    const humanPlayer = opponentOf(computerPlayer);
    let bestScore = -Infinity;
    let bestMoves = [];

    for (let i = 0; i < moves.length; i++) {
      const idx = moves[i];
      copy[idx] = computerPlayer;
      const score = minimax(copy, 0, false, computerPlayer, humanPlayer, -Infinity, Infinity);
      copy[idx] = null;

      if (score > bestScore) {
        bestScore = score;
        bestMoves = [idx];
      } else if (score === bestScore) {
        bestMoves.push(idx);
      }
    }

    if (deterministic) return bestMoves[0];
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  /**
   * Chooses the computer move based on the selected difficulty level:
   * - easy:       Purely random valid move.
   * - medium:     Always takes immediate win or blocks immediate threat;
   *               otherwise mixes optimal Minimax (60%) and random moves (40%).
   * - unbeatable: Optimal Minimax with alpha-beta pruning (never loses).
   *
   * @param {Array<'X'|'O'|null>} board
   * @param {'easy'|'medium'|'unbeatable'} difficulty
   * @param {'X'|'O'} computerPlayer
   * @returns {number}
   */
  function chooseMove(board, difficulty, computerPlayer) {
    const moves = getAvailableMoves(board);
    if (moves.length === 0) return -1;

    if (difficulty === "easy") {
      return moves[Math.floor(Math.random() * moves.length)];
    }

    if (difficulty === "medium") {
      const copy = board.slice();
      const winningMove = findImmediateWin(copy, computerPlayer);
      if (winningMove !== -1) return winningMove;

      const blockingMove = findImmediateWin(copy, opponentOf(computerPlayer));
      if (blockingMove !== -1) return blockingMove;

      if (Math.random() < 0.6) {
        return getBestMove(copy, computerPlayer);
      }
      return moves[Math.floor(Math.random() * moves.length)];
    }

    return getBestMove(board, computerPlayer);
  }

  return {
    WIN_LINES,
    checkWinner,
    isDraw,
    getAvailableMoves,
    opponentOf,
    minimax,
    getBestMove,
    chooseMove,
  };
});