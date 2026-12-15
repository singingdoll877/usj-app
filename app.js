// ===== データ =====
const members = JSON.parse(localStorage.getItem("members") || "[]");
const expenses = JSON.parse(localStorage.getItem("expenses") || "[]");
const plans = JSON.parse(localStorage.getItem("plans") || "[]");

// ジャンルの一覧
const GENRES = [
  { id: "food", label: "🍔 食べ物" },
  { id: "drink", label: "🥤 飲み物" },
  { id: "souvenir", label: "🎁 お土産" },
  { id: "ticket", label: "🎟️ チケット" },
  { id: "transport", label: "🚃 交通" },
   { id: "other", label: "✨ その他" },
];
let selectedGenre = "food"; // いま選ばれているジャンル

function save() {
  localStorage.setItem("members", JSON.stringify(members));
  localStorage.setItem("expenses", JSON.stringify(expenses));
  localStorage.setItem("plans", JSON.stringify(plans));
}

// ===== HTMLの部品 =====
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

// ===== ジャンルのボタンを描く =====
function renderGenres() {
  genresDiv.innerHTML = "";
  for (const g of GENRES) {
    const btn = document.createElement("button");
    btn.textContent = g.label;
    btn.className = "pill genre-" + g.id; // 色のクラスをつける
    if (g.id === selectedGenre) {
      btn.classList.add("selected");       // 選ばれているものは枠線が付く
    }
    btn.addEventListener("click", function () {
      selectedGenre = g.id;
      renderGenres();
    });
    genresDiv.appendChild(btn);
  }
}

// ジャンルIDから表示名を探す
function genreLabel(id) {
  const found = GENRES.find(function (g) { return g.id === id; });
  return found ? found.label : "その他";
}

// ===== メンバー関連の描画 =====
function renderMembers() {
  // メンバー一覧（削除ボタン付き）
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

  // 払った人の選択肢
  payerSelect.innerHTML = "";
  for (const name of members) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    payerSelect.appendChild(option);
  }

  // 誰の分？のチェックボックス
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

// ===== 支出一覧の描画（削除ボタン付き） =====
function renderExpenses() {
  list.innerHTML = "";
  expenses.forEach(function (e, index) {
    const li = document.createElement("li");
    li.className = "expense";

    // 左のアイコン（ジャンルの絵文字）
    const icon = document.createElement("div");
    icon.className = "icon genre-" + (e.genre || "other");
    icon.textContent = genreLabel(e.genre).split(" ")[0];

    // 真ん中（タイトルと説明）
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

    // 右の金額
    const amount = document.createElement("div");
    amount.className = "expense-amount";
    amount.textContent = e.amount + "円";

    // 削除ボタン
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
  expenses.splice(index, 1); // index番目から1個消す
  save();
  renderExpenses();
}

function deleteMember(index) {
  const name = members[index];
  // その人が関わる支出が残っていると計算が壊れるので止める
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

// ===== パークの予定 =====
const PLAN_ICONS = {
  ride: "🎢",
  show: "🎭",
  meal: "🍴",
  other: "✨",
};

const planTimeInput = document.getElementById("planTime");
const planTitleInput = document.getElementById("planTitle");
const planMemoInput = document.getElementById("planMemo");
const planKindSelect = document.getElementById("planKind");
const addPlanBtn = document.getElementById("addPlanBtn");
const planList = document.getElementById("planList");

function renderPlans() {
  // 時間順に並べる（"09:30" のような文字列は、そのまま比べると時間順になる）
  plans.sort(function (a, b) {
    return a.time.localeCompare(b.time);
  });

  planList.innerHTML = "";
  plans.forEach(function (p, index) {
    const li = document.createElement("li");
    li.className = "plan";

    const time = document.createElement("div");
    time.className = "plan-time";
    time.textContent = p.time;

    const body = document.createElement("div");
    body.className = "plan-body";
    const title = document.createElement("div");
    title.className = "plan-title";
    title.textContent = (PLAN_ICONS[p.kind] || "✨") + " " + p.title;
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
    });

    li.appendChild(time);
    li.appendChild(body);
    li.appendChild(delBtn);
    planList.appendChild(li);
  });
}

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
  });
  save();

  planTitleInput.value = "";
  planMemoInput.value = "";
  renderPlans();
});

// ===== 画面の切り替え・ホーム =====
const views = document.querySelectorAll(".view");
const nowTimeEl = document.getElementById("nowTime");
const nextPlanEl = document.getElementById("nextPlan");

// 指定した画面だけ表示する
function showView(name) {
  views.forEach(function (v) {
    v.classList.toggle("hidden", v.id !== "view-" + name);
  });
  if (name === "home") renderHome();
  window.scrollTo(0, 0);
}

// data-view が付いたボタンを全部、画面切り替えボタンにする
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

  // 時間順に並べたコピーから、これから先の予定だけを取り出す
  const sorted = plans.slice().sort(function (a, b) {
    return a.time.localeCompare(b.time);
  });
  const upcoming = sorted.filter(function (p) {
    return toMinutes(p.time) >= nowMin;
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
    next.time + "　" + (PLAN_ICONS[next.kind] || "✨") + " " + next.title
  );
  if (next.memo !== "") {
    addText(nextPlanEl, "next-memo", next.memo);
  }
  if (upcoming.length >= 2) {
    const after = upcoming[1];
    addText(nextPlanEl, "next-after", "そのあと：" + after.time + " " + after.title);
  }
}

// ===== 起動時に画面を描く =====
renderGenres();
renderMembers();
renderExpenses();
renderPlans();
showView("home");               // 最初はホームを表示
setInterval(renderHome, 30000); // 30秒ごとに「次の予定」を更新