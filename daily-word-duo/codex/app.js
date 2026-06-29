const rows = 6;
const cols = 5;
const storageKeys = {
  stats: "daily-word-stats-v1",
  game: "daily-word-game-v1",
  theme: "dwp-theme"
};

const board = document.querySelector("#board");
const keyboard = document.querySelector("#keyboard");
const message = document.querySelector("#message");
const puzzleDate = document.querySelector("#puzzle-date");
const themeToggle = document.querySelector("#theme-toggle");
const shareButton = document.querySelector("#share-button");
const todayButton = document.querySelector("#new-day-note");
const statPlayed = document.querySelector("#stat-played");
const statWinRate = document.querySelector("#stat-win-rate");
const statStreak = document.querySelector("#stat-streak");
const statBest = document.querySelector("#stat-best");

const keyRows = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const rank = { absent: 1, present: 2, correct: 3 };

// Allow list of accepted 5-letter words, loaded from words.js (window.VALID_WORDS).
const validWords = (typeof window !== "undefined" && window.VALID_WORDS) || null;

const state = {
  date: "",
  answer: "",
  guesses: [],
  results: [],
  current: "",
  status: "loading",
  recorded: false,
  keyStatus: {}
};

let stats = loadStats();

function loadStats() {
  try {
    return {
      played: 0,
      wins: 0,
      streak: 0,
      best: 0,
      lastPlayedDate: "",
      distribution: {},
      ...JSON.parse(localStorage.getItem(storageKeys.stats) || "{}")
    };
  } catch {
    return { played: 0, wins: 0, streak: 0, best: 0, lastPlayedDate: "", distribution: {} };
  }
}

function saveStats() {
  localStorage.setItem(storageKeys.stats, JSON.stringify(stats));
}

function loadSavedGame(date) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKeys.game) || "null");
    if (!saved || saved.date !== date) return null;
    return saved;
  } catch {
    return null;
  }
}

function saveGame() {
  localStorage.setItem(storageKeys.game, JSON.stringify({
    date: state.date,
    guesses: state.guesses,
    results: state.results,
    status: state.status,
    recorded: state.recorded
  }));
}

function initBoard() {
  board.innerHTML = "";
  for (let i = 0; i < rows * cols; i += 1) {
    const tile = document.createElement("div");
    tile.className = "tile";
    tile.setAttribute("aria-label", "empty");
    board.append(tile);
  }
}

function initKeyboard() {
  keyboard.innerHTML = "";

  keyRows.forEach((letters, index) => {
    const row = document.createElement("div");
    row.className = "key-row";

    if (index === 2) row.append(createKey("Enter", "ENTER", true));

    letters.split("").forEach((letter) => row.append(createKey(letter, letter)));

    if (index === 2) row.append(createKey("Del", "BACKSPACE", true));

    keyboard.append(row);
  });
}

function createKey(label, value, wide = false) {
  const key = document.createElement("button");
  key.type = "button";
  key.className = `key${wide ? " wide" : ""}`;
  key.textContent = label;
  key.dataset.key = value;
  key.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    handleInput(value);
  });
  return key;
}

function setMessage(text, tone = "") {
  message.textContent = text;
  message.className = `message${tone ? ` ${tone}` : ""}`;
}

function renderStats() {
  const winRate = stats.played ? Math.round((stats.wins / stats.played) * 100) : 0;
  statPlayed.textContent = String(stats.played);
  statWinRate.textContent = `${winRate}%`;
  statStreak.textContent = String(stats.streak);
  statBest.textContent = String(stats.best);
}

function renderBoard() {
  const tiles = [...board.children];

  tiles.forEach((tile) => {
    tile.textContent = "";
    tile.className = "tile";
    tile.setAttribute("aria-label", "empty");
  });

  for (let r = 0; r < rows; r += 1) {
    const word = state.guesses[r] || (r === state.guesses.length ? state.current : "");
    const result = state.results[r] || [];

    for (let c = 0; c < cols; c += 1) {
      const tile = tiles[r * cols + c];
      const letter = word[c] || "";
      tile.textContent = letter;
      tile.setAttribute("aria-label", letter || "empty");
      if (letter && !result[c]) tile.classList.add("filled");
      if (result[c]) tile.classList.add(result[c]);
    }
  }
}

function renderKeyboard() {
  keyboard.querySelectorAll(".key").forEach((key) => {
    key.classList.remove("correct", "present", "absent");
    const status = state.keyStatus[key.dataset.key];
    if (status) key.classList.add(status);
  });
}

function updateKeyStatus(guess, result) {
  guess.split("").forEach((letter, index) => {
    const nextStatus = result[index];
    const currentStatus = state.keyStatus[letter];
    if (!currentStatus || rank[nextStatus] > rank[currentStatus]) {
      state.keyStatus[letter] = nextStatus;
    }
  });
}

function evaluateGuess(guess, answer) {
  // Wordle standard two-pass count method (handles duplicate letters correctly).
  const n = guess.length;
  const result = Array(n).fill("absent");

  // Remaining count of each answer letter, used to allocate greens/yellows.
  const remaining = {};
  for (let i = 0; i < n; i += 1) {
    remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
  }

  // Pass 1: exact position + letter matches become green; consume that letter.
  for (let i = 0; i < n; i += 1) {
    if (guess[i] === answer[i]) {
      result[i] = "correct";
      remaining[guess[i]] -= 1;
    }
  }

  // Pass 2: for non-green tiles, mark yellow only if the letter still has a
  // remaining count in the answer; otherwise leave it grey.
  for (let i = 0; i < n; i += 1) {
    if (result[i] === "correct") continue;
    const letter = guess[i];
    if (remaining[letter] > 0) {
      result[i] = "present";
      remaining[letter] -= 1;
    }
  }

  return result;
}

function handleInput(input) {
  if (state.status !== "playing") return;

  if (/^[A-Z]$/.test(input)) {
    if (state.current.length < cols) {
      state.current += input;
      renderBoard();
    }
    return;
  }

  if (input === "BACKSPACE") {
    state.current = state.current.slice(0, -1);
    renderBoard();
    return;
  }

  if (input === "ENTER") {
    submitGuess();
  }
}

function isValidWord(word) {
  // No allow list available means we cannot validate; fail open to keep playable.
  if (!validWords) return true;
  return validWords.has(word.toLowerCase());
}

function submitGuess() {
  if (state.current.length !== cols) {
    bumpRow();
    setMessage("5文字入力してください", "bad");
    return;
  }

  if (!isValidWord(state.current)) {
    // Reject unknown words without consuming a turn; keep the typed letters.
    bumpRow();
    setMessage("単語リストにありません", "bad");
    return;
  }

  const guess = state.current;
  const result = evaluateGuess(guess, state.answer);
  state.guesses.push(guess);
  state.results.push(result);
  state.current = "";
  updateKeyStatus(guess, result);

  if (guess === state.answer) {
    state.status = "won";
    setMessage(`正解です。${state.guesses.length}回でクリア`, "good");
    recordResult(true);
  } else if (state.guesses.length >= rows) {
    state.status = "lost";
    setMessage(`終了です。答えは ${state.answer}`, "bad");
    recordResult(false);
  } else {
    setMessage(`${rows - state.guesses.length}回残っています`);
  }

  saveGame();
  renderBoard();
  renderKeyboard();
  renderStats();
  updateShareState();
}

function bumpRow() {
  const rowIndex = state.guesses.length;
  for (let i = 0; i < cols; i += 1) {
    board.children[rowIndex * cols + i].classList.remove("shake");
    window.requestAnimationFrame(() => {
      board.children[rowIndex * cols + i].classList.add("shake");
    });
  }
}

function recordResult(won) {
  if (state.recorded) return;

  stats.played += 1;
  if (won) {
    stats.wins += 1;
    stats.streak += 1;
    stats.best = Math.max(stats.best, stats.streak);
    stats.distribution[state.guesses.length] = (stats.distribution[state.guesses.length] || 0) + 1;
  } else {
    stats.streak = 0;
  }
  stats.lastPlayedDate = state.date;
  state.recorded = true;
  saveStats();
}

function updateShareState() {
  shareButton.disabled = state.status === "playing" || state.status === "loading";
}

function buildResultText() {
  const score = state.status === "won" ? state.guesses.length : "X";
  const rowsText = state.results
    .map((row) => row.map((item) => ({ correct: "G", present: "Y", absent: "-" })[item]).join(""))
    .join("\n");
  return `Daily Word Puzzle ${state.date} ${score}/6\n${rowsText}`;
}

async function copyResult() {
  const text = buildResultText();
  try {
    await navigator.clipboard.writeText(text);
    setMessage("結果をコピーしました", "good");
  } catch {
    setMessage(text);
  }
}

function applySavedGame(saved) {
  state.guesses = saved.guesses || [];
  state.results = saved.results || [];
  state.status = saved.status || "playing";
  state.recorded = Boolean(saved.recorded);
  state.current = "";
  state.keyStatus = {};
  state.guesses.forEach((guess, index) => updateKeyStatus(guess, state.results[index] || []));
}

async function loadDailyPuzzle() {
  initBoard();
  initKeyboard();
  renderStats();

  try {
    const response = await fetch("api/daily", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    state.date = data.date;
    state.answer = String(data.word || "").toUpperCase();
    state.status = "playing";
    puzzleDate.textContent = state.date;
    todayButton.textContent = state.date;

    if (!/^[A-Z]{5}$/.test(state.answer)) {
      throw new Error("invalid daily word");
    }

    const saved = loadSavedGame(state.date);
    if (saved) {
      applySavedGame(saved);
      if (state.status === "won") setMessage("今日のお題はクリア済みです", "good");
      else if (state.status === "lost") setMessage(`今日のお題は終了済みです。答えは ${state.answer}`, "bad");
      else setMessage("今日のお題を再開しました");
    } else {
      setMessage("5文字の英単語を入力してください");
    }

    renderBoard();
    renderKeyboard();
    updateShareState();
  } catch (error) {
    state.status = "error";
    setMessage("お題を取得できませんでした。ローカルサーバー経由で開いてください。", "bad");
    console.error(error);
  }
}

function syncThemeButton() {
  themeToggle.textContent = document.documentElement.dataset.theme === "dark" ? "Light" : "Dark";
}

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem(storageKeys.theme, next);
  syncThemeButton();
});

shareButton.addEventListener("click", copyResult);

document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toUpperCase();
  if (/^[A-Z]$/.test(key) || key === "ENTER" || key === "BACKSPACE") {
    event.preventDefault();
    handleInput(key);
  }
});

syncThemeButton();
loadDailyPuzzle();

