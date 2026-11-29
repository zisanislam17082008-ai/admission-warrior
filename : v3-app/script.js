"use strict";

const STORAGE_KEY = "admissionWarriorV3";
const HISTORY_KEY = "admissionWarriorV3History";

let questions = loadData(STORAGE_KEY, []);
let history = loadData(HISTORY_KEY, []);
let testQuestions = [];
let answers = {};
let currentQuestion = 0;
let timeLeft = 0;
let timerInterval = null;

const $ = (id) => document.getElementById(id);

function loadData(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  updateStats();
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function updateStats() {
  $("totalQuestions").textContent = questions.length;
  $("totalTests").textContent = history.length;

  const best = history.length
    ? Math.max(...history.map(item => item.score))
    : 0;

  $("bestScore").textContent = best + "%";
}

function updateMCQVisibility() {
  $("mcqFields").hidden = $("questionType").value !== "MCQ";
}

$("questionType").addEventListener("change", updateMCQVisibility);

$("questionForm").addEventListener("submit", event => {
  event.preventDefault();

  const type = $("questionType").value;

  const item = {
    id: Date.now().toString() + Math.random().toString(16).slice(2),
    target: $("target").value,
    subject: $("subject").value,
    type,
    difficulty: $("difficulty").value,
    chapter: $("chapter").value.trim(),
    question: $("questionText").value.trim(),
    options: type === "MCQ" ? {
      A: $("optionA").value.trim(),
      B: $("optionB").value.trim(),
      C: $("optionC").value.trim(),
      D: $("optionD").value.trim()
    } : {},
    answer: type === "MCQ" ? $("correctAnswer").value : "",
    explanation: $("explanation").value.trim(),
    createdAt: new Date().toISOString()
  };

  if (!item.question || !item.chapter) {
    showToast("প্রশ্ন ও অধ্যায়ের নাম লিখো।");
    return;
  }

  if (type === "MCQ" && Object.values(item.options).some(value => !value)) {
    showToast("MCQ-এর চারটি অপশন পূরণ করো।");
    return;
  }

  questions.unshift(item);
  saveData();
  renderQuestions();

  $("questionForm").reset();
  updateMCQVisibility();

  showToast("প্রশ্ন সফলভাবে সংরক্ষণ হয়েছে!");
  $("bank").scrollIntoView({ behavior: "smooth" });
});

function renderQuestions() {
  const search = $("searchInput").value.trim().toLowerCase();
  const subject = $("filterSubject").value;
  const type = $("filterType").value;

  const filtered = questions.filter(item => {
    const matchesSearch =
      item.question.toLowerCase().includes(search) ||
      item.chapter.toLowerCase().includes(search);

    return matchesSearch &&
      (!subject || item.subject === subject) &&
      (!type || item.type === type);
  });

  const container = $("questionList");

  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div style="font-size:35px">📚</div>
        <h3>কোনো প্রশ্ন পাওয়া যায়নি</h3>
        <p>নতুন প্রশ্ন তৈরি করো অথবা Search পরিবর্তন করো।</p>
      </div>`;
    return;
  }

  container.innerHTML = filtered.map(item => {
    const options = item.type === "MCQ"
      ? `<div class="options-list">
          ${["A", "B", "C", "D"].map(letter =>
            `<div class="option-line">${letter}. ${escapeHTML(item.options[letter])}</div>`
          ).join("")}
        </div>
        <p><b>সঠিক উত্তর:</b> ${escapeHTML(item.answer)}</p>`
      : "";

    return `
      <article class="question-card">
        <div class="question-meta">
          <span class="tag">${escapeHTML(item.subject)}</span>
          <span class="tag">${escapeHTML(item.type)}</span>
          <span>${escapeHTML(item.target)}</span>
          <span>${escapeHTML(item.difficulty)}</span>
          <span>Chapter: ${escapeHTML(item.chapter)}</span>
        </div>
        <h3>${escapeHTML(item.question)}</h3>
        ${options}
        ${item.explanation
          ? `<p><b>ব্যাখ্যা:</b> ${escapeHTML(item.explanation)}</p>`
          : ""}
        <div class="card-actions">
          <button onclick="showAnswer('${item.id}')">উত্তর দেখো</button>
          <button class="delete-btn" onclick="deleteQuestion('${item.id}')">মুছে ফেলো</button>
        </div>
      </article>`;
  }).join("");
}

window.showAnswer = function(id) {
  const item = questions.find(q => q.id === id);
  if (!item) return;

  if (item.type === "MCQ") {
    showToast("সঠিক উত্তর: " + item.answer);
  } else {
    showToast(item.explanation || "এই প্রশ্নের উত্তর/ব্যাখ্যা যোগ করা হয়নি।");
  }
};

window.deleteQuestion = function(id) {
  if (!confirm("এই প্রশ্নটি মুছে ফেলতে চাও?")) return;

  questions = questions.filter(q => q.id !== id);
  saveData();
  renderQuestions();
  showToast("প্রশ্ন মুছে ফেলা হয়েছে।");
};

$("searchInput").addEventListener("input", renderQuestions);
$("filterSubject").addEventListener("change", renderQuestions);
$("filterType").addEventListener("change", renderQuestions);

function renderHistory() {
  const container = $("testHistory");

  if (!history.length) {
    container.innerHTML = '<p class="muted">এখনো কোনো পরীক্ষা দেওয়া হয়নি।</p>';
    return;
  }

  container.innerHTML = history.slice(0, 10).map(item => `
    <div class="history-item">
      <span>${escapeHTML(item.date)}</span>
      <b>${item.score}% (${item.correct}/${item.total})</b>
    </div>
  `).join("");
}

function startTest() {
  const available = questions.filter(q => q.type === "MCQ");

  if (!available.length) {
    showToast("প্রথমে প্রশ্নব্যাংকে MCQ যোগ করো।");
    return;
  }

  const requested = Number($("testCount").value);
  const count = Math.min(requested, available.length);

  testQuestions = [...available]
    .sort(() => Math.random() - 0.5)
    .slice(0, count);

  answers = {};
  currentQuestion = 0;
  timeLeft = Number($("testDuration").value) * 60;

  $("testSetup").hidden = true;
  $("testResult").hidden = true;
  $("testArea").hidden = false;

  renderTestQuestion();
  updateTimer();

  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft--;
    updateTimer();

    if (timeLeft <= 0) {
      finishTest();
    }
  }, 1000);
}

function updateTimer() {
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  $("timer").textContent =
    String(minutes).padStart(2, "0") + ":" +
    String(seconds).padStart(2, "0");
}

function renderTestQuestion() {
  const item = testQuestions[currentQuestion];

  $("questionProgress").textContent =
    `প্রশ্ন ${currentQuestion + 1} / ${testQuestions.length}`;

  $("progressBar").style.width =
    `${((currentQuestion + 1) / testQuestions.length) * 100}%`;

  $("testQuestion").innerHTML = `
    <h3>${currentQuestion + 1}. ${escapeHTML(item.question)}</h3>
    <div>
      ${["A", "B", "C", "D"].map(letter => `
        <label class="answer-option">
          <input type="radio" name="testAnswer" value="${letter}"
            ${answers[item.id] === letter ? "checked" : ""}>
          <span><b>${letter}.</b> ${escapeHTML(item.options[letter])}</span>
        </label>
      `).join("")}
    </div>`;

  document.querySelectorAll('input[name="testAnswer"]').forEach(input => {
    input.addEventListener("change", () => {
      answers[item.id] = input.value;
    });
  });

  $("prevQuestion").disabled = currentQuestion === 0;
  $("nextQuestion").disabled = currentQuestion === testQuestions.length - 1;
}

function finishTest() {
  if ($("testArea").hidden) return;

  clearInterval(timerInterval);

  const correct = testQuestions.filter(item =>
    answers[item.id] === item.answer
  ).length;

  const total = testQuestions.length;
  const score = Math.round((correct / total) * 100);

  const result = {
    score,
    correct,
    total,
    date: new Date().toLocaleString("bn-BD")
  };

  history.unshift(result);
  saveData();

  $("testArea").hidden = true;
  $("testResult").hidden = false;
  $("testResult").innerHTML = `
    <div class="empty-state">
      <div style="font-size:45px">🏆</div>
      <h2>পরীক্ষা সম্পন্ন!</h2>
      <h1 style="font-size:48px">${score}%</h1>
      <p>সঠিক উত্তর: ${correct} / ${total}</p>
      <p class="muted">ভুল ও উত্তর না দেওয়া প্রশ্নসহ বাকি প্রশ্নগুলো আবার অনুশীলন করো।</p>
      <button class="primary-btn" onclick="resetTest()">আবার পরীক্ষা দাও</button>
    </div>`;

  renderHistory();
  updateStats();
}

window.resetTest = function() {
  $("testResult").hidden = true;
  $("testSetup").hidden = false;
};

$("startTest").addEventListener("click", startTest);

$("prevQuestion").addEventListener("click", () => {
  if (currentQuestion > 0) {
    currentQuestion--;
    renderTestQuestion();
  }
});

$("nextQuestion").addEventListener("click", () => {
  if (currentQuestion < testQuestions.length - 1) {
    currentQuestion++;
    renderTestQuestion();
  }
});

$("submitTest").addEventListener("click", () => {
  if (confirm("তুমি কি পরীক্ষা শেষ করতে চাও?")) {
    finishTest();
  }
});

$("exportData").addEventListener("click", () => {
  const backup = {
    version: 3,
    questions,
    history,
    exportedAt: new Date().toISOString()
  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "admission-warrior-v3-backup.json";
  link.click();

  URL.revokeObjectURL(url);
  showToast("Backup তৈরি হয়েছে!");
});

$("importData").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const backup = JSON.parse(await file.text());

    if (!Array.isArray(backup.questions)) {
      throw new Error("Invalid backup");
    }

    if (!confirm("Import করলে বর্তমান প্রশ্ন ও ইতিহাস Replace হবে। চালিয়ে যাবে?")) {
      event.target.value = "";
      return;
    }

    questions = backup.questions;
    history = Array.isArray(backup.history) ? backup.history : [];

    saveData();
    renderQuestions();
    renderHistory();

    showToast("Backup সফলভাবে Import হয়েছে!");
  } catch {
    showToast("Backup ফাইলটি সঠিক নয়।");
  }

  event.target.value = "";
});

$("printQuestions").addEventListener("click", () => {
  if (!questions.length) {
    showToast("প্রিন্ট করার মতো কোনো প্রশ্ন নেই।");
    return;
  }

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    showToast("Print window খুলতে Browser permission প্রয়োজন।");
    return;
  }

  const content = questions.map((item, index) => `
    <article>
      <p><b>${index + 1}. ${escapeHTML(item.question)}</b></p>
      ${item.type === "MCQ" ? `
        <p>A. ${escapeHTML(item.options.A)}</p>
        <p>B. ${escapeHTML(item.options.B)}</p>
        <p>C. ${escapeHTML(item.options.C)}</p>
        <p>D. ${escapeHTML(item.options.D)}</p>
      ` : ""}
      <p>বিষয়: ${escapeHTML(item.subject)} | অধ্যায়: ${escapeHTML(item.chapter)}</p>
    </article>
    <hr>
  `).join("");

  printWindow.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>Admission Warrior Question Paper</title>
      <style>
        body { font-family: sans-serif; padding: 25px; line-height: 1.8; }
        article { break-inside: avoid; }
        h1 { text-align: center; }
      </style>
    </head>
    <body>
      <h1>Admission Warrior - Question Paper</h1>
      ${content}
      <script>window.onload = () => window.print();<\/script>
    </body>
    </html>
  `);

  printWindow.document.close();
});

$("menuBtn").addEventListener("click", () => {
  $("navigation").classList.toggle("open");
});

document.querySelectorAll("#navigation a").forEach(link => {
  link.addEventListener("click", () => {
    $("navigation").classList.remove("open");
  });
});

updateMCQVisibility();
updateStats();
renderQuestions();
renderHistory();
