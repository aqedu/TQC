// Keep this equal to version.json and the ?v= values in index.html.
const APP_VERSION = "2.73.0";

// Google or Supabase report a failed sign-in in the address. Read it before anything clears it.
let authError = "";
for (const part of [location.search.slice(1), location.hash.slice(1)]) {
  const p = new URLSearchParams(part);
  authError = authError || p.get("error_description") || p.get("error") || "";
}
if (authError) history.replaceState(null, "", location.pathname);

const $ = id => document.getElementById(id);
const SCREENS = ["status","update","offline","offwork","login","app"];
let fullName = "";
let screen = "status", latest = APP_VERSION, client = null, user = null, role = null, msgKey = "", channel = null;
let guest = false, ownerAccount = false;
let view = { page: "home" }, drawing = 0, timer = 0;
let lang = "ur";
try { if (localStorage.getItem("lang") === "en") lang = "en"; } catch (e) {}
const t = key => TEXT[lang][key] || key;

// "auto" picks by device; "app" and "desktop" are the person's own choice.
let layout = "auto";
try { layout = localStorage.getItem("tqcLayout") || "auto"; } catch (e) {}
const isApp = () => document.documentElement.classList.contains("app");

function applyLayout() {
  const root = document.documentElement, touch = matchMedia("(pointer: coarse)").matches;
  const phone = touch && window.screen.width < 900;
  const app = layout === "app" || (layout === "auto" && (root.clientWidth < 900 || phone));
  // A wide page on a phone: desktop mode, or the browser's "Desktop site" setting.
  document.querySelector("meta[name=viewport]").content = layout === "desktop" && phone ? "width=1100, initial-scale=" + (window.screen.width / 1100).toFixed(3) : "width=device-width, initial-scale=1";
  root.classList.toggle("app", app);
  // With "Desktop site" on, the browser ignores the width above, so enlarge the app layout instead.
  root.style.zoom = app && phone && innerWidth > window.screen.width * 1.3 ? innerWidth / window.screen.width : "";
}
function setLayout(value) {
  layout = value;
  try { localStorage.setItem("tqcLayout", value); } catch (e) {}
  applyLayout(); menu(false); render(); if (role) draw();
}
addEventListener("resize", applyLayout);
applyLayout();

// What each role can open. The database enforces the same rules.
const PAGES = {
  head: ["students","attendance","marks","comments","reports","fees","donations","expenses","teachers","classes","subjects","users","log","settings"],
  accountant: ["students","fees","donations","expenses","settings"],
  teacher: ["students","attendance","marks","comments","classes","subjects","settings"]
};
const PER_PAGE = 25;

// Line icons, drawn as SVG paths.
const ICONS = {
  back:"M19 12H5M11 6l-6 6 6 6",
  eye:"M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z",
  eyeOff:"M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM4 4l16 16",
  chat:"M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 20.5 4.7 15.6A8.5 8.5 0 1 1 21 11.5z",
  home:"M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  students:"M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c1-4 4-5 7-5s6 1 7 5M16 4a3.5 3.5 0 0 1 0 7M18 15c2 1 3.5 2 4 5",
  teachers:"M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6",
  classes:"M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  subjects:"M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1 2-2 5-2 9-1V5c-4-1-7-1-9 1zM12 6v14",
  users:"M12 3l8 3v6c0 5-3.5 8-8 9-4.500-1-8-4-8-9V6z",
  log:"M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h8",
  settings:"M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  menu:"M4 6h16M4 12h16M4 18h16", more:"M5 12h.01M12 12h.01M19 12h.01", search:"M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5",
  marks:"M4 20h4L19 9l-4-4L4 16zM13 7l4 4M13 20h7",
  attendance:"M5 4h14v17H5zM9 2v4M15 2v4M8 14l3 3 5-6", fees:"M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v.01M18 15v.01",
  donations:"M12 21s-8-5-8-11a4.500 4.500 0 0 1 8-3 4.500 4.500 0 0 1 8 3c0 6-8 11-8 11z",
  comments:"M4 4h16v12H9l-5 4z",
  reports:"M4 4h16v16H4zM8 16v-4M12 16V8M16 16v-6", expenses:"M3 7h18v13H3zM3 7l12-4v4M16 13h2",
  download:"M12 3v12M7 11l5 5 5-5M4 21h16", plus:"M12 5v14M5 12h14", check:"M4 12l5 5L20 6", refresh:"M20 11a8 8 0 0 0-14-5l-2 2M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4"
};

const text = v => v == null ? "" : String(v);
const byId = list => Object.fromEntries(list.map(r => [r.id, r.name]));
// People are always shown by name; email addresses are only for signing in.
let staff = {};
const nameOf = email => !email ? "" : staff[String(email).toLowerCase()] ||
  (user && String(email).toLowerCase() === user.email.toLowerCase() ? $("who").textContent : t("staffMember"));
const userName = u => u.full_name || staff[u.email] || t(u.role || "staffMember");
async function loadStaff() {
  staff = {};
  try {
    if (guest) for (const u of DEMO.allowed_users) staff[u.email] = u.full_name;
    else if (practice.on) for (const u of practice.tables.allowed_users) staff[u.email] = u.full_name;
    else if (role === "head" || role === "accountant") {
      const { data } = await client.rpc("staff_names");
      for (const u of data || []) if (u.full_name) staff[u.email] = u.full_name;
    }
  } catch (e) {}
}
const locale = () => lang === "ur" ? "ur-PK-u-ca-gregory-nu-latn" : "en-GB";
const day = v => v ? new Date(v).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" }) : "—";
const canEdit = () => role === "head" && !guest;
// Admitting students and correcting their details.
const isOfficer = () => role === "admission_officer";
const canAdmit = () => (role === "head" || isOfficer()) && !guest;

function h(tag, props = {}, ...kids) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids.flat().filter(k => k != null));
  return el;
}
function icon(name) {
  const box = document.createElement("span");
  box.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';
  return box.firstChild;
}
function btn(label, kind, onclick, iconName) {
  return h("button", { type: "button", className: kind, onclick }, iconName ? icon(iconName) : null, h("span", { textContent: label }));
}
function avatar(name) {
  const el = h("span", { className: "av", textContent: Array.from(text(name).trim())[0] || "?" });
  el.dataset.c = Array.from(text(name)).reduce((n, c) => n + c.codePointAt(0), 0) % 4;
  return el;
}
const badge = (label, kind) => h("span", { className: "badge " + kind, textContent: label });
// A student's standing. Older rows only have the active flag.
const GONE = ["cancelled","left","expelled","suspended","transferred","graduated"];
const stateOf = s => s.status || (s.active === false ? "left" : "active");
const stateBadge = s => badge(t(stateOf(s)), stateOf(s) === "active" ? "ok" : stateOf(s) === "graduated" ? "gold" : "off");
const statusBadge = active => badge(t(active === false ? "inactive" : "active"), active === false ? "off" : "ok");
const card = (title, ...kids) => h("div", { className: "panel" }, title ? h("h3", { textContent: title }) : null, ...kids);

function emptyState(iconName, title, action) {
  return h("div", { className: "state" }, icon(iconName), h("b", { textContent: title }), action);
}

// A table on wide screens; the same rows become cards on a phone.
function table(headings, list, onOpen) {
  return h("table", {},
    h("thead", {}, h("tr", {}, headings.map(x => h("th", { textContent: x })))),
    h("tbody", {}, list.map(({ cells, open, off }) => {
      const tr = h("tr", { className: off ? "off" : "" }, cells.map((c, i) => {
        const td = h("td", {}, c);
        td.dataset.label = headings[i];
        return td;
      }));
      if (open) { tr.classList.add("open"); tr.onclick = e => { if (!e.target.closest("button,label,input")) open(); }; }
      return tr;
    })));
}

function ask(title, message, okLabel) {
  return new Promise(done => {
    const d = h("dialog", {}, h("h3", { textContent: title }), h("p", { textContent: message }),
      h("div", { className: "actions" }, btn(t("cancel"), "outline", () => d.close()), btn(okLabel, "danger", () => d.close("yes"))));
    d.onclose = () => { done(d.returnValue === "yes"); d.remove(); };
    document.body.append(d);
    d.showModal();
  });
}
function toast(message) {
  if (practiceDirty() && message === t("saved") && !["users","teachers"].includes(view.page)) message = t("practiceSaved");
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const el = h("div", { className: "toast", role: "status" }, icon("check"), h("span", { textContent: message }));
  document.body.append(el);
  setTimeout(() => el.remove(), 3000);
}

// The database returns at most 1000 rows at a time, so long lists are read in pages.
async function rows(name, order, ascending = true, where = {}, limit = 0) {
  if (guest) return DEMO[name].filter(r => Object.entries(where).every(([op, cols]) =>
    Object.entries(cols).every(([k, v]) => op === "eq" ? r[k] === v : op === "gte" ? r[k] >= v : r[k] <= v)));
  const all = [];
  for (let from = 0; ; from += 1000) {
    let q = client.from(name).select("*");
    for (const [op, cols] of Object.entries(where)) for (const [k, v] of Object.entries(cols)) q = q[op](k, v);
    q = q.order(order, { ascending });
    const { data, error } = await (limit ? q.limit(limit) : q.range(from, from + 999));
    if (error) throw error;
    all.push(...data);
    if (limit || data.length < 1000) return all;
  }
}

// Names used to label ids. The database only returns what this role may read.
// Everything is requested together: one after another, each request adds its own wait on a slow connection.
async function lookups() {
  const x = {}, none = Promise.resolve([]);
  const [, classes, subjects, links, users] = await Promise.all([loadStaff(), rows("classes", "name"),
    role === "accountant" ? none : rows("subjects", "name"), role === "accountant" ? none : rows("assignments", "id"),
    role === "head" ? rows("allowed_users", "email") : none]);
  x.classRows = classes; x.classes = byId(classes);
  x.subjectRows = subjects; x.subjects = byId(subjects);
  x.links = links; x.users = users;
  return x;
}

// Shortcuts on the dashboard: up to four, chosen on this phone from what the role may do.
Object.assign(TEXT.ur, { qkTitle: "فوری بٹن", qkChange: "✏️ بدلیں", qkPick: "اپنے بٹن چنیں (زیادہ سے زیادہ 4)", qkFull: "زیادہ سے زیادہ 4 بٹن۔ پہلے کوئی ایک ہٹائیں۔", qkSave: "محفوظ کریں",
  qk_receipt: "رسید", qk_expense: "خرچہ", qk_fee: "فیس", qk_attendance: "حاضری", qk_admission: "نیا داخلہ", qk_certificate: "سرٹیفکیٹ", qk_exam: "امتحانی پرچہ", qk_report: "رپورٹ", qk_salary: "تنخواہ", qk_marks: "نمبر", qk_comments: "کمنٹ", qk_students: "طلبہ", qk_results: "رزلٹ", qk_message: "پیغام", qkStudent: "طالب علم چنیں، پھر سرٹیفکیٹ بنائیں" });
Object.assign(TEXT.en, { qkTitle: "Quick buttons", qkChange: "✏️ Change", qkPick: "Choose your buttons (up to 4)", qkFull: "Up to 4 buttons. Remove one first.", qkSave: "Save",
  qk_receipt: "Receipt", qk_expense: "Expense", qk_fee: "Fee", qk_attendance: "Attendance", qk_admission: "Admission", qk_certificate: "Certificate", qk_exam: "Exam paper", qk_report: "Report", qk_salary: "Salary", qk_marks: "Marks", qk_comments: "Comments", qk_students: "Students", qk_results: "Results", qk_message: "Messages", qkStudent: "Choose a student, then make the certificate" });
const QUICK = {
  receipt: ["M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9 8h6M9 12h6M9 16h4", "green", () => go("donations", { add: true, edit: true })],
  expense: ["M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-3v3M16 13.5h2", "rust", () => go("expenses", { add: true, edit: true })],
  fee: ["M3 6h18v12H3zM12 9a3 3 0 100 6 3 3 0 000-6zM6 9v.1M18 15v.1", "blue", () => go("fees", { collect: true })],
  attendance: ["M9 4h6v3H9zM9 5H5v16h14V5h-4M8.5 14l2.5 2.5 4.5-5", "gold", () => go("attendance")],
  admission: ["M9 4a4 4 0 100 8 4 4 0 000-8zM3 21c0-4 3-6 6-6s6 2 6 6M18 8v6M15 11h6", "green", () => go("students", { edit: {} })],
  certificate: ["M12 3a6 6 0 100 12 6 6 0 000-12zM8.5 14L7 21l5-2.5 5 2.5-1.5-7", "gold", () => { go("students"); toast(t("qkStudent")); }],
  exam: ["M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h5", "blue", () => go("exam")],
  report: ["M4 20h16M7 20v-7M12 20V5M17 20v-10", "rust", () => go("reports")],
  salary: ["M3 7h18v12H3zM7 7V4h10v3M12 10v6M10 13h4", "green", () => go("salary")],
  marks: ["M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", "rust", () => go("marks")],
  comments: ["M4 5h16v11H10l-5 4v-4H4zM8 10h8", "blue", () => go("comments")],
  students: ["M9 5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 5.5a3.5 3.5 0 010 6.5M18 14.5c2.2.8 3.5 2.6 3.5 5.5", "green", () => go("students")],
  results: ["M8 4h8v6a4 4 0 01-8 0zM8 6H5c0 3 1 4 3.5 4.5M16 6h3c0 3-1 4-3.5 4.5M12 14v4M8 20h8", "gold", () => go("results")],
  message: ["M3 6h18v12H3zM3 7l9 7 9-7", "blue", () => go("messages")]
};
// The first four are what a new phone shows.
const QUICK_ROLES = {
  head: ["receipt", "expense", "fee", "attendance", "admission", "certificate", "exam", "report", "salary", "students", "message"],
  accountant: ["receipt", "expense", "fee", "salary", "students", "message"],
  teacher: ["attendance", "marks", "exam", "comments", "students", "message"],
  admission_officer: ["admission", "students", "results", "message"]
};
function quickIcon(k) {
  const i = h("i", { className: "qi " + QUICK[k][1] });
  i.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${QUICK[k][0]}"/></svg>`;
  return i;
}
const quickKey = () => "tqcQuick:" + (user ? user.email : "");
function quickChosen() {
  try { const list = JSON.parse(localStorage.getItem(quickKey())); if (Array.isArray(list)) return list.filter(k => QUICK_ROLES[role].includes(k)).slice(0, 4); } catch (e) {}
  return QUICK_ROLES[role].slice(0, 4);
}
// The rings turn three times when the app opens, then rest. A redraw in that time carries on where it was.
let quickFirst = 0;
function quickButtons() {
  quickFirst = quickFirst || Date.now();
  const since = (Date.now() - quickFirst) / 1000;
  return h("div", { className: "quick" + (since < 4.8 ? " spin" : ""), style: "--since:-" + since.toFixed(2) + "s" },
    h("div", { className: "quickHead" }, h("span", { textContent: t("qkTitle") }), h("button", { type: "button", className: "quickChange", textContent: t("qkChange"), onclick: quickChooser })),
    h("div", { className: "quickRow" }, ...quickChosen().map(k => h("button", { type: "button", className: "quickItem", onclick: QUICK[k][2] },
      quickIcon(k), h("span", { textContent: t("qk_" + k) })))));
}
function quickChooser() {
  const inputs = QUICK_ROLES[role].map(k => {
    const box = h("input", { type: "checkbox", value: k, checked: quickChosen().includes(k) });
    box.addEventListener("change", () => { if (inputs.filter(i => i.checked).length > 4) { box.checked = false; toast(t("qkFull")); } });
    return box;
  });
  const shade = h("div", { className: "quickShade", onclick: e => { if (e.target === shade) shade.remove(); } });
  shade.append(h("div", { className: "quickSheet" }, h("b", { textContent: t("qkPick") }),
    ...inputs.map(i => h("label", {}, h("span", { className: "quickName" }, quickIcon(i.value), h("span", { textContent: t("qk_" + i.value) })), i)),
    btn(t("qkSave"), "primary wide", () => {
      try { localStorage.setItem(quickKey(), JSON.stringify(inputs.filter(i => i.checked).map(i => i.value))); } catch (e) {}
      shade.remove(); draw();
    })));
  document.body.append(shade);
}

// Where the person has been, so that the arrow and the phone's back button go one step back.
let trail = [], backArmed = false;
const viewKey = v => JSON.stringify([v.page, v.id, !!v.edit, !!v.add, !!v.collect, v.pupil, v.issue, v.standing, v.amend, v.cancel, v.times, v.promote, v.pay, v.to, v.email]);
function remember(next) {
  const at = trail.findIndex(v => viewKey(v) === viewKey(next));
  if (at >= 0) trail.length = at;
  // A form that has been left is not a place to go back to.
  else if (viewKey(view) !== viewKey(next) && !(view.edit || view.add || view.amend || view.cancel || view.done)) trail.push(view);
  if (next.page === "home") trail = [];
}
function goBack() {
  view = trail.pop() || { page: "home" };
  delete view.saved;
  menu(false); drawNav(); draw(true); window.scrollTo(0, 0);
}
// The phone's back button leaves a web app unless there is a step of its own to go back to.
function armBack() { if (!backArmed && role) { history.pushState({ tqc: 1 }, ""); backArmed = true; } }
document.addEventListener("click", armBack, true);
window.addEventListener("popstate", () => {
  backArmed = false;
  if (!role) return;
  const dialog = [...document.querySelectorAll("dialog[open]")].pop(), sheet = document.querySelector(".quickShade");
  if (dialog) { if (!dialog.dataset.stay) dialog.close(); }
  else if (sheet) sheet.remove();
  else if ($("app").classList.contains("open")) menu(false);
  else if (view.page !== "home") goBack();
  else { toast(t("pressAgain")); setTimeout(armBack, 2500); return; }
  armBack();
});
Object.assign(TEXT.ur, { goBack: "واپس", pressAgain: "بند کرنے کے لیے دوبارہ دبائیں" });
Object.assign(TEXT.en, { goBack: "Back", pressAgain: "Press back again to close" });

function go(page, more = {}) { const next = { page, ...more }; remember(next); view = next; menu(false); drawNav(); draw(true); window.scrollTo(0, 0); }

function menu(open) {
  $("app").classList.toggle("open", open);
  $("menuBtn").setAttribute("aria-expanded", open);
}

function pageTitle() {
  if (view.page === "home") return t(role === "teacher" ? "myDashboard" : "dashboard");
  return t(view.page);
}

function drawNav() {
  if (!role) { $("nav").replaceChildren(); $("tabs").replaceChildren(); return; }
  const tag = (b, page) => { b.dataset.page = page; return b; };
  const item = (page, cls) => tag(h("button", { type: "button", className: cls + (view.page === page ? " on" : ""), onclick: () => go(page) },
    icon(page), h("span", { textContent: t(page === "home" ? "dashboard" : page) })), page);
  $("nav").replaceChildren(...["home", ...PAGES[role]].map(p => item(p, "navItem")));
  const main = ["home", ...(role === "head" ? ["students","attendance","fees"] : PAGES[role].filter(p => p !== "settings").slice(0, 3))];
  $("tabs").replaceChildren(...main.map(p => item(p, "tab")), tag(h("button", { type: "button", className: "tab", onclick: () => menu(true) }, icon("more"), h("span", { textContent: t("more") })), "more"));
  $("pageTitle").textContent = pageTitle();
  $("backBtn").hidden = view.page === "home";
  $("backBtn").setAttribute("aria-label", t("goBack"));
  paintUnread();
}

async function draw(fresh) {
  if (!role) return;
  const turn = ++drawing, box = h("div");
  if (fresh && !guest) $("view").replaceChildren(h("div", { className: "skeleton" }, h("i"), h("i"), h("i")));
  try {
    await VIEWS[view.page](box);
  } catch (e) {
    if (!navigator.onLine && !guest) return goOffline();
    box.replaceChildren(card(null, emptyState("refresh", t("dbUpdate"), btn(t("retry"), "outline", () => draw(true)))));
  }
  if (turn === drawing) { $("view").replaceChildren(box); countUnread(); if (view.page === "home" || view.page === "attendance") saveOffline(ownerAccount); }
}

function logLine(r) {
  const d = r.new_data || r.old_data || {};
  return {
    what: [t(r.table_name), d.invoice_no || d.donor_name || d.receipt_no || d.name || d.full_name || nameOf(d.email || d.teacher_email), t(r.action)].filter(Boolean).join(" · "),
    by: nameOf(r.user_email), at: new Date(r.at).toLocaleString(locale())
  };
}
const logRow = r => {
  const line = logLine(r);
  const name = { allowed_users: "teachers", assignments: "teachers", fee_invoices: "fees", fee_payments: "fees", class_fees: "fees", student_fees: "fees", test_marks: "marks", student_comments: "comments", student_contacts: "students" }[r.table_name] || r.table_name;
  return h("div", { className: "act" }, h("i", {}, icon(ICONS[name] ? name : "log")),
    h("div", {}, h("b", { textContent: line.what }), h("small", { textContent: line.by })), h("time", { textContent: line.at }));
};

async function statCards(list) {
  const box = h("div", { className: "stats" });
  for (const [page, label, count] of list) {
    box.append(h("button", { type: "button", className: "stat " + page, onclick: () => go(page) },
      h("i", {}, icon(page)), h("span", {}, h("small", { textContent: label }), h("b", { textContent: count }))));
  }
  return box;
}

function classChart(x, students) {
  const classes = x.classRows.filter(c => c.active);
  if (!classes.length) return card(t("byClass"), emptyState("classes", t("empty")));
  const sizes = classes.map(c => [c.name, students.filter(s => s.class_id === c.id && s.active !== false).length]);
  const max = Math.max(1, ...sizes.map(s => s[1]));
  return card(t("byClass"), h("div", { className: "chart" }, sizes.map(([name, n]) => {
    const bar = h("i");
    bar.style.height = (n / max * 130 + 2) + "px";
    return h("div", {}, h("b", { textContent: n }), bar, h("small", { textContent: name, dir: "auto" }));
  })));
}

const VIEWS = {
  attendance: box => attendanceView(box),
  marks: box => marksView(box),
  fees: box => feesView(box),
  donations: box => donationsView(box),
  reports: box => reportsView(box),
  expenses: box => expensesView(box),
  comments: box => commentsView(box),

  async home(box) {
    // The accountant and head also need this month's fees; the head needs the latest activity.
    const later = p => p.then(v => ({ v }), e => ({ e }));
    const activity = role === "head" ? later(rows("activity_log", "id", false, {}, 5)) : null;
    const bills = role !== "teacher" && !isOfficer() ? later(rows("fee_invoices", "id", true, { eq: { month: thisMonth() + "-01" } })) : null;
    const [x, students] = await Promise.all([lookups(), studentRows()]);
    const active = list => list.filter(r => r.active !== false).length;
    box.append(h("div", { className: "banner slim" }, h("h2", { textContent: t("salam") + (lang === "ur" ? "، " : ", ") + $("who").textContent }),
      h("p", { textContent: t(role) + "  •  " + new Date().toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }) }),
      guest ? null : h("p", {}, h("bdi", { textContent: user.email }))));
    if (QUICK_ROLES[role] && !guest) box.append(quickButtons());
    const inHandCard = await moneyInHand();
    if (inHandCard) box.append(inHandCard);
    const late = offlineNotice();
    if (late) box.append(late);
    const notice = await messageNotice();
    if (notice) box.append(notice);
    const own = await staffCard();
    if (own) box.append(own);
    if (role === "teacher") {
      const mine = x.links.filter(a => guest ? true : a.teacher_email === user.email.toLowerCase());
      box.append(await statCards([
        ["classes", t("assignedClasses"), x.classRows.filter(c => c.active).length],
        ["students", t("totalStudents"), active(students)],
        ["subjects", t("assignedSubjects"), new Set(mine.map(a => a.subject_id).filter(Boolean)).size]]));
      const lines = x.classRows.filter(c => c.active).map(c => h("div", { className: "line" }, h("b", { textContent: c.name }),
        h("span", {}, x.subjectRows.filter(s => s.class_id === c.id && s.active).map(s => badge(s.name, "gold")))));
      box.append(todayClasses(mine, x));
      box.append(card(t("classesSubjects"), lines.length ? lines : emptyState("classes", t("empty"))));
      return;
    }
    const cards = [["students", t("totalStudents"), active(students)]];
    if (role === "head") cards.push(["teachers", t("totalTeachers"), active(x.users.filter(u => u.role === "teacher"))]);
    cards.push(["classes", t("totalClasses"), active(x.classRows)]);
    if (role === "head") cards.push(["subjects", t("totalSubjects"), active(x.subjectRows)], ["users", t("totalUsers"), active(x.users)]);
    const stats = await statCards(cards);
    // The accountant has no classes screen.
    if (role === "accountant" || isOfficer()) stats.querySelector(".classes").onclick = () => go("students");
    box.append(stats);
    const due = monthlyReminder();
    if (due) box.append(due);
    const staffList = await staffToday(x);
    if (staffList) box.append(staffList);
    const current = students.filter(s => s.active !== false);
    if (current.some(s => s.gender)) box.append(card(null, ["m", "f"].map(g => h("div", { className: "line" },
      h("span", { textContent: groupName(g) }), h("b", { textContent: current.filter(s => s.gender === g).length })))));
    const reminder = backupReminder();
    if (reminder) box.append(reminder);
    if (role === "head" && !guest) try {
      const open = await rows("student_comments", "id", false, { eq: { resolved: false } });
      if (open.length) {
        const byStudent = Object.fromEntries((await studentRows()).map(s => [s.id, s]));
        box.append(card(t("newComments") + " (" + open.length + ")", open.slice(0, 5).map(c => commentItem(c, byStudent[c.student_id], x)), btn(t("comments"), "outline", () => go("comments"))));
      }
    } catch (e) {}
    const panels = h("div", { className: "panels" }, classChart(x, students));
    if (role === "head") {
      const got = await activity;
      if (got.e) throw got.e;
      const recent = got.v.slice(0, 5);
      panels.append(card(t("recent"), recent.length ? recent.map(logRow) : emptyState("log", t("empty"))));
    }
    box.append(panels);
    if (role !== "teacher" && !isOfficer()) {
      try {
        const month = thisMonth(), got = await bills;
        if (got.e) throw got.e;
        const list = got.v;
        const sum = f => money(list.reduce((total, i) => total + Number(f(i)), 0));
        const line = (label, value) => h("div", { className: "line" }, h("span", { textContent: label }), h("b", { textContent: value }));
        box.append(card(t("fees") + " — " + monthName(month), line(t("billed"), sum(i => i.amount)), line(t("collected"), sum(i => i.paid)), line(t("balance"), sum(balance)),
          btn(t("fees"), "outline", () => go("fees"))));
      } catch (e) {
        box.append(card(t("fees"), emptyState("refresh", t("dbUpdate"))));
      }
    }
  },

  async students(box) {
    if (view.edit) return studentForm(box);
    if (view.standing != null) return standingForm(box);
    if (view.id != null) return studentProfile(box);
    const [x, data] = await Promise.all([lookups(), studentRows()]);
    const add = () => go("students", { edit: {} });
    view.query = view.query || ""; view.cls = view.cls || ""; view.status = view.status || ""; view.sort = view.sort || "name"; view.n = view.n || 1;
    const list = h("div");
    let found = [];
    box.append(h("div", { className: "toolbar" },
      pdfButton("downloadList", () => "students " + (x.classes[view.cls] || ""), () => ({
        title: t("students"), subtitle: [x.classes[view.cls] || t("allClasses"), groupName(view.gender)].filter(Boolean).join(" — ") + "  •  " + t("students") + ": " + found.length,
        blocks: [{ type: "table", columns: [[t("student_no"), 1.3], [t("name"), 1.8], [t("father_name"), 1.8], [t("class_id"), 1], [t("date_of_birth"), 1.3], [t("admission_date"), 1.3], [t("guardian_name"), 1.5], ...(seesPhones() ? [[t("guardian_phone"), 1.6]] : []), [t("address"), 2], [t("status"), .8]],
          rows: found.map(r => [ltr(r.student_no), r.name, r.father_name, x.classes[r.class_id], r.date_of_birth && day(r.date_of_birth), r.admission_date && day(r.admission_date), r.guardian_name, ...(seesPhones() ? [r.guardian_phone && ltr(r.guardian_phone)] : []), r.address, t(stateOf(r))]) }]
      })),
      canAdmit() ? btn(t("addStudent"), "primary wide", add, "plus") : null),
      canAdmit() ? h("button", { type: "button", className: "fab", onclick: add, ariaLabel: t("addStudent") }, icon("plus")) : "");
    const fill = () => {
      const q = view.query.trim().toLowerCase();
      found = data.filter(r => [r.name, r.student_no, r.father_name].join(" ").toLowerCase().includes(q)
        && (!view.cls || String(r.class_id) === view.cls)
        && (!view.status || stateOf(r) === view.status)
        && inGroup(r, view.gender))
        .sort((a, b) => text(a[view.sort]).localeCompare(text(b[view.sort])));
      const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
      view.n = Math.min(view.n, pages);
      const from = (view.n - 1) * PER_PAGE, shown = found.slice(from, from + PER_PAGE);
      if (!found.length) return list.replaceChildren(emptyState("students", t(data.length ? "noMatch" : "noStudents"), canAdmit() && !data.length ? btn(t("addStudent"), "primary", add, "plus") : null));
      list.replaceChildren(
        table([t("student"), t("student_no"), t("class_id"), ...(seesPhones() ? [t("guardian_phone")] : []), t("status")], shown.map(r => ({
          off: r.active === false, open: () => go("students", { id: r.id }),
          cells: [h("button", { type: "button", className: "who", onclick: () => go("students", { id: r.id }) }, avatar(r.name), h("span", {}, h("b", { textContent: r.name }), h("small", { textContent: [r.student_no, x.classes[r.class_id]].filter(Boolean).join(" · ") }))),
            h("bdi", { textContent: r.student_no }), text(x.classes[r.class_id] || "—"), ...(seesPhones() ? [h("bdi", { textContent: r.guardian_phone || "—" })] : []), stateBadge(r)]
        }))),
        h("div", { className: "pager" }, h("small", { textContent: t("showing") + " " + (from + 1) + "–" + (from + shown.length) + " / " + found.length }),
          pages > 1 ? h("span", {}, btn("‹", "outline", () => { view.n = Math.max(1, view.n - 1); fill(); }), h("bdi", { textContent: view.n + " / " + pages }), btn("›", "outline", () => { view.n++; fill(); })) : null));
    };
    const select = (key, label, options) => {
      const el = h("select", { ariaLabel: label, onchange: () => { view[key] = el.value; view.n = 1; fill(); } }, options.map(([value, textContent]) => h("option", { value, textContent })));
      el.value = view[key];
      return el;
    };
    box.append(genderChips(view.gender, v => { view.gender = v; view.n = 1; draw(); }));
    box.append(card(null, h("div", { className: "filters" },
      h("input", { type: "search", placeholder: t("searchName"), ariaLabel: t("search"), value: view.query, oninput: e => { view.query = e.target.value; view.n = 1; fill(); } }),
      select("cls", t("class_id"), [["", t("allClasses")], ...x.classRows.map(c => [String(c.id), c.name])]),
      select("status", t("status"), [["", t("allStatus")], ...["active", ...GONE].map(k => [k, t(k)])]),
      select("sort", t("sort"), [["name", t("sortName")], ["student_no", t("sortId")]])), list));
    fill();
  },

  async teachers(box) {
    if (view.edit) return userForm(box, true);
    if (view.times) return timesForm(box);
    const x = await lookups();
    if (canEdit()) box.append(h("div", { className: "toolbar" }, btn(t("addTeacher"), "primary", () => go("teachers", { edit: {} }), "plus")));
    const teachers = x.users.filter(u => u.role === "teacher");
    if (!teachers.length) return box.append(card(null, emptyState("teachers", t("empty"))));
    box.append(h("div", { className: "people" }, teachers.map(u => {
      const links = x.links.filter(a => a.teacher_email === u.email);
      const chips = (label, ids, names, kind) => h("div", { className: "chipsRow" }, h("small", { textContent: label }),
        h("span", {}, [...new Set(ids.filter(Boolean))].map(id => badge(names[id] || "", kind))));
      return h("div", { className: "panel person" },
        h("div", { className: "personHead" }, avatar(userName(u)), h("div", {}, h("b", { textContent: userName(u) })), statusBadge(u.active)),
        chips(t("classes"), links.map(a => a.class_id), x.classes, "navy"),
        chips(t("subjects"), links.map(a => a.subject_id), x.subjects, "gold"),
        links.length ? h("div", { className: "chipsRow" }, h("small", { textContent: t("classTimes") }),
          [...links].sort(byTime).map(a => h("div", { className: "line" }, h("span", { textContent: lessonName(a, x), dir: "auto" }), h("bdi", { textContent: timeRange(a) })))) : null,
        canEdit() ? h("div", { className: "rowBtns" }, btn(t("edit"), "outline", () => go("teachers", { edit: u })),
          links.length ? btn(t("setTimes"), "outline", () => go("teachers", { times: u.email })) : null, deleteButton(u)) : null);
    })));
  },

  async classes(box) {
    if (view.promote) return promoteView(box);
    if (view.edit) return classForm(box);
    const [x, students] = await Promise.all([lookups(), studentRows()]);
    if (canEdit()) box.append(h("div", { className: "toolbar" },
      btn(t("promote"), "outline", () => go("classes", { promote: true })), btn(t("addSubject"), "outline", () => go("subjects", { edit: {} }), "plus"), btn(t("addClass"), "primary", () => go("classes", { edit: {} }), "plus")));
    const teacherOf = c => x.links.filter(a => a.class_id === c.id).map(a => x.users.find(u => u.email === a.teacher_email)).filter(Boolean).map(userName);
    const setup = role === "head" ? await feeSetup() : null;
    const headings = [t("class_id"), t("students"), ...(role === "head" ? [t("teacher")] : []), ...(setup ? [t("monthlyFee")] : []), t("status")];
    const classTable = x.classRows.length ? table(headings, x.classRows.map(c => ({
      off: !c.active, open: canEdit() ? () => go("classes", { edit: c }) : null,
      cells: [h("b", { textContent: c.name }), String(students.filter(s => s.class_id === c.id && s.active !== false).length),
        ...(role === "head" ? [[...new Set(teacherOf(c))].join("، ") || "—"] : []), ...(setup ? [money((setup.classes[c.id] || {}).tuition_fee)] : []), statusBadge(c.active)]
    }))) : emptyState("classes", t("empty"));
    box.append(h("div", { className: "panels" }, card(t("classes"), classTable), card(t("subjects"), subjectTable(x))));
  },

  async subjects(box) {
    const x = await lookups();
    if (view.edit) return simpleForm(box, "subjects", [["name","text",true],["class_id","select",true, x.classRows.filter(c => c.active).map(c => [c.id, c.name])],["active","bool"]]);
    if (canEdit()) box.append(h("div", { className: "toolbar" }, btn(t("addSubject"), "primary", () => go("subjects", { edit: {} }), "plus")));
    box.append(card(null, subjectTable(x)));
  },

  async users(box) {
    if (view.edit) return userForm(box, false);
    const data = await rows("allowed_users", "email");
    if (canEdit()) box.append(h("div", { className: "toolbar" }, btn(t("addUser"), "primary", () => go("users", { edit: {} }), "plus")));
    const toggle = u => {
      const input = h("input", { type: "checkbox", role: "switch", className: "switch", checked: u.active !== false, disabled: !canEdit() || u.locked || u.owner, ariaLabel: t("active") + " " + userName(u) });
      input.onchange = async () => {
        if (!input.checked && !await ask(t("deactivateTitle"), t("deactivateText"), t("deactivate"))) { input.checked = true; return; }
        const { error } = await client.from("allowed_users").update({ active: input.checked }).eq("email", u.email);
        toast(t(error ? (/active head/.test(error.message) ? "lastHead" : "saveError") : "saved"));
        draw();
      };
      return input;
    };
    const rowButtons = u => {
      const editable = canEdit() && (!(u.locked || u.owner) || user && u.email === user.email.toLowerCase());
      const buttons = [editable && btn(t("edit"), "outline", () => go("users", { edit: u })), editable && deleteButton(u),
        role === "head" && !guest && !practice.on && !u.owner && btn(t("devPhones"), "outline", () => devicesDialog(u.email, userName(u)))].filter(Boolean);
      return buttons.length ? h("div", { className: "rowBtns" }, ...buttons) : null;
    };
    const list = card(null, table([t("users"), t("email"), t("role_field"), t("status"), t("active"), ""], data.map(u => ({
      off: u.active === false,
      cells: [h("div", { className: "who" }, avatar(userName(u)), h("span", {}, h("b", { textContent: userName(u) }), h("small", { textContent: u.email }))),
        h("bdi", { textContent: u.email }), badge(t(u.role), u.role === "head" ? "gold" : u.role === "accountant" ? "navy" : "ok"),
        statusBadge(u.active), toggle(u), rowButtons(u)]
    }))));
    list.classList.add("accounts");
    box.append(list);
  },

  async log(box) {
    await loadStaff();
    const data = await rows("activity_log", "id", false, {}, 100);
    box.append(card(null, data.length ? data.map(logRow) : emptyState("log", t("empty"))));
  },

  async settings(box) {
    const seg = h("div", { className: "lang", dir: "ltr" }, [["en","English"],["ur","اردو"]].map(([code, label]) => {
      const b = h("button", { type: "button", textContent: label, onclick: () => { setLang(code); draw(); } });
      b.dataset.lang = code; b.setAttribute("aria-pressed", code === lang);
      return b;
    }));
    const line = (label, value) => h("div", { className: "line" }, h("span", { textContent: label }), value);
    const modes = h("div", { className: "lang" }, ["auto","app","desktop"].map(mode => {
      const b = h("button", { type: "button", textContent: t("layout_" + mode), onclick: () => setLayout(mode) });
      b.setAttribute("aria-pressed", mode === layout);
      return b;
    }));
    box.append(h("div", { className: "panels" },
      card(t("settings"), guest ? null : line(t("email"), h("bdi", { textContent: user.email })), line(t("institution"), h("bdi", { textContent: SCHOOL[lang].name })), line(t("address"), h("bdi", { textContent: SCHOOL[lang].address, dir: "auto" })), line(t("language"), seg), line(t("viewMode"), modes),
        btn(t("shareApp"), "primary", shareApp), btn(t("logout"), "outline", logout)),
      card(t("updateCenter"), h("div", { className: "state" }, icon("refresh"), h("b", { textContent: t("version") + " " + APP_VERSION }),
        btn(t("checkUpdate"), "primary", async () => { if (await isCurrent()) toast(t("upToDate")); })))));
    // Everyone sees which email this is and which phones it is signed in on.
    if (!guest) box.append(card(t("devMine"), h("div", { className: "line" }, h("span", { textContent: t("email") }), h("bdi", { textContent: user.email })),
      h("p", {}, h("small", { textContent: t(role === "head" ? "devLimitHead" : "devLimit") })), await deviceList(user.email.toLowerCase())));
    if (role === "head") box.append(card(t("padTitle"), h("p", { textContent: t("padText") }), btn(t("padGet"), "primary", downloadPad, "download")));
    const lock = lockCard();
    if (lock) box.append(lock);
    const monthly = monthlyCard();
    if (monthly) box.append(monthly);
    const seal = sealCard();
    if (seal) box.append(seal);
    const backup = backupCard();
    if (backup) box.append(backup);
  }
};

// Removes an account for good. Their class assignments go with it; past records stay.
function deleteButton(u) {
  if (user && u.email === user.email.toLowerCase() || u.locked || u.owner) return null;
  return btn(t("deleteUser"), "danger", async () => {
    if (!await ask(t("deleteTitle"), userName(u) + " — " + t("deleteText"), t("deleteUser"))) return;
    const { data, error } = await client.from("allowed_users").delete().eq("email", u.email).select();
    toast(t(error ? (/active head/.test(error.message) ? "lastHead" : "dbUpdate") : data.length ? "deleted" : "dbUpdate"));
    draw();
  });
}

// The blank letter pad is a ready-made file in each school's folder.
async function downloadPad() {
  try {
    const res = await fetch("pad.pdf?v=" + APP_VERSION);
    if (!res.ok) throw new Error(res.status);
    saveBlob(await res.blob(), t("padTitle"));
  } catch (e) { toast(t("padFail")); }
}

async function shareApp() {
  const link = location.origin + location.pathname;
  const message = t("shareText") + "\n" + link + "\nAndroid APK: " + CONFIG.apk;
  menu(false);
  try {
    if (navigator.share) return await navigator.share({ title: CONFIG.code, text: message });
    await navigator.clipboard.writeText(message);
    toast(t("copied"));
  } catch (e) {
    if (e.name !== "AbortError") prompt(t("shareApp"), link);
  }
}

function subjectTable(x) {
  if (!x.subjectRows.length) return emptyState("subjects", t("empty"));
  return table([t("subject_id"), t("class_id"), t("status")], x.subjectRows.map(s => ({
    off: !s.active, open: canEdit() ? () => go("subjects", { edit: s }) : null,
    cells: [h("b", { textContent: s.name }), text(x.classes[s.class_id] || "—"), statusBadge(s.active)]
  })));
}

async function studentProfile(box) {
  const [x, list] = await Promise.all([lookups(), studentRows()]), r = list.find(s => s.id === view.id);
  if (!r) return go("students");
  if (view.course && canEdit()) return certificateForm(box, r, x);
  if (view.shahadah && canEdit()) return shahadahForm(box, r, x);
  const line = (label, value) => h("div", { className: "line" }, h("span", { textContent: label }), h("b", { textContent: value || "—", dir: "auto" }));
  const toolbar = h("div", { className: "toolbar" }, btn(t("back"), "outline", () => go("students")),
    canAdmit() ? btn(t("edit"), "primary", () => go("students", { edit: r })) : null,
    waButton(r, waMessage(r)),
    !canEdit() ? null : stateOf(r) === "active" ? btn(t("cancelAdmission"), "danger", () => go("students", { standing: r.id })) : btn(t("readmit"), "outline", () => readmit(r)));
  box.append(toolbar);
  box.append(h("div", { className: "panels profile" },
    h("div", { className: "panel center" }, avatar(r.name), h("h2", { textContent: r.name }), h("bdi", { textContent: r.student_no }), h("div", {}, stateBadge(r))),
    card(t("overview"), stateOf(r) === "active" ? null : [line(t("status"), t(stateOf(r))), line(t("statusDate"), r.status_date ? day(r.status_date) : ""), line(t("reason"), r.status_reason)], line(t("gender"), genderName(r)), line(t("father_name"), r.father_name), line(t("date_of_birth"), r.date_of_birth ? day(r.date_of_birth) : ""),
      line(t("class_id"), x.classes[r.class_id]), line(t("admission_date"), r.admission_date ? day(r.admission_date) : ""),
      line(t("guardian_name"), r.guardian_name), seesPhones() ? line(t("guardian_phone"), r.guardian_phone) : null, line(t("address"), r.address))));
  await studentExtras(box, r, x, toolbar);
  await studentComments(box, r, x);
}

// One form builder for every record. Returns the typed values to onSave, which returns an error or nothing.
function formView(box, sections, row, onSave, onCancel) {
  const inputs = {};
  const field = ([name, type, required, options]) => {
    const label = t(name === "role" ? "role_field" : name) + (required ? " *" : "");
    if (type === "bool") {
      const input = h("input", { type: "checkbox", role: "switch", className: "switch", checked: row[name] !== false });
      inputs[name] = () => input.checked;
      return h("label", { className: "field check" }, h("span", { textContent: label }), input);
    }
    if (type === "chips") {
      const picked = new Set(row[name] || []);
      inputs[name] = () => [...picked];
      return h("div", { className: "field full" }, h("span", { textContent: label }), h("div", { className: "chips" }, options.map(([value, textContent]) => {
        const chip = h("button", { type: "button", className: "chip", textContent });
        chip.setAttribute("aria-pressed", picked.has(value));
        chip.onclick = () => { picked.has(value) ? picked.delete(value) : picked.add(value); chip.setAttribute("aria-pressed", picked.has(value)); };
        return chip;
      })));
    }
    if (type === "tick") {
      const input = h("input", { type: "checkbox", className: "switch", checked: !!row[name] });
      input.name = name;
      inputs[name] = () => input.checked;
      return h("label", { className: "field check" }, h("span", { textContent: label }), input);
    }
    let input;
    if (type === "select") input = h("select", {}, h("option", { value: "", textContent: "—" }), options.map(([value, textContent]) => h("option", { value, textContent })));
    else input = h("input", { type: type === "auto" ? "text" : type, dir: "auto" });
    input.value = text(row[name]);
    input.name = name;
    input.required = !!required;
    if (type === "number") Object.assign(input, { min: /_custom$|_fee$/.test(name) ? "0" : "1", step: "any", inputMode: "decimal", dir: "ltr" });
    if (type === "auto") { input.disabled = true; input.placeholder = t("auto"); }
    else {
      // The email is the account's identity, so it cannot be edited.
      if (name === "email" && row.email) input.disabled = true;
      else inputs[name] = () => {
        const v = input.value.trim();
        if (type === "email") return v.toLowerCase();
        if (type === "date") return v || null;
        if (type === "number") return Number(v);
        if (name === "class_id") return v ? Number(v) : null;
        return v;
      };
    }
    return h("label", { className: "field" }, h("span", { textContent: label }), input);
  };
  const error = h("p", { className: "error", role: "alert" });
  const save = h("button", { type: "submit", className: "primary" }, icon("check"), h("span", { textContent: t("save") }));
  const form = h("form", {}, sections.map(([title, fields], i) => card(sections.length > 1 ? (i + 1) + ". " + t(title) : null, h("div", { className: "fields" }, fields.map(field)))),
    error, h("div", { className: "actions" }, btn(t("cancel"), "outline", onCancel), save));
  form.onsubmit = async e => {
    e.preventDefault();
    const values = Object.fromEntries(Object.entries(inputs).map(([k, get]) => [k, get()]));
    // An empty admission date means today, which the database fills in.
    if (values.admission_date === null) delete values.admission_date;
    save.disabled = true;
    const failed = await onSave(values);
    if (failed) {
      save.disabled = false;
      error.textContent = t({ missing: "fillStars", balance: "overPaid", amount: "badAmount", none: "noneToIssue", reason: "needReason", accountNeeded: "accountNeeded", otherNeeded: "otherNeeded", paidToNeeded: "paidToNeeded", badMarks: "badMarks", failGrade: "failGrade", periodSql: "periodSql", editSql: "editSql", phoneNeeded: "phoneNeeded", newSql: "newSql" }[failed.message] || (/active head/.test(failed.message) ? "lastHead" : "saveError"));
    } else { toast(t("saved")); onCancel(); }
  };
  box.append(form);
}

async function write(name, key, row, values) {
  const q = client.from(name);
  const { error } = row[key] === undefined ? await q.insert(values) : await q.update(values).eq(key, row[key]);
  return error;
}

// Choosing «Other» in any of these lists makes the explanation box compulsory.
function requireForOther(box, lists, name) {
  const form = box.querySelector("form"), input = form.elements[name], label = input.closest("label").querySelector("span");
  const plain = label.textContent.replace(/ \*$/, "");
  const show = () => { input.required = lists.some(l => form.elements[l].value === "other"); label.textContent = plain + (input.required ? " *" : ""); };
  for (const l of lists) form.elements[l].addEventListener("change", show);
  show();
}

function simpleForm(box, name, fields) {
  const page = view.page, row = view.edit;
  formView(box, [["details", fields]], row, values => write(name, "id", row, values), () => go(page));
}

async function classForm(box) {
  const row = view.edit, setup = await feeSetup();
  const fees = setup && setup.classes[row.id] || {};
  let saved = row;
  formView(box, [["details", [["name","text",true],["active","bool"]]], ...(setup ? [["fees", [["admission_fee","number"],["tuition_fee","number"]]]] : [])],
    { ...row, admission_fee: fees.admission_fee == null ? "" : Number(fees.admission_fee), tuition_fee: fees.tuition_fee == null ? "" : Number(fees.tuition_fee) },
    async ({ admission_fee, tuition_fee, ...values }) => {
      const q = client.from("classes");
      const { data, error } = await (saved.id === undefined ? q.insert(values) : q.update(values).eq("id", saved.id)).select();
      if (error) return error;
      saved = data[0];
      if (setup) return (await client.from("class_fees").upsert([{ class_id: saved.id, admission_fee, tuition_fee }], { onConflict: "class_id" })).error;
    }, () => go("classes"));
}

async function studentForm(box) {
  const x = await lookups(), row = view.edit, setup = await feeSetup();
  const own = setup && setup.students[row.id] || {};
  const choices = CONCESSIONS.map(k => [k, t("con_" + k)]);
  const start = { ...row, admission: own.admission || "full", tuition: own.tuition || "full",
    admission_custom: own.admission_custom ? Number(own.admission_custom) : "", tuition_custom: own.tuition_custom ? Number(own.tuition_custom) : "" };
  let saved = row;
  const fresh = row.id === undefined;
  // The extra answers. Null until update_4.8.sql has run: the form then works as before.
  const details = await studentDetails(row.id);
  if (!details) toast(t("dbUpdate"));
  Object.assign(start, details);
  if (fresh) start.admission_date = start.admission_date || today();
  // Stars are enforced for a new admission; older records can be corrected a little at a time.
  const must = fresh && !!details, extra = list => details ? list : [];
  formView(box, [
    ["personal", [["name","text",true],["father_name","text",must],["gender","select",true,[["m",t("boy")],["f",t("girl")]]],["date_of_birth","date",must],...extra([["bform","text",must],["no_bform","tick"]]),["address","text",must]]],
    ...(details ? [["previousStudy", [["school_class","text"],["prev_school","text"],["quran_level","select",false,QURAN_LEVELS.map(k => [k, t("q_" + k)])],["paras","text"],["leave_reason","text"]]]] : []),
    ["guardian", [["guardian_name","text",must],...extra([["cnic","text",must],["relation","text"],["occupation","text"]]),["guardian_phone","tel",must],...extra([["whatsapp_no","tel"],["emergency_no","tel"]])]],
    ...(details ? [["healthTitle", [["health","text"]]]] : []),
    ["enrolment", [["class_id","select",true, x.classRows.filter(c => c.active || c.id === row.class_id).map(c => [c.id, c.name])],["admission_date","date",must],["student_no","auto"]]],
    ...(setup ? [["feeDetails", [["admission","select",true,choices],["admission_custom","number"],["tuition","select",true,choices],["tuition_custom","number"]]]] : [])
  ], start, async ({ admission, admission_custom, tuition, tuition_custom, guardian_phone, ...values }) => {
    const form = {};
    for (const key of DETAIL_KEYS) if (key in values) { form[key] = values[key]; delete values[key]; }
    if (form.no_bform) form.bform = "";
    if (must && ([values.name, values.father_name, values.address, values.guardian_name, form.cnic, guardian_phone].some(v => !v) || !form.no_bform && !form.bform)) return { message: "missing" };
    const send = () => { const q = client.from("students"); return (saved.id === undefined ? q.insert(values) : q.update(values).eq("id", saved.id)).select(); };
    let { data, error } = await send();
    // Before update_4.1.sql has run the student is still admitted, only without boy / girl.
    if (error && /gender/.test(error.message)) { delete values.gender; ({ data, error } = await send()); if (!error) toast(t("dbUpdate")); }
    if (error) return error;
    saved = data[0];
    if (role === "head" || isOfficer()) {
      const unsaved = (await client.from("student_contacts").upsert([{ student_id: saved.id, guardian_phone }], { onConflict: "student_id" })).error;
      if (unsaved) return unsaved;
      if (details) {
        const lost = (await client.from("student_details").upsert([{ student_id: saved.id, form }], { onConflict: "student_id" })).error;
        if (lost) return lost;
      }
    }
    if (!setup) return;
    const fees = { student_id: saved.id, admission, admission_custom, tuition, tuition_custom };
    const failed = (await client.from("student_fees").upsert([fees], { onConflict: "student_id" })).error;
    if (failed || !fresh) return failed;
    // A new admission gets its admission fee invoice straight away.
    const amount = feeAmount((setup.classes[saved.class_id] || {}).admission_fee, admission, admission_custom);
    if (!amount) return;
    const made = await rows("fee_invoices", "id", true, { eq: { student_id: saved.id, title: "admission" } });
    if (!made.length) return (await client.from("fee_invoices").insert({ student_id: saved.id, month: thisMonth() + "-01", title: "admission", amount })).error;
  }, () => go("students", saved.id != null ? { id: saved.id } : {}));
  if (details) {
    // A child without a B-form yet is ticked, and the number is then not asked for.
    const f = box.querySelector("form").elements;
    const sync = () => { f.bform.disabled = f.no_bform.checked; f.bform.required = must && !f.no_bform.checked; };
    f.no_bform.onchange = sync; sync();
    for (const key of ["bform", "cnic", "guardian_phone", "whatsapp_no", "emergency_no"]) f[key].dir = "ltr";
  }
  if (!setup) return;
  // Show what the chosen class and concessions come to, as they are picked.
  const form = box.querySelector("form"), preview = h("p", { className: "feePreview" });
  const update = () => {
    const f = form.elements, cls = setup.classes[f.class_id.value] || {};
    for (const kind of ["admission", "tuition"]) f[kind + "_custom"].closest("label").hidden = f[kind].value !== "custom";
    preview.textContent = t("admissionFee") + ": " + money(feeAmount(cls.admission_fee, f.admission.value, f.admission_custom.value)) +
      "    " + t("monthlyFee") + ": " + money(feeAmount(cls.tuition_fee, f.tuition.value, f.tuition_custom.value));
  };
  form.querySelector(".actions").before(preview);
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  update();
}

// Bring a teacher's assignment rows in line with the chosen classes and subjects.
async function assign(email, classIds, subjectIds, x) {
  const wanted = new Map();
  for (const s of x.subjectRows.filter(s => subjectIds.includes(s.id))) wanted.set(s.class_id + ":" + s.id, { teacher_email: email, class_id: s.class_id, subject_id: s.id });
  for (const c of classIds) if (![...wanted.values()].some(a => a.class_id === c)) wanted.set(c + ":", { teacher_email: email, class_id: c, subject_id: null });
  for (const a of x.links.filter(a => a.teacher_email === email)) {
    const key = a.class_id + ":" + (a.subject_id || "");
    if (wanted.has(key)) { wanted.delete(key); continue; }
    const { error } = await client.from("assignments").delete().eq("id", a.id);
    if (error) return error;
  }
  for (const a of wanted.values()) {
    const { error } = await client.from("assignments").insert(a);
    if (error) return error;
  }
}

async function userForm(box, teacher) {
  const x = await lookups(), page = view.page, row = view.edit;
  const links = x.links.filter(a => a.teacher_email === row.email);
  const start = { ...row, classIds: links.map(a => a.class_id), subjectIds: links.map(a => a.subject_id).filter(Boolean) };
  const fields = [["full_name","text",true],["email","email",true]];
  if (!teacher) fields.push(["role","select",true, ["teacher","accountant",...(CONFIG.v4 ? ["admission_officer"] : []),"head"].map(r => [r, t(r)])]);
  fields.push(["active","bool"]);
  if (teacher) fields.push(["classIds","chips",false, x.classRows.filter(c => c.active).map(c => [c.id, c.name])],
    ["subjectIds","chips",false, x.subjectRows.filter(s => s.active).map(s => [s.id, s.name + " — " + text(x.classes[s.class_id])])]);
  let saved = row, assigned = false;
  formView(box, [["details", fields]], start, async values => {
    const { classIds, subjectIds, ...account } = values;
    if (teacher) account.role = "teacher";
    const failed = await write("allowed_users", "email", saved, account);
    // The new role needs the database update (update_4.0.sql) first.
    if (failed) return /role_check/.test(failed.message) ? { message: t("dbUpdate") } : failed;
    // If assigning fails, a second try must update the account instead of adding it again.
    saved = { ...saved, ...account };
    if (teacher) {
      const error = await assign(saved.email, classIds, subjectIds, x);
      if (!error) assigned = classIds.length + subjectIds.length > 0;
      return error;
    }
  }, () => assigned ? go("teachers", { times: saved.email }) : go(page));
}

// Logging out from the lock screen must not stop to ask: the lock is already gone by then.
async function logout(forced) {
  if (forced !== true && !guest && myQueue().length && !await ask(t("logout"), t("offLogout"), t("logout"))) return;
  if (!guest && client) { await releaseDevice(); await client.auth.signOut({ scope: "local" }); }
  toLogin();
}

// Redraws every visible string, so switching needs no reload.
function render() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  document.title = t("title");
  document.querySelectorAll("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
  document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  $("msg").textContent = [msgKey ? t(msgKey) : "", authError].filter(Boolean).join(" — ");
  $("role").textContent = guest ? t("guest") : role ? t(role) : "";
  $("who").textContent = guest ? t("guest") : fullName || (user ? (user.user_metadata && user.user_metadata.full_name) || t(role || "staffMember") : "");
  if (guest) $("role").textContent = t("head");
  $("meAvatar").textContent = Array.from($("who").textContent)[0] || "";
  $("sideName").textContent = $("who").textContent;
  $("sideRole").textContent = $("role").textContent;
  // The Google account this person signed in with.
  $("sideEmail").textContent = guest || !user ? "" : user.email;
  $("topSearch").placeholder = t("searchTop");
  $("topSearch").setAttribute("aria-label", t("searchTop"));
  $("layoutBtn").textContent = t(isApp() ? "toDesktop" : "toApp");
  drawNav();
  $("demoNote").hidden = !guest;
}

// The choice is kept on this device and, once signed in, on the user's account.
function setLang(next, save = true) {
  lang = next;
  try { localStorage.setItem("lang", lang); } catch (e) {}
  render();
  paintPractice();
  if (save && client && user) client.auth.updateUser({ data: { lang } }).catch(() => {});
}

function show(name) {
  screen = name;
  SCREENS.forEach(s => $(s).hidden = s !== name);
  document.body.classList.toggle("in", name === "app");
  menu(false);
}

// GitHub Pages lets the phone keep the start page for a while, so after an update the app could open the old
// copy and ask to update again. Fetching it with "reload" replaces the kept copy.
const freshen = () => fetch(location.pathname, { cache: "reload" }).then(r => r.text()).catch(() => {});

async function isCurrent() {
  try {
    const res = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    latest = (await res.json()).version;
  } catch (e) { goOffline(); return false; }
  if (latest !== APP_VERSION) { show("update"); return false; }
  return true;
}

function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = fail;
    document.head.appendChild(s);
  });
}

// This phone's own random number; it is not tied to anything about the person or the handset.
let madeDeviceId = "";
function deviceId() {
  try {
    let id = localStorage.getItem("tqcDevice");
    if (!id) localStorage.setItem("tqcDevice", id = madeDeviceId || crypto.randomUUID());
    return id;
  } catch (e) { return madeDeviceId = madeDeviceId || crypto.randomUUID(); }
}
function deviceLabel() {
  const ua = navigator.userAgent, find = list => (list.find(([re]) => re.test(ua)) || [, ""])[1];
  return [find([[/Android/, "Android"], [/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Windows/, "Windows"], [/Macintosh/, "Mac"], [/Linux/, "Linux"]]),
    find([[/SamsungBrowser/, "Samsung"], [/Edg/, "Edge"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]])].filter(Boolean).join(" · ");
}
// "ok", "full", "full_head", "removed" or "notAllowed". Before update_6.0.sql is run there is no limit.
async function claimDevice() {
  const { data, error } = await client.rpc("claim_device", { p_device: deviceId(), p_label: deviceLabel() });
  if (!error) return data;
  if (error.code === "PGRST202" || error.code === "42883" || /could not find the function/i.test(error.message || "")) return "ok";
  throw error;
}
// Never holds up signing out: without a connection the Head Admin can remove the phone later.
async function releaseDevice() {
  try { await Promise.race([client.rpc("release_device", { p_device: deviceId() }), new Promise(done => setTimeout(done, 4000))]); } catch (e) { }
}
// The phones an email is signed in on, each with a Remove button.
async function deviceList(email, removed) {
  const box = h("div", { className: "devices" });
  const fill = async () => {
    const { data, error } = await client.rpc("list_devices", { p_email: email });
    if (error) return box.replaceChildren(h("p", { textContent: t("dbUpdate") }));
    box.replaceChildren(...(data.length ? data.map(d => h("div", { className: "line" },
      h("span", {}, h("bdi", { textContent: d.label || t("devOne") }), h("small", { textContent: (d.this_one ? t("devThis") : t("devLast") + " " + day(d.last_seen.slice(0, 10))) })),
      d.this_one ? null : btn(t("devRemove"), "outline", async () => {
        const { data: done, error: failed } = await client.rpc("remove_device", { p_email: email, p_device: d.device_id });
        if (failed || !done) return toast(t("saveError"));
        toast(t("saved"));
        if (removed) removed(); else fill();
      }))) : [h("p", { textContent: t("devNone") })]));
  };
  await fill();
  return box;
}
async function devicesDialog(email, name) {
  const d = h("dialog", {}, h("h3", { textContent: t("devPhones") + " — " + name }), await deviceList(email),
    h("div", { className: "actions" }, btn(t("mbClose2"), "outline", () => d.close())));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}
// The Head Admin on a fourth phone: remove an old one here, or go back.
async function deviceFull(email) {
  toLogin("devFullHead");
  let done = false;
  const d = h("dialog", {}, h("h3", { textContent: t("devPhones") }), h("p", { textContent: t("devFullHead") }),
    await deviceList(email, () => { done = true; d.close(); }),
    h("div", { className: "actions" }, btn(t("cancel"), "outline", () => d.close())));
  d.onclose = async () => {
    d.remove();
    if (done) return start();
    await client.auth.signOut({ scope: "local" }); toLogin("devFullHead");
  };
  document.body.append(d);
  d.showModal();
}

function toLogin(key = "") {
  lockClose(); unlocked = false;
  if (!key) keep("tqcOffline");
  user = null; role = null; guest = false; msgKey = key; fullName = ""; view = { page: "home" }; trail = [];
  if (channel) { client.removeChannel(channel); channel = null; }
  $("view").replaceChildren();
  showPractice(false);
  render(); show("login");
}

// Live updates: redraw when the database changes, but never over an open form.
function listen() {
  if (channel) return;
  channel = client.channel("db").on("postgres_changes", { event: "*", schema: "public" }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (!view.edit && !view.times && !view.course && !view.shahadah && !document.querySelector("dialog") && !document.activeElement.matches("input,select,textarea")) draw(); }, 500);
  }).subscribe();
}

async function start() {
  show("status");
  const library = client ? null : window.supabase ? Promise.resolve(true) : loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2").then(() => true, () => false);
  // The version is asked while the saved sign-in is read, so neither waits for the other.
  const version = isCurrent();
  if (!CONFIG.url || !CONFIG.key) { if (await version) { toLogin("notSet"); $("loginBtn").disabled = true; } return; }
  try {
    if (!client) {
      if (!await library) { if (!await version) return; throw new Error("library failed to load"); }
      client = practiceClient(supabase.createClient(CONFIG.url, CONFIG.key));
    }
    const signedIn = client.auth.getSession();
    signedIn.catch(() => {});
    if (!await version) return;
    const { data: { session }, error: sessionError } = await signedIn;
    // A saved sign-in that could not be renewed for lack of a connection is still signed in.
    if (sessionError && sessionError.name === "AuthRetryableFetchError") { goOffline(); return; }
    if (!session) { toLogin(authError ? "error" : ""); return; }
    const email = session.user.email.toLowerCase();
    showPractice(false);
    // At most 2 phones per email (Head Admin: 3). The database refuses the rest.
    const slot = await claimDevice();
    if (slot === "removed" || slot === "full") { await client.auth.signOut({ scope: "local" }); toLogin(slot === "full" ? "devFull" : "devRemoved"); return; }
    if (slot === "full_head") { deviceFull(email); return; }
    const { data, error } = await client.from("allowed_users").select("*").eq("email", email).maybeSingle();
    if (error) throw error;
    if (!data || data.active === false || !PAGES[data.role]) {
      await client.auth.signOut({ scope: "local" });
      toLogin("notAllowed");
      return;
    }
    user = session.user; role = data.role; fullName = data.full_name || ""; msgKey = ""; authError = "";
    showPractice(!!data.owner);
    const saved = user.user_metadata && user.user_metadata.lang;
    if (saved === "ur" || saved === "en") setLang(saved, false); else setLang(lang);
    await sendQueue();
    show("app"); listen(); go("home"); lockStart(); warmShell(); ownerAccount = !!data.owner; saveOffline(ownerAccount); monthCheck();
  } catch (e) {
    // A weak connection must not look like being signed out.
    if (!navigator.onLine || /fetch|network|load/i.test(e && (e.message || e.type) || "")) goOffline();
    else toLogin("error");
  }
}
addEventListener("online", () => { if (screen === "offline") start(); });

document.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => {
  if (screen === "offwork") { setLang(b.dataset.lang, false); drawOffline(); } else { setLang(b.dataset.lang); draw(); }
});
$("menuBtn").append(icon("menu"));
$("backBtn").append(icon("back"));
$("backBtn").onclick = goBack;
$("menuBtn").onclick = () => menu(!$("app").classList.contains("open"));
$("scrim").onclick = () => menu(false);
document.addEventListener("keydown", e => { if (e.key === "Escape") menu(false); });
// Reload past the cache, keeping what Google sign-in put in the address.
$("updateBtn").onclick = async () => {
  $("updateBtn").disabled = true;
  await freshen();
  const p = new URLSearchParams(location.search);
  p.set("v", latest); p.set("t", Date.now());
  location.replace(location.pathname + "?" + p + location.hash);
};
$("retryBtn").onclick = start;
$("loginBtn").onclick = () => client.auth.signInWithOAuth({
  provider: "google",
  options: { redirectTo: location.origin + location.pathname }
});
$("logoutBtn").onclick = logout;
$("shareBtn").onclick = shareApp;
$("layoutBtn").onclick = () => setLayout(isApp() ? "desktop" : "app");
$("topSearch").onkeydown = e => {
  if (e.key !== "Enter") return;
  go("students", { query: e.target.value });
  e.target.value = "";
};
// Guest mode: the Head Admin screens over sample data, read-only, with no database access.
$("guestBtn").onclick = () => {
  guest = true; role = "head"; msgKey = "";
  show("app"); render(); go("home");
};

// Re-check when the app comes back to the screen, and every 5 minutes.
async function recheck() {
  if (screen === "app" || screen === "login") await isCurrent();
  if (screen !== "app" || guest || !navigator.onLine) return;
  const slot = await claimDevice().catch(() => "ok");
  if (slot !== "removed") return;
  await client.auth.signOut({ scope: "local" }); toLogin("devRemoved");
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) recheck(); });
setInterval(recheck, 5 * 60 * 1000);

render();
freshen();
start();
