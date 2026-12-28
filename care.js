// Parent numbers (Head Admin only), teachers' comments, WhatsApp and backups.

// Students with the parent's number attached. The database gives numbers to the Head Admin only,
// and in TQC also to the accountant (read only).
const seesPhones = () => role === "head" || role === "admission_officer" || (role === "accountant" && !!CONFIG.challan);
async function studentRows() {
  const head = seesPhones();
  // Until the database update has run there is no contacts table; the number is then still on the student.
  const [students, contacts] = await Promise.all([rows("students", "name"), head && !guest ? rows("student_contacts", "student_id").catch(() => null) : []]);
  if (guest || !contacts) return students;
  const phones = Object.fromEntries(contacts.map(c => [c.student_id, c.guardian_phone]));
  return students.map(s => ({ ...s, guardian_phone: head ? phones[s.id] || "" : "" }));
}

// Pakistani numbers are typed as 03xx…; WhatsApp needs the country code.
function waNumber(phone) {
  let n = String(phone || "").replace(/[^\d+]/g, "");
  if (n.startsWith("+")) n = n.slice(1);
  else if (n.startsWith("00")) n = n.slice(2);
  else if (n.startsWith("0")) n = "92" + n.slice(1);
  else if (n.length === 10 && n.startsWith("3")) n = "92" + n;
  return /^\d{10,15}$/.test(n) ? n : "";
}
function waButton(s, message) {
  if (!seesPhones() || guest || !waNumber(s.guardian_phone)) return null;
  return h("a", { className: "wa", target: "_blank", rel: "noopener", textContent: t("whatsapp"),
    href: "https://wa.me/" + waNumber(s.guardian_phone) + "?text=" + encodeURIComponent((practiceDirty() ? t("practiceTag") + "\n" : "") + message) });
}
// Boy or girl is recorded on the student, so it works for separate and mixed classes alike.
Object.assign(TEXT.ur, { everyone: "سب", boys: "طلبہ", girls: "طالبات", sonOf: "ولد", daughterOf: "بنت", waAboutBoy: "آپ کے بیٹے کے بارے میں", waAboutGirl: "آپ کی بیٹی کے بارے میں", noGender: "ان طلبہ میں طالب / طالبہ نہیں لکھا:" });
Object.assign(TEXT.en, { everyone: "All", boys: "Boys", girls: "Girls", sonOf: "Son of", daughterOf: "Daughter of", waAboutBoy: "About your son", waAboutGirl: "About your daughter", noGender: "Students without boy / girl:" });
const byWord = (s, boy, girl, unset) => t(s.gender === "f" ? girl : s.gender === "m" ? boy : unset);
const genderName = s => s.gender ? byWord(s, "boy", "girl") : "";
const parentLabel = s => byWord(s, "sonOf", "daughterOf", "father_name");
const inGroup = (s, group) => !group || s.gender === group;
const groupName = group => group ? t(group === "f" ? "girls" : "boys") : "";
const genderChips = (current, pick) => h("div", { className: "chips genderChips" }, [["", "everyone"], ["m", "boys"], ["f", "girls"]].map(([value, label]) => {
  const b = h("button", { type: "button", className: "chip", textContent: t(label), onclick: () => pick(value) });
  b.setAttribute("aria-pressed", (current || "") === value);
  return b;
}));
const waMessage = (s, note) => [t("waHello"), byWord(s, "waAboutBoy", "waAboutGirl", "waAbout") + " " + s.name + ":", note || "", SCHOOL[lang].name].filter(Boolean).join("\n");

// One comment, with what each role may do with it.
function commentItem(c, s, x) {
  const head = role === "head";
  const item = h("div", { className: "donation" },
    h("div", { className: "line" }, h("b", { textContent: s ? s.name + (x.classes[s.class_id] ? " — " + x.classes[s.class_id] : "") : "", dir: "auto" }),
      badge(t(c.resolved ? "resolved" : "open"), c.resolved ? "ok" : "gold")),
    h("p", { textContent: c.note, dir: "auto" }),
    h("small", { textContent: (head ? nameOf(c.created_by) + " · " : "") + new Date(c.created_at).toLocaleString(locale()) }),
    c.resolved && c.resolve_note ? h("p", { textContent: t("outcome") + ": " + c.resolve_note, dir: "auto" }) : null);
  if (head && s) {
    const note = h("input", { type: "text", placeholder: t("outcomeHint"), ariaLabel: t("outcome"), dir: "auto" });
    item.append(c.resolved ? "" : note, h("div", { className: "toolbar" }, waButton(s, waMessage(s, c.note)),
      c.resolved ? null : btn(t("markResolved"), "primary", async () => {
        const { error } = await client.from("student_comments").update({ resolved: true, resolve_note: note.value.trim() }).eq("id", c.id);
        toast(t(error ? "saveError" : "saved")); if (!error) draw();
      }, "check")));
  }
  return item;
}

function commentForm(s) {
  const note = h("textarea", { rows: 3, placeholder: t("commentHint"), ariaLabel: t("comment"), dir: "auto" });
  const send = btn(t("sendToHead"), "primary", async () => {
    if (!note.value.trim()) return toast(t("commentEmpty"));
    send.disabled = true;
    const { error } = await client.from("student_comments").insert({ student_id: s.id, note: note.value.trim() });
    send.disabled = false;
    toast(t(error ? "saveError" : "commentSent")); if (!error) { note.value = ""; draw(); }
  }, "check");
  return h("div", {}, note, h("div", { className: "toolbar" }, send));
}

// Comments on the student's own page.
async function studentComments(box, s, x) {
  if (guest || (role !== "head" && role !== "teacher")) return;
  try {
    const list = await rows("student_comments", "id", false, { eq: { student_id: s.id } });
    box.append(card(t("comments"), commentForm(s), list.map(c => commentItem(c, s, x))));
  } catch (e) { box.append(card(t("comments"), emptyState("refresh", t("dbUpdate")))); }
}

async function commentsView(box) {
  if (guest) return box.append(card(null, emptyState("comments", t("empty"))));
  const [x, students, list] = await Promise.all([lookups(), studentRows(), rows("student_comments", "id", false)]);
  const byStudent = Object.fromEntries(students.map(s => [s.id, s]));
  const open = list.filter(c => !c.resolved), done = list.filter(c => c.resolved);
  if (role === "teacher") box.append(card(null, h("p", { textContent: t("commentHow") })));
  box.append(card(t("open") + " (" + open.length + ")", open.length ? open.map(c => commentItem(c, byStudent[c.student_id], x)) : emptyState("comments", t("noComments"))));
  if (done.length) box.append(card(t("resolved") + " (" + done.length + ")", done.slice(0, 50).map(c => commentItem(c, byStudent[c.student_id], x))));
}

// ---------- Backup ----------
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(bytes) { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

// A zip without compression, which is all an .xlsx file needs to be.
function zip(files) {
  const enc = new TextEncoder(), out = [], central = [];
  const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [...u16(n & 0xffff), ...u16(n >>> 16)];
  let offset = 0;
  for (const [name, content] of files) {
    const data = enc.encode(content), id = enc.encode(name);
    const common = [...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(33), ...u32(crc32(data)), ...u32(data.length), ...u32(data.length), ...u16(id.length), ...u16(0)];
    const local = new Uint8Array([...u32(0x04034b50), ...common]);
    out.push(local, id, data);
    central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), id);
    offset += local.length + id.length + data.length;
  }
  const size = central.reduce((n, p) => n + p.length, 0);
  const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(size), ...u32(offset), ...u16(0)]);
  return new Blob([...out, ...central, end], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// sheets: [name, [[heading, ...], [value, ...]]]. Text is stored as text, so nothing is run as a formula.
function xlsx(sheets, rtl) {
  const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const col = i => (i >= 26 ? col(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + i % 26);
  const cell = (v, r, i) => typeof v === "number" ? `<c r="${col(i)}${r}"><v>${v}</v></c>`
    : `<c r="${col(i)}${r}" t="inlineStr"><is><t xml:space="preserve">${xml(v == null ? "" : v)}</t></is></c>`;
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns = "http://schemas.openxmlformats.org/", main = ns + "spreadsheetml/2006/main", rel = ns + "officeDocument/2006/relationships";
  return zip([
    ["[Content_Types].xml", head + `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` + sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") + "</Types>"],
    ["_rels/.rels", head + `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", head + `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>` + sheets.map((s, i) => `<sheet name="${xml(s[0].replace(/[\\/?*\[\]:]/g, " ").slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") + "</sheets></workbook>"],
    ["xl/_rels/workbook.xml.rels", head + `<Relationships xmlns="${ns}package/2006/relationships">` + sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") + "</Relationships>"],
    ...sheets.map(([, data], i) => [`xl/worksheets/sheet${i + 1}.xml`, head + `<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"${rtl ? ' rightToLeft="1"' : ""}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols><col min="1" max="${data[0].length}" width="20" customWidth="1"/></cols><sheetData>` + data.map((row, r) => `<row r="${r + 1}">` + row.map((v, j) => cell(v, r + 1, j)).join("") + "</row>").join("") + "</sheetData></worksheet>"])
  ]);
}

const BACKUP_TABLES = [["allowed_users","email"],["classes","id"],["subjects","id"],["students","id"],["student_contacts","student_id"],["assignments","id"],["attendance","id"],["test_marks","id"],
  ["class_fees","class_id"],["student_fees","student_id"],["fee_invoices","id"],["fee_payments","id"],["donations","id"],["expenses","id"],["student_comments","id"],["activity_log","id"],["staff_attendance","id"],["staff_holidays","date"],["messages","id"],["staff_salaries","email"],["salary_payments","id"],["student_details","student_id"],["donation_edits","id"]];
const backupKey = "tqcBackup" + (CONFIG.code === "TQC" ? "" : "-" + CONFIG.code);
function lastBackup() { try { return Number(localStorage.getItem(backupKey)) || 0; } catch (e) { return 0; } }

function saveFile(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// Every table, read in full. If any one fails, nothing is saved: half a backup is worse than none.
async function readAll() {
  if (practiceDirty()) clearPractice();  // a backup holds only what is really saved
  const lists = await Promise.all(BACKUP_TABLES.map(([name, key]) => /^(staff_|messages|salary_|student_details|donation_edits)/.test(name) ? rows(name, key).catch(() => []) : rows(name, key)));  // absent until update_4.4.sql
  return Object.fromEntries(BACKUP_TABLES.map(([name], i) => [name, lists[i]]));
}

function backupSheets(d) {
  const by = (list, key = "id") => Object.fromEntries(list.map(r => [r[key], r]));
  const classes = by(d.classes), subjects = by(d.subjects), students = by(d.students), invoices = by(d.fee_invoices), phones = by(d.student_contacts, "student_id");
  const cls = id => (classes[id] || {}).name || "", st = id => students[id] || {}, who = id => [st(id).student_no || "", st(id).name || ""];
  const sheet = (title, headings, data) => [t(title), [headings.map(k => t(k)), ...data]];
  const num = v => Number(v) || 0;
  return [
    sheet("students", ["student_no","name","father_name","class_id","date_of_birth","admission_date","guardian_name","guardian_phone","address","status"],
      d.students.map(s => [s.student_no, s.name, s.father_name, cls(s.class_id), s.date_of_birth, s.admission_date, s.guardian_name, (phones[s.id] || {}).guardian_phone, s.address, t(stateOf(s))])),
    sheet("attendance", ["date","student_no","name","class_id","status"], d.attendance.map(a => [a.date, ...who(a.student_id), cls(a.class_id), t(a.status)])),
    sheet("marks", ["date","student_no","name","class_id","subject_id","test","total","obtained"],
      d.test_marks.map(m => [m.date, ...who(m.student_id), cls(m.class_id), (subjects[m.subject_id] || {}).name, m.title, num(m.total), num(m.obtained)])),
    sheet("fees", ["invoice","student_no","name","month","description","amount","paid","balance"],
      d.fee_invoices.map(i => [i.invoice_no, ...who(i.student_id), String(i.month).slice(0, 7), feeTitle(i), num(i.amount), num(i.paid), balance(i)])),
    sheet("payments", ["receiptNo","invoice","name","date","amount","method","account"],
      d.fee_payments.map(p => [p.receipt_no, (invoices[p.invoice_id] || {}).invoice_no, st((invoices[p.invoice_id] || {}).student_id).name, p.paid_on, num(p.amount), t(p.method), p.account])),
    sheet("donations", ["receiptNo","date","donor_name","donor_phone","fund","method","account","ref_no","amount","status"],
      d.donations.map(r => [num(r.receipt_no), r.received_on, r.donor_name, r.donor_phone, fundName(r), t(r.method), r.account, r.ref_no, num(r.amount), r.cancelled ? t("stampCancelled") : ""])),
    sheet("expenses", ["date","category","paid_to","note","fund","method","account","amount","status"],
      d.expenses.map(e => [e.spent_on, t("cat_" + e.category), e.paid_to, e.note, fundLabel(e.fund), t(e.method), e.account, num(e.amount), e.cancelled ? t("stampCancelled") : ""])),
    sheet("comments", ["date","student_no","name","comment","outcome"], d.student_comments.map(c => [String(c.created_at).slice(0, 10), ...who(c.student_id), c.note, c.resolve_note])),
    sheet("r_staff", ["date","email","inAt","outAt","status","reason"], d.staff_attendance.map(a => [a.date, a.email, a.check_in ? timeOf(a.check_in) : "", a.check_out ? timeOf(a.check_out) : "", dayState(a) ? t(dayState(a)) : "", a.reason || ""])),
    sheet("r_holidays", ["date","description"], d.staff_holidays.map(a => [a.date, a.title])),
    sheet("salary", ["month","name","monthlySalary","netPay","status"], d.salary_payments.map(p => [String(p.month).slice(0, 7), p.name, num(p.base), num(p.net), p.cancelled ? t("stampCancelled") : t("salaryPaid")])),
    sheet("messages", ["date","fromName","toName","comment"], d.messages.map(m => [String(m.created_at).slice(0, 10), m.from_email, m.to_email || t("headAdminName"), m.body])),
    sheet("users", ["full_name","email","role_field","active"], d.allowed_users.map(u => [u.full_name, u.email, t(u.role), u.active ? t("active") : t("inactive")]))
  ];
}

async function makeBackup(kind) {
  toast(t("preparingBackup"));
  try {
    const data = await readAll();
    if (kind === "excel") saveFile(xlsx(backupSheets(data), lang === "ur"), CONFIG.code.replace(/ /g, "-") + "-" + today() + ".xlsx");
    else saveFile(new Blob([JSON.stringify({ app: CONFIG.code, version: APP_VERSION, made: new Date().toISOString(), tables: data })], { type: "application/json" }), CONFIG.code.replace(/ /g, "-") + "-full-backup-" + today() + ".json");
    try { localStorage.setItem(backupKey, Date.now()); } catch (e) {}
    toast(t("downloaded"));
  } catch (e) { toast(t("backupError")); }
}

function backupCard() {
  if (role !== "head" || guest) return null;
  const button = (kind, label, style) => btn(t(label), style, async e => {
    const b = e.currentTarget; b.disabled = true;
    try { await makeBackup(kind); } finally { b.disabled = false; }
  }, "download");
  return card(t("backup"), h("p", { textContent: t("backupText") }),
    h("p", {}, h("small", { textContent: t("lastBackup") + ": " + (lastBackup() ? day(new Date(lastBackup())) : t("never")) })),
    h("div", { className: "toolbar" }, button("excel", "backupExcel", "primary"), button("full", "backupFull", "outline")),
    h("p", {}, h("small", { textContent: t("mbAnytime") })),
    h("div", { className: "toolbar" }, btn(t("mbGet"), "outline", async e => {
      const b = e.currentTarget, month = today().slice(0, 7); b.disabled = true; toast(t("preparing"));
      try {
        const pdf = new File([toPdf(await drawPages({ ...monthDoc(await readAll(), month), sample: guest }))], monthReportName(month) + ".pdf", { type: "application/pdf" });
        saveFile(pdf, pdf.name); toast(t("downloaded"));
        if (navigator.canShare && navigator.canShare({ files: [pdf] })) offerShare(pdf, true);
      }
      catch (err) { toast(t("pdfError")); }
      finally { b.disabled = false; }
    }, "download"), btn(t("mbWa"), "outline", async e => {
      const b = e.currentTarget, month = today().slice(0, 7); b.disabled = true; toast(t("preparing"));
      try { offerShare(new File([toPdf(await drawPages({ ...monthDoc(await readAll(), month), sample: guest }))], monthReportName(month) + ".pdf", { type: "application/pdf" })); }
      catch (err) { toast(t("pdfError")); }
      finally { b.disabled = false; }
    }, "chat")),
    ...(practice.on ? [h("div", { className: "toolbar" }, btn(t("mbTry"), "primary", () => monthCheck(true)))] : []));
}
// The dashboard reminds the Head Admin when a week has passed.
const backupReminder = () => role === "head" && !guest && Date.now() - lastBackup() > 7 * 864e5
  ? card(t("backup"), h("p", { textContent: t("backupDue") }), btn(t("backupNow"), "primary", () => go("settings"), "download")) : null;

// Month-end backup: on the last day of each month the Head Admin is asked to download the full backup and email it to
// themselves. "Later" works twice; after that both are needed. Kept per device; a failure never locks them out.
Object.assign(TEXT.ur, { mbTitle: "مہینے کا بیک اپ", mbText: "اپنے ادارے کا سارا ریکارڈ محفوظ کر لیں: بیک اپ ڈاؤن لوڈ بھی کریں اور اپنی ای میل پر بھی بھیجیں۔", mbMust: "اب دونوں کام لازمی ہیں۔", mbDown: "بیک اپ ڈاؤن لوڈ کریں", mbMail: "اپنی ای میل پر بھیجیں", mbLater: "بعد میں", mbWait: "بیک اپ تیار ہو رہا ہے…", mbHow: "اگلے خانے میں Gmail چنیں، اپنی ای میل لکھیں اور Send دبائیں۔", mbDone: "الحمدللہ، بیک اپ مکمل ہو گیا۔", mbFail: "ای میل نہیں کھل سکی۔ دوبارہ کوشش کریں۔" });
Object.assign(TEXT.en, { mbTitle: "Monthly backup", mbText: "Save your institute's records: download the backup and also send it to your own email.", mbMust: "Both are needed now.", mbDown: "Download backup", mbMail: "Send to my email", mbLater: "Later", mbWait: "Preparing the backup…", mbHow: "In the next box choose Gmail, type your own email and press Send.", mbDone: "Backup complete.", mbFail: "Email could not be opened. Please try again." });

// The report's file name starts with the school and its month, so each month is easy to find in Downloads.
const monthReportName = month => (CONFIG.code + " " + monthName(month) + " " + t("mbFile")).replace(/[\\/:*?"<>|#&'،,]+/g, " ").trim().replace(/\s+/g, "-");
// The backup the Head Admin can read: a summary of the month, then the lists behind it.
function monthDoc(d, month) {
  const num = v => Number(v) || 0, sum = (list, f) => list.reduce((n, x) => n + num(f(x)), 0);
  const inMonth = v => String(v || "").slice(0, 7) === month;
  const classes = Object.fromEntries(d.classes.map(c => [c.id, c.name])), students = Object.fromEntries(d.students.map(s => [s.id, s]));
  const phones = Object.fromEntries(d.student_contacts.map(p => [p.student_id, p.guardian_phone])), invoices = Object.fromEntries(d.fee_invoices.map(i => [i.id, i]));
  const st = id => students[id] || {}, active = d.students.filter(s => stateOf(s) === "active");
  const paid = d.fee_payments.filter(p => inMonth(p.paid_on)), gifts = d.donations.filter(x => !x.cancelled && inMonth(x.received_on));
  const spent = d.expenses.filter(x => !x.cancelled && inMonth(x.spent_on)), salaries = d.salary_payments.filter(x => !x.cancelled && inMonth(x.month));
  const owing = d.fee_invoices.filter(i => balance(i) > 0), marks = d.attendance.filter(a => inMonth(a.date));
  const got = sum(paid, p => p.amount), given = sum(gifts, x => x.amount), out = sum(spent, x => x.amount);
  const count = (list, status) => String(list.filter(a => a.status === status).length);
  const table = (title, columns, rows, foot) => ({ type: "table", title: t(title), columns: columns.map(([k, w]) => [t(k), w]), rows, foot });
  return {
    title: t("mbReport"), showAddress: true,
    band: [t("mbOf") + " " + monthName(month), t("mbFrom") + " " + day(month + "-01") + " " + t("mbTill") + " " + day(new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).toISOString().slice(0, 10))],
    blocks: [
      { type: "cards", title: t("mbSummary"), items: [
        [t("mbActive"), String(active.length), CONFIG.colors.navy], [t("mbNew"), String(d.students.filter(s => inMonth(s.admission_date)).length), "#1f7a4d"], [t("mbStaff"), String(d.allowed_users.filter(u => u.active && !u.owner).length), "#1d4e89"],
        [t("mbFees"), money(got), "#1f7a4d"], [t("mbGifts"), money(given), "#1f7a4d"], [t("mbSpent"), money(out), "#a23b2a"],
        [t("mbNet"), money(got + given - out), got + given - out < 0 ? "#a23b2a" : "#1f7a4d"], [t("mbPaidSalary"), money(sum(salaries, x => x.net)), "#8a6a12"], [t("mbOwed"), money(sum(owing, balance)), "#a23b2a"]] },
      ...monthCharts(spent, sum, got, given, out),
      table("students", [["student_no", 2], ["name", 3], ["father_name", 3], ["class_id", 2], ["guardian_phone", 3], ["status", 2]],
        d.students.map(s => [ltr(s.student_no || ""), s.name, s.father_name, classes[s.class_id], ltr(phones[s.id] || ""), t(stateOf(s))]),
        [t("mbTotal"), ltr(d.students.length), "", "", "", ""]),
      table("attendance", [["class_id", 4], ["present", 2], ["absent", 2], ["late", 2]],
        d.classes.map(c => { const list = marks.filter(a => a.class_id === c.id); return [c.name, count(list, "present"), count(list, "absent"), count(list, "late")]; }),
        [t("mbTotal"), count(marks, "present"), count(marks, "absent"), count(marks, "late")]),
      table("payments", [["date", 2], ["receiptNo", 2], ["name", 4], ["method", 2], ["amount", 2]],
        paid.map(p => [day(p.paid_on), ltr(p.receipt_no), st((invoices[p.invoice_id] || {}).student_id).name, t(p.method), money(p.amount)]),
        [t("mbTotal"), "", "", "", money(got)]),
      table("mbOwedList", [["name", 4], ["class_id", 3], ["month", 2], ["balance", 2]],
        owing.map(i => [st(i.student_id).name, classes[st(i.student_id).class_id], ltr(String(i.month).slice(0, 7)), money(balance(i))]),
        [t("mbTotal"), "", "", money(sum(owing, balance))]),
      table("donations", [["date", 2], ["receiptNo", 2], ["donor_name", 4], ["fund", 2], ["amount", 2]],
        gifts.map(x => [day(x.received_on), ltr(x.receipt_no), x.donor_name, fundName(x), money(x.amount)]),
        [t("mbTotal"), "", "", "", money(given)]),
      table("expenses", [["date", 2], ["category", 2], ["paid_to", 4], ["amount", 2]],
        spent.map(x => [day(x.spent_on), t("cat_" + x.category), x.paid_to, money(x.amount)]),
        [t("mbTotal"), "", "", money(out)]),
      table("salary", [["name", 4], ["monthlySalary", 2], ["netPay", 2]], salaries.map(x => [x.name, money(x.base), money(x.net)]),
        [t("mbTotal"), money(sum(salaries, x => x.base)), money(sum(salaries, x => x.net))]),
      { type: "checks", title: t("mbTodo"), items: monthChecks(d, month, active, owing) },
      { type: "sign", labels: [t("head")] }
    ]
  };
}
// Where the money went: each kind of spending from the most to the least, and income beside spending.
function monthCharts(spent, sum, got, given, out) {
  const kinds = [...new Set(spent.map(x => x.category))].map(k => [k, sum(spent.filter(x => x.category === k), x => x.amount)]).sort((a, b) => b[1] - a[1]);
  const bars = kinds.map(([k, v], i) => {
    const tag = kinds.length < 2 ? "" : i === 0 ? " — " + t("mbMost") : i === kinds.length - 1 ? " — " + t("mbLeast") : "";
    return [t("cat_" + k), v, money(v) + "  " + ltr(Math.round(v / out * 100) + "%") + tag, i === 0 ? "#a23b2a" : i === kinds.length - 1 ? "#1f7a4d" : "#b8860b"];
  });
  return [
    ...(bars.length ? [{ type: "bars", title: t("mbWhere"), items: bars }] : []),
    { type: "bars", title: t("mbInOut"), items: [[t("mbFees"), got, money(got), "#1f7a4d"], [t("mbGifts"), given, money(given), "#1d4e89"], [t("mbSpent"), out, money(out), "#a23b2a"]] }
  ];
}
Object.assign(TEXT.ur, { mbWhere: "خرچ کہاں ہوا؟", mbInOut: "آمدن اور خرچ", mbMost: "سب سے زیادہ", mbLeast: "سب سے کم" });
Object.assign(TEXT.en, { mbWhere: "Where was money spent?", mbInOut: "Income and spending", mbMost: "most", mbLeast: "least" });

// A phone only shares right after a tap, so a ready PDF gets its own WhatsApp button.
// saved: it is already downloaded; if not, it is downloaded when sharing cannot be used.
function offerShare(pdf, saved) {
  if (!(navigator.canShare && navigator.canShare({ files: [pdf] }))) return saved || saveFile(pdf, pdf.name);
  const d = h("dialog", {}, h("h3", { textContent: t("pdfReady") }), h("p", { textContent: t(saved ? "pdfSaved" : "pdfSend") }),
    h("div", { className: "actions" }, btn(t("mbWa"), "primary", async () => {
      try { await navigator.share({ files: [pdf], title: pdf.name }); }
      catch (e) { if (e.name !== "AbortError") { if (!saved) saveFile(pdf, pdf.name); toast(t("mbShareFail")); } }
      d.close();
    }, "chat"), btn(t("mbClose2"), "outline", () => d.close())));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}
// What still needs doing, worked out from the records: ticked when there is nothing left, with the number when there is.
function monthChecks(d, month, active, owing) {
  const have = (list, key) => new Set(list.map(x => x[key]));
  const billed = have(d.fee_invoices.filter(i => String(i.month).slice(0, 7) === month), "student_id");
  const phoned = have(d.student_contacts.filter(p => String(p.guardian_phone || "").trim()), "student_id");
  const marked = have(d.attendance.filter(a => String(a.date).slice(0, 7) === month), "class_id");
  const paid = have(d.salary_payments.filter(p => !p.cancelled && String(p.month).slice(0, 7) === month), "email");
  const busy = have(d.assignments, "teacher_email");
  const check = (key, left) => ({ label: t(key), ok: !left, note: left ? t("mbLeft") + ": " + ltr(left) : t("mbOk") });
  return [
    check("mbcFees", active.filter(s => !billed.has(s.id)).length),
    check("mbcOwed", new Set(owing.map(i => i.student_id)).size),
    check("mbcPhone", active.filter(s => !phoned.has(s.id)).length),
    check("mbcClass", active.filter(s => !s.class_id).length),
    check("mbcAttendance", d.classes.filter(c => c.active !== false && !marked.has(c.id)).length),
    check("mbcSalary", d.staff_salaries.filter(x => num0(x.amount) > 0 && !paid.has(x.email)).length),
    check("mbcTeacher", d.allowed_users.filter(u => u.active && u.role === "teacher" && !busy.has(u.email)).length),
    // Empty boxes for the head's own notes, filled in by hand on the printed page.
    ...[1, 2, 3].map(() => ({ label: t("mbOwn") }))
  ];
}
const num0 = v => Number(v) || 0;
Object.assign(TEXT.ur, { mbTotal: "کل ٹوٹل", mbTodo: "کرنے والے کام (✓ مکمل، خالی خانہ = توجہ چاہیے)", mbLeft: "باقی", mbOk: "مکمل", mbcFees: "سب طلبہ کی اس مہینے کی فیس جاری ہوئی", mbcOwed: "تمام طلبہ کی فیس وصول ہو گئی", mbcPhone: "سب طلبہ کے والدین کا فون درج ہے", mbcClass: "ہر طالب علم کلاس میں شامل ہے", mbcAttendance: "ہر کلاس کی حاضری لگی", mbcSalary: "سب کی تنخواہ ادا ہوئی", mbcTeacher: "ہر استاد کو کلاس دی گئی", mbOwn: "دوسرا کام: ..................................................." });
Object.assign(TEXT.en, { mbTotal: "Total", mbTodo: "Things to do (✓ done, empty box = needs attention)", mbLeft: "Left", mbOk: "Done", mbcFees: "This month's fee issued to every student", mbcOwed: "All fees collected", mbcPhone: "Every student has a parent's phone", mbcClass: "Every student is in a class", mbcAttendance: "Attendance marked for every class", mbcSalary: "All salaries paid", mbcTeacher: "Every teacher has a class", mbOwn: "Other task: ..................................................." });
Object.assign(TEXT.ur, { devPhones: "موبائل", billPhoto: "بل / رسید کی تصویر (اختیاری)", billChoose: "تصویر لیں یا چنیں", billCheck: "تصویر دیکھ لیں، پڑھی نہ جائے تو دوبارہ لیں۔", billDrop: "تصویر ہٹائیں", billSee: "رسید دیکھیں", billAdd: "رسید لگائیں", billShare: "شیئر / WhatsApp", billReplace: "تصویر بدلیں", billBad: "تصویر نہیں کھل سکی۔", billNone: "پہلے تصویر چنیں۔", billFailed: "خرچ محفوظ ہو گیا ہے مگر تصویر نہیں لگی۔ فہرست میں «رسید لگائیں» سے دوبارہ لگائیں۔", otherNeeded: "«دیگر» چنا ہے تو تفصیل لکھنا لازمی ہے۔", devMine: "آپ کا اکاؤنٹ اور موبائل", devLimit: "ایک ای میل زیادہ سے زیادہ 2 موبائل پر چل سکتی ہے۔", devLimitHead: "ہیڈ ایڈمن کی ای میل زیادہ سے زیادہ 3 موبائل پر چل سکتی ہے۔", devOne: "موبائل", devThis: "یہی موبائل", devLast: "آخری بار:", devRemove: "ہٹائیں", devNone: "کوئی موبائل لاگ اِن نہیں۔", devFull: "یہ ای میل پہلے ہی 2 موبائل پر لاگ اِن ہے۔ کسی ایک سے لاگ آؤٹ کریں، یا ہیڈ ایڈمن سے رابطہ کریں۔", devFullHead: "یہ ای میل پہلے ہی 3 موبائل پر لاگ اِن ہے۔ نیا موبائل چلانے کے لیے ایک پرانا ہٹائیں۔", devRemoved: "یہ موبائل ہٹا دیا گیا ہے۔ دوبارہ لاگ اِن کریں۔" });
Object.assign(TEXT.en, { devPhones: "Phones", billPhoto: "Bill / receipt photo (optional)", billChoose: "Take or choose a photo", billCheck: "Check it can be read; if not, take it again.", billDrop: "Remove photo", billSee: "See receipt", billAdd: "Add receipt", billShare: "Share / WhatsApp", billReplace: "Change photo", billBad: "The photo could not be opened.", billNone: "Choose a photo first.", billFailed: "The expense is saved, but the photo was not attached. Add it from the list with «Add receipt».", otherNeeded: "You chose «Other», so please write what it is.", devMine: "Your account and phones", devLimit: "One email works on at most 2 phones.", devLimitHead: "The Head Admin's email works on at most 3 phones.", devOne: "Phone", devThis: "This phone", devLast: "Last used:", devRemove: "Remove", devNone: "Not signed in on any phone.", devFull: "This email is already signed in on 2 phones. Sign out on one of them, or ask the Head Admin.", devFullHead: "This email is already signed in on 3 phones. Remove an old one to use this phone.", devRemoved: "This phone was removed. Please sign in again." });
Object.assign(TEXT.ur, { padTitle: "خالی پیڈ", padText: "ادارے کے لوگو اور پتے والا خالی لیٹر پیڈ (A4)۔", padGet: "خالی پیڈ ڈاؤن لوڈ کریں", padFail: "پیڈ ڈاؤن لوڈ نہیں ہوا۔ انٹرنیٹ چیک کریں۔" });
Object.assign(TEXT.en, { padTitle: "Blank letter pad", padText: "A blank A4 letter pad with the institute's logo and address.", padGet: "Download blank pad", padFail: "The pad could not be downloaded. Check your internet." });
Object.assign(TEXT.ur, { mbFile: "رپورٹ", mbGet: "اس مہینے کی رپورٹ PDF", mbAnytime: "مکمل رپورٹ (خلاصہ، خاکے، ٹوٹل اور باقی کام) جب چاہیں:", mbOf: "رپورٹ برائے ماہ", mbFrom: "مدت:", mbTill: "تا", mbReport: "ماہانہ مکمل رپورٹ", mbSummary: "خلاصہ", mbActive: "کل طلبہ", mbNew: "نئے داخلے", mbStaff: "عملہ", mbFees: "وصول فیس", mbGifts: "عطیات", mbSpent: "اخراجات", mbNet: "آمدن منفی خرچ", mbPaidSalary: "ادا شدہ تنخواہ", mbOwed: "بقایا فیس", mbOwedList: "بقایا فیس والے طلبہ" });
Object.assign(TEXT.en, { mbFile: "Report", mbGet: "This month's report PDF", mbAnytime: "The full report (summary, charts, totals and what is left to do), any time:", mbOf: "Report for", mbFrom: "Period:", mbTill: "to", mbReport: "Monthly Full Report", mbSummary: "Summary", mbActive: "Students", mbNew: "New admissions", mbStaff: "Staff", mbFees: "Fees received", mbGifts: "Donations", mbSpent: "Expenses", mbNet: "Income less spending", mbPaidSalary: "Salaries paid", mbOwed: "Unpaid fees", mbOwedList: "Students with unpaid fees" });

const MONTH_FIRST = "2026-12", MONTH_LATER = 2, monthKey = backupKey + "-month";
// The month whose backup is due on a given day (YYYY-MM-DD): this month on its last day, otherwise the one before.
function dueMonth(date) {
  const d = new Date(date + "T00:00:00Z"), next = new Date(d.getTime() + 864e5);
  if (next.getUTCDate() !== 1) d.setUTCDate(0);
  return d.toISOString().slice(0, 7);
}
function monthState(month) {
  try { const s = JSON.parse(localStorage.getItem(monthKey)); if (s && s.month === month) return s; } catch (e) {}
  return { month, later: 0, laterAt: 0, saved: false, sent: false };
}
const keepMonth = s => { try { localStorage.setItem(monthKey, JSON.stringify(s)); } catch (e) {} };

let monthBusy = false, monthTry = null;
// preview: the developer's practice mode shows the popup on any day, with dummy records, and remembers nothing on the phone.
async function monthCheck(preview = false) {
  if (monthBusy || role !== "head" || guest || (!preview && (practice.on || ownerAccount || !navigator.onLine))) return;
  const month = preview ? today().slice(0, 7) : dueMonth(today());
  if (preview && (!monthTry || (monthTry.saved && monthTry.sent))) monthTry = { month, later: 0, laterAt: 0, saved: false, sent: false };
  const state = preview ? monthTry : monthState(month), keep = () => { if (!preview) keepMonth(state); };
  if (!preview && (month < MONTH_FIRST || (state.saved && state.sent) || Date.now() - state.laterAt < 3 * 36e5)) return;
  // Wait behind the fingerprint lock or any other box.
  if ($("lockScreen") || document.querySelector("dialog[open]")) { setTimeout(() => monthCheck(preview), 3000); return; }
  monthBusy = true;
  let text, file, pdf;
  try {
    const data = await readAll();
    text = JSON.stringify({ app: CONFIG.code, version: APP_VERSION, made: new Date().toISOString(), tables: data });
    // Phones only let a few file types be shared, so the emailed copy is the same backup as a .txt file.
    file = new File([text], monthReportName(month) + "-data.txt", { type: "text/plain" });
    pdf = new File([toPdf(await drawPages({ ...monthDoc(data, month), sample: preview }))], monthReportName(month) + ".pdf", { type: "application/pdf" });
  } catch (e) { monthBusy = false; return; }   // no complete backup now; ask again next time
  if ($("lockScreen") || document.querySelector("dialog[open]")) { monthBusy = false; setTimeout(() => monthCheck(preview), 3000); return; }

  const canMail = !!(navigator.canShare && navigator.canShare({ files: [pdf, file] }));
  if (!canMail) state.sent = true;             // this browser cannot attach a file: the download is enough
  let failed = false, finished = false;
  const must = () => (state.later >= MONTH_LATER || state.tapped) && !failed;
  const d = h("dialog", {});
  const finish = () => { finished = true; monthBusy = false; d.close(); d.remove(); };
  const paint = () => {
    keep();
    if (state.saved && state.sent) { toast(t("mbDone")); return finish(); }
    d.dataset.stay = must() ? "1" : "";
    d.replaceChildren(h("h3", { textContent: t("mbTitle") }), h("p", { textContent: t("mbText") }),
      ...(must() ? [h("p", {}, h("b", { textContent: t("mbMust") }))] : []),
      ...(canMail && !state.sent ? [h("p", {}, h("small", { textContent: t("mbHow") }))] : []),
      h("div", { className: "actions" },
        btn((state.saved ? "✓ " : "") + t("mbDown"), state.saved ? "outline" : "primary", () => {
          state.tapped = true;
          saveFile(pdf, pdf.name);
          if (!preview) try { localStorage.setItem(backupKey, Date.now()); } catch (e) {}
          state.saved = true; paint();
        }, "download"),
        ...(canMail ? [btn((state.sent ? "✓ " : "") + t("mbMail"), state.sent ? "outline" : "primary", async () => {
          state.tapped = true;
          try { await navigator.share({ files: [pdf, file], title: pdf.name }); state.sent = true; }
          catch (e) { if (e.name !== "AbortError") { failed = true; toast(t("mbFail")); } }
          paint();
        }),
        // WhatsApp gets the report only, never the data file with every record in it.
        btn((state.whatsapp ? "✓ " : "") + t("mbWa"), "outline", async () => {
          state.tapped = true;
          try { await navigator.share({ files: [pdf], title: pdf.name }); state.whatsapp = true; }
          catch (e) { if (e.name !== "AbortError") { failed = true; toast(t("mbShareFail")); } }
          paint();
        }, "chat")] : []),
        ...(must() ? [] : [btn(t("mbLater"), "outline", () => { state.later++; state.laterAt = Date.now(); keep(); finish(); })]),
        ...(preview ? [btn(t("mbClose"), "outline", () => finish())] : [])));
  };
  d.addEventListener("cancel", e => { e.preventDefault(); });
  d.addEventListener("close", () => { if (!finished) d.showModal(); });
  document.body.append(d);
  d.showModal();
  paint();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) monthCheck(); });
Object.assign(TEXT.ur, { mbTry: "مہینے والا پیغام دیکھیں (نمونہ)", mbClose: "نمونہ بند کریں" });
Object.assign(TEXT.en, { mbTry: "Try the month-end message (sample)", mbClose: "Close sample" });
Object.assign(TEXT.ur, { mbWa: "واٹس ایپ پر بھیجیں", pdfReady: "PDF تیار ہے", pdfSaved: "فائل موبائل میں محفوظ ہو گئی ہے۔ واٹس ایپ پر بھیجنی ہو تو بٹن دبائیں، پھر واٹس ایپ چنیں۔", pdfSend: "بٹن دبائیں، پھر واٹس ایپ چنیں۔", mbClose2: "بند کریں", mbShareFail: "شیئر نہیں کھل سکا۔ دوبارہ کوشش کریں۔" });
Object.assign(TEXT.en, { mbWa: "Send on WhatsApp", pdfReady: "The PDF is ready", pdfSaved: "Saved on this phone. To send it on WhatsApp, tap the button and choose WhatsApp.", pdfSend: "Tap the button, then choose WhatsApp.", mbClose2: "Close", mbShareFail: "Sharing could not be opened. Please try again." });
