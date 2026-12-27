// Version 4 (switched on in config.js): the Admission Officer's screens and teachers' test papers.
const QTYPES = ["qa", "mcq", "blank", "tf"];
// On the printed paper the short objective parts come first and the written answers last.
const PAPER_ORDER = ["mcq", "tf", "blank", "qa"];
Object.assign(TEXT.ur, { admission_officer: "داخلہ انچارج", results: "فائنل رزلٹ", finalResult: "فائنل رزلٹ", ownResultHint: "اس رزلٹ میں صرف آپ کے اپنے مضامین کے نمبر ہیں۔", exam: "امتحانی پرچہ", q_qa: "سوال جواب", q_mcq: "ایم سی کیوز", q_blank: "خالی جگہ", q_tf: "صحیح / غلط", h_qa: "درج ذیل سوالات کے جواب لکھیں", h_mcq: "درست جواب پر نشان لگائیں", h_blank: "خالی جگہ پُر کریں", h_tf: "صحیح یا غلط لکھیں", question: "سوال لکھیں", qmarks: "اس سوال کے نمبر", ansLines: "اس سوال کے لیے کتنی لائنیں", paperStyle: "پرچے کا انداز", st_only: "صرف سوالات", st_lines: "جواب کی لائنوں کے ساتھ", chooseN: "اس حصے میں کوئی سے کتنے سوال حل کریں (خالی = سب)", chooseBad: "«کوئی سے» لکھنے کے لیے اس حصے کے سب سوالوں کے نمبر برابر رکھیں۔", teacherName: "استاد کا نام", guardSign: "دستخط نگران", goodLuck: "بالتوفیق", questionPaper: "سوالیہ پرچہ", paperRules: "ہدایات: ہر حصے کی ہدایت کے مطابق سوالات حل کریں۔ جوابات صاف اور واضح تحریر کریں۔", anyOf: "کوئی سے {n} سوال حل کریں", gradeWord: "درجات", part: "حصہ", parts: "اول,دوم,سوم,چہارم", mcqMarks: "الف,ب,ج,د", option: "آپشن", addQ: "سوال شامل کریں", totalMarks: "کل نمبر", makePaper: "پرچہ PDF بنائیں", savePaper: "پرچہ محفوظ کریں", newPaper: "نیا پرچہ", savedPapers: "محفوظ پرچے", daysLeft: "دن باقی", keepHint: "پرچہ 7 دن تک محفوظ رہتا ہے۔ ڈاؤن لوڈ کی ہوئی PDF آپ کے فون میں رہتی ہے۔", paperName: "ٹیسٹ کا نام", qShort: "س", rollNo: "رول نمبر", paperTime: "وقت", paperNeeds: "ٹیسٹ کا نام اور کم از کم ایک سوال لکھیں۔", qNeeds: "سوال اور اس کے نمبر لکھیں۔ MCQ میں کم از کم دو آپشن لکھیں۔", openPaper: "کھولیں", gotMarks: "حاصل کردہ نمبر", tfRight: "صحیح جملے کے آگے", tfWrong: "اور غلط جملے کے آگے", tfEnd: "کا نشان لگائیں" });
Object.assign(TEXT.en, { admission_officer: "Admission Officer", results: "Final results", finalResult: "Final result", ownResultHint: "This result has the marks of your own subjects only.", exam: "Test paper", q_qa: "Question & answer", q_mcq: "MCQs", q_blank: "Fill in the blank", q_tf: "True / False", h_qa: "Answer the following questions", h_mcq: "Tick the correct answer", h_blank: "Fill in the blanks", h_tf: "Write True or False", question: "Question", qmarks: "Marks for this question", ansLines: "Answer lines for this question", paperStyle: "Paper style", st_only: "Questions only", st_lines: "With answer lines", chooseN: "How many questions to attempt in this part (empty = all)", chooseBad: "To use “any”, give every question of that part the same marks.", teacherName: "Teacher", guardSign: "Invigilator", goodLuck: "Best wishes", questionPaper: "Question paper", paperRules: "Instructions: follow the direction of each part. Write clearly.", anyOf: "Attempt any {n}", gradeWord: "Marks", part: "Part", parts: "1,2,3,4", mcqMarks: "a,b,c,d", option: "Option", addQ: "Add question", totalMarks: "Total marks", makePaper: "Make paper PDF", savePaper: "Save paper", newPaper: "New paper", savedPapers: "Saved papers", daysLeft: "days left", keepHint: "A paper is kept for 7 days. Downloaded PDFs stay on your phone.", paperName: "Test name", qShort: "Q", rollNo: "Roll number", paperTime: "Time", paperNeeds: "Enter the test name and at least one question.", qNeeds: "Enter the question and its marks. An MCQ needs at least two options.", openPaper: "Open", gotMarks: "Marks obtained", tfRight: "Mark true with", tfWrong: "and false with", tfEnd: "" });

if (typeof DEMO !== "undefined") DEMO.exam_papers = [];
const examPaper = {};
const blankQuestion = () => ({ text: "", marks: "", lines: "4", options: ["", "", "", ""] });
const resetPaper = () => Object.assign(examPaper, { owner: user ? user.id : "", id: null, sub: "", title: "", time: "", type: "qa", style: "lines", choose: {}, list: [], q: blankQuestion() });
resetPaper();

// The parts of the paper, in print order. "any" is set when only some of a part's questions are to be attempted.
function paperParts() {
  return PAPER_ORDER.map(type => {
    const list = examPaper.list.filter(q => q.type === type);
    if (!list.length) return null;
    const each = list.every(q => q.marks === list[0].marks) ? list[0].marks : 0;
    const want = Math.round(Number(examPaper.choose[type]) || 0), any = want > 0 && want < list.length ? want : 0;
    const marks = any ? each * any : list.reduce((n, q) => n + q.marks, 0);
    return { type, list, each, any, marks: Math.round(marks * 100) / 100, bad: any > 0 && !each };
  }).filter(Boolean);
}
const paperTotal = () => Math.round(paperParts().reduce((n, p) => n + p.marks, 0) * 100) / 100;

async function examPages(cls, sub) {
  const rtl = lang === "ur", family = PDF_FONTS[lang], W = 1240, H = 1754, M = 100, inner = W - 2 * M;
  await Promise.allSettled([document.fonts.load("30px " + family, rtl ? "ابجد" : "abc"), document.fonts.load("30px Amiri", "بسم")]);
  const image = await loadImage("logo.png?v=2.4.0"), logo = image && greyLogo(image);
  const num = v => rtl ? String(v).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]) : String(v);
  const title = examPaper.title.trim(), school = SCHOOL[lang].name, total = paperTotal();
  const pages = [];
  let c, y;
  const font = size => { c.font = Math.round(rtl ? size : size * .82) + "px " + family; };
  const X = (s, w) => rtl ? W - M - s - w : M + s;
  const write = (str, s, w, mid, size, align = "start", color = "#000") => {
    font(size);
    c.fillStyle = color; c.textBaseline = "middle";
    c.direction = str[0] === "\u200E" ? "ltr" : /[\u0600-\u06FF]/.test(str) ? "rtl" : /[A-Za-z]/.test(str) ? "ltr" : rtl ? "rtl" : "ltr";
    c.textAlign = align === "center" ? "center" : (align === "start") === !rtl ? "left" : "right";
    const x = X(s, w);
    c.fillText(str, align === "center" ? x + w / 2 : c.textAlign === "left" ? x : x + w, mid, w);
  };
  const width = (str, size) => { font(size); return c.measureText(str).width; };
  const rule = (s, w, top, h = 2, color = "#000") => { c.fillStyle = color; c.fillRect(X(s, w), top, w, h); };
  const round = (s, w, top, h, r, fill) => {
    c.beginPath(); c.roundRect(X(s, w), top, w, h, r);
    if (fill) { c.fillStyle = "#000"; c.fill(); } else { c.strokeStyle = "#000"; c.lineWidth = 2; c.stroke(); }
  };
  const wrap = (str, w, size) => {
    const out = [];
    let line = "";
    font(size);
    for (let word of String(str).split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (c.measureText(next).width <= w) { line = next; continue; }
      if (line) out.push(line);
      // A single word wider than the line is broken.
      while (c.measureText(word).width > w && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && c.measureText(word.slice(0, n)).width > w) n--;
        out.push(word.slice(0, n)); word = word.slice(n);
      }
      line = word;
    }
    out.push(line);
    return out;
  };

  const newPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    c = canvas.getContext("2d");
    pages.push(canvas);
    c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    c.strokeStyle = "#000"; c.lineWidth = 2.5; c.strokeRect(53, 53, W - 106, H - 106);
    y = 70;
    if (pages.length > 1) {
      write(school + " — " + title, 0, inner * .6, y + 26, 25);
      write(t("name") + ": ..............................", inner * .6, inner * .4, y + 26, 25, "end");
      rule(0, inner, y + 56); y += 76;
      return;
    }
    c.font = "27px Amiri, serif"; c.fillStyle = "#000"; c.textAlign = "center"; c.textBaseline = "middle"; c.direction = "rtl";
    c.fillText("بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ", W / 2, y + 18);
    if (logo) {
      const k = Math.min(160 / logo.width, 130 / logo.height);
      c.drawImage(logo, X(0, logo.width * k), y + 40, logo.width * k, logo.height * k);
    }
    write(school, 170, inner - 340, y + 84, 54, "center");
    const pill = Math.min(inner - 340, Math.max(200, width(title, 34) + 100));
    round((inner - pill) / 2, pill, y + 138, 60, 30);
    write(title, (inner - pill) / 2 + 20, pill - 40, y + 168, 34, "center");
    y += 228;
    const cols = [.4, .2, .2, .2];
    [[[t("name"), ""], [t("rollNo"), ""], [t("date"), ""], [t("totalMarks"), num(total)]],
     [[t("teacherName"), ""], [t("subject_id"), sub], [t("class_id"), cls], [t("paperTime"), examPaper.time]]].forEach(cells => {
      let s = 0;
      cells.forEach(([label, value], i) => {
        const w = cols[i] * inner;
        c.strokeStyle = "#000"; c.lineWidth = 2; c.strokeRect(X(s, w), y, w, 58);
        write((rtl ? "" : "\u200E") + label + ":" + (value ? " \u2068" + value + "\u2069" : ""), s + 12, w - 24, y + 29, 27);
        s += w;
      });
      y += 58;
    });
    y += 14;
  };
  const room = h => { if (y + h > H - 100) newPage(); };

  newPage();
  const parts = paperParts(), names = t("parts").split(","), letters = t("mcqMarks").split(",");
  if (parts.length > 1) { write(t("paperRules"), 0, inner, y + 22, 25, "center"); y += 52; }
  const lay = (part, q) => {
    const showMarks = part.type === "qa" || !part.each, bracket = part.type === "tf";
    const textWidth = inner - 74 - (showMarks ? 80 : 0) - (bracket ? 130 : 0);
    const lines = wrap(q.text, textWidth, 32);
    let options = [];
    if (part.type === "mcq") {
      let s = 74, row = 0;
      options = q.options.map((o, i) => {
        const label = "(" + letters[i] + ") " + o, w = Math.min(width(label, 29) + 34, inner - 74);
        if (s + w > inner) { s = 74; row++; }
        const spot = { label, s, w, row };
        s += w + 40;
        return spot;
      });
    }
    const written = part.type === "qa" && examPaper.style === "lines" ? q.lines : 0;
    const optionRows = options.length ? options[options.length - 1].row + 1 : 0;
    return { showMarks, bracket, textWidth, lines, options, written, optionRows, height: lines.length * 58 + optionRows * 50 + written * 53 + 18 };
  };
  const count = parts.reduce((sum, part) => sum + part.list.length, 0);
  let n = 0;
  parts.forEach((part, at) => {
    const sum = part.any || (part.each && part.list.length > 1) ? num(part.each) + " × " + num(part.any || part.list.length) + " = " + num(part.marks) : num(part.marks);
    const heading = parts.length === 1 && part.type === "qa" ? t("questionPaper") : t("q_" + part.type);
    const hint = part.any ? t("anyOf").replace("{n}", num(part.any)) : part.type === "qa" ? "" : t("h_" + part.type);
    // The heading never stays alone at the foot of a page.
    room(100 + lay(part, part.list[0]).height);
    if (parts.length === 1) {
      y += 10;
      round(0, inner, y, 66, 10, true);
      write([heading, hint].filter(Boolean).join(" — ") + "  (" + sum + ")", 20, inner - 40, y + 33, 32, "center", "#fff");
      y += 90;
    } else {
      y += 16;
      write(t("part") + " " + names[at] + ": " + heading, 0, inner * .36, y + 28, 36);
      if (part.type === "tf" && !part.any) {
        // The tick and the cross are drawn, so they print the same on every phone.
        let s = inner * .37;
        for (const piece of [t("tfRight"), "tick", t("tfWrong"), "cross"]) {
          if (piece !== "tick" && piece !== "cross") { const w = width(piece, 25); write(piece, s, w, y + 28, 25); s += w + 8; continue; }
          const x = X(s, 24), mid = y + 28;
          c.strokeStyle = "#000"; c.lineWidth = 3; c.beginPath();
          if (piece === "tick") { c.moveTo(x + 2, mid); c.lineTo(x + 9, mid + 9); c.lineTo(x + 23, mid - 11); }
          else { c.moveTo(x + 4, mid - 9); c.lineTo(x + 21, mid + 9); c.moveTo(x + 21, mid - 9); c.lineTo(x + 4, mid + 9); }
          c.stroke(); s += 32;
        }
      } else write(hint, inner * .37, inner * .37, y + 28, 26, "center");
      const label = t("gradeWord") + " " + sum, w = width(label, 25) + 40;
      round(inner - w, w, y + 4, 48, 24);
      write(label, inner - w, w, y + 28, 25, "center");
      y += 68;
    }
    for (const q of part.list) {
      const { showMarks, bracket, textWidth, lines, options, written, optionRows, height } = lay(part, q);
      // The last question moves over with the signatures, so they are not left on an empty page.
      room(n + 1 === count ? height + 130 : height);
      const badge = t("qShort") + num(++n);
      round(0, 56, y + 10, 38, 9);
      write(badge, 0, 56, y + 29, 24, "center");
      lines.forEach((line, i) => write(line, 74, textWidth, y + 29 + i * 58, 32));
      if (showMarks) write("[" + num(q.marks) + "]", inner - 70, 70, y + 29, 25, "end");
      if (bracket) write("(          )", inner - (showMarks ? 200 : 120), 120, y + 29, 30, "center");
      y += lines.length * 58;
      for (const o of options) {
        const mid = y + o.row * 50 + 24;
        c.strokeStyle = "#000"; c.lineWidth = 2; c.beginPath(); c.arc(X(o.s + 8, 0), mid, 8, 0, 7); c.stroke();
        write(o.label, o.s + 26, o.w - 26, mid, 29);
      }
      y += optionRows * 50;
      for (let i = 0; i < written; i++) { y += 53; rule(74, inner - 74, y, 1.5, "#777"); }
      y += written ? 18 : 8;
    }
  });

  room(120);
  write(t("goodLuck"), 0, inner, y + 46, 38, "center");
  const bottom = H - 150;
  [[t("teacherSign"), 0], [t("guardSign"), inner * .36]].forEach(([label, s]) => {
    rule(s, inner * .3, bottom);
    write(label, s, inner * .3, bottom + 28, 25, "center");
  });
  const got = t("gotMarks") + ": ........ / " + num(total), gw = Math.min(inner * .3, width(got, 25) + 36);
  round(inner - gw, gw, bottom - 8, 58, 12);
  write(got, inner - gw + 10, gw - 20, bottom + 21, 25, "center");

  pages.forEach((canvas, i) => {
    c = canvas.getContext("2d");
    if (pages.length > 1) write(ltr((i + 1) + " / " + pages.length), 0, inner, H - 75, 20, "center");
    // Practice and sample papers must never pass for real ones.
    if (guest || practiceDirty()) {
      c.save(); c.translate(W / 2, H / 2); c.rotate(-.6);
      c.font = "700 150px " + family; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#0000001a";
      c.fillText(guest ? "نمونہ SAMPLE" : t("practiceTag"), 0, 0);
      c.restore();
    }
  });
  return { pages, landscape: false };
}

async function examView(box) {
  // Nothing typed by one person is shown to the next one who signs in on the same phone.
  if (examPaper.owner !== (user ? user.id : "")) resetPaper();
  const x = await lookups(), me = user ? user.email.toLowerCase() : "";
  // A teacher gets only the subjects the Head Admin assigned to them.
  const subs = x.subjectRows.filter(s => s.active && (role === "head" || x.links.some(a => a.teacher_email === me && a.class_id === s.class_id && (a.subject_id === s.id || !a.subject_id))));
  if (!subs.length) return box.append(card(null, emptyState("subjects", t("noSubjects"))));
  const sub = subs.find(s => String(s.id) === examPaper.sub) || subs[0];
  examPaper.sub = String(sub.id);
  let saved = [], offline = false;
  try { saved = await rows("exam_papers", "id", false); } catch (e) { offline = true; }
  const week = 7 * 864e5, left = p => Math.ceil((Date.parse(p.created_at) + week - Date.now()) / 864e5);
  saved = saved.filter(p => left(p) > 0 && subs.some(s => s.id === p.subject_id));

  const error = h("p", { className: "error", role: "alert" });
  const save = async quiet => {
    const title = examPaper.title.trim();
    if (!title || !examPaper.list.length) return quiet ? null : (error.textContent = t("paperNeeds"));
    if (guest) return;
    const values = { class_id: sub.class_id, subject_id: sub.id, title, paper_time: examPaper.time, questions: examPaper.list.map(o => ({ ...o, bare: examPaper.style === "only", choose: examPaper.choose[o.type] || "" })) };
    const q = client.from("exam_papers");
    const { data, error: failed } = await (examPaper.id == null ? q.insert(values) : q.update(values).eq("id", examPaper.id)).select();
    if (failed) return error.textContent = t("dbUpdate");
    // An expired paper no longer matches; it is saved again as a new one.
    if (!data.length) { examPaper.id = null; return save(quiet); }
    examPaper.id = data[0].id;
    if (!quiet) { toast(t("saved")); draw(); }
  };

  const input = (value, type, on, props = {}) => { const el = h("input", { type, value, dir: "auto", ...props }); el.oninput = () => on(el.value); return el; };
  const field = (label, el) => h("label", { className: "field" }, h("span", { textContent: label }), el);
  box.append(card(null, h("div", { className: "filters" },
    chooser(String(sub.id), t("subject_id"), subs.map(s => [String(s.id), s.name + " — " + x.classes[s.class_id]]), v => { examPaper.sub = v; draw(); })),
    h("div", { className: "fields" }, field(t("paperName"), input(examPaper.title, "text", v => examPaper.title = v)), field(t("paperTime"), input(examPaper.time, "text", v => examPaper.time = v)))));
  const chips = h("div", { className: "chips" }, QTYPES.map(k => {
    const b = h("button", { type: "button", className: "chip", textContent: t("q_" + k), onclick: () => { examPaper.type = k; draw(); } });
    b.setAttribute("aria-pressed", examPaper.type === k);
    return b;
  }));
  const styles = h("div", { className: "chips" }, ["only", "lines"].map(k => {
    const b = h("button", { type: "button", className: "chip", textContent: t("st_" + k), onclick: () => { examPaper.style = k; draw(); } });
    b.setAttribute("aria-pressed", examPaper.style === k);
    return b;
  }));
  const totalText = () => t("totalMarks") + ": " + paperTotal();
  let totalHead;
  const q = examPaper.q, qError = h("p", { className: "error", role: "alert" });
  const add = btn(t("addQ"), "primary", () => {
    const mcq = examPaper.type === "mcq", options = mcq ? q.options.map(o => o.trim()).filter(Boolean) : [];
    if (!q.text.trim() || !(Number(q.marks) > 0) || (mcq && options.length < 2)) return qError.textContent = t("qNeeds");
    const lines = examPaper.type === "qa" ? Math.min(20, Math.max(0, Math.round(Number(q.lines === "" ? 0 : q.lines) || 0))) : 0;
    examPaper.list.push({ type: examPaper.type, text: q.text.trim(), marks: Number(q.marks), options, lines });
    examPaper.q = { ...blankQuestion(), marks: q.marks, lines: q.lines };
    draw();
  }, "plus");
  box.append(card(null, h("b", { textContent: t("paperStyle") }), styles, chips, h("div", { className: "fields" },
    field(t("chooseN"), input(examPaper.choose[examPaper.type] || "", "number", v => { examPaper.choose[examPaper.type] = v; if (totalHead) totalHead.textContent = totalText(); }, { min: "0" })),
    field(t("question"), input(q.text, "text", v => q.text = v)),
    ...(examPaper.type === "mcq" ? q.options.map((o, i) => field(t("option") + " " + (i + 1), input(o, "text", v => q.options[i] = v))) : []),
    field(t("qmarks"), input(q.marks, "number", v => q.marks = v, { min: "0", step: "any" })),
    examPaper.type === "qa" && examPaper.style === "lines" ? field(t("ansLines"), input(q.lines, "number", v => q.lines = v, { min: "0", max: "20" })) : null),
    qError, h("div", { className: "actions" }, add)));

  const keep = btn(t("savePaper"), "outline", () => save(false), "check");
  keep.disabled = guest;
  // Making the PDF also saves the paper, so it is not lost by forgetting the other button.
  const pdf = btn(t("makePaper"), "primary", async () => {
    if (paperParts().some(p => p.bad)) return error.textContent = t("chooseBad");
    if (!examPaper.title.trim()) return error.textContent = t("paperNeeds");
    pdf.disabled = true;
    save(true);
    toast(t("preparing"));
    try { saveBlob(toPdf(await examPages(x.classes[sub.class_id], sub.name)), "paper " + examPaper.title); }
    catch (e) { toast(t("pdfError")); }
    finally { pdf.disabled = false; }
  }, "download");
  const listCard = card(totalText(), examPaper.list.map((r, i) => h("div", { className: "line" },
    h("div", {}, h("b", { textContent: (i + 1) + ". " + r.text, dir: "auto" }), h("small", { className: "block", textContent: t("q_" + r.type) + " · " + r.marks + (r.type === "qa" && examPaper.style === "lines" ? " · " + t("ansLines") + ": " + r.lines : "") })),
    btn(t("remove"), "outline", () => { examPaper.list.splice(i, 1); draw(); }))),
    error, examPaper.list.length ? h("div", { className: "actions" }, btn(t("newPaper"), "outline", () => { const s = examPaper.sub; resetPaper(); examPaper.sub = s; draw(); }), keep, pdf) : null);
  totalHead = listCard.querySelector("h2, h3");
  box.append(listCard);

  box.append(card(t("savedPapers"), h("p", { className: "hint", textContent: t("keepHint") }),
    offline ? emptyState("refresh", t("dbUpdate")) : saved.length ? saved.map(p => h("div", { className: "line" },
      h("div", {}, h("b", { textContent: p.title, dir: "auto" }), h("small", { className: "block", textContent: [x.subjects[p.subject_id], x.classes[p.class_id], left(p) + " " + t("daysLeft")].filter(Boolean).join(" · ") })),
      h("div", { className: "rowBtns" }, btn(t("openPaper"), "outline", () => {
        resetPaper();
        Object.assign(examPaper, { id: p.id, sub: String(p.subject_id), title: p.title, time: p.paper_time, list: p.questions.map(({ bare, choose, ...o }) => ({ ...o })), style: p.questions.some(o => o.bare) ? "only" : "lines" });
        p.questions.forEach(o => { if (o.choose) examPaper.choose[o.type] = o.choose; });
        draw(); window.scrollTo(0, 0);
      }), btn(t("remove"), "outline", async () => {
        if (!await ask(t("remove"), p.title, t("remove"))) return;
        const { error: failed } = await client.from("exam_papers").delete().eq("id", p.id);
        if (failed) return toast(t("saveError"));
        if (examPaper.id === p.id) examPaper.id = null;
        draw();
      })))) : emptyState("marks", t("empty"))));
}

if (CONFIG.v4) {
  ICONS.exam = ICONS.marks;
  ICONS.results = ICONS.reports;
  PAGES.teacher.splice(3, 0, "exam");
  PAGES.head.splice(3, 0, "exam");
  PAGES.admission_officer = ["students", "results", "settings"];
  VIEWS.exam = examView;
  VIEWS.results = box => resultsView(box);
}
