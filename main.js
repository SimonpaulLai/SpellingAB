// === 狀態 ===
let selectedLevel = null;
let answer = "";
let currentGuess = [];
let activeBoxIndex = 0;
const triedLetters = new Set();
const completedLetters = new Set();
let letterTotals = {}; // 存單字的字母分布

// === 工具 ===
const $ = sel => document.querySelector(sel);
const infoLine = $("#info-line");
const settings = { haptics: true };
const buzz = ms => ('vibrate' in navigator && settings.haptics) ? navigator.vibrate(ms) : void 0;
const setInfo = msg => { if (infoLine) infoLine.textContent = msg; };

function buildLetterTotals(word) {
  const totals = {};
  for (const ch of word.toLowerCase()) {
    totals[ch] = (totals[ch] || 0) + 1;
  }
  return totals;
}

// === 家族外框狀態 ===
function getLetterStats() {
  const ans = answer.toLowerCase();
  const tot = {}, corr = {};
  for (const ch of ans) tot[ch] = (tot[ch] || 0) + 1;
  currentGuess.forEach((g, i) => {
    if (!g || g === '?') return;
    const gl = g.toLowerCase();
    if (gl === ans[i]) corr[gl] = (corr[gl] || 0) + 1;
  });
  return { tot, corr };
}

function updateFamilyBorders() {
  // 統計目前已經放對的字母數
  const correctSoFar = {};
  currentGuess.forEach((g, i) => {
    if (!g || g === '?') return;
    if (g.toLowerCase() === answer[i].toLowerCase()) {
      const c = g.toLowerCase();
      correctSoFar[c] = (correctSoFar[c] || 0) + 1;
    }
  });

  // 更新方框
  document.querySelectorAll(".guess-box").forEach((b, i) => {
    const ch = (currentGuess[i] || "").toLowerCase();
    b.classList.remove("wrong", "misplaced", "correct",
                       "family-incomplete", "family-complete");

    if (!ch || ch === '?') return;

    if (!letterTotals[ch]) {
      // ❌ 不在單字內 → 紅色無虛線
      b.classList.add("wrong");
      return;
    }

    if (ch === answer[i].toLowerCase()) {
      b.classList.add("correct");
    } else {
      b.classList.add("misplaced");
    }

    // === 虛線/實線判定 ===
    if (letterTotals[ch] > 1) { // 只有出現多次的字母才需要虛線判斷
      if (correctSoFar[ch] >= letterTotals[ch]) {
        b.classList.add("family-complete");
      } else {
        b.classList.add("family-incomplete");
      }
    }
  });

  // 更新鍵盤
  document.querySelectorAll(".letter-btn").forEach(btn => {
    const ch = (btn.textContent || "").toLowerCase();
    btn.className = "letter-btn"; // reset

    if (!triedLetters.has(ch)) return;

    if (!letterTotals[ch]) {
      // ❌ 不在單字內 → 紅色無虛線
      btn.classList.add("wrong");
      return;
    }

    if (correctSoFar[ch] >= letterTotals[ch]) {
      btn.classList.add("correct");
      if (letterTotals[ch] > 1) btn.classList.add("family-complete");
    } else if (correctSoFar[ch] > 0) {
      btn.classList.add("correct");
      if (letterTotals[ch] > 1) btn.classList.add("family-incomplete");
    } else {
      btn.classList.add("misplaced");
      if (letterTotals[ch] > 1) btn.classList.add("family-incomplete");
    }
  });
}

// === 鍵盤 ===
function generateAlphabetButtons() {
  const rows = [
    ['Q','W','E','R','T','Y','U','I','O','P'],
    ['A','S','D','F','G','H','J','K','L'],
    ['Z','X','C','V','B','N','M']
  ];
  const container = $("#letter-buttons");
  container.innerHTML = '';
  rows.forEach(row => {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'keyboard-row';
    row.forEach(letter => {
      const btn = document.createElement('button');
      btn.textContent = letter;
      btn.className = 'letter-btn';
      btn.id = `key-${letter}`;
      btn.type = 'button';
      btn.onclick = () => handleLetterClick(letter);
      rowDiv.appendChild(btn);
    });
    container.appendChild(rowDiv);
  });
}

// === 單字格 ===
function renderLetterBoxes(word, isGuessing = false) {
  const container = $("#word-box");
  container.innerHTML = "";
  word.split("").forEach((char, i) => {
    const box = document.createElement("div");
    box.className = "letter-box";
    box.textContent = isGuessing ? "?" : char;
    if (isGuessing) {
      box.classList.add("guess-box");
      box.dataset.index = i;
      box.onclick = () => setActiveBox(i);
    }
    container.appendChild(box);
  });
  currentGuess = new Array(word.length).fill("?");
  if (isGuessing) setActiveBox(0);
}

function setActiveBox(index) {
  const boxes = document.querySelectorAll(".guess-box");
  if (!boxes.length) return;
  activeBoxIndex = Math.max(0, Math.min(index, boxes.length - 1));
  boxes.forEach((b, i) => b.classList.toggle("active", i === activeBoxIndex));
}

function setBoxState(idx, state) {
  const box = document.querySelectorAll(".guess-box")[idx];
  if (!box) return;
  box.className = "letter-box guess-box";
  if (state) box.classList.add(state);
}

function resetKeyboardColors() {
  document.querySelectorAll('.letter-btn').forEach(btn => {
    btn.className = 'letter-btn';
  });
}

// === 單字載入 ===
async function loadFirstWord() {
  try {
    const data = await (await fetch("5kVoc.json")).json();
    renderLetterBoxes(data[0]?.Vocabulary || "???");
  } catch (err) { console.error("讀取 JSON 發生錯誤：", err); }
}

async function loadRandomWordByLevel() {
  resetKeyboardColors();
  triedLetters.clear();
  completedLetters.clear();
  if (!selectedLevel) return setInfo("PLEASE choose your level before begin.");
  try {
    const data = await (await fetch("5kVoc.json")).json();
    const lv = Number(selectedLevel);
    const words = data.filter(item => Number(item.Level) === lv);
    if (!words.length) return setInfo("🛈 No words found in this level.");
    const selected = words[Math.floor(Math.random() * words.length)];
    answer = selected.Vocabulary;
    letterTotals = buildLetterTotals(answer);
    renderLetterBoxes(answer, true);
    updateFamilyBorders();
    setInfo(`Hint ｜ PoS: ${selected.PoS} ／ ZH: ${selected.Translation}`);
  } catch (err) {
    console.error("讀取 JSON 發生錯誤：", err);
    setInfo("🛈 Error loading word data.");
  }
}

// === 字母輸入 ===
function handleLetterClick(letter) {
  const boxes = document.querySelectorAll(".guess-box");
  if (!boxes.length || activeBoxIndex < 0 || activeBoxIndex >= boxes.length) return;
  triedLetters.add(letter.toLowerCase());
  currentGuess[activeBoxIndex] = letter;
  boxes[activeBoxIndex].textContent = letter;
  const ans = answer.toLowerCase();
  const target = ans[activeBoxIndex];
  const cur = letter.toLowerCase();
  const keyBtn = $(`#key-${letter.toUpperCase()}`);
  if (!ans.includes(cur)) {
    setBoxState(activeBoxIndex, "wrong");
    if (keyBtn && !keyBtn.classList.contains('correct') && !keyBtn.classList.contains('misplaced')) keyBtn.classList.add('wrong');
  } else if (cur === target) {
    setBoxState(activeBoxIndex, "correct");
    if (keyBtn) keyBtn.classList.add('correct');
    if (activeBoxIndex < boxes.length - 1) setActiveBox(activeBoxIndex + 1);
  } else {
    setBoxState(activeBoxIndex, "misplaced");
    if (keyBtn && !keyBtn.classList.contains('correct')) keyBtn.classList.add('misplaced');
  }
  updateFamilyBorders();
  if (isSolved()) celebrateBoxes();
}

const isSolved = () => currentGuess.join("").toLowerCase() === answer.toLowerCase();

function celebrateBoxes() {
  document.querySelectorAll(".guess-box").forEach((b, i) => {
    b.classList.add("correct", "celebrate");
    let ripple = b.querySelector('.ripple');
    if (ripple) ripple.remove();
    ripple = document.createElement('div');
    ripple.className = 'ripple';
    ripple.style.animationDelay = (0.08 * i) + 's';
    b.appendChild(ripple);
    ripple.addEventListener("animationend", () => ripple.remove());
    b.addEventListener("animationend", () => b.classList.remove("celebrate"), { once: true });
  });
  buzz(20);
  setInfo("Challenge complete ✔  Press begin to try again!");
  updateFamilyBorders();
}

const levelLine = $("#level-line");

const setLevelLine = msg => { 
  if (levelLine) levelLine.textContent = msg; 
};

// === 實體鍵盤 ===
document.addEventListener('keydown', e => {
  const boxes = document.querySelectorAll(".guess-box");
  if (!boxes.length) return;
  const key = e.key;
  if (/^[a-z]$/i.test(key)) {
    handleLetterClick(key.toUpperCase());
    buzz(4);
    e.preventDefault();
    return;
  }
  if (key === 'Backspace' || key === 'Delete') {
    currentGuess[activeBoxIndex] = "?";
    boxes[activeBoxIndex].textContent = "?";
    setBoxState(activeBoxIndex, null);
    if (key === 'Backspace' && activeBoxIndex > 0) setActiveBox(activeBoxIndex - 1);
    updateFamilyBorders();
    e.preventDefault();
    return;
  }
  if (key === 'ArrowLeft')  { setActiveBox(activeBoxIndex - 1); e.preventDefault(); return; }
  if (key === 'ArrowRight') { setActiveBox(activeBoxIndex + 1); e.preventDefault(); return; }
  if ((key === 'Enter' || key === ' ') && isSolved()) {
    loadRandomWordByLevel();
    e.preventDefault();
  }
});

// === Level 選擇 ===
document.querySelectorAll(".level-btn").forEach(btn => {
  btn.onclick = () => {
    selectedLevel = btn.dataset.level;
    document.querySelectorAll(".level-btn").forEach(b => {
      b.classList.remove("active-level");
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add("active-level");
    btn.setAttribute('aria-pressed', 'true');
    buzz(8);
    setInfo(`Level ${selectedLevel} selected. Press Begin!`);
  };
});

// === Begin ===
$("#start-btn").onclick = loadRandomWordByLevel;

// === 初始化 ===
generateAlphabetButtons();           // 產生鍵盤
renderLetterBoxes("???");            // 顯示預設的問號方格
setInfo("Hint: Select a level and begin!"); // 顯示提示文字
