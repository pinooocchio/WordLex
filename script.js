/**
 * WORDLEX — Premium Wordle Clone
 * script.js — Core game engine
 * ─────────────────────────────────────────────────────────
 * Architecture: Module-pattern with event-driven state.
 * All state lives in `GameState`; UI is a pure reflection of state.
 */

"use strict";

/* ═══════════════════════════════════════════════════════════
   GAME STATE
   ══════════════════════════════════════════════════════════ */
const GameState = {
  // Core
  targetWord: "",
  guesses: [], // Array of 5-char strings
  currentGuess: "",
  currentRow: 0,
  gameOver: false,
  won: false,

  // Settings
  theme: "light",
  difficulty: "normal", // normal | hard | expert
  dailyMode: true,
  timerMode: false,
  soundEnabled: true,
  hardMode: false, // Must use revealed hints
  highContrast: false,

  // Timer
  timerSeconds: 300, // 5 minutes default
  timerRemaining: 300,
  timerInterval: null,

  // Hints
  hintsUsed: 0,
  maxHints: 3,

  // Per-session keyboard state  { letter: 'correct'|'present'|'absent' }
  keyStates: {},

  // Hard mode revealed constraints
  revealedCorrect: {}, // position -> letter
  revealedPresent: new Set(), // letters that must be present
};

/* ═══════════════════════════════════════════════════════════
   STATISTICS (localStorage)
   ══════════════════════════════════════════════════════════ */
const Stats = {
  defaults: {
    played: 0,
    won: 0,
    currentStreak: 0,
    maxStreak: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    lastPlayed: null,
    lastWon: null,
  },

  load() {
    try {
      return (
        JSON.parse(localStorage.getItem("wordlex_stats")) || {
          ...this.defaults,
        }
      );
    } catch {
      return { ...this.defaults };
    }
  },

  save(data) {
    localStorage.setItem("wordlex_stats", JSON.stringify(data));
  },

  record(won, guessCount) {
    const s = this.load();
    const today = new Date().toDateString();
    s.played++;
    if (won) {
      s.won++;
      s.currentStreak =
        s.lastPlayed === new Date(Date.now() - 86400000).toDateString() ||
        s.lastWon === today
          ? s.currentStreak + 1
          : 1;
      if (s.currentStreak > s.maxStreak) s.maxStreak = s.currentStreak;
      s.distribution[guessCount] = (s.distribution[guessCount] || 0) + 1;
      s.lastWon = today;
    } else {
      s.currentStreak = 0;
    }
    s.lastPlayed = today;
    this.save(s);
    return s;
  },
};

/* ═══════════════════════════════════════════════════════════
   SETTINGS (localStorage)
   ══════════════════════════════════════════════════════════ */
const Settings = {
  load() {
    try {
      return JSON.parse(localStorage.getItem("wordlex_settings")) || {};
    } catch {
      return {};
    }
  },
  save(data) {
    localStorage.setItem("wordlex_settings", JSON.stringify(data));
  },
  loadDailyProgress() {
    // Disabled: gameplay persistence removed — always start fresh on reload
    return null;
  },
  saveDailyProgress() {
    // Disabled: do not persist gameplay/progress
    return;
  },
  clearDailyProgress() {
    // Clear any legacy key if present
    try {
      localStorage.removeItem("wordlex_daily");
    } catch (err) {}
  },
};

/* ═══════════════════════════════════════════════════════════
   AUDIO ENGINE
   ══════════════════════════════════════════════════════════ */
const Audio = {
  ctx: null,

  init() {
    if (!window.AudioContext && !window.webkitAudioContext) return;
    // Lazy init on first interaction
  },

  getCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return this.ctx;
  },

  play(type) {
    if (!GameState.soundEnabled) return;
    try {
      const ctx = this.getCtx();
      const g = ctx.createGain();
      g.connect(ctx.destination);

      const o = ctx.createOscillator();
      o.connect(g);

      const now = ctx.currentTime;

      switch (type) {
        case "type":
          o.frequency.setValueAtTime(220, now);
          o.frequency.exponentialRampToValueAtTime(300, now + 0.06);
          g.gain.setValueAtTime(0.08, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          o.start(now);
          o.stop(now + 0.08);
          break;
        case "delete":
          o.frequency.setValueAtTime(280, now);
          o.frequency.exponentialRampToValueAtTime(180, now + 0.06);
          g.gain.setValueAtTime(0.06, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          o.start(now);
          o.stop(now + 0.06);
          break;
        case "invalid":
          o.type = "square";
          o.frequency.setValueAtTime(150, now);
          g.gain.setValueAtTime(0.1, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          o.start(now);
          o.stop(now + 0.2);
          break;
        case "flip":
          o.type = "sine";
          o.frequency.setValueAtTime(440, now);
          o.frequency.exponentialRampToValueAtTime(880, now + 0.08);
          g.gain.setValueAtTime(0.05, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          o.start(now);
          o.stop(now + 0.1);
          break;
        case "win":
          [523, 659, 784, 1047].forEach((freq, i) => {
            const winO = ctx.createOscillator();
            const winG = ctx.createGain();
            winO.connect(winG);
            winG.connect(ctx.destination);
            winO.frequency.value = freq;
            winG.gain.setValueAtTime(0.12, now + i * 0.12);
            winG.gain.exponentialRampToValueAtTime(
              0.001,
              now + i * 0.12 + 0.25,
            );
            winO.start(now + i * 0.12);
            winO.stop(now + i * 0.12 + 0.3);
          });
          break;
        case "lose":
          o.type = "sawtooth";
          o.frequency.setValueAtTime(200, now);
          o.frequency.exponentialRampToValueAtTime(80, now + 0.5);
          g.gain.setValueAtTime(0.1, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
          o.start(now);
          o.stop(now + 0.5);
          break;
      }
    } catch {
      /* AudioContext errors are non-fatal */
    }
  },
};

/* ═══════════════════════════════════════════════════════════
   CONFETTI ENGINE
   ══════════════════════════════════════════════════════════ */
const Confetti = {
  particles: [],
  canvas: null,
  ctx: null,
  animId: null,
  colors: ["#d4af37", "#4ade80", "#fbbf24", "#818cf8", "#f472b6", "#38bdf8"],

  launch() {
    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
      this.canvas.className = "confetti-canvas";
      document.body.appendChild(this.canvas);
      this.ctx = this.canvas.getContext("2d");
    }
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;

    for (let i = 0; i < 120; i++) {
      this.particles.push({
        x: Math.random() * this.canvas.width,
        y: -10 - Math.random() * 100,
        w: 8 + Math.random() * 10,
        h: 4 + Math.random() * 6,
        color: this.colors[Math.floor(Math.random() * this.colors.length)],
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.2,
        vx: (Math.random() - 0.5) * 3,
        vy: 2 + Math.random() * 3,
        opacity: 1,
        decay: 0.008 + Math.random() * 0.006,
      });
    }
    cancelAnimationFrame(this.animId);
    this.animate();

    setTimeout(() => this.stop(), 4000);
  },

  animate() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.particles = this.particles.filter((p) => p.opacity > 0.01);
    this.particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.rotSpeed;
      p.vy += 0.05;
      p.opacity -= p.decay;
      this.ctx.save();
      this.ctx.globalAlpha = p.opacity;
      this.ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
      this.ctx.rotate(p.rot);
      this.ctx.fillStyle = p.color;
      this.ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      this.ctx.restore();
    });
    if (this.particles.length > 0) {
      this.animId = requestAnimationFrame(() => this.animate());
    }
  },

  stop() {
    cancelAnimationFrame(this.animId);
    this.particles = [];
    if (this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  },
};

/* ═══════════════════════════════════════════════════════════
   HINT ENGINE
   ══════════════════════════════════════════════════════════ */
const Hints = {
  get() {
    const word = GameState.targetWord;
    const used = GameState.hintsUsed;

    if (used === 0) {
      return `The word has ${new Set(word).size} unique letters.`;
    }
    if (used === 1) {
      return `The word starts with "${word[0]}".`;
    }
    if (used === 2) {
      const vowels = word.split("").filter((l) => "AEIOU".includes(l));
      return `The word contains the vowel${vowels.length > 1 ? "s" : ""}: ${[...new Set(vowels)].join(", ")}.`;
    }
    return `Final hint: The last letter is "${word[word.length - 1]}".`;
  },
};

/* ═══════════════════════════════════════════════════════════
   UI HELPERS
   ══════════════════════════════════════════════════════════ */
const UI = {
  /** Show a toast notification */
  toast(msg, duration = 1800) {
    const container = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add("fade-out");
      el.addEventListener("animationend", () => el.remove());
    }, duration);
  },

  /** Open/close modals */
  openModal(id) {
    document.getElementById(id).classList.add("open");
  },
  closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("open");
    // ensure no button keeps focus and keyboard won't re-activate hidden controls
    try {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur();
    } catch (err) {}
    // small timeout to ensure overlay transitions finish and pointer-events reset
    setTimeout(() => {
      el.style.pointerEvents = '';
    }, 320);
  },

  /** Update a tile's letter */
  setTile(row, col, letter) {
    const tile = document.querySelector(
      `[data-row="${row}"][data-col="${col}"]`,
    );
    if (!tile) return;
    tile.textContent = letter;
    tile.setAttribute("data-letter", letter);
  },

  /** Clear a tile */
  clearTile(row, col) {
    const tile = document.querySelector(
      `[data-row="${row}"][data-col="${col}"]`,
    );
    if (!tile) return;
    tile.textContent = "";
    tile.removeAttribute("data-letter");
  },

  /** Reveal row with flip animation */
  revealRow(row, results, callback) {
    const tiles = document.querySelectorAll(`[data-row="${row}"]`);
    tiles.forEach((tile, i) => {
      setTimeout(() => {
        tile.classList.add("flip");
        setTimeout(() => {
          tile.setAttribute("data-state", results[i]);
        }, 250);
        tile.addEventListener(
          "animationend",
          () => tile.classList.remove("flip"),
          { once: true },
        );
        Audio.play("flip");
      }, i * 110);
    });
    if (callback) setTimeout(callback, tiles.length * 110 + 300);
  },

  /** Shake a row */
  shakeRow(row) {
    const rowEl = document.querySelector(`[data-row-index="${row}"]`);
    if (!rowEl) return;
    rowEl.classList.remove("shake");
    void rowEl.offsetWidth; // reflow
    rowEl.classList.add("shake");
    rowEl.addEventListener(
      "animationend",
      () => rowEl.classList.remove("shake"),
      { once: true },
    );
  },

  /** Bounce a row (win) */
  bounceRow(row) {
    const rowEl = document.querySelector(`[data-row-index="${row}"]`);
    if (!rowEl) return;
    rowEl.classList.add("bounce");
    rowEl.addEventListener(
      "animationend",
      () => rowEl.classList.remove("bounce"),
      { once: true },
    );
  },

  /** Update key colors on the keyboard */
  updateKey(letter, state) {
    const existing = GameState.keyStates[letter];
    const priority = { correct: 3, present: 2, absent: 1 };
    if (existing && priority[existing] >= priority[state]) return;
    GameState.keyStates[letter] = state;
    const key = document.querySelector(`.key[data-key="${letter}"]`);
    if (key) key.setAttribute("data-state", state);
  },

  /** Highlight current row tiles */
  highlightCurrentRow() {
    document
      .querySelectorAll(".tile")
      .forEach((t) => t.classList.remove("current-row", "active-cell"));
    const rowEl = document.querySelector(
      `[data-row-index="${GameState.currentRow}"]`,
    );
    if (rowEl) {
      rowEl
        .querySelectorAll(".tile")
        .forEach((t) => t.classList.add("current-row"));
      this.updateActiveCell();
    }
  },

  /** Highlight the next empty tile in the current row */
  updateActiveCell() {
    document
      .querySelectorAll(".tile.active-cell")
      .forEach((t) => t.classList.remove("active-cell"));
    if (GameState.gameOver || GameState.currentGuess.length >= 5) return;
    const tile = document.querySelector(
      `[data-row="${GameState.currentRow}"][data-col="${GameState.currentGuess.length}"]`,
    );
    if (tile) tile.classList.add("active-cell");
  },

  /** Render stats panel */
  renderStats() {
    const s = Stats.load();
    const accuracy = s.played > 0 ? Math.round((s.won / s.played) * 100) : 0;
    document.getElementById("stat-played").textContent = s.played;
    document.getElementById("stat-won").textContent = s.won;
    document.getElementById("stat-streak").textContent = s.currentStreak;
    document.getElementById("stat-max-streak").textContent = s.maxStreak;
    document.getElementById("stat-accuracy").textContent = accuracy + "%";
    document.getElementById("stat-best-guess").textContent = getBestGuess(
      s.distribution,
    );

    // Distribution bars
    const maxVal = Math.max(...Object.values(s.distribution), 1);
    for (let i = 1; i <= 6; i++) {
      const bar = document.getElementById(`dist-bar-${i}`);
      if (!bar) continue;
      const val = s.distribution[i] || 0;
      const pct = Math.max((val / maxVal) * 100, val > 0 ? 8 : 0);
      bar.style.width = pct + "%";
      bar.textContent = val;
      bar.classList.toggle(
        "highlight",
        i === GameState.guesses.length && GameState.won,
      );
    }
  },

  /** Render result modal */
  renderResult(won) {
    const s = Stats.load();
    document.getElementById("result-icon").textContent = won ? "🎉" : "😔";
    const resultTitle =
      document.getElementById("result-title") ||
      document.getElementById("result-title-el");
    if (resultTitle) {
      resultTitle.textContent = won
        ? [
            "Brilliant!",
            "Magnificent!",
            "Impressive!",
            "Splendid!",
            "Great!",
            "Phew!",
          ][GameState.guesses.length - 1]
        : "Game Over";
    }
    document.getElementById("result-subtitle").textContent = won
      ? `Solved in ${GameState.guesses.length} guess${GameState.guesses.length === 1 ? "" : "es"}!`
      : "Better luck next time!";
    document.getElementById("result-word").textContent = GameState.targetWord;
    document.getElementById("result-played").textContent = s.played;
    document.getElementById("result-won").textContent = s.won;
    document.getElementById("result-streak").textContent = s.currentStreak;
    document.getElementById("result-accuracy").textContent =
      s.played > 0 ? Math.round((s.won / s.played) * 100) + "%" : "—";
  },
};

function getBestGuess(dist) {
  for (let i = 1; i <= 6; i++) {
    if ((dist[i] || 0) > 0) return i;
  }
  return "—";
}

/* ═══════════════════════════════════════════════════════════
   BOARD BUILDER
   ══════════════════════════════════════════════════════════ */
function buildBoard() {
  const board = document.getElementById("board");
  board.innerHTML = "";
  for (let r = 0; r < 6; r++) {
    const row = document.createElement("div");
    row.className = "row";
    row.setAttribute("data-row-index", r);
    for (let c = 0; c < 5; c++) {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.setAttribute("data-row", r);
      tile.setAttribute("data-col", c);
      row.appendChild(tile);
    }
    board.appendChild(row);
  }
}

/* ═══════════════════════════════════════════════════════════
   KEYBOARD BUILDER
   ══════════════════════════════════════════════════════════ */
function buildKeyboard() {
  const rows = [
    ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
    ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
    ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "⌫"],
  ];
  const keyboard = document.getElementById("keyboard");
  keyboard.innerHTML = "";
  rows.forEach((keys) => {
    const row = document.createElement("div");
    row.className = "keyboard-row";
    keys.forEach((k) => {
      const btn = document.createElement("button");
      btn.className = "key" + (k.length > 1 ? " wide" : "");
      if (k === "⌫") {
        btn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/></svg>`;
      } else {
        btn.textContent = k;
      }
      btn.setAttribute("data-key", k);
      btn.setAttribute("aria-label", k === "⌫" ? "Delete" : k);
      btn.addEventListener("click", () => handleKeyInput(k));
      row.appendChild(btn);
    });
    keyboard.appendChild(row);
  });
}

/* ═══════════════════════════════════════════════════════════
   CORE GAME LOGIC
   ══════════════════════════════════════════════════════════ */

/** Evaluate a guess against the target — handles duplicates correctly */
function evaluateGuess(guess, target) {
  const result = Array(5).fill("absent");
  const targetArr = target.split("");
  const guessArr = guess.split("");

  // Pass 1: mark correct letters
  guessArr.forEach((l, i) => {
    if (l === targetArr[i]) {
      result[i] = "correct";
      targetArr[i] = null;
      guessArr[i] = null;
    }
  });

  // Pass 2: mark present letters
  guessArr.forEach((l, i) => {
    if (l === null) return;
    const idx = targetArr.indexOf(l);
    if (idx !== -1) {
      result[i] = "present";
      targetArr[idx] = null;
    }
  });

  return result;
}

/** Handle hard mode validation */
function validateHardMode(guess) {
  // Must use all previously revealed correct letters in same position
  for (const [pos, letter] of Object.entries(GameState.revealedCorrect)) {
    if (guess[pos] !== letter) {
      UI.toast(`Position ${+pos + 1} must be ${letter}`);
      return false;
    }
  }
  // Must include all revealed present letters
  for (const letter of GameState.revealedPresent) {
    if (!guess.includes(letter)) {
      UI.toast(`Guess must include ${letter}`);
      return false;
    }
  }
  return true;
}

/** Submit the current guess */
function submitGuess() {
  if (GameState.gameOver) return;
  if (GameState.currentGuess.length < 5) {
    UI.toast("Not enough letters");
    UI.shakeRow(GameState.currentRow);
    Audio.play("invalid");
    return;
  }
  if (!isValidWord(GameState.currentGuess)) {
    UI.toast("Not in word list");
    UI.shakeRow(GameState.currentRow);
    Audio.play("invalid");
    return;
  }
  if (GameState.difficulty === "hard" && GameState.guesses.length > 0) {
    if (!validateHardMode(GameState.currentGuess)) {
      UI.shakeRow(GameState.currentRow);
      Audio.play("invalid");
      return;
    }
  }

  const guess = GameState.currentGuess;
  const results = evaluateGuess(guess, GameState.targetWord);

  GameState.guesses.push(guess);
  const row = GameState.currentRow;

  // Update key states & hard mode tracking
  results.forEach((state, i) => {
    const letter = guess[i];
    UI.updateKey(letter, state);
    if (state === "correct") {
      GameState.revealedCorrect[i] = letter;
      GameState.revealedPresent.add(letter);
    } else if (state === "present") {
      GameState.revealedPresent.add(letter);
    }
  });

  GameState.currentGuess = "";
  GameState.currentRow++;

  // Animate
  UI.revealRow(row, results, () => {
    const won = results.every((r) => r === "correct");
    const lost = !won && GameState.currentRow >= 6;

    if (won || lost) {
      GameState.gameOver = true;
      GameState.won = won;
      stopTimer();

      const stats = Stats.record(won, GameState.guesses.length);

      if (won) {
        UI.bounceRow(row);
        Audio.play("win");
        setTimeout(() => Confetti.launch(), 400);
      } else {
        Audio.play("lose");
      }

      setTimeout(
        () => {
          UI.renderResult(won);
          UI.renderStats();
          UI.openModal("result-modal");
        },
        won ? 850 : 1000,
      );
    } else {
      UI.highlightCurrentRow();
    }

    // Save daily progress
    if (GameState.dailyMode) Settings.saveDailyProgress();
  });
}

/** Add a letter to current guess */
function addLetter(letter) {
  if (GameState.gameOver || GameState.currentGuess.length >= 5) return;
  GameState.currentGuess += letter;
  const col = GameState.currentGuess.length - 1;
  UI.setTile(GameState.currentRow, col, letter);
  UI.updateActiveCell();
  Audio.play("type");

  // Animate key
  const key = document.querySelector(`.key[data-key="${letter}"]`);
  if (key) {
    key.classList.remove("pressed");
    void key.offsetWidth;
    key.classList.add("pressed");
    // remove pressed class after animation completes to avoid sticky state
    const cleanup = () => {
      try {
        key.classList.remove('pressed');
      } catch (err) {}
    };
    key.addEventListener('animationend', cleanup, { once: true });
  }
}

/** Delete last letter */
function deleteLetter() {
  if (GameState.gameOver || GameState.currentGuess.length === 0) return;
  const col = GameState.currentGuess.length - 1;
  GameState.currentGuess = GameState.currentGuess.slice(0, -1);
  UI.clearTile(GameState.currentRow, col);
  UI.updateActiveCell();
  Audio.play("delete");
}

/** Handle any key input (physical or virtual) */
function handleKeyInput(key) {
  if (GameState.gameOver) return;

  if (key === "ENTER") {
    submitGuess();
  } else if (key === "⌫" || key === "BACKSPACE") {
    deleteLetter();
  } else if (/^[A-Z]$/.test(key)) {
    addLetter(key);
  }
}

/* ═══════════════════════════════════════════════════════════
   TIMER
   ══════════════════════════════════════════════════════════ */
function startTimer() {
  if (!GameState.timerMode) return;
  GameState.timerRemaining = GameState.timerSeconds;
  updateTimerDisplay();

  const display = document.getElementById("timer-display");
  display.classList.add("active");

  GameState.timerInterval = setInterval(() => {
    GameState.timerRemaining--;
    updateTimerDisplay();

    if (GameState.timerRemaining <= 30) {
      display.classList.add("warning");
    }
    if (GameState.timerRemaining <= 0) {
      stopTimer();
      GameState.gameOver = true;
      Audio.play("lose");
      UI.toast("⏰ Time's up!", 2000);
      setTimeout(() => {
        Stats.record(false, GameState.guesses.length);
        UI.renderResult(false);
        UI.renderStats();
        UI.openModal("result-modal");
      }, 1000);
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(GameState.timerInterval);
  GameState.timerInterval = null;
  const display = document.getElementById("timer-display");
  display.classList.remove("active", "warning");
}

function updateTimerDisplay() {
  const s = GameState.timerRemaining;
  const m = Math.floor(s / 60);
  const sec = s % 60;
  document.getElementById("timer-display").textContent =
    `${m}:${sec.toString().padStart(2, "0")}`;
}

/* ═══════════════════════════════════════════════════════════
   GAME INITIALIZATION
   ══════════════════════════════════════════════════════════ */
function startGame(mode = null) {
  // Reset state
  GameState.guesses = [];
  GameState.currentGuess = "";
  GameState.currentRow = 0;
  GameState.gameOver = false;
  GameState.won = false;
  GameState.keyStates = {};
  GameState.revealedCorrect = {};
  GameState.revealedPresent = new Set();
  GameState.hintsUsed = 0;
  stopTimer();
  Confetti.stop();
  const hintButton = document.getElementById("btn-hint");
  if (hintButton) {
    hintButton.disabled = false;
    hintButton.style.opacity = "";
  }

  // Determine mode
  if (mode !== null) GameState.dailyMode = mode === "daily";
  if (!GameState.dailyMode) {
    Settings.clearDailyProgress();
    // Clear last random word so Random mode always picks fresh after explicit start
    try {
      sessionStorage.removeItem('wordlex_last_random_word');
      console.log('[WORDLEX] Cleared session last_random_word for Random start');
    } catch (err) {}
  }

  console.log('[WORDLEX] startGame mode ->', GameState.dailyMode ? 'Daily' : 'Random');
  GameState.targetWord = GameState.dailyMode ? getDailyWord() : getRandomWord();

  // Clear board
  buildBoard();
  buildKeyboard();
  UI.highlightCurrentRow();

  // Hide hint panel
  document.getElementById("hint-panel").classList.remove("visible");
  document.getElementById("hint-text").textContent = "";

  // Update badges
  updateModeBadges();

  // Try to restore daily progress
  if (GameState.dailyMode) {
    const saved = Settings.loadDailyProgress();
    console.log('[WORDLEX] Checking saved daily progress:', saved);
    if (saved && saved.date === new Date().toDateString()) {
      console.log('[WORDLEX] Restoring daily progress for date', saved.date);
      restoreProgress(saved);
      return;
    }
  }

  // Start timer if enabled
  startTimer();

  console.log("[WORDLEX] Word:", GameState.targetWord); // Dev only — remove for prod
}

function restartGame() {
  document.querySelectorAll(".modal-overlay.open").forEach((overlay) => {
    overlay.classList.remove("open");
  });
  Settings.clearDailyProgress();
  try {
    sessionStorage.removeItem('wordlex_last_random_word');
    console.log('[WORDLEX] Cleared session last_random_word on restart');
  } catch (err) {}

  startGame(GameState.dailyMode ? "daily" : "random");
  UI.toast("✨ New Game Started");
}

function restoreProgress(saved) {
  console.log('[WORDLEX] restoreProgress() called — restoring saved progress', saved);
  GameState.guesses = saved.guesses || [];
  GameState.currentRow = saved.currentRow || 0;
  GameState.gameOver = saved.gameOver || false;
  GameState.won = saved.won || false;
  GameState.keyStates = saved.keyStates || {};
  GameState.hintsUsed = saved.hintsUsed || 0;
  GameState.currentGuess = saved.currentGuess || "";

  const hintButton = document.getElementById("btn-hint");
  if (hintButton) {
    hintButton.disabled = GameState.hintsUsed >= GameState.maxHints;
    hintButton.style.opacity = hintButton.disabled ? "0.4" : "";
  }

  // Re-render each past guess
  GameState.guesses.forEach((guess, rowIdx) => {
    const results = evaluateGuess(guess, GameState.targetWord);
    for (let c = 0; c < 5; c++) {
      const tile = document.querySelector(
        `[data-row="${rowIdx}"][data-col="${c}"]`,
      );
      if (!tile) continue;
      tile.textContent = guess[c];
      tile.setAttribute("data-letter", guess[c]);
      tile.setAttribute("data-state", results[c]);
    }
  });

  // Re-apply keyboard
  Object.entries(GameState.keyStates).forEach(([letter, state]) => {
    const key = document.querySelector(`.key[data-key="${letter}"]`);
    if (key) key.setAttribute("data-state", state);
  });

  if (!GameState.gameOver) {
    UI.highlightCurrentRow();
    startTimer();
  }

  if (GameState.gameOver) {
    setTimeout(() => {
      UI.renderResult(GameState.won);
      UI.renderStats();
      UI.openModal("result-modal");
    }, 500);
  }
}

/* ═══════════════════════════════════════════════════════════
   THEME
   ══════════════════════════════════════════════════════════ */
const THEME_ORDER = ["light"];

function syncThemeUI(theme) {
  document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themeChoice === theme);
  });
}

function setTheme() {
  const resolvedTheme = "light";
  GameState.theme = resolvedTheme;
  document.documentElement.setAttribute("data-theme", resolvedTheme);

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute("content", "#fafafa");
  }

  const s = Settings.load();
  s.theme = resolvedTheme;
  Settings.save(s);
  syncThemeUI(resolvedTheme);
}

function toggleTheme() {
  setTheme("light");
}

/* ═══════════════════════════════════════════════════════════
   MODE BADGES
   ══════════════════════════════════════════════════════════ */
function updateModeBadges() {
  const badge = document.getElementById("mode-badge");
  badge.innerHTML = "";

  const addBadge = (text, cls) => {
    const b = document.createElement("span");
    b.className = `badge ${cls}`;
    b.textContent = text;
    badge.appendChild(b);
  };

  addBadge(
    GameState.dailyMode ? "📅 Daily" : "🎲 Random",
    GameState.dailyMode ? "badge-daily" : "badge-random",
  );
  if (GameState.difficulty === "hard") addBadge("💀 Hard Mode", "badge-hard");
  if (GameState.timerMode)
    addBadge(`⏱ ${GameState.timerSeconds / 60}min`, "badge-timed");

  const dailyBtn = document.getElementById("btn-mode-daily");
  const randomBtn = document.getElementById("btn-mode-random");
  if (dailyBtn) dailyBtn.classList.toggle("active", GameState.dailyMode);
  if (randomBtn) randomBtn.classList.toggle("active", !GameState.dailyMode);
}

/* ═══════════════════════════════════════════════════════════
   SETTINGS PANEL
   ══════════════════════════════════════════════════════════ */
function applySettings(opts = {}) {
  const s = Settings.load();
  const merged = { ...s, ...opts };

  GameState.soundEnabled = merged.sound !== false;
  GameState.timerMode = !!merged.timer;
  GameState.difficulty = merged.difficulty || "normal";
  GameState.timerSeconds = merged.timerSeconds || 300;

  // Sync UI toggles
  const se = document.getElementById("toggle-sound");
  const tt = document.getElementById("toggle-timer");
  if (se) se.checked = GameState.soundEnabled;
  if (tt) tt.checked = GameState.timerMode;

  // Difficulty buttons
  document.querySelectorAll(".mode-btn[data-difficulty]").forEach((btn) => {
    btn.classList.toggle(
      "active",
      btn.dataset.difficulty === GameState.difficulty,
    );
  });

  // Timer seconds buttons
  document.querySelectorAll(".mode-btn[data-timer]").forEach((btn) => {
    btn.classList.toggle(
      "active",
      +btn.dataset.timer === GameState.timerSeconds,
    );
  });

  Settings.save(merged);
}

/* ═══════════════════════════════════════════════════════════
   HINTS
   ══════════════════════════════════════════════════════════ */
function useHint() {
  if (GameState.gameOver) return;
  if (GameState.hintsUsed >= GameState.maxHints) {
    UI.toast("No hints remaining!");
    return;
  }
  if (GameState.guesses.length === 0) {
    UI.toast("Make a guess first!");
    return;
  }

  const hint = Hints.get();
  GameState.hintsUsed++;

  const panel = document.getElementById("hint-panel");
  const text = document.getElementById("hint-text");
  const count = document.getElementById("hint-count");

  text.textContent = hint;
  count.textContent = `${GameState.maxHints - GameState.hintsUsed} remaining`;
  panel.classList.add("visible");
  UI.toast("💡 Hint used!", 1500);

  if (GameState.hintsUsed >= GameState.maxHints) {
    document.getElementById("btn-hint").disabled = true;
    document.getElementById("btn-hint").style.opacity = "0.4";
  }

  if (GameState.dailyMode) Settings.saveDailyProgress();
}

/* ═══════════════════════════════════════════════════════════
   EVENT LISTENERS
   ══════════════════════════════════════════════════════════ */
function initEvents() {
  // Physical keyboard
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector(".modal-overlay.open")) return;

    // If a button element has focus, blur it to avoid accidental re-activation
    try {
      const active = document.activeElement;
      if (active && active.tagName === 'BUTTON') active.blur();
    } catch (err) {}

    const key = e.key.toUpperCase();
    if (key === "ENTER") handleKeyInput("ENTER");
    else if (key === "BACKSPACE") handleKeyInput("BACKSPACE");
    else if (/^[A-Z]$/.test(key)) handleKeyInput(key);
  });

  // Theme toggle (if present)
  const themeBtn = document.getElementById("btn-theme");
  if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

  document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setTheme(btn.dataset.themeChoice);
    });
  });

  // Prevent mouse-down from focusing top text buttons (keeps keyboard focus behavior intact)
  document.querySelectorAll('.icon-btn.top-btn').forEach((b) => {
    b.addEventListener('mousedown', (e) => {
      // prevent mouse focus but allow click
      if (e.detail && e.detail > 0) e.preventDefault();
    });
  });

  // Stats
  document.getElementById("btn-stats").addEventListener("click", () => {
    UI.renderStats();
    UI.openModal("stats-modal");
  });

  // Settings
  document.getElementById("btn-settings").addEventListener("click", () => {
    UI.openModal("settings-modal");
  });

  // How to play
  document.getElementById("btn-help").addEventListener("click", () => {
    UI.openModal("help-modal");
  });

  // Hint button
  document.getElementById("btn-hint").addEventListener("click", useHint);

  // Hide hint
  document.getElementById("btn-hide-hint").addEventListener("click", () => {
    document.getElementById("hint-panel").classList.remove("visible");
  });

  // Close buttons
  document.querySelectorAll(".modal-close").forEach((btn) => {
    btn.addEventListener(
      "click",
      (e) => {
        e.stopPropagation();
        const modal = btn.closest(".modal-overlay");
        if (modal) UI.closeModal(modal.id);
        try {
          btn.blur();
        } catch (err) {}
      },
      { passive: true },
    );
  });

  // Close on backdrop click
  document.querySelectorAll(".modal-overlay").forEach((overlay) => {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) UI.closeModal(overlay.id);
    });
  });

  // Ensure decorative modal icons don't capture pointer events
  document.querySelectorAll('.modal .modal-icon').forEach((el) => {
    el.style.pointerEvents = 'none';
  });

  // Global click handler: blur buttons after click to avoid sticky focus
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('button');
    if (btn) {
      setTimeout(() => {
        try {
          btn.blur();
        } catch (err) {}
      }, 0);
    }
  }, { capture: true });




  // Result modal: Share
  document.getElementById("btn-share").addEventListener("click", shareResult);

  // Settings toggles
  document.getElementById("toggle-sound").addEventListener("change", (e) => {
    GameState.soundEnabled = e.target.checked;
    const s = Settings.load();
    s.sound = e.target.checked;
    Settings.save(s);
  });

  document.getElementById("toggle-timer").addEventListener("change", (e) => {
    GameState.timerMode = e.target.checked;
    const s = Settings.load();
    s.timer = e.target.checked;
    Settings.save(s);
    updateModeBadges();
  });

  // Difficulty buttons
  document.querySelectorAll(".mode-btn[data-difficulty]").forEach((btn) => {
    btn.addEventListener("click", () => {
      GameState.difficulty = btn.dataset.difficulty;
      document
        .querySelectorAll(".mode-btn[data-difficulty]")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const s = Settings.load();
      s.difficulty = btn.dataset.difficulty;
      Settings.save(s);
      updateModeBadges();
    });
  });

  // Timer duration buttons
  document.querySelectorAll(".mode-btn[data-timer]").forEach((btn) => {
    btn.addEventListener("click", () => {
      GameState.timerSeconds = +btn.dataset.timer;
      document
        .querySelectorAll(".mode-btn[data-timer]")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const s = Settings.load();
      s.timerSeconds = +btn.dataset.timer;
      Settings.save(s);
    });
  });

  // Game mode: Daily / Random
  document.getElementById("btn-mode-daily").addEventListener("click", () => {
    UI.closeModal("settings-modal");
    startGame("daily");
  });
  document.getElementById("btn-mode-random").addEventListener("click", () => {
    UI.closeModal("settings-modal");
    startGame("random");
  });

  // Restart controls
  document.getElementById("btn-new-game").addEventListener("click", restartGame);
  document.getElementById("btn-reset").addEventListener("click", restartGame);

  // Stats modal reset (long-press-based or button)
  document.getElementById("btn-reset-stats").addEventListener("click", () => {
    if (confirm("Reset all statistics? This cannot be undone.")) {
      Settings.save({});
      localStorage.removeItem("wordlex_stats");
      UI.renderStats();
      UI.toast("Stats reset!");
    }
  });
}

/* ═══════════════════════════════════════════════════════════
   SHARE
   ══════════════════════════════════════════════════════════ */
function shareResult() {
  const emoji = { correct: "🟩", present: "🟨", absent: "⬛" };
  const lines = GameState.guesses.map((guess) =>
    evaluateGuess(guess, GameState.targetWord)
      .map((r) => emoji[r])
      .join(""),
  );

  const guessCount = GameState.won ? GameState.guesses.length : "X";
  const modeTag = GameState.dailyMode ? "Daily" : "Random";
  const text = `WORDLEX ${modeTag} ${guessCount}/6\n\n${lines.join("\n")}\n\nPlay at: wordlex.game`;

  if (navigator.share) {
    navigator.share({ text }).catch(() => copyToClipboard(text));
  } else {
    copyToClipboard(text);
  }
}

function copyToClipboard(text) {
  if (navigator.clipboard) {
    navigator.clipboard
      .writeText(text)
      .then(() => UI.toast("📋 Copied to clipboard!"));
  } else {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    UI.toast("📋 Copied to clipboard!");
  }
}

function clearTransientUI() {
  document.querySelectorAll('.modal-overlay').forEach((overlay) => {
    overlay.classList.remove('open');
  });
  const toastContainer = document.getElementById('toast-container');
  if (toastContainer) toastContainer.innerHTML = '';
}

// Handle browser restore/refresh visual artifacts (including stale modal flashes)
window.addEventListener('pageshow', () => {
  clearTransientUI();
});

/* ═══════════════════════════════════════════════════════════
   BOOTSTRAP
   ══════════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  // Mark app as ready and clear any stale transient UI state immediately
  document.body.classList.add('app-ready');
  clearTransientUI();

  // Load saved settings
  const savedSettings = Settings.load();
  GameState.theme = "light";
  setTheme("light");
  applySettings(savedSettings);

  // Build UI
  buildBoard();
  buildKeyboard();
  initEvents();
  Audio.init();

  // Start game
  // Clear any saved gameplay progress so each page load is fresh
  try {
    localStorage.removeItem('wordlex_daily');
    sessionStorage.removeItem('wordlex_last_random_word');
    console.log('[WORDLEX] Cleared legacy gameplay persistence on boot');
  } catch (err) {}
  // Start in Random mode by default so reloads behave as fresh Random sessions
  startGame("random");

  // Release boot guard once UI is initialized
  try {
    document.documentElement.removeAttribute('data-booting');
  } catch (err) {}

  // Service worker cleanup (avoid stale app-shell flashes from older caches)
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister());
    }).catch(() => {});
  }
});


