/**
 * Tic-Tac-Toe UI Controller
 * Handles game state, rendering, animations, Web Audio chimes,
 * keyboard navigation, themes, scoreboard, and match history.
 */
(function () {
  "use strict";

  const Engine = window.TicTacToeEngine;

  const STORAGE_KEYS = {
    theme: "ttt_theme",
    sound: "ttt_sound",
    scores: "ttt_scores",
    history: "ttt_history",
  };

  const MAX_HISTORY = 25;
  const COMPUTER_THINK_DELAY_MS = 340;

  // Cell center coordinates in the 300x300 SVG overlay
  const CELL_CENTERS = [
    [47, 47],   [150, 47],  [253, 47],
    [47, 150],  [150, 150], [253, 150],
    [47, 253],  [150, 253], [253, 253],
  ];

  // Application state
  const state = {
    board: Array(9).fill(null),
    currentPlayer: "X",
    mode: "cpu", // "cpu" | "pvp"
    difficulty: "unbeatable", // "easy" | "medium" | "unbeatable"
    humanSymbol: "X", // "X" | "O"
    gameOver: false,
    computerThinking: false,
    computerTimer: null,
    movesCount: 0,
    scores: loadJSON(STORAGE_KEYS.scores, { X: 0, O: 0, draw: 0 }),
    history: loadJSON(STORAGE_KEYS.history, []),
    soundEnabled: loadJSON(STORAGE_KEYS.sound, true),
    audioCtx: null,
  };

  // DOM References
  const el = {
    root: document.documentElement,
    board: document.getElementById("board"),
    cells: Array.from(document.querySelectorAll(".cell")),
    winLineSvg: document.getElementById("win-line-svg"),
    winLine: document.getElementById("win-line"),
    statusBanner: document.getElementById("status-banner"),
    statusText: document.getElementById("status-text"),
    turnDot: document.getElementById("turn-dot"),
    difficultyGroup: document.getElementById("difficulty-group"),
    symbolGroup: document.getElementById("symbol-group"),
    modeButtons: Array.from(document.querySelectorAll("[data-mode]")),
    difficultyButtons: Array.from(document.querySelectorAll("[data-difficulty]")),
    symbolButtons: Array.from(document.querySelectorAll("[data-symbol]")),
    newGameBtn: document.getElementById("new-game-btn"),
    resetScoresBtn: document.getElementById("reset-scores-btn"),
    clearHistoryBtn: document.getElementById("clear-history-btn"),
    themeToggle: document.getElementById("theme-toggle"),
    sunIcon: document.getElementById("sun-icon"),
    moonIcon: document.getElementById("moon-icon"),
    soundToggle: document.getElementById("sound-toggle"),
    soundOnIcon: document.getElementById("sound-on-icon"),
    soundOffIcon: document.getElementById("sound-off-icon"),
    scoreModeBadge: document.getElementById("score-mode-badge"),
    labelX: document.getElementById("label-x"),
    labelO: document.getElementById("label-o"),
    scoreX: document.getElementById("score-x"),
    scoreO: document.getElementById("score-o"),
    scoreDraw: document.getElementById("score-draw"),
    historyList: document.getElementById("history-list"),
    confettiCanvas: document.getElementById("confetti-canvas"),
  };

  /* ------------------------------------------------------------------------
   * Persistence Helpers
   * ------------------------------------------------------------------------ */
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota or privacy-mode errors gracefully
    }
  }

  /* ------------------------------------------------------------------------
   * Theme & Sound
   * ------------------------------------------------------------------------ */
  function applyTheme(theme) {
    el.root.setAttribute("data-theme", theme);
    const isDark = theme === "dark";
    el.sunIcon.hidden = !isDark;
    el.moonIcon.hidden = isDark;
    el.themeToggle.setAttribute(
      "aria-label",
      isDark ? "Switch to light theme" : "Switch to dark theme"
    );
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage errors
    }
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_KEYS.theme);
    } catch {
      saved = null;
    }
    if (saved === "light" || saved === "dark") {
      applyTheme(saved);
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      applyTheme("light");
    } else {
      applyTheme("dark");
    }
  }

  function updateSoundUI() {
    el.soundOnIcon.hidden = !state.soundEnabled;
    el.soundOffIcon.hidden = state.soundEnabled;
    el.soundToggle.setAttribute("aria-pressed", String(state.soundEnabled));
  }

  function ensureAudioContext() {
    if (!state.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) state.audioCtx = new AudioCtx();
    }
    if (state.audioCtx && state.audioCtx.state === "suspended") {
      state.audioCtx.resume().catch(() => {});
    }
    return state.audioCtx;
  }

  function playTone(freq, duration, type = "sine", volume = 0.06, delay = 0) {
    if (!state.soundEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playSound(kind) {
    if (kind === "moveX") playTone(440, 0.11, "triangle", 0.06);
    else if (kind === "moveO") playTone(350, 0.11, "triangle", 0.06);
    else if (kind === "win") {
      playTone(523.25, 0.14, "triangle", 0.07, 0);
      playTone(659.25, 0.14, "triangle", 0.07, 0.09);
      playTone(783.99, 0.24, "triangle", 0.08, 0.18);
    } else if (kind === "lose") {
      playTone(329.63, 0.16, "sine", 0.06, 0);
      playTone(261.63, 0.26, "sine", 0.06, 0.12);
    } else if (kind === "draw") {
      playTone(392, 0.14, "sine", 0.05, 0);
      playTone(392, 0.18, "sine", 0.05, 0.14);
    }
  }

  /* ------------------------------------------------------------------------
   * Confetti Effect (Zero Dependencies)
   * ------------------------------------------------------------------------ */
  let confettiAnimId = null;

  function launchConfetti(colorHex) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const canvas = el.confettiCanvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palette = [colorHex, "#f59e0b", "#ec4899", "#38bdf8", "#a855f7"];
    const particles = Array.from({ length: 70 }, () => ({
      x: width * 0.5 + (Math.random() - 0.5) * 180,
      y: height * 0.35 + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 10,
      vy: -Math.random() * 8 - 3,
      size: Math.random() * 7 + 4,
      color: palette[Math.floor(Math.random() * palette.length)],
      rotation: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 12,
      life: 1,
    }));

    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);

    function frame() {
      ctx.clearRect(0, 0, width, height);
      let alive = false;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.vy += 0.24;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.life -= 0.013;

        if (p.life > 0 && p.y < height + 30) {
          alive = true;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate((p.rotation * Math.PI) / 180);
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
          ctx.restore();
        }
      }

      if (alive) {
        confettiAnimId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        confettiAnimId = null;
      }
    }

    confettiAnimId = requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------------
   * Rendering Helpers
   * ------------------------------------------------------------------------ */
  function createMarkSVG(mark) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("class", "mark-svg");
    svg.setAttribute("aria-hidden", "true");

    if (mark === "X") {
      const l1 = document.createElementNS(svgNS, "line");
      l1.setAttribute("x1", "20");
      l1.setAttribute("y1", "20");
      l1.setAttribute("x2", "80");
      l1.setAttribute("y2", "80");
      l1.setAttribute("class", "stroke-x");

      const l2 = document.createElementNS(svgNS, "line");
      l2.setAttribute("x1", "80");
      l2.setAttribute("y1", "20");
      l2.setAttribute("x2", "20");
      l2.setAttribute("y2", "80");
      l2.setAttribute("class", "stroke-x second");

      svg.appendChild(l1);
      svg.appendChild(l2);
    } else {
      const c = document.createElementNS(svgNS, "circle");
      c.setAttribute("cx", "50");
      c.setAttribute("cy", "50");
      c.setAttribute("r", "34");
      c.setAttribute("class", "stroke-o");
      svg.appendChild(c);
    }

    return svg;
  }

  function cellAriaLabel(index, value) {
    const row = Math.floor(index / 3) + 1;
    const col = (index % 3) + 1;
    return `Row ${row}, Column ${col}, ${value ? value : "empty"}`;
  }

  function drawWinLine(lineIndices, winner) {
    const [x1, y1] = CELL_CENTERS[lineIndices[0]];
    const [x2, y2] = CELL_CENTERS[lineIndices[2]];
    const length = Math.hypot(x2 - x1, y2 - y1);

    const line = el.winLine;
    line.className.baseVal = "";
    line.setAttribute("x1", String(x1));
    line.setAttribute("y1", String(y1));
    line.setAttribute("x2", String(x2));
    line.setAttribute("y2", String(y2));
    line.style.transition = "none";
    line.style.strokeDasharray = String(length);
    line.style.strokeDashoffset = String(length);

    // Force reflow so the stroke animation replays cleanly
    void line.getBoundingClientRect();

    line.style.transition = "";
    line.classList.add("show", winner.toLowerCase());
    line.style.strokeDashoffset = "0";
  }

  function hideWinLine() {
    el.winLine.className.baseVal = "";
    el.winLine.style.strokeDashoffset = "";
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function playerLabel(symbol) {
    if (state.mode === "pvp") return `Player ${symbol}`;
    return symbol === state.humanSymbol ? `You (${symbol})` : `CPU (${symbol})`;
  }

  function updateLabelsAndControls() {
    const isCpu = state.mode === "cpu";
    el.difficultyGroup.hidden = !isCpu;
    el.symbolGroup.hidden = !isCpu;

    el.modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === state.mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    el.difficultyButtons.forEach((btn) => {
      const active = btn.dataset.difficulty === state.difficulty;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    el.symbolButtons.forEach((btn) => {
      const active = btn.dataset.symbol === state.humanSymbol;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    el.labelX.textContent = playerLabel("X");
    el.labelO.textContent = playerLabel("O");
    el.scoreModeBadge.textContent = isCpu
      ? `vs CPU · ${capitalize(state.difficulty)}`
      : "Local 2 Players";
  }

  function setStatus(text, styleClass, dotClass, pulse = false) {
    el.statusText.textContent = text;
    el.statusBanner.className = `status-banner${styleClass ? " " + styleClass : ""}`;
    el.turnDot.className = `turn-dot ${dotClass}${pulse ? " pulse" : ""}`;
  }

  function renderScores(bumpedKey = null) {
    el.scoreX.textContent = String(state.scores.X);
    el.scoreO.textContent = String(state.scores.O);
    el.scoreDraw.textContent = String(state.scores.draw);

    const map = { X: el.scoreX, O: el.scoreO, draw: el.scoreDraw };
    if (bumpedKey && map[bumpedKey]) {
      const target = map[bumpedKey];
      target.classList.remove("bump");
      void target.offsetWidth;
      target.classList.add("bump");
    }
  }

  function formatTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function renderHistory() {
    el.historyList.innerHTML = "";
    el.clearHistoryBtn.disabled = state.history.length === 0;

    if (state.history.length === 0) {
      const empty = document.createElement("li");
      empty.className = "history-empty";
      empty.textContent = "No matches played yet. Finish a round to log it here!";
      el.historyList.appendChild(empty);
      return;
    }

    state.history.forEach((entry) => {
      const li = document.createElement("li");
      li.className = "history-item";

      const main = document.createElement("div");
      main.className = "history-main";

      const result = document.createElement("span");
      result.className = "history-result";

      const dot = document.createElement("span");
      dot.className = `history-dot ${entry.result === "draw" ? "draw" : entry.result.toLowerCase()}`;
      result.appendChild(dot);

      const labelText = document.createTextNode(entry.summary);
      result.appendChild(labelText);

      const meta = document.createElement("span");
      meta.className = "history-meta";
      meta.textContent = `${entry.modeLabel} · ${entry.moves} moves`;

      main.appendChild(result);
      main.appendChild(meta);

      const time = document.createElement("span");
      time.className = "history-time";
      time.textContent = formatTime(entry.timestamp);

      li.appendChild(main);
      li.appendChild(time);
      el.historyList.appendChild(li);
    });
  }

  function updateCellsInteractivity() {
    el.cells.forEach((cell, idx) => {
      cell.disabled = state.gameOver || state.computerThinking || state.board[idx] !== null;
    });
  }

  /* ------------------------------------------------------------------------
   * Core Game Flow
   * ------------------------------------------------------------------------ */
  function startNewRound() {
    if (state.computerTimer) {
      clearTimeout(state.computerTimer);
      state.computerTimer = null;
    }

    state.board = Array(9).fill(null);
    state.currentPlayer = "X";
    state.gameOver = false;
    state.computerThinking = false;
    state.movesCount = 0;

    hideWinLine();
    el.cells.forEach((cell, idx) => {
      cell.innerHTML = "";
      cell.className = "cell";
      cell.disabled = false;
      cell.setAttribute("aria-label", cellAriaLabel(idx, null));
    });

    updateLabelsAndControls();
    updateTurnStatus();

    if (state.mode === "cpu" && state.currentPlayer !== state.humanSymbol) {
      scheduleComputerMove();
    }
  }

  function updateTurnStatus() {
    const label =
      state.mode === "pvp"
        ? `Player ${state.currentPlayer}'s turn`
        : state.currentPlayer === state.humanSymbol
        ? `Your turn (${state.currentPlayer})`
        : `Computer is thinking (${state.currentPlayer})…`;

    setStatus(
      label,
      "",
      state.currentPlayer.toLowerCase(),
      state.mode === "cpu" && state.currentPlayer !== state.humanSymbol
    );
  }

  function makeMove(index) {
    if (state.gameOver || state.board[index] !== null) return false;

    const mark = state.currentPlayer;
    state.board[index] = mark;
    state.movesCount += 1;

    const cell = el.cells[index];
    cell.appendChild(createMarkSVG(mark));
    cell.disabled = true;
    cell.setAttribute("aria-label", cellAriaLabel(index, mark));
    playSound(mark === "X" ? "moveX" : "moveO");

    const { winner, line } = Engine.checkWinner(state.board);
    if (winner) {
      finishGame(winner, line);
      return true;
    }

    if (Engine.isDraw(state.board)) {
      finishGame("draw", null);
      return true;
    }

    state.currentPlayer = Engine.opponentOf(mark);
    updateTurnStatus();

    if (state.mode === "cpu" && state.currentPlayer !== state.humanSymbol) {
      scheduleComputerMove();
    } else {
      updateCellsInteractivity();
    }

    return true;
  }

  function scheduleComputerMove() {
    state.computerThinking = true;
    updateCellsInteractivity();
    updateTurnStatus();

    state.computerTimer = setTimeout(() => {
      state.computerTimer = null;
      state.computerThinking = false;
      if (state.gameOver) return;

      const computerSymbol = Engine.opponentOf(state.humanSymbol);
      const chosen = Engine.chooseMove(state.board, state.difficulty, computerSymbol);
      if (chosen !== -1) {
        makeMove(chosen);
      }
      updateCellsInteractivity();
    }, COMPUTER_THINK_DELAY_MS);
  }

  function finishGame(result, winningLine) {
    state.gameOver = true;
    state.computerThinking = false;
    updateCellsInteractivity();

    const modeLabel =
      state.mode === "cpu"
        ? `vs CPU (${capitalize(state.difficulty)})`
        : "2 Players";

    let summary = "";

    if (result === "draw") {
      summary = "It's a draw!";
      setStatus(summary, "draw", "draw");
      el.cells.forEach((cell) => cell.classList.add("dimmed"));
      playSound("draw");
    } else {
      const winnerClass = result.toLowerCase();
      if (state.mode === "pvp") {
        summary = `Player ${result} wins!`;
        playSound("win");
      } else if (result === state.humanSymbol) {
        summary = `You win (${result})!`;
        playSound("win");
      } else {
        summary = `Computer wins (${result})`;
        playSound("lose");
      }

      setStatus(summary, `win-${winnerClass}`, winnerClass);

      el.cells.forEach((cell, idx) => {
        if (winningLine.includes(idx)) {
          cell.classList.add(`winning-${winnerClass}`);
        } else {
          cell.classList.add("dimmed");
        }
      });

      drawWinLine(winningLine, result);

      const celebrate = state.mode === "pvp" || result === state.humanSymbol;
      if (celebrate) {
        const color = getComputedStyle(el.root)
          .getPropertyValue(result === "X" ? "--x-color" : "--o-color")
          .trim();
        launchConfetti(color || "#6366f1");
      }
    }

    // Update scoreboard
    state.scores[result] = (state.scores[result] || 0) + 1;
    saveJSON(STORAGE_KEYS.scores, state.scores);
    renderScores(result);

    // Record match history
    state.history.unshift({
      result,
      summary: summary.replace(/!$/, ""),
      modeLabel,
      moves: state.movesCount,
      timestamp: new Date().toISOString(),
    });
    if (state.history.length > MAX_HISTORY) {
      state.history.length = MAX_HISTORY;
    }
    saveJSON(STORAGE_KEYS.history, state.history);
    renderHistory();
  }

  /* ------------------------------------------------------------------------
   * Event Listeners
   * ------------------------------------------------------------------------ */
  function bindEvents() {
    el.cells.forEach((cell, idx) => {
      cell.addEventListener("click", () => {
        if (state.computerThinking || state.gameOver) return;
        makeMove(idx);
      });

      // Arrow-key navigation inside the 3x3 grid
      cell.addEventListener("keydown", (event) => {
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        let nextIdx = -1;

        if (event.key === "ArrowRight") nextIdx = row * 3 + ((col + 1) % 3);
        else if (event.key === "ArrowLeft") nextIdx = row * 3 + ((col + 2) % 3);
        else if (event.key === "ArrowDown") nextIdx = ((row + 1) % 3) * 3 + col;
        else if (event.key === "ArrowUp") nextIdx = ((row + 2) % 3) * 3 + col;

        if (nextIdx !== -1) {
          event.preventDefault();
          el.cells[nextIdx].focus();
        }
      });
    });

    el.modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.mode;
        if (state.mode === nextMode) return;
        state.mode = nextMode;
        startNewRound();
      });
    });

    el.difficultyButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextDiff = btn.dataset.difficulty;
        if (state.difficulty === nextDiff) return;
        state.difficulty = nextDiff;
        startNewRound();
      });
    });

    el.symbolButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextSymbol = btn.dataset.symbol;
        if (state.humanSymbol === nextSymbol) return;
        state.humanSymbol = nextSymbol;
        startNewRound();
      });
    });

    el.newGameBtn.addEventListener("click", startNewRound);

    el.resetScoresBtn.addEventListener("click", () => {
      state.scores = { X: 0, O: 0, draw: 0 };
      saveJSON(STORAGE_KEYS.scores, state.scores);
      renderScores();
    });

    el.clearHistoryBtn.addEventListener("click", () => {
      state.history = [];
      saveJSON(STORAGE_KEYS.history, state.history);
      renderHistory();
    });

    el.themeToggle.addEventListener("click", () => {
      const current = el.root.getAttribute("data-theme") || "dark";
      applyTheme(current === "dark" ? "light" : "dark");
    });

    el.soundToggle.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      saveJSON(STORAGE_KEYS.sound, state.soundEnabled);
      updateSoundUI();
      if (state.soundEnabled) playTone(520, 0.08, "triangle", 0.05);
    });

    // Global shortcut: press R to start a new round
    window.addEventListener("keydown", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target && event.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.key === "r" || event.key === "R") {
        startNewRound();
      }
    });
  }

  /* ------------------------------------------------------------------------
   * Initialize
   * ------------------------------------------------------------------------ */
  function init() {
    initTheme();
    updateSoundUI();
    renderScores();
    renderHistory();
    bindEvents();
    startNewRound();
  }

  init();
})();