// ===== データ =====
const members = JSON.parse(localStorage.getItem("members") || "[]");
const expenses = JSON.parse(localStorage.getItem("expenses") || "[]");
const plans = JSON.parse(localStorage.getItem("plans") || "[]");
const settings = JSON.parse(localStorage.getItem("settings") || "null") || {
  title: "USJメモ",
  mode: "themepark",
};

function save() {
  localStorage.setItem("members", JSON.stringify(members));
  localStorage.setItem("expenses", JSON.stringify(expenses));
  localStorage.setItem("plans", JSON.stringify(plans));
  localStorage.setItem("settings", JSON.stringify(settings));
}

// ===== モード =====
// ここを書き換えると、予定の種類やジャンルを自由に変えられる。
// モードを足したいときは、同じ形でもう1つ書き足す。
const MODES = {
  themepark: {
    label: "テーマパーク",
    icon: "🎢",
    tagline: "みんなで楽しく、あとで割り勘",
    genres: [
      { id: "food", label: "🍔 食べ物", color: "#ffd98a" },
      { id: "drink", label: "🥤 飲み物", color: "#b9d8f0" },
      { id: "souvenir", label: "🎁 お土産", color: "#f9b4b4" },
      { id: "ticket", label: "🎟️ チケット", color: "#d9c6ec" },
      { id: "transport", label: "🚃 交通", color: "#a9d6c8" },
      { id: "other", label: "✨ その他", color: "#eadfd2" },
    ],
    kinds: [
      { id: "ride", label: "🎢 アトラクション" },
      { id: "show", label: "🎭 ショー" },
      { id: "meal", label: "🍴 ごはん" },
      { id: "other", label: "✨ その他" },
    ],
  },
  trip: {
    label: "旅行",
    icon: "✈️",
    tagline: "旅の予定と、あとで割り勘",
    genres: [
      { id: "meal", label: "🍽️ 食事", color: "#ffd98a" },
      { id: "cafe", label: "☕ カフェ", color: "#b9d8f0" },
      { id: "stay", label: "🏨 宿泊", color: "#d9c6ec" },
      { id: "transport", label: "🚃 交通", color: "#a9d6c8" },
      { id: "sight", label: "📸 観光・入場料", color: "#ffc9a0" },
      { id: "souvenir", label: "🎁 お土産", color: "#f9b4b4" },
      { id: "other", label: "✨ その他", color: "#eadfd2" },
    ],
    kinds: [
      { id: "move", label: "🚃 移動" },
      { id: "sight", label: "📸 観光" },
      { id: "meal", label: "🍴 ごはん" },
      { id: "stay", label: "🏨 宿泊" },
      { id: "other", label: "✨ その他" },
    ],
  },
};

// いまのモードを返す
function currentMode() {
  return MODES[settings.mode] || MODES.themepark;
}

// 全モードの項目を1つにまとめる（モードを切り替えても、昔のデータが正しく表示されるように）
function allItems(key) {
  const out = [];
  for (const name in MODES) {
    for (const item of MODES[name][key]) {
      out.push(item);
    }
  }
  return out;
}
const ALL_GENRES = allItems("genres");
const ALL_KINDS = allItems("kinds");

function genreLabel(id) {
  const found = ALL_GENRES.find(function (g) { return g.id === id; });
  return found ? found.label : "✨ その他";
}

function genreColor(id) {
  const found = ALL_GENRES.find(function (g) { return g.id === id; });
  return found ? found.color : "#eadfd2";
}

function kindLabel(id) {
  const found = ALL_KINDS.find(function (k) { return k.id === id; });
  return found ? found.label : "✨ その他";
}

// "🍔 食べ物" から "🍔" だけを取り出す
function emojiOf(label) {
  return label.split(" ")[0];
}

let selectedGenre = currentMode().genres[0].id;

// ===== HTMLの部品 =====
const appLogo = document.getElementById("appLogo");
const appTitle = document.getElementById("appTitle");
const appTagline = document.getElementById("appTagline");

const memberNameInput = document.getElementById("memberName");
const addMemberBtn = document.getElementById("addMemberBtn");
const memberList = document.getElementById("memberList");
const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");
const genresDiv = document.getElementById("genres");
const payerSelect = document.getElementById("payer");
const targetsDiv = document.getElementById("targets");
const addBtn = document.getElementById("addBtn");
const list = document.getElementById("list");
const calcBtn = document.getElementById("calcBtn");
const result = document.getElementById("result");

const planTimeInput = document.getElementById("planTime");
const planTitleInput = document.getElementById("planTitle");
const planMemoInput = document.getElementById("planMemo");
const planKindSelect = document.getElementById("planKind");
const addPlanBtn = document.getElementById("addPlanBtn");
const planList = document.getElementById("planList");
const planSheet = document.getElementById("planSheet");
const openPlanBtn = document.getElementById("openPlanBtn");
const closePlanBtn = document.getElementById("closePlanBtn");

const views = document.querySelectorAll(".view");
const nowTimeEl = document.getElementById("nowTime");
const nextPlanEl = document.getElementById("nextPlan");

const settingTitleInput = document.getElementById("settingTitle");
const settingModeSelect = document.getElementById("settingMode");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");

// ===== ヘッダー・設定 =====
function renderHeader() {
  const mode = currentMode();
  appLogo.textContent = mode.icon;
  appTitle.textContent = settings.title;
  appTagline.textContent = mode.tagline;
  document.title = settings.title;
}

function renderSettings() {
  settingTitleInput.value = settings.title;
  settingModeSelect.innerHTML = "";
  for (const key in MODES) {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = MODES[key].icon + " " + MODES[key].label;
    settingModeSelect.appendChild(option);
  }
  settingModeSelect.value = settings.mode;
}

saveSettingsBtn.addEventListener("click", function () {
  const title = settingTitleInput.value.trim();
  settings.title = title === "" ? "おでかけメモ" : title;
  settings.mode = settingModeSelect.value;
  save();
  renderAll();
  alert("保存しました");
  showView("home");
});

// ===== ジャンルのボタン =====
function renderGenres() {
  const genres = currentMode().genres;
  // 選んでいたジャンルが今のモードになければ、先頭に戻す
  const exists = genres.some(function (g) { return g.id === selectedGenre; });
  if (!exists) selectedGenre = genres[0].id;

  genresDiv.innerHTML = "";
  for (const g of genres) {
    const btn = document.createElement("button");
    btn.textContent = g.label;
    btn.className = "pill";
    btn.style.background = g.color;
    if (g.id === selectedGenre) {
      btn.classList.add("selected");
    }
    btn.addEventListener("click", function () {
      selectedGenre = g.id;
      renderGenres();
    });
    genresDiv.appendChild(btn);
  }
}

// ===== 予定の種類（プルダウン） =====
function renderPlanKinds() {
  planKindSelect.innerHTML = "";
  for (const k of currentMode().kinds) {
    const option = document.createElement("option");
    option.value = k.id;
    option.textContent = k.label;
    planKindSelect.appendChild(option);
  }
}

// ===== メンバー関連の描画 =====
function renderMembers() {
  memberList.innerHTML = "";
  members.forEach(function (name, index) {
    const li = document.createElement("li");
    li.textContent = name + " ";

    const delBtn = document.createElement("button");
    delBtn.textContent = "削除";
    delBtn.addEventListener("click", function () {
      deleteMember(index);
    });
    li.appendChild(delBtn);
    memberList.appendChild(li);
  });

  payerSelect.innerHTML = "";
  for (const name of members) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    payerSelect.appendChild(option);
  }

  targetsDiv.innerHTML = "";
  for (const name of members) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = name;
    checkbox.checked = true;
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(name + " "));
    targetsDiv.appendChild(label);
  }
}

// ===== 支出一覧の描画 =====
function renderExpenses() {
  list.innerHTML = "";
  expenses.forEach(function (e, index) {
    const li = document.createElement("li");
    li.className = "expense";

    const icon = document.createElement("div");
    icon.className = "icon";
    icon.style.background = genreColor(e.genre);
    icon.textContent = emojiOf(genreLabel(e.genre));

    const body = document.createElement("div");
    body.className = "expense-body";
    const title = document.createElement("div");
    title.className = "expense-title";
    title.textContent = e.title;
    const sub = document.createElement("div");
    sub.className = "expense-sub";
    sub.textContent = e.payer + "が払った・対象：" + e.targets.join("、");
    body.appendChild(title);
    body.appendChild(sub);

    const amount = document.createElement("div");
    amount.className = "expense-amount";
    amount.textContent = e.amount + "円";

    const delBtn = document.createElement("button");
    delBtn.textContent = "削除";
    delBtn.addEventListener("click", function () {
      deleteExpense(index);
    });

    li.appendChild(icon);
    li.appendChild(body);
    li.appendChild(amount);
    li.appendChild(delBtn);
    list.appendChild(li);
  });
}

// ===== 削除 =====
function deleteExpense(index) {
  if (!confirm("この支出を削除しますか？")) return;
  expenses.splice(index, 1);
  save();
  renderExpenses();
}

function deleteMember(index) {
  const name = members[index];
  const used = expenses.some(function (e) {
    return e.payer === name || e.targets.includes(name);
  });
  if (used) {
    alert(name + "さんが関わる支出が残っています。先にその支出を削除してください。");
    return;
  }
  if (!confirm(name + "さんを削除しますか？")) return;
  members.splice(index, 1);
  save();
  renderMembers();
}

// ===== メンバー追加 =====
addMemberBtn.addEventListener("click", function () {
  const name = memberNameInput.value.trim();
  if (name === "") return;
  if (members.includes(name)) {
    alert("同じ名前がすでにいます");
    return;
  }
  members.push(name);
  save();
  memberNameInput.value = "";
  renderMembers();
});

// ===== 支出追加 =====
addBtn.addEventListener("click", function () {
  const checked = targetsDiv.querySelectorAll("input:checked");
  const targets = Array.from(checked).map(function (c) {
    return c.value;
  });

  const title = titleInput.value;
  const amount = Number(amountInput.value);
  const payer = payerSelect.value;

  if (title === "" || amount <= 0 || payer === "") {
    alert("内容・金額・払った人を入れてください");
    return;
  }
  if (targets.length === 0) {
    alert("誰の分かを1人以上選んでください");
    return;
  }

  expenses.push({
    title: title,
    amount: amount,
    payer: payer,
    targets: targets,
    genre: selectedGenre,
  });
  save();

  titleInput.value = "";
  amountInput.value = "";
  renderExpenses();
});

// ===== 精算 =====
function calculate() {
  const balance = {};
  for (const name of members) {
    balance[name] = 0;
  }

  for (const e of expenses) {
    balance[e.payer] += e.amount;
    const share = e.amount / e.targets.length;
    for (const t of e.targets) {
      balance[t] -= share;
    }
  }

  const receivers = [];
  const payers = [];
  for (const name of members) {
    const v = Math.round(balance[name]);
    if (v > 0) receivers.push({ name: name, amount: v });
    if (v < 0) payers.push({ name: name, amount: -v });
  }

  receivers.sort(function (a, b) { return b.amount - a.amount; });
  payers.sort(function (a, b) { return b.amount - a.amount; });

  const transfers = [];
  let i = 0;
  let j = 0;
  while (i < payers.length && j < receivers.length) {
    const pay = Math.min(payers[i].amount, receivers[j].amount);
    transfers.push(payers[i].name + " → " + receivers[j].name + "：" + pay + "円");
    payers[i].amount -= pay;
    receivers[j].amount -= pay;
    if (payers[i].amount === 0) i++;
    if (receivers[j].amount === 0) j++;
  }

  result.innerHTML = "";
  if (transfers.length === 0) {
    const li = document.createElement("li");
    li.textContent = "精算の必要はありません";
    result.appendChild(li);
    return;
  }
  for (const text of transfers) {
    const li = document.createElement("li");
    li.textContent = text;
    result.appendChild(li);
  }
}

calcBtn.addEventListener("click", calculate);

// ===== スケジュール =====
function renderPlans() {
  plans.sort(function (a, b) {
    return a.time.localeCompare(b.time);
  });

  // 「次の予定」（終わっていなくて、いま以降で一番早いもの）が何番目か探す
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nextIndex = plans.findIndex(function (p) {
    return !p.done && toMinutes(p.time) >= nowMin;
  });

  planList.innerHTML = "";

  if (plans.length === 0) {
    const li = document.createElement("li");
    li.className = "next-empty";
    li.textContent = "まだ予定がありません。右下の＋から追加しよう！";
    planList.appendChild(li);
    return;
  }

  plans.forEach(function (p, index) {
    const li = document.createElement("li");
    li.className =
      "plan" + (p.done ? " done" : "") + (index === nextIndex ? " next" : "");

    const check = document.createElement("button");
    check.className = "check-btn" + (p.done ? " checked" : "");
    check.textContent = p.done ? "✓" : "";
    check.addEventListener("click", function () {
      p.done = !p.done;
      save();
      renderPlans();
      renderHome();
    });

    const time = document.createElement("div");
    time.className = "plan-time";
    time.textContent = p.time;

    const body = document.createElement("div");
    body.className = "plan-body";
    const title = document.createElement("div");
    title.className = "plan-title";
    title.textContent = emojiOf(kindLabel(p.kind)) + " " + p.title;
    body.appendChild(title);
    if (p.memo !== "") {
      const memo = document.createElement("div");
      memo.className = "plan-memo";
      memo.textContent = p.memo;
      body.appendChild(memo);
    }

    const delBtn = document.createElement("button");
    delBtn.textContent = "削除";
    delBtn.addEventListener("click", function () {
      if (!confirm("この予定を削除しますか？")) return;
      plans.splice(index, 1);
      save();
      renderPlans();
      renderHome();
    });

    li.appendChild(check);
    li.appendChild(time);
    li.appendChild(body);
    li.appendChild(delBtn);
    planList.appendChild(li);
  });
}

// 入力シートを開く・閉じる
function openPlanSheet() {
  planSheet.classList.remove("hidden");
}

function closePlanSheet() {
  planSheet.classList.add("hidden");
}

openPlanBtn.addEventListener("click", openPlanSheet);
closePlanBtn.addEventListener("click", closePlanSheet);

// 暗い部分（シートの外）を押しても閉じる
planSheet.addEventListener("click", function (e) {
  if (e.target === planSheet) closePlanSheet();
});

addPlanBtn.addEventListener("click", function () {
  const time = planTimeInput.value;
  const title = planTitleInput.value.trim();

  if (time === "" || title === "") {
    alert("時間と予定を入れてください");
    return;
  }

  plans.push({
    time: time,
    title: title,
    memo: planMemoInput.value.trim(),
    kind: planKindSelect.value,
    done: false,
  });
  save();

  planTimeInput.value = "";
  planTitleInput.value = "";
  planMemoInput.value = "";
  closePlanSheet();
  renderPlans();
  renderHome();
});

// ===== 画面の切り替え・ホーム =====
function showView(name) {
  views.forEach(function (v) {
    v.classList.toggle("hidden", v.id !== "view-" + name);
  });
  if (name === "home") renderHome();
  if (name === "settings") renderSettings();
  window.scrollTo(0, 0);
}

document.querySelectorAll("[data-view]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    showView(btn.dataset.view);
  });
});

// "13:30" を 810（分）に変える
function toMinutes(timeStr) {
  const parts = timeStr.split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

// 差の分数を「あと1時間10分」の形にする
function formatDiff(diff) {
  if (diff <= 0) return "いま！";
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h === 0) return "あと" + m + "分";
  if (m === 0) return "あと" + h + "時間";
  return "あと" + h + "時間" + m + "分";
}

// 文字を入れた div を作って追加する小さな道具
function addText(parent, className, text) {
  const div = document.createElement("div");
  div.className = className;
  div.textContent = text;
  parent.appendChild(div);
}

// ホームの「次の予定」を描く
function renderHome() {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  nowTimeEl.textContent =
    "いま " +
    String(now.getHours()).padStart(2, "0") + ":" +
    String(now.getMinutes()).padStart(2, "0");

  const sorted = plans.slice().sort(function (a, b) {
    return a.time.localeCompare(b.time);
  });
  const upcoming = sorted.filter(function (p) {
    return !p.done && toMinutes(p.time) >= nowMin;
  });

  nextPlanEl.innerHTML = "";

  if (plans.length === 0) {
    addText(nextPlanEl, "next-empty", "まだ予定がありません。スケジュールから追加しよう！");
    return;
  }
  if (upcoming.length === 0) {
    addText(nextPlanEl, "next-empty", "今日の予定はぜんぶ終わりました🎉");
    return;
  }

  const next = upcoming[0];
  const diff = toMinutes(next.time) - nowMin;
  const soon = diff <= 30;

  addText(
    nextPlanEl,
    "next-diff" + (soon ? " soon" : ""),
    formatDiff(diff) + (soon && diff > 0 ? "（もうすぐ！）" : "")
  );
  addText(
    nextPlanEl,
    "next-title",
    next.time + "　" + emojiOf(kindLabel(next.kind)) + " " + next.title
  );
  if (next.memo !== "") {
    addText(nextPlanEl, "next-memo", next.memo);
  }
  if (upcoming.length >= 2) {
    const after = upcoming[1];
    addText(nextPlanEl, "next-after", "そのあと：" + after.time + " " + after.title);
  }
}

// ===== 全部まとめて描き直す =====
function renderAll() {
  renderHeader();
  renderGenres();
  renderPlanKinds();
  renderMembers();
  renderExpenses();
  renderPlans();
  renderHome();
}

// ===== 起動時 =====
renderSettings();
renderAll();
showView("home");
setInterval(function () {
  renderHome();
  renderPlans();
}, 30000);