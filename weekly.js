// The weekly summary email (update_4.9.sql). The app writes a small Google Apps Script with the school's own details;
// the Head Admin pastes it once into script.google.com on their own Gmail, and Google sends the email every week.
Object.assign(TEXT.ur, { wkTitle: "رپورٹ ای میل", wkMonth: "ماہانہ رپورٹ", wkAbout: "ادارے کا خلاصہ خود آپ کی ای میل پر آئے گا: ہر ہفتے کی شام، اور ہر مہینے کی آخری تاریخ کو۔", wkMake: "ای میل کا کوڈ بنائیں", wkAsk: "نیا کوڈ بنانے سے پہلے والا کوڈ بند ہو جائے گا۔", wkReady: "کوڈ تیار ہے۔ اسے کاپی کر کے script.google.com پر پیسٹ کریں۔ یہ کوڈ کسی کو نہ بھیجیں۔", wkCopy: "کوڈ کاپی کریں", wkOpen: "script.google.com کھولیں",
  wkSubject: "ہفتہ وار رپورٹ", wkStudents: "طلبہ", wkActive: "کل طلبہ", wkJoined: "نئے داخلے", wkLeft: "چھوڑنے والے", wkAttendance: "طلبہ کی حاضری", wkClass: "کلاس", wkPresent: "حاضر", wkAbsent: "غیر حاضر", wkLate: "دیر سے", wkStaff: "عملے کی حاضری", wkName: "نام", wkLeave: "رخصت", wkMoney: "حساب", wkFees: "وصول فیس", wkPending: "کل بقایا فیس", wkDonations: "عطیات", wkExpenses: "اخراجات", wkNone: "کوئی اندراج نہیں" });
Object.assign(TEXT.en, { wkTitle: "Report emails", wkMonth: "Monthly report", wkAbout: "A summary of the institute arrives in your email by itself: every Saturday evening, and on the last day of each month.", wkMake: "Make the email code", wkAsk: "Making a new code stops the old one.", wkReady: "The code is ready. Copy it and paste it at script.google.com. Do not send this code to anyone.", wkCopy: "Copy the code", wkOpen: "Open script.google.com",
  wkSubject: "Weekly report", wkStudents: "Students", wkActive: "All students", wkJoined: "New admissions", wkLeft: "Left", wkAttendance: "Student attendance", wkClass: "Class", wkPresent: "Present", wkAbsent: "Absent", wkLate: "Late", wkStaff: "Staff attendance", wkName: "Name", wkLeave: "Leave", wkMoney: "Accounts", wkFees: "Fees received", wkPending: "All unpaid fees", wkDonations: "Donations", wkExpenses: "Expenses", wkNone: "Nothing recorded" });

// These functions run inside Google Apps Script, not in the app: their text is copied into the code.
function sendReport() { send(false); }

// Runs every evening and sends only on the last day of the month.
function sendMonthly() {
  if (Utilities.formatDate(new Date(Date.now() + 86400000), "Asia/Karachi", "d") === "1") send(true);
}

function send(monthly) {
  const r = JSON.parse(UrlFetchApp.fetch(SETTINGS.url + "/rest/v1/rpc/weekly_report", { method: "post", contentType: "application/json",
    headers: { apikey: SETTINGS.key }, payload: JSON.stringify({ report_key: SETTINGS.report, monthly }) }).getContentText());
  const L = SETTINGS.words, side = SETTINGS.rtl ? "right" : "left", name = monthly ? L.wkMonth : L.wkSubject;
  const esc = v => String(v).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const money = v => "<span dir='ltr'>PKR " + Number(v).toLocaleString("en-US") + "</span>";
  const cell = (tag, v) => "<" + tag + " style='border:1px solid #999;padding:6px 10px;text-align:" + side + "'>" + v + "</" + tag + ">";
  const table = (head, list) => !list.length ? "<p>" + L.wkNone + "</p>" : "<table style='border-collapse:collapse;width:100%'>" +
    (head ? "<tr>" + head.map(v => cell("th", v)).join("") + "</tr>" : "") + list.map(row => "<tr>" + row.map(v => cell("td", v)).join("") + "</tr>").join("") + "</table>";
  const title = t => "<h3 style='margin:20px 0 8px'>" + t + "</h3>";
  const html = "<div dir='" + (SETTINGS.rtl ? "rtl" : "ltr") + "' style='font-family:sans-serif;max-width:600px;font-size:15px;line-height:1.8'>" +
    "<h2 style='margin:0'>" + esc(SETTINGS.name) + "</h2><p style='margin:0'>" + name + ": <span dir='ltr'>" + r.from + " — " + r.to + "</span></p>" +
    title(L.wkStudents) + table(null, [[L.wkActive, r.students], [L.wkJoined, r.joined], [L.wkLeft, r.left]]) +
    title(L.wkAttendance) + table([L.wkClass, L.wkPresent, L.wkAbsent, L.wkLate], r.classes.map(c => [esc(c.name), c.present, c.absent, c.late])) +
    title(L.wkStaff) + table([L.wkName, L.wkPresent, L.wkLeave, L.wkAbsent], r.staff.map(s => [esc(s.name), s.present, s.leave, s.absent])) +
    title(L.wkMoney) + table(null, [[L.wkFees, money(r.fees)], [L.wkPending, money(r.pending)], [L.wkDonations, money(r.donations)], [L.wkExpenses, money(r.expenses)]]) +
    "</div>";
  MailApp.sendEmail({ to: SETTINGS.to, subject: SETTINGS.name + " — " + name + " " + r.to, htmlBody: html });
}

function weeklyScript(report) {
  const words = {};
  for (const key of Object.keys(TEXT[lang])) if (key.startsWith("wk")) words[key] = TEXT[lang][key];
  const settings = { url: CONFIG.url, key: CONFIG.key, report, to: user.email, name: SCHOOL[lang].name, rtl: lang === "ur", words };
  return "// " + SCHOOL.en.name + " — weekly report. Do not share this code.\n" +
    "// Run \"setup\" once. It sends both reports now; then weekly on Saturday at 6 pm and monthly on the last day at 7 pm (Pakistan).\n" +
    "function setup() {\n" +
    "  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));\n" +
    "  ScriptApp.newTrigger(\"sendReport\").timeBased().onWeekDay(ScriptApp.WeekDay.SATURDAY).atHour(18).inTimezone(\"Asia/Karachi\").create();\n" +
    "  ScriptApp.newTrigger(\"sendMonthly\").timeBased().everyDays(1).atHour(19).inTimezone(\"Asia/Karachi\").create();\n" +
    "  send(false);\n" +
    "  send(true);\n" +
    "}\n\n" +
    "const SETTINGS = " + JSON.stringify(settings, null, 2) + ";\n\n" + [sendReport, sendMonthly, send].join("\n\n") + "\n";
}

function weeklyCard() {
  if (guest || practice.on || role !== "head") return null;
  const make = btn(t("wkMake"), "primary", async () => {
    if (!await ask(t("wkTitle"), t("wkAsk"), t("wkMake"))) return;
    const { data, error } = await client.rpc("make_report_key");
    if (error || !data) return toast(t("dbUpdate"));
    const area = h("textarea", { className: "scriptCode", readOnly: true, value: weeklyScript(data), dir: "ltr", rows: 8 });
    const d = h("dialog", {}, h("h3", { textContent: t("wkTitle") }), h("p", { textContent: t("wkReady") }), area,
      h("div", { className: "actions" }, btn(t("wkCopy"), "primary", async () => {
        try { await navigator.clipboard.writeText(area.value); } catch (e) { area.select(); document.execCommand("copy"); }
        toast(t("copied"));
      }), btn(t("wkOpen"), "outline", () => window.open("https://script.google.com/home/projects/create", "_blank", "noopener")),
      btn(t("back"), "outline", () => d.close())));
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
    area.blur(); area.scrollTop = 0;
  });
  return card(t("wkTitle"), [h("p", { textContent: t("wkAbout") }), h("div", { className: "actions" }, make)]);
}
