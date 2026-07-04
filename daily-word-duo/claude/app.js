(function () {
  "use strict";

  var ROWS = 6;
  var COLS = 5;
  var STATS_KEY = "wp_stats_v1";
  var STATE_PREFIX = "wp_state_"; // per-date game state

  // ---- Minimal local fallback (used only if api/daily is unreachable) ----
  // Same algorithm as the backend so UI still works when served statically.
  var FALLBACK_ANSWERS = [
    "APPLE", "BEACH", "BRAIN", "BREAD", "CHAIR", "CLOUD", "CRANE", "DREAM", "EAGLE", "EARTH",
    "FIELD", "FLAME", "FRUIT", "GHOST", "GRAPE", "HEART", "HOUSE", "LIGHT", "MAGIC", "MUSIC",
    "OCEAN", "PAINT", "PIANO", "PLANT", "POWER", "QUEEN", "RIVER", "ROBOT", "SMILE", "SNAKE",
    "SOUND", "SPACE", "STONE", "STORM", "TABLE", "TIGER", "TOWER", "TRAIN", "WATER", "WORLD"
  ];

  function fnv1a(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function todayKeyUTC() {
    var d = new Date();
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function fallbackDaily() {
    var key = todayKeyUTC();
    var idx = fnv1a(key) % FALLBACK_ANSWERS.length;
    return { date: key, word: FALLBACK_ANSWERS[idx] };
  }

  // ---- DOM refs ----
  var boardEl = document.getElementById("board");
  var keyboardEl = document.getElementById("keyboard");
  var messageEl = document.getElementById("message");
  var statsBtn = document.getElementById("statsBtn");
  var statsModal = document.getElementById("statsModal");
  var statsClose = document.getElementById("statsClose");

  // ---- Game state ----
  var ANSWER = "";
  var DATE = "";
  var grid = [];           // grid[r][c] = letter
  var curRow = 0;
  var curCol = 0;
  var gameOver = false;
  var won = false;
  var keyState = {};       // letter -> best status ("correct" | "present" | "absent")

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------
  function loadStats() {
    try {
      var raw = localStorage.getItem(STATS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { played: 0, wins: 0, streak: 0, maxStreak: 0, lastWinDate: null, dist: [0, 0, 0, 0, 0, 0] };
  }

  function saveStats(s) {
    try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) {}
  }

  function stateKey() { return STATE_PREFIX + DATE; }

  function loadDayState() {
    try {
      var raw = localStorage.getItem(stateKey());
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  }

  function saveDayState() {
    try {
      localStorage.setItem(stateKey(), JSON.stringify({
        guesses: gridGuesses(),
        gameOver: gameOver,
        won: won
      }));
    } catch (e) {}
  }

  function gridGuesses() {
    var out = [];
    for (var r = 0; r < curRow; r++) {
      out.push(grid[r].join(""));
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function buildBoard() {
    boardEl.innerHTML = "";
    grid = [];
    for (var r = 0; r < ROWS; r++) {
      var rowEl = document.createElement("div");
      rowEl.className = "board-row";
      rowEl.dataset.row = String(r);
      var rowLetters = [];
      for (var c = 0; c < COLS; c++) {
        var tile = document.createElement("div");
        tile.className = "tile";
        tile.dataset.row = String(r);
        tile.dataset.col = String(c);
        rowEl.appendChild(tile);
        rowLetters.push("");
      }
      boardEl.appendChild(rowEl);
      grid.push(rowLetters);
    }
  }

  var KB_ROWS = [
    "QWERTYUIOP".split(""),
    "ASDFGHJKL".split(""),
    ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "DEL"]
  ];

  function buildKeyboard() {
    keyboardEl.innerHTML = "";
    KB_ROWS.forEach(function (row) {
      var rowEl = document.createElement("div");
      rowEl.className = "kb-row";
      row.forEach(function (k) {
        var btn = document.createElement("button");
        btn.className = "key";
        btn.type = "button";
        btn.textContent = k === "DEL" ? "⌫" : k;
        btn.dataset.key = k;
        if (k === "ENTER" || k === "DEL") btn.classList.add("wide");
        btn.addEventListener("click", function () { handleKey(k); });
        rowEl.appendChild(btn);
      });
      keyboardEl.appendChild(rowEl);
    });
  }

  function tileAt(r, c) {
    return boardEl.querySelector('.tile[data-row="' + r + '"][data-col="' + c + '"]');
  }

  function rowEl(r) {
    return boardEl.querySelector('.board-row[data-row="' + r + '"]');
  }

  function setTile(r, c, letter) {
    var t = tileAt(r, c);
    t.textContent = letter;
    if (letter) t.classList.add("filled");
    else t.classList.remove("filled");
  }

  function showToast(text) {
    messageEl.innerHTML = "";
    if (!text) return;
    var t = document.createElement("div");
    t.className = "toast";
    t.textContent = text;
    messageEl.appendChild(t);
  }

  // ---------------------------------------------------------------------------
  // Scoring (Wordle two-pass: correct first, then present with letter accounting)
  // ---------------------------------------------------------------------------
  function scoreGuess(guess, answer) {
    var result = new Array(COLS).fill("absent");
    var counts = {};
    var i, ch;
    for (i = 0; i < COLS; i++) {
      ch = answer[i];
      counts[ch] = (counts[ch] || 0) + 1;
    }
    // Pass 1: greens
    for (i = 0; i < COLS; i++) {
      if (guess[i] === answer[i]) {
        result[i] = "correct";
        counts[guess[i]]--;
      }
    }
    // Pass 2: yellows
    for (i = 0; i < COLS; i++) {
      if (result[i] === "correct") continue;
      ch = guess[i];
      if (counts[ch] > 0) {
        result[i] = "present";
        counts[ch]--;
      }
    }
    return result;
  }

  function rankStatus(s) {
    return s === "correct" ? 3 : s === "present" ? 2 : s === "absent" ? 1 : 0;
  }

  function updateKeyState(guess, statuses) {
    for (var i = 0; i < COLS; i++) {
      var ch = guess[i];
      if (rankStatus(statuses[i]) > rankStatus(keyState[ch] || "")) {
        keyState[ch] = statuses[i];
      }
    }
    paintKeyboard();
  }

  function paintKeyboard() {
    var keys = keyboardEl.querySelectorAll(".key");
    keys.forEach(function (btn) {
      var k = btn.dataset.key;
      btn.classList.remove("correct", "present", "absent");
      if (keyState[k]) btn.classList.add(keyState[k]);
    });
  }

  // ---------------------------------------------------------------------------
  // Input handling
  // ---------------------------------------------------------------------------
  function handleKey(k) {
    if (gameOver) return;
    if (k === "ENTER") return submitRow();
    if (k === "DEL") return deleteLetter();
    if (/^[A-Z]$/.test(k)) return typeLetter(k);
  }

  function typeLetter(letter) {
    if (curCol >= COLS) return;
    grid[curRow][curCol] = letter;
    setTile(curRow, curCol, letter);
    curCol++;
  }

  function deleteLetter() {
    if (curCol <= 0) return;
    curCol--;
    grid[curRow][curCol] = "";
    setTile(curRow, curCol, "");
  }

  function shakeRow() {
    var re = rowEl(curRow);
    re.classList.add("shake");
    setTimeout(function () { re.classList.remove("shake"); }, 500);
  }

  function isValidWord(word) {
    // Allow-list lives in words.js as window.VALID_WORDS (a Set of lowercase words).
    // If it failed to load for any reason, fall back to accepting any 5-letter word
    // so the game stays playable rather than blocking every guess.
    if (!(window.VALID_WORDS instanceof Set)) return true;
    return window.VALID_WORDS.has(word.toLowerCase());
  }

  function submitRow() {
    if (curCol < COLS) {
      showToast("文字が足りません");
      shakeRow();
      setTimeout(function () { showToast(""); }, 900);
      return;
    }
    var guess = grid[curRow].join("");
    if (!isValidWord(guess)) {
      // Invalid word: do NOT consume a turn, keep the typed letters, just feedback.
      showToast("単語リストにありません");
      shakeRow();
      setTimeout(function () { showToast(""); }, 900);
      return;
    }
    var statuses = scoreGuess(guess, ANSWER);
    revealRow(curRow, statuses, guess);
  }

  function revealRow(r, statuses, guess) {
    var delay = 220;
    for (var c = 0; c < COLS; c++) {
      (function (col) {
        setTimeout(function () {
          var t = tileAt(r, col);
          t.classList.add("reveal");
          setTimeout(function () {
            t.classList.add(statuses[col]);
          }, 250);
        }, col * delay);
      })(c);
    }
    // After the whole row finishes flipping
    setTimeout(function () {
      updateKeyState(guess, statuses);
      finishRow(guess);
    }, COLS * delay + 260);
  }

  function finishRow(guess) {
    var solved = (guess === ANSWER);
    curRow++;
    curCol = 0;

    if (solved) {
      won = true;
      gameOver = true;
      recordResult(true, curRow); // curRow = number of guesses used
      saveDayState();
      var praise = ["天才!", "見事!", "すばらしい", "やったね", "おしい!", "セーフ!"];
      showToast(praise[Math.min(curRow - 1, 5)]);
      setTimeout(openStats, 1400);
      return;
    }

    if (curRow >= ROWS) {
      gameOver = true;
      won = false;
      recordResult(false, 0);
      saveDayState();
      showToast(ANSWER);
      setTimeout(openStats, 1600);
      return;
    }

    saveDayState();
  }

  // ---------------------------------------------------------------------------
  // Stats
  // ---------------------------------------------------------------------------
  function recordResult(didWin, guessCount) {
    var s = loadStats();
    // Guard: only count this day's result once.
    if (s.lastResultDate === DATE) return;
    s.lastResultDate = DATE;
    s.played++;
    if (didWin) {
      s.wins++;
      // streak continues only if previous win was yesterday-or-this is first
      s.streak = (s.streak || 0) + 1;
      if (s.streak > (s.maxStreak || 0)) s.maxStreak = s.streak;
      if (guessCount >= 1 && guessCount <= 6) {
        s.dist[guessCount - 1] = (s.dist[guessCount - 1] || 0) + 1;
      }
      s.lastWinDate = DATE;
    } else {
      s.streak = 0;
    }
    saveStats(s);
  }

  function renderStats() {
    var s = loadStats();
    document.getElementById("statPlayed").textContent = s.played;
    var pct = s.played ? Math.round((s.wins / s.played) * 100) : 0;
    document.getElementById("statWinPct").textContent = pct;
    document.getElementById("statStreak").textContent = s.streak || 0;
    document.getElementById("statMaxStreak").textContent = s.maxStreak || 0;

    var summary = document.getElementById("statsSummary");
    if (gameOver) {
      summary.textContent = won
        ? "今日の正解: " + ANSWER + " (" + curRow + "/6)"
        : "今日の正解: " + ANSWER;
    } else {
      summary.textContent = "";
    }
  }

  function openStats() {
    renderStats();
    statsModal.hidden = false;
  }
  function closeStats() { statsModal.hidden = true; }

  // ---------------------------------------------------------------------------
  // Restore a game already played/started today
  // ---------------------------------------------------------------------------
  function restoreDay() {
    var st = loadDayState();
    if (!st || !st.guesses) return;
    st.guesses.forEach(function (guess) {
      if (!guess || guess.length !== COLS) return;
      for (var c = 0; c < COLS; c++) {
        grid[curRow][c] = guess[c];
        var t = tileAt(curRow, c);
        t.textContent = guess[c];
        t.classList.add("filled");
      }
      var statuses = scoreGuess(guess, ANSWER);
      for (var c2 = 0; c2 < COLS; c2++) {
        tileAt(curRow, c2).classList.add(statuses[c2]);
      }
      updateKeyState(guess, statuses);
      curRow++;
    });
    curCol = 0;
    if (st.gameOver) {
      gameOver = true;
      won = !!st.won;
    }
  }

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------
  function bindGlobalInput() {
    document.addEventListener("keydown", function (e) {
      if (!statsModal.hidden) return;
      var key = e.key;
      if (key === "Enter") { handleKey("ENTER"); e.preventDefault(); return; }
      if (key === "Backspace") { handleKey("DEL"); e.preventDefault(); return; }
      var up = key.toUpperCase();
      if (/^[A-Z]$/.test(up) && key.length === 1) { handleKey(up); }
    });

    statsBtn.addEventListener("click", openStats);
    statsClose.addEventListener("click", closeStats);
    statsModal.addEventListener("click", function (e) {
      if (e.target === statsModal) closeStats();
    });
  }

  function fetchDaily() {
    // Relative path so it works under any sub-path deployment.
    return fetch("api/daily", { headers: { "accept": "application/json" } })
      .then(function (res) {
        if (!res.ok) throw new Error("bad status " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || typeof data.word !== "string" || data.word.length !== COLS) {
          throw new Error("bad payload");
        }
        return { date: data.date || todayKeyUTC(), word: data.word.toUpperCase() };
      })
      .catch(function () {
        // Static-hosting / offline fallback.
        return fallbackDaily();
      });
  }

  function init() {
    buildBoard();
    buildKeyboard();
    bindGlobalInput();
    fetchDaily().then(function (daily) {
      DATE = daily.date;
      ANSWER = daily.word;
      restoreDay();
      if (gameOver) {
        // Show stats shortly after restoring a finished day.
        setTimeout(openStats, 400);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
