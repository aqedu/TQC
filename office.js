// Parents' reports (Head Admin) and expenses with fund balances (Head Admin and Accountant).

// ---------- Parents' reports ----------
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
function period(kind, date) {
  if (kind === "daily") return [date, date];
  if (kind === "weekly") return [addDays(date, -6), date];
  return [date.slice(0, 7) + "-01", monthEnd(date.slice(0, 7))];
}

function parentData(s, d, x) {
  const mine = list => list.filter(r => r.student_id === s.id);
  const att = mine(d.attendance), count = k => att.filter(a => a.status === k).length;
  return {
    present: count("present"), absent: count("absent"), late: count("late"),
    absentDates: att.filter(a => a.status === "absent").map(a => a.date).sort(),
    tests: mine(d.marks).map(m => ({ date: m.date, subject: d.subjects[m.subject_id] || "", title: m.title, got: Number(m.obtained), total: Number(m.total) })),
    notes: mine(d.comments).map(c => c.note),
    due: mine(d.invoices).reduce((n, i) => n + Math.max(0, balance(i)), 0),
    cls: x.classes[s.class_id] || ""
  };
}

function parentMessage(s, r, label, withFee, withNotes) {
  const lines = [t("waHello"), label, t("student") + ": " + s.name + (r.cls ? " (" + r.cls + ")" : "")];
  lines.push(r.present + r.absent + r.late ? [t("present") + ": " + r.present, t("absent") + ": " + r.absent, t("late") + ": " + r.late].join("، ") : t("noAttendance"));
  if (r.absentDates.length) lines.push(t("absentDates") + ": " + r.absentDates.map(day).join("، "));
  for (const m of r.tests) lines.push(m.subject + " — " + m.title + ": " + m.got + "/" + m.total);
  if (withNotes) for (const n of r.notes) lines.push(t("teacherNote") + ": " + n);
  if (withFee && r.due > 0) lines.push(t("unpaidFee") + ": " + money(r.due));
  lines.push(SCHOOL[lang].name);
  return lines.join("\n");
}

function parentDoc(s, r, label, withFee, withNotes) {
  const blocks = [{ type: "pairs", items: [[t("student"), s.name], [t("father_name"), s.father_name], [t("student_no"), ltr(s.student_no)], [t("class_id"), r.cls]] },
    { type: "pairs", title: t("attendance"), items: [[t("present"), String(r.present)], [t("absent"), String(r.absent)], [t("late"), String(r.late)], ...(r.absentDates.length ? [[t("absentDates"), r.absentDates.map(day).join("، ")]] : [])] }];
  if (r.tests.length) blocks.push({ type: "table", title: t("marks"), columns: [[t("date"), 1.3], [t("subject_id"), 1.5], [t("test"), 2], [t("obtained"), 1], [t("total"), 1]],
    rows: r.tests.map(m => [day(m.date), m.subject, m.title, String(m.got), String(m.total)]) });
  if (withNotes && r.notes.length) blocks.push({ type: "pairs", title: t("teacherNote"), items: r.notes.map((n, i) => [String(i + 1), n]) });
  if (withFee && r.due > 0) blocks.push({ type: "totals", items: [[t("unpaidFee"), money(r.due)]] });
  blocks.push({ type: "sign", labels: [t("head"), t("guardian")] });
  return { title: t("parentReport"), subtitle: label, blocks };
}

// Opens the phone's share sheet with the PDF, so it can go straight to WhatsApp; otherwise downloads it.
async function sharePdf(name, doc) {
  toast(t("preparing"));
  try {
    const blob = toPdf(await drawPages(doc));
    const file = new File([blob], (CONFIG.code + " " + name).replace(/[\\/:*?"<>|#&']+/g, " ").replace(/\s+/g, "-") + ".pdf", { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    saveBlob(blob, name);
  } catch (e) { toast(t("pdfError")); }
}

Object.assign(TEXT.ur, { keepTitle: "رسید: ڈاؤن لوڈ یا واٹس ایپ (اپنی مرضی سے)", getPdf: "PDF ڈاؤن لوڈ", getImage: "تصویر ڈاؤن لوڈ" });
Object.assign(TEXT.en, { keepTitle: "Receipt: download or send, if you wish", getPdf: "Download PDF", getImage: "Download picture" });
// draw() gives the pages: { pages: [canvas], landscape }.
const docPages = doc => () => drawPages({ ...doc(), sample: guest });
const fileName = (name, ext) => (CONFIG.code + " " + name).replace(/[\\/:*?"<>|#&']+/g, " ").trim().replace(/\s+/g, "-") + ext;
const busyButton = (label, kind, glyph, work) => btn(t(label), kind, async e => {
  const b = e.currentTarget; b.disabled = true;
  try { toast(t("preparing")); await work(); } catch (err) { toast(t("pdfError")); } finally { b.disabled = false; }
}, glyph);
// Pictures are looked at first too.
async function previewImages(name, pages) {
  const files = await Promise.all(pages.map(async (canvas, i) => {
    const blob = await new Promise((done, fail) => canvas.toBlob(b => b ? done(b) : fail(new Error("image")), "image/jpeg", 0.92));
    return new File([blob], fileName(name + (pages.length > 1 ? " " + (i + 1) : ""), ".jpg"), { type: "image/jpeg" });
  }));
  showPreview(pages, "pvImage", () => {
    for (const file of files) {
      const a = h("a", { href: URL.createObjectURL(file), download: file.name });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    toast(t("downloaded"));
  }, files);
}
const imageButton = (name, draw) => busyButton("getImage", "outline", "download", async () => previewImages(name, (await draw()).pages));
const pdfOnlyButton = (name, draw) => busyButton("getPdf", "outline", "download", async () => saveBlob(toPdf(await draw()), name));
const waPdfButton = (name, draw) => busyButton("mbWa", "outline", "chat", async () => {
  const blob = toPdf(await draw()), file = new File([blob], fileName(name, ".pdf"), { type: "application/pdf" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  saveBlob(blob, name);
});
const keepCard = (name, draw) => card(t("keepTitle"), h("div", { className: "toolbar" }, pdfOnlyButton(name, draw), imageButton(name, draw), waPdfButton(name, draw)));
// A designed receipt picture is centred on an A4 page so the PDF does not stretch it.
function onA4(canvas) {
  const landscape = canvas.width > canvas.height, ratio = 842 / 595, page = document.createElement("canvas");
  page.width = landscape ? Math.max(canvas.width, Math.round(canvas.height * ratio)) : Math.max(canvas.width, Math.round(canvas.height / ratio));
  page.height = Math.round(landscape ? page.width / ratio : page.width * ratio);
  const c = page.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, page.width, page.height);
  c.drawImage(canvas, (page.width - canvas.width) / 2, (page.height - canvas.height) / 2);
  return { pages: [page], landscape };
}

async function reportsView(box) {
  if (role !== "head") return go("home");
  view.kind = view.kind || "weekly"; view.date = view.date || today(); view.fee = view.fee !== false; view.notes = !!view.notes;
  const [from, to] = period(view.kind, view.date);
  const range = { gte: { date: from }, lte: { date: to } };
  const [x, students, attendance, marks, comments, invoices] = await Promise.all([lookups(), studentRows(),
    rows("attendance", "id", true, range), rows("test_marks", "id", true, range),
    guest ? [] : rows("student_comments", "id").catch(() => []), rows("fee_invoices", "id")]);
  const classes = x.classRows.filter(c => c.active);
  if (!classes.length) return box.append(card(null, emptyState("classes", t("empty"))));
  if (!classes.some(c => String(c.id) === view.cls)) view.cls = String(classes[0].id);
  const d = { attendance, marks, invoices, subjects: x.subjects,
    comments: comments.filter(c => { const on = String(c.created_at).slice(0, 10); return on >= from && on <= to; }) };
  const label = t("report_" + view.kind) + " — " + (view.kind === "daily" ? day(to) : view.kind === "weekly" ? day(from) + " " + t("to") + " " + day(to) : monthName(to));
  const tick = (key, text_) => {
    const input = h("input", { type: "checkbox", role: "switch", className: "switch", checked: view[key], onchange: () => { view[key] = input.checked; draw(); } });
    return h("label", { className: "field check" }, h("span", { textContent: t(text_) }), input);
  };
  box.append(card(null, h("div", { className: "chips" }, ["daily", "weekly", "monthly"].map(k => {
      const b = h("button", { type: "button", className: "chip", textContent: t("report_" + k), onclick: () => { view.kind = k; draw(); } });
      b.setAttribute("aria-pressed", view.kind === k);
      return b;
    })),
    h("div", { className: "filters" }, chooser(view.cls, t("class_id"), classes.map(c => [String(c.id), c.name]), v => { view.cls = v; draw(); }),
      picker("date", view.date, t("date"), v => { view.date = !v || v > today() ? today() : v; draw(); })),
    tick("fee", "includeFee"), tick("notes", "includeNotes"), h("small", { textContent: label })));
  const mine = students.filter(s => String(s.class_id) === view.cls && stateOf(s) === "active");
  box.append(card(null, mine.length ? mine.map(s => {
    const r = parentData(s, d, x);
    const share = btn(t("sharePdf"), "outline", async () => { share.disabled = true; try { await sharePdf(t("parentReport") + " " + s.student_no + " " + to, parentDoc(s, r, label, view.fee, view.notes)); } finally { share.disabled = false; } }, "download");
    return h("div", { className: "donation" }, h("div", { className: "line" }, h("b", { textContent: s.name, dir: "auto" }),
        h("small", { textContent: [t("present") + " " + r.present, t("absent") + " " + r.absent, t("late") + " " + r.late].join(" · ") })),
      h("div", { className: "toolbar" }, waButton(s, parentMessage(s, r, label, view.fee, view.notes)) || h("small", { textContent: t("noNumber") }), share));
  }) : emptyState("students", t("noStudents"))));
}

// ---------- Expenses ----------
// ---------- Photo of a bill on an expense (update_6.1.sql). Always optional. ----------
// The photo is made small on the phone: long side 1280px, about 150 KB, still readable.
async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let blob;
    for (const [side, quality] of [[1280, .62], [1280, .5], [1280, .4], [1100, .4], [1000, .38]]) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = h("canvas", { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) });
      const g = canvas.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", quality));
      if (blob.size <= 150000) break;
    }
    return blob;
  } finally { URL.revokeObjectURL(url); }
}
const asDataUrl = blob => new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); });
// null until update_6.1.sql has run: the bill buttons then stay hidden.
async function billRows() {
  if (guest) return null;
  if (practice.on) return practice.tables.expense_bills = practice.tables.expense_bills || [];
  try { return await rows("expense_bills", "expense_id"); } catch (e) { return null; }
}
// Developer practice keeps the picture in the phone's memory only; nothing is sent.
async function storeBill(expenseId, blob) {
  let path;
  if (practice.on) path = await asDataUrl(blob);
  else {
    path = expenseId + "-" + Date.now() + ".jpg";
    const { error } = await client.storage.from("bills").upload(path, blob, { contentType: "image/jpeg" });
    if (error) return error;
  }
  return (await client.from("expense_bills").upsert([{ expense_id: expenseId, path }], { onConflict: "expense_id" })).error;
}
// A button that opens the camera or gallery and shows the small copy that will be kept.
function billPicker(picked) {
  const preview = h("div", { className: "billPreview" });
  const input = h("input", { type: "file", accept: "image/*", hidden: true, name: "bill", onchange: async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      const blob = await shrinkPhoto(file);
      picked(blob);
      preview.replaceChildren(h("img", { src: await asDataUrl(blob), alt: "" }),
        h("small", { textContent: ltr(Math.max(1, Math.round(blob.size / 1000)) + " KB") + " — " + t("billCheck") }),
        btn(t("billDrop"), "outline", () => { picked(null); preview.replaceChildren(); }));
    } catch (e) { toast(t("billBad")); }
  } });
  return h("div", { className: "field full billField" }, h("span", { textContent: t("billPhoto") }),
    btn(t("billChoose"), "outline", () => input.click()), input, preview);
}
async function showBill(bill, replace) {
  let blob;
  if (bill.path.startsWith("data:")) blob = await (await fetch(bill.path)).blob();
  else {
    const { data, error } = await client.storage.from("bills").download(bill.path);
    if (error) return toast(t("billBad"));
    blob = data;
  }
  const src = URL.createObjectURL(blob), file = new File([blob], CONFIG.code + "-bill-" + bill.expense_id + ".jpg", { type: "image/jpeg" });
  // The buttons sit above the picture, so Close is in reach however large the picture is.
  const d = h("dialog", { className: "billView" }, h("h3", { textContent: t("billPhoto") }),
    h("div", { className: "actions" }, btn(t("mbClose2"), "primary", () => d.close()),
      navigator.canShare && navigator.canShare({ files: [file] }) ? btn(t("billShare"), "outline", () => navigator.share({ files: [file] }).catch(() => {})) : null,
      replace ? btn(t("billReplace"), "outline", () => { d.close(); replace(); }) : null),
    h("img", { src, alt: "" }));
  d.onclose = () => { URL.revokeObjectURL(src); d.remove(); };
  document.body.append(d);
  d.showModal();
}
// Adds (or, for the Head Admin, replaces) the photo of an expense already saved.
function addBill(expenseId) {
  let blob = null;
  const save = btn(t("save"), "primary", async () => {
    if (!blob) return toast(t("billNone"));
    save.disabled = true;
    if (await storeBill(expenseId, blob)) { save.disabled = false; return toast(t("saveError")); }
    toast(t("saved")); d.close(); draw();
  });
  const d = h("dialog", {}, billPicker(b => { blob = b; }), h("div", { className: "actions" }, save, btn(t("cancel"), "outline", () => d.close())));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
}

const CATEGORIES = ["salary","rent","electricity","gas","water","stationery","repair","food","other"];
const SOURCES = ["fees","donation","zakat","sadaqah","fitrah",...(CONFIG.simplePay ? ["madrasa", "masjid"] : []),"other"];
const fundLabel = f => f === "fees" ? t("fees") : t("fund_" + f);
const total = list => Math.round(list.reduce((n, r) => n + Number(r.amount), 0) * 100) / 100;

// The paper for one expense: who was paid, how much, from which fund and account.
function voucherDoc(e) {
  return {
    title: t("voucher"), subtitle: ltr("EXP-" + e.id) + "  •  " + day(e.spent_on),
    stamp: e.cancelled ? { text: t("stampCancelled"), color: CONFIG.colors.brand } : undefined,
    blocks: [
      { type: "pairs", items: [[t("paid_to"), e.paid_to], [t("category"), t("cat_" + e.category)], [t("fund"), fundLabel(e.fund)], [t("method"), t(e.method)],
        ...(e.account ? [[t("accountShort"), e.account]] : []), ...(e.note ? [[t("note"), e.note]] : []), [t("enteredBy"), nameOf(e.created_by)]] },
      { type: "totals", items: [[t("amount"), money(e.amount)]] },
      { type: "sign", labels: [t("enteredBy"), t("receiverSign")] }
    ]
  };
}

// What the institute holds now, by the app's own records: every fee and donation received, less every expense
// (salaries are expenses too). For the dashboard of those who see money.
const HIDE_MONEY = "tqcHideMoney";
function moneyHidden() { try { return localStorage.getItem(HIDE_MONEY) === "1"; } catch (e) { return false; } }
async function moneyInHand() {
  if (guest || role !== "head") return null;
  try {
    const [paid, gifts, spent] = await Promise.all([rows("fee_payments", "id"), rows("donations", "id"), rows("expenses", "id")]);
    const got = total(paid) + total(gifts.filter(g => !g.cancelled)), out = total(spent.filter(e => !e.cancelled));
    const left = Math.round((got - out) * 100) / 100, box = h("div", {});
    const paint = () => {
      const hidden = moneyHidden();
      box.className = "inHand" + (left < 0 && !hidden ? " low" : "");
      box.replaceChildren(
        h("button", { type: "button", className: "inHandMain", onclick: () => go("expenses") },
          h("span", { textContent: t("inHand") }), h("b", { textContent: hidden ? "PKR ••••••" : money(left), dir: "ltr" }),
          ...(hidden ? [] : [h("small", { textContent: t("received") + ": " + money(got) + "  •  " + t("totalSpent") + ": " + money(out) })])),
        h("button", { type: "button", className: "inHandEye", ariaLabel: t(hidden ? "showMoney" : "hideMoney"), title: t(hidden ? "showMoney" : "hideMoney"), onclick: () => {
          try { localStorage.setItem(HIDE_MONEY, hidden ? "0" : "1"); } catch (e) {}
          paint();
        } }, icon(hidden ? "eyeOff" : "eye")));
    };
    paint();
    return box;
  } catch (e) { return null; }   // a part sum would mislead: show nothing
}
Object.assign(TEXT.ur, { inHand: "ادارے کے پاس موجود رقم", hideMoney: "رقم چھپائیں", showMoney: "رقم دکھائیں" });
Object.assign(TEXT.en, { inHand: "Money the institute holds now", hideMoney: "Hide amount", showMoney: "Show amount" });

async function expensesView(box) {
  const [all, payments, gifts] = await Promise.all([rows("expenses", "id", false), rows("fee_payments", "id"), rows("donations", "id"), loadStaff()]);
  const back = () => go("expenses", { month: view.month });
  if (view.add && canMoney()) {
    const bills = await billRows();
    let photo = null;
    formView(box, [["details", [["amount","number",true],["category","select",true,CATEGORIES.map(c => [c, t("cat_" + c)])],["fund","select",true,SOURCES.map(f => [f, fundLabel(f)])],["paid_to","text",true],["note","text"],["method","select",true,payMethods(["cash","cheque","bank","online"]).map(m => [m, t(m)])],...(CONFIG.simplePay ? [] : [["account","text"]]),["spent_on","date",true]]]],
      { fund: "fees", method: "cash", spent_on: today() },
      async values => {
        if (!(values.amount > 0)) return { message: "amount" };
        if (!values.paid_to) return { message: "paidToNeeded" };
        if ((values.category === "other" || values.fund === "other") && !values.note) return { message: "otherNeeded" };
        if (!CONFIG.simplePay && values.method !== "cash" && !values.account) return { message: "accountNeeded" };
        if (!values.account) delete values.account;
        const { data, error } = await client.from("expenses").insert(values).select();
        if (error) return saveProblem(error);
        // The expense is already saved: a photo that fails to upload can be added from the list.
        if (photo && await storeBill(data[0].id, photo)) await ask(t("billPhoto"), t("billFailed"), t("offOk"));
        await loadStaff();
        view.saved = data[0].id;
      }, () => go("expenses", { month: view.month, saved: view.saved }));
    if (bills) box.querySelector("form .actions").before(billPicker(b => { photo = b; }));
    return requireForOther(box, ["category", "fund"], "note");
  }
  if (view.cancel && role === "head") {
    const e = all.find(r => r.id === view.cancel);
    box.append(card(t("cancelExpense"), h("p", { textContent: t("cat_" + e.category) + " — " + money(e.amount) })));
    return formView(box, [["details", [["cancel_reason","text",true]]]], {}, async values => {
      if (!values.cancel_reason) return { message: "reason" };
      return (await client.from("expenses").update({ cancelled: true, cancel_reason: values.cancel_reason }).eq("id", e.id)).error;
    }, back);
  }
  const month = view.month == null ? thisMonth() : view.month, inMonth = d => !month || String(d).startsWith(month);
  const bills = await billRows();
  const billButton = e => {
    const bill = bills && bills.find(b => b.expense_id === e.id);
    if (bill) return btn(t("billSee"), "outline", () => showBill(bill, role === "head" && !e.cancelled ? () => addBill(e.id) : null));
    return bills && canMoney() && !e.cancelled ? btn(t("billAdd"), "outline", () => addBill(e.id)) : null;
  };
  const spent = all.filter(e => !e.cancelled), given = gifts.filter(g => !g.cancelled);
  const shown = all.filter(e => inMonth(e.spent_on)), valid = shown.filter(e => !e.cancelled);
  const feesIn = total(payments.filter(p => inMonth(p.paid_on))), giftsIn = total(given.filter(g => inMonth(g.received_on)));
  const periodName = month ? monthName(month) : t("allTime");
  // Balances run over everything recorded in the app, whatever month is on screen.
  const funds = SOURCES.map(f => {
    const got = total(f === "fees" ? payments : given.filter(g => g.fund === f)), out = total(spent.filter(e => e.fund === f));
    return { f, got, out, left: Math.round((got - out) * 100) / 100 };
  }).filter(r => r.got || r.out);
  const report = () => ({
    title: t("expenseReport"), subtitle: periodName,
    blocks: [
      { type: "table", columns: [[t("date"), 1.2], [t("category"), 1.3], [t("paid_to"), 1.8], [t("note"), 2.4], [t("fund"), 1.1], [t("amount"), 1.3]],
        rows: [...shown].reverse().map(e => [day(e.spent_on), t("cat_" + e.category), e.paid_to, [e.account, e.note].filter(Boolean).join(" — ") + (e.cancelled ? " (" + t("stampCancelled") + ")" : ""), fundLabel(e.fund), money(e.amount)]) },
      { type: "totals", items: [[t("incomeFees"), money(feesIn)], [t("incomeDonations"), money(giftsIn)], [t("totalSpent"), money(total(valid))], [t("net"), money(feesIn + giftsIn - total(valid))]] },
      { type: "table", title: t("fundBalances"), columns: [[t("fund"), 2], [t("received"), 1.5], [t("totalSpent"), 1.5], [t("balance"), 1.5]],
        rows: funds.map(r => [fundLabel(r.f), money(r.got), money(r.out), money(r.left)]) }
    ]
  });
  const line = (label, value, bad) => h("div", { className: "line" }, h("span", { textContent: label }), h("b", { textContent: value, className: bad ? "error" : "" }));
  const months = [...new Set([thisMonth(), ...all.map(e => e.spent_on.slice(0, 7)), ...payments.map(p => p.paid_on.slice(0, 7)), ...gifts.map(g => g.received_on.slice(0, 7))])].sort().reverse();
  box.append(h("div", { className: "toolbar" }, canMoney() ? btn(t("addExpense"), "primary", () => go("expenses", { add: true, edit: true }), "plus") : null,
    pdfButton("downloadPdf", "expenses " + (month || "all"), report)));
  const fresh = all.find(e => e.id === view.saved);
  if (fresh) box.append(keepCard("voucher " + fresh.id, docPages(() => voucherDoc(fresh))));
  box.append(h("div", { className: "filters" }, chooser(month, t("month"), [["", t("allTime")], ...months.map(m => [m, monthName(m)])], v => { view.month = v; draw(); })));
  box.append(card(t("summary") + " — " + periodName, line(t("incomeFees"), money(feesIn)), line(t("incomeDonations"), money(giftsIn)), line(t("totalSpent"), money(total(valid))),
    line(t("net"), money(feesIn + giftsIn - total(valid)), feesIn + giftsIn < total(valid))));
  box.append(card(t("fundBalances"), funds.length ? funds.map(r => line(fundLabel(r.f), money(r.left), r.left < 0)) : emptyState("fees", t("empty")), h("small", { textContent: t("fundNote") })));
  box.append(card(t("expenses"), shown.length ? shown.map(e => h("div", { className: "donation" },
    h("div", { className: "line" }, h("b", { textContent: t("cat_" + e.category) + (e.paid_to ? " — " + e.paid_to : ""), dir: "auto" }), h("b", { textContent: money(e.amount) })),
    h("small", { textContent: [day(e.spent_on), fundLabel(e.fund), e.account, e.note, nameOf(e.created_by)].filter(Boolean).join(" · ") }),
    e.cancelled ? h("p", { className: "error", textContent: t("stampCancelled") + ": " + e.cancel_reason }) : null,
    h("div", { className: "toolbar" }, pdfButton("voucherPdf", "voucher " + e.id, () => voucherDoc(e)), imageButton("voucher " + e.id, docPages(() => voucherDoc(e))), billButton(e),
      role === "head" && !guest && !e.cancelled ? btn(t("cancelExpense"), "danger", () => go("expenses", { cancel: e.id, month, edit: true })) : null)))
    : emptyState("fees", t("empty"))));
}
