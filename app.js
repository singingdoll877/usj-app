// ===== Firebase =====
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getFirestore, doc, collection, getDoc, setDoc, updateDoc,
  addDoc, deleteDoc, onSnapshot,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyB9kX5Ogl-RmeWGm9NqNSdSuMkVF3WWb5M",
  authDomain: "friendsapp-8a679.firebaseapp.com",
  projectId: "friendsapp-8a679",
  storageBucket: "friendsapp-8a679.firebasestorage.app",
  messagingSenderId: "385925979555",
  appId: "1:385925979555:web:620d20800cbc320988ce16",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ===== グループ =====
// この端末に登録してあるグループの一覧（コードと名前）
function loadGroups() {
  try {
    return JSON.parse(localStorage.getItem("groups") || "[]");
  } catch (e) {
    return [];
  }
}
let groups = loadGroups(); // [{ code, title }]

function saveGroups() {
  localStorage.setItem("groups", JSON.stringify(groups));
}

// 一覧に登録する（すでにあれば、名前だけ更新する）
function registerGroup(code, title) {
  const found = groups.find(function (g) { return g.code === code; });
  if (found) {
    if (title) found.title = title;
  } else {
    groups.push({ code: code, title: title || "グループ" });
  }
  saveGroups();
}

// いま開いているグループ
let groupCode = localStorage.getItem("groupCode");

// 前のバージョンで使っていたグループを、一覧に引き継ぐ
if (groupCode && !groups.some(function (g) { return g.code === groupCode; })) {
  registerGroup(groupCode, "グループ");
}
// 開いているグループがなければ、一覧の先頭を開く
if (!groupCode && groups.length > 0) {
  groupCode = groups[0].code;
}

let groupRef = null;
let membersCol = null;
let expensesCol = null;
let plansCol = null;
let unsubscribers = []; // 同期を止めるための関数をしまっておく

// グループが決まったときに、データの場所を作る
function setGroup(code) {
  groupCode = code;
  groupRef = doc(db, "groups", code);
  membersCol = collection(db, "groups", code, "members");
  expensesCol = collection(db, "groups", code, "expenses");
  plansCol = collection(db, "groups", code, "plans");
}

if (groupCode) setGroup(groupCode);

// 1つのデータ（予定・支出・メンバー）の場所を作る
function itemRef(sub, id) {
  return doc(db, "groups", groupCode, sub, id);
}

// 紛らわしい文字（0とO、1とIなど）を除いた、8文字のランダムなコードを作る
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeCode() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let code = "";
  for (const b of bytes) {
    code += CODE_CHARS[b % CODE_CHARS.length];
  }
  return code;
}

// 入力されたコードを整える（空白やハイフンを消して、大文字にする）
function normalizeCode(text) {
  return text.trim().toUpperCase().replace(/[\s-]/g, "");
}

// エラーが出たら、最初の1回だけ知らせる
let errorShown = false;
function onError(error) {
  console.error(error);
  if (errorShown) return;
  errorShown = true;
  alert(
    "データベースとの通信でエラーが出ました（" + error.code + "）。\n" +
    "Firestoreを作成して、ルールを公開できているか確認してください。"
  );
}

// ===== データ（Firestoreから自動で入れ替わる） =====
let members = [];   // [{ id, name }]
let expenses = [];  // [{ id, title, amount, payer, targets, genre }]
let plans = [];     // [{ id, time, title, memo, kind, done }]
const settings = { title: "USJメモ", mode: "themepark" };

function memberNames() {
  return members.map(function (m) { return m.name; });
}

// Firestoreから届いたデータを、使いやすい配列に変える（作った順に並べる）
function docsToList(snap) {
  return snap.docs
    .map(function (d) { return Object.assign({ id: d.id }, d.data()); })
    .sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
}

// ===== モード =====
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

function currentMode() {
  return MODES[settings.mode] || MODES.themepark;
}

// 全モードの項目をまとめる（モードを切り替えても、昔のデータが正しく表示されるように）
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
  updateDoc(groupRef, {
    title: title === "" ? "おでかけメモ" : title,
    mode: settingModeSelect.value,
  }).catch(onError);
  alert("保存しました");
  showView("home");
});

// ===== ジャンルのボタン =====
function renderGenres() {
  const genres = currentMode().genres;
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
  const prev = planKindSelect.value;
  planKindSelect.innerHTML = "";
  for (const k of currentMode().kinds) {
    const option = document.createElement("option");
    option.value = k.id;
    option.textContent = k.label;
    planKindSelect.appendChild(option);
  }
  if (currentMode().kinds.some(function (k) { return k.id === prev; })) {
    planKindSelect.value = prev;
  }
}

// ===== メンバー =====
function renderMembers() {
  // いまの選択状態を覚えておく（描き直しても、選んだものが消えないように）
  const prevPayer = payerSelect.value;
  const prevAll = new Set();
  const prevChecked = new Set();
  targetsDiv.querySelectorAll("input").forEach(function (c) {
    prevAll.add(c.value);
    if (c.checked) prevChecked.add(c.value);
  });

  memberList.innerHTML = "";
  for (const m of members) {
    const li = document.createElement("li");
    li.textContent = m.name + " ";

    const delBtn = document.createElement("button");
    delBtn.textContent = "削除";
    delBtn.addEventListener("click", function () {
      deleteMember(m);
    });
    li.appendChild(delBtn);
    memberList.appendChild(li);
  }

  payerSelect.innerHTML = "";
  for (const m of members) {
    const option = document.createElement("option");
    option.value = m.name;
    option.textContent = m.name;
    payerSelect.appendChild(option);
  }
  if (memberNames().includes(prevPayer)) {
    payerSelect.value = prevPayer;
  }

  targetsDiv.innerHTML = "";
  for (const m of members) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = m.name;
    // 前からいた人は前の選択のまま、新しい人は最初チェックあり
    checkbox.checked = prevAll.has(m.name) ? prevChecked.has(m.name) : true;
    label.appendChild(checkbox);
    label.appendChild(document.createTextNode(m.name + " "));
    targetsDiv.appendChild(label);
  }
}

function deleteMember(m) {
  const used = expenses.some(function (e) {
    return e.payer === m.name || e.targets.includes(m.name);
  });
  if (used) {
    alert(m.name + "さんが関わる支出が残っています。先にその支出を削除してください。");
    return;
  }
  if (!confirm(m.name + "さんを削除しますか？")) return;
  deleteDoc(itemRef("members", m.id)).catch(onError);
}

addMemberBtn.addEventListener("click", function () {
  const name = memberNameInput.value.trim();
  if (name === "") return;
  if (memberNames().includes(name)) {
    alert("同じ名前がすでにいます");
    return;
  }
  addDoc(membersCol, { name: name, createdAt: Date.now() }).catch(onError);
  memberNameInput.value = "";
});

// ===== 支出 =====
function renderExpenses() {
  list.innerHTML = "";
  for (const e of expenses) {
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
      if (!confirm("この支出を削除しますか？")) return;
      deleteDoc(itemRef("expenses", e.id)).catch(onError);
    });

    li.appendChild(icon);
    li.appendChild(body);
    li.appendChild(amount);
    li.appendChild(delBtn);
    list.appendChild(li);
  }
}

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

  addDoc(expensesCol, {
    title: title,
    amount: amount,
    payer: payer,
    targets: targets,
    genre: selectedGenre,
    createdAt: Date.now(),
  }).catch(onError);

  titleInput.value = "";
  amountInput.value = "";
});

// ===== 精算 =====
function calculate() {
  const balance = {};
  function add(name, value) {
    if (balance[name] === undefined) balance[name] = 0;
    balance[name] += value;
  }

  for (const m of members) add(m.name, 0);
  for (const e of expenses) {
    add(e.payer, e.amount);
    const share = e.amount / e.targets.length;
    for (const t of e.targets) add(t, -share);
  }

  const receivers = [];
  const payers = [];
  for (const name of Object.keys(balance)) {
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
      updateDoc(itemRef("plans", p.id), { done: !p.done }).catch(onError);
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
    if (p.memo) {
      const memo = document.createElement("div");
      memo.className = "plan-memo";
      memo.textContent = p.memo;
      body.appendChild(memo);
    }

    const delBtn = document.createElement("button");
    delBtn.textContent = "削除";
    delBtn.addEventListener("click", function () {
      if (!confirm("この予定を削除しますか？")) return;
      deleteDoc(itemRef("plans", p.id)).catch(onError);
    });

    li.appendChild(check);
    li.appendChild(time);
    li.appendChild(body);
    li.appendChild(delBtn);
    planList.appendChild(li);
  });
}

function openPlanSheet() {
  planSheet.classList.remove("hidden");
}

function closePlanSheet() {
  planSheet.classList.add("hidden");
}

openPlanBtn.addEventListener("click", openPlanSheet);
closePlanBtn.addEventListener("click", closePlanSheet);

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

  addDoc(plansCol, {
    time: time,
    title: title,
    memo: planMemoInput.value.trim(),
    kind: planKindSelect.value,
    done: false,
    createdAt: Date.now(),
  }).catch(onError);

  planTimeInput.value = "";
  planTitleInput.value = "";
  planMemoInput.value = "";
  closePlanSheet();
});

// ===== 画面の切り替え・ホーム =====
function showView(name) {
  views.forEach(function (v) {
    v.classList.toggle("hidden", v.id !== "view-" + name);
  });
  if (name === "home") renderHome();
  if (name === "settings") renderSettings();
  if (name === "settings") {
    renderGroupInfo();
    renderGroupList();
  }
  if (name === "start") renderStart();
  window.scrollTo(0, 0);
}

document.querySelectorAll("[data-view]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    showView(btn.dataset.view);
  });
});

function toMinutes(timeStr) {
  const parts = timeStr.split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function formatDiff(diff) {
  if (diff <= 0) return "いま！";
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h === 0) return "あと" + m + "分";
  if (m === 0) return "あと" + h + "時間";
  return "あと" + h + "時間" + m + "分";
}

function addText(parent, className, text) {
  const div = document.createElement("div");
  div.className = className;
  div.textContent = text;
  parent.appendChild(div);
}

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
  if (next.memo) {
    addText(nextPlanEl, "next-memo", next.memo);
  }
  if (upcoming.length >= 2) {
    const after = upcoming[1];
    addText(nextPlanEl, "next-after", "そのあと：" + after.time + " " + after.title);
  }
}

// ===== グループ画面（作る・参加する・切り替える・外す） =====
const gearBtn = document.getElementById("gearBtn");
const startBackBtn = document.getElementById("startBackBtn");
const newGroupTitleInput = document.getElementById("newGroupTitle");
const newGroupModeSelect = document.getElementById("newGroupMode");
const createGroupBtn = document.getElementById("createGroupBtn");
const joinCodeInput = document.getElementById("joinCode");
const joinGroupBtn = document.getElementById("joinGroupBtn");
const groupListEl = document.getElementById("groupList");
const addGroupBtn = document.getElementById("addGroupBtn");
const groupCodeText = document.getElementById("groupCodeText");
const copyLinkBtn = document.getElementById("copyLinkBtn");
const copyCodeBtn = document.getElementById("copyCodeBtn");
const leaveGroupBtn = document.getElementById("leaveGroupBtn");

// 「新しいグループを作る」のモード選択を用意する
function renderStart() {
  newGroupModeSelect.innerHTML = "";
  for (const key in MODES) {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = MODES[key].icon + " " + MODES[key].label;
    newGroupModeSelect.appendChild(option);
  }
  // すでにグループがあるときだけ、「戻る」ボタンを出す
  startBackBtn.classList.toggle("hidden", groups.length === 0);
}

// 設定画面に、いまのコードを出す
function renderGroupInfo() {
  groupCodeText.textContent = groupCode || "";
}

// 設定画面に、登録してあるグループの一覧を出す
function renderGroupList() {
  groupListEl.innerHTML = "";
  for (const g of groups) {
    const li = document.createElement("li");
    li.className = "group-item" + (g.code === groupCode ? " current" : "");

    const body = document.createElement("div");
    body.className = "group-body";
    addText(body, "group-name", g.title);
    addText(body, "group-code-sub", g.code);
    li.appendChild(body);

    if (g.code === groupCode) {
      const badge = document.createElement("span");
      badge.className = "group-badge";
      badge.textContent = "使用中";
      li.appendChild(badge);
    } else {
      const btn = document.createElement("button");
      btn.textContent = "切り替え";
      btn.addEventListener("click", function () {
        enterGroup(g.code);
      });
      li.appendChild(btn);
    }
    groupListEl.appendChild(li);
  }
}

// グループに入っていないときは、⚙️を隠す
function updateGear() {
  gearBtn.classList.toggle("hidden", !groupCode);
}

// 招待リンク（このページのURL + ?code=コード）
function inviteLink() {
  return location.origin + location.pathname + "?code=" + groupCode;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    alert("コピーしました");
  } catch (e) {
    prompt("コピーして使ってください", text);
  }
}

copyLinkBtn.addEventListener("click", function () {
  copyText(inviteLink());
});

copyCodeBtn.addEventListener("click", function () {
  copyText(groupCode);
});

// 「グループを追加」ボタン
addGroupBtn.addEventListener("click", function () {
  showView("start");
});

// 同期を止める
function stopSync() {
  unsubscribers.forEach(function (stop) { stop(); });
  unsubscribers = [];
}

// グループに入る（切り替える）
function enterGroup(code) {
  stopSync();
  localStorage.setItem("groupCode", code);
  setGroup(code);
  registerGroup(code); // 一覧になければ追加する

  // 前のグループのデータを消して、名前は一覧に覚えてあるものを仮に使う
  const known = groups.find(function (g) { return g.code === code; });
  members = [];
  expenses = [];
  plans = [];
  settings.title = known ? known.title : "おでかけメモ";
  settings.mode = "themepark";

  updateGear();
  renderHeader();
  renderMembers();
  renderExpenses();
  renderPlans();
  showView("home");
  startSync();
}

// グループを作る
createGroupBtn.addEventListener("click", async function () {
  const title = newGroupTitleInput.value.trim() || "おでかけメモ";
  const mode = newGroupModeSelect.value;

  try {
    // 万が一コードが重なったら、作り直す
    let code = makeCode();
    for (let i = 0; i < 5; i++) {
      const snap = await getDoc(doc(db, "groups", code));
      if (!snap.exists()) break;
      code = makeCode();
    }
    await setDoc(doc(db, "groups", code), {
      title: title,
      mode: mode,
      createdAt: Date.now(),
    });
    newGroupTitleInput.value = "";
    registerGroup(code, title);
    enterGroup(code);
  } catch (e) {
    onError(e);
  }
});

// コードで参加する（グループがなければ、入らずにお知らせする）
async function joinGroup(rawCode) {
  const code = normalizeCode(rawCode);
  if (code === "") return false;

  try {
    const snap = await getDoc(doc(db, "groups", code));
    if (!snap.exists()) {
      alert("そのコードのグループが見つかりません。コードを確かめてください。");
      return false;
    }
    registerGroup(code, snap.data().title);
    enterGroup(code);
    return true;
  } catch (e) {
    onError(e);
    return false;
  }
}

joinGroupBtn.addEventListener("click", async function () {
  const ok = await joinGroup(joinCodeInput.value);
  if (ok) joinCodeInput.value = "";
});

// このグループを、この端末の一覧から外す
leaveGroupBtn.addEventListener("click", function () {
  const message =
    "この端末の一覧から「" + settings.title + "」を外しますか？\n" +
    "データは消えません。コード（" + groupCode + "）を控えておけば、また参加できます。";
  if (!confirm(message)) return;

  groups = groups.filter(function (g) { return g.code !== groupCode; });
  saveGroups();
  stopSync();
  members = [];
  expenses = [];
  plans = [];

  if (groups.length > 0) {
    // ほかのグループが残っていれば、先頭に切り替える
    enterGroup(groups[0].code);
  } else {
    localStorage.removeItem("groupCode");
    groupCode = null;
    updateGear();
    renderMembers();
    renderExpenses();
    renderPlans();
    showView("start");
  }
});

// ===== Firebaseとの同期 =====
// 「データが変わるたびに、自動で呼ばれる」仕組みを登録する
function startSync() {
  stopSync();

  unsubscribers.push(onSnapshot(groupRef, function (snap) {
    if (snap.exists()) {
      const d = snap.data();
      settings.title = d.title || settings.title;
      settings.mode = d.mode || settings.mode;
      registerGroup(groupCode, settings.title); // 一覧の名前も最新にする
    }
    renderHeader();
    renderGenres();
    renderPlanKinds();
    renderGroupList();
  }, onError));

  unsubscribers.push(onSnapshot(membersCol, function (snap) {
    members = docsToList(snap);
    renderMembers();
  }, onError));

  unsubscribers.push(onSnapshot(expensesCol, function (snap) {
    expenses = docsToList(snap);
    renderExpenses();
  }, onError));

  unsubscribers.push(onSnapshot(plansCol, function (snap) {
    plans = docsToList(snap);
    renderPlans();
    renderHome();
  }, onError));
}

// ===== 起動時 =====
renderHeader();
renderStart();
renderSettings();
renderGenres();
renderPlanKinds();
renderMembers();
renderExpenses();
renderPlans();
updateGear();

async function boot() {
  // 招待リンクから来たとき（URLの最後に ?code=... が付いている）
  const params = new URLSearchParams(location.search);
  const invite = normalizeCode(params.get("code") || "");

  if (invite !== "") {
    history.replaceState(null, "", location.pathname); // URLからコードを消す
    if (invite === groupCode) {
      showView("home");
      startSync();
      return;
    }
    if (await joinGroup(invite)) return; // 一覧に追加して、そのグループに切り替わる
  }

  if (groupCode) {
    showView("home");
    startSync();
  } else {
    showView("start");
  }
}

boot();

setInterval(function () {
  renderHome();
  renderPlans();
}, 30000);