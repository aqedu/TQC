// The admission form and the course certificate, drawn as single A4 pages. Both schools use these.
const GOLD = "#b08d3e";
const instituteName = () => CONFIG.receiptName || SCHOOL[lang].name;

async function paper(W, H) {
  const rtl = lang === "ur", family = PDF_FONTS[lang], arabic = '"Noto Naskh Arabic", "Jameel Noori Nastaleeq", serif';
  await Promise.allSettled([document.fonts.load("24px " + family, rtl ? "ابجد" : "abc"), document.fonts.load("700 24px " + family, rtl ? "ابجد" : "abc")]);
  const logo = await loadImage("logo.png?v=2.4.0");
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
  // x is counted from the side where reading starts.
  const side = (x, w) => rtl ? W - x - w : x;
  const text = (str, x, w, y, size, { bold, color = "#2b2c2e", align = "start", font } = {}) => {
    let px = rtl ? size * 1.2 : size;
    const set = () => c.font = (bold ? "700 " : "400 ") + px + "px " + (font || family);
    set();
    while (c.measureText(str).width > w && px > 11) { px--; set(); }
    c.fillStyle = color; c.textBaseline = "middle"; c.textAlign = align; c.direction = rtl ? "rtl" : "ltr";
    const left = side(x, w);
    c.fillText(str, align === "center" ? left + w / 2 : (align === "start") === !rtl ? left : left + w, y, w);
  };
  const box = (x, y, w, h, { fill, line, width = 1.5, dash } = {}) => {
    const left = side(x, w);
    if (fill) { c.fillStyle = fill; c.fillRect(left, y, w, h); }
    if (line) { c.save(); c.strokeStyle = line; c.lineWidth = width; if (dash) c.setLineDash(dash); c.strokeRect(left, y, w, h); c.restore(); }
  };
  const picture = (cx, cy, maxW, maxH, alpha = 1) => {
    if (!logo) return;
    const k = Math.min(maxW / logo.width, maxH / logo.height);
    c.save(); c.globalAlpha = alpha; c.drawImage(logo, cx - logo.width * k / 2, cy - logo.height * k / 2, logo.width * k, logo.height * k); c.restore();
  };
  const finish = () => {
    if (guest || practiceDirty()) {
      c.save(); c.translate(W / 2, H / 2); c.rotate(-0.5); c.font = "700 150px " + family; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#b4423c2e";
      c.fillText(guest ? "نمونہ SAMPLE" : t("practiceTag"), 0, 0); c.restore();
    }
    return canvas;
  };
  return { c, W, H, rtl, arabic, text, box, picture, finish };
}

// The extra answers of the admission form (update_4.8.sql).
const DETAIL_KEYS = ["bform","no_bform","cnic","relation","occupation","whatsapp_no","emergency_no","school_class","prev_school","leave_reason","quran_level","paras","health"];
const QURAN_LEVELS = ["none","qaida","nazra","hifz","done"];
Object.assign(TEXT.ur, { previousStudy: "پچھلی تعلیم", healthTitle: "صحت", officeUse: "دفتر کے استعمال کے لیے", bform: "ب فارم نمبر", no_bform: "ب فارم ابھی نہیں بنا", notMade: "ابھی نہیں بنا", cnic: "والد یا سرپرست کا شناختی کارڈ", relation: "طالب علم سے رشتہ", occupation: "پیشہ", whatsapp_no: "واٹس ایپ نمبر", emergency_no: "ہنگامی نمبر (دوسرا)", school_class: "سکول کی تعلیم (کلاس)", prev_school: "پچھلا سکول / مدرسہ", leave_reason: "پچھلا ادارہ چھوڑنے کی وجہ", quran_level: "قرآن کی تعلیم", paras: "کتنے پارے", health: "کوئی بیماری یا الرجی", ageLabel: "عمر", q_none: "ابھی شروع نہیں کیا", q_qaida: "قاعدہ", q_nazra: "ناظرہ", q_hifz: "حفظ", q_done: "مکمل", fillStars: "ستارے (*) والے تمام خانے بھریں۔", admissionExtra: "داخلہ فارم کی معلومات" });
Object.assign(TEXT.en, { previousStudy: "Previous education", healthTitle: "Health", officeUse: "For office use", bform: "B-form number", no_bform: "B-form not made yet", notMade: "Not made yet", cnic: "Father's / guardian's ID card", relation: "Relation to the student", occupation: "Occupation", whatsapp_no: "WhatsApp number", emergency_no: "Emergency number (second)", school_class: "School education (class)", prev_school: "Previous school / madrasa", leave_reason: "Reason for leaving it", quran_level: "Quran study", paras: "Paras completed", health: "Any illness or allergy", ageLabel: "Age", q_none: "Not started", q_qaida: "Qaida", q_nazra: "Nazra", q_hifz: "Hifz", q_done: "Completed", fillStars: "Fill every field marked with a star (*).", admissionExtra: "Admission form details" });

// {} when there is nothing yet; null when the person may not read them or the database is not updated.
async function studentDetails(id) {
  if (!(role === "head" || isOfficer())) return null;
  try {
    const list = await rows("student_details", "student_id", true, id === undefined ? { eq: { student_id: -1 } } : { eq: { student_id: id } });
    return { ...(list[0] || {}).form };
  } catch (e) { return null; }
}
const ageOf = born => {
  if (!born) return "";
  const [y, m, d] = born.split("-").map(Number), [ny, nm, nd] = today().split("-").map(Number);
  return String(ny - y - (nm < m || nm === m && nd < d ? 1 : 0));
};
// The logo in black and white, so the whole form prints and photocopies cleanly.
function greyLogo(logo) {
  const k = document.createElement("canvas");
  k.width = logo.width; k.height = logo.height;
  const c = k.getContext("2d");
  c.drawImage(logo, 0, 0);
  const image = c.getImageData(0, 0, k.width, k.height), d = image.data;
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = Math.round((0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) * 0.75);
  c.putImageData(image, 0, 0);
  return k;
}

async function admissionPage(r, x, setup, more = {}) {
  const p = await paper(1240, 1754), { c, W, H, rtl, text, box } = p, M = 100, inner = W - 2 * M, black = "#000";
  c.strokeStyle = black; c.lineWidth = 2; c.strokeRect(34, 34, W - 68, H - 68); c.strokeRect(44, 44, W - 88, H - 88);
  const logo = await loadImage("logo.png?v=2.4.0");
  if (logo) {
    const grey = greyLogo(logo), k = Math.min(190 / grey.width, 135 / grey.height), w = grey.width * k, hh = grey.height * k;
    c.drawImage(grey, rtl ? W - M - w : M, 80, w, hh);
  }
  box(M + inner - 150, 76, 150, 180, { line: black, dash: [10, 8] });
  text(t("photo"), M + inner - 150, 150, 166, 20, { align: "center" });
  text(instituteName(), M + 200, inner - 370, 108, 40, { bold: true, color: black, align: "center" });
  text(SCHOOL[lang].address, M + 200, inner - 370, 166, 16, { color: black, align: "center" });
  box((W - 260) / 2, 200, 260, 56, { line: black, width: 2 });
  text(t("admissionForm"), (W - 260) / 2, 260, 228, 27, { bold: true, color: black, align: "center" });

  let y = 278;
  const line = (x0, x1, yy, dash) => { c.save(); c.strokeStyle = black; c.lineWidth = 1.5; if (dash) c.setLineDash(dash); c.beginPath(); c.moveTo(rtl ? W - x0 : x0, yy); c.lineTo(rtl ? W - x1 : x1, yy); c.stroke(); c.restore(); };
  const section = title => { text(title, M, inner, y + 24, 23, { bold: true, color: black }); line(M, M + inner, y + 48); y += 54; };
  const cell = (x0, w, label, value) => {
    c.font = "400 " + (rtl ? 20 * 1.2 : 20) + "px " + PDF_FONTS[lang];
    const lw = Math.min(c.measureText(label).width + 16, w * .6);
    text(label, x0, lw - 10, y + 24, 20, { color: black });
    line(x0 + lw, x0 + w, y + 41, [2, 4]);
    if (value) text(value, x0 + lw + 8, w - lw - 16, y + 22, 23, { bold: true, color: black });
  };
  // One entry fills the row; two share it.
  const row = (...cells) => {
    const gap = 36, w = (inner - gap * (cells.length - 1)) / cells.length;
    cells.forEach(([label, value], i) => cell(M + i * (w + gap), w, label, value));
    y += 53;
  };
  const num = v => v ? ltr(v) : "";
  section(t("personal"));
  row([t("name"), r.name], [t("father_name"), r.father_name]);
  row([t("date_of_birth"), r.date_of_birth ? day(r.date_of_birth) : ""], [t("ageLabel"), num(ageOf(r.date_of_birth))]);
  row([t("gender"), genderName(r)], [t("bform"), more.no_bform ? t("notMade") : num(more.bform)]);
  row([t("address"), r.address]);
  section(t("previousStudy"));
  row([t("school_class"), more.school_class], [t("prev_school"), more.prev_school]);
  row([t("quran_level"), more.quran_level ? t("q_" + more.quran_level) : ""], [t("paras"), more.paras]);
  row([t("leave_reason"), more.leave_reason]);
  section(t("guardian"));
  row([t("guardian_name"), r.guardian_name], [t("relation"), more.relation]);
  row([t("cnic"), num(more.cnic)], [t("occupation"), more.occupation]);
  row([t("guardian_phone"), seesPhones() ? num(r.guardian_phone) : ""], [t("whatsapp_no"), num(more.whatsapp_no)]);
  row([t("emergency_no"), num(more.emergency_no)]);
  section(t("healthTitle"));
  row([t("health"), more.health]);
  section(t("officeUse"));
  row([t("student_no"), num(r.student_no)], [t("admission_date"), r.admission_date ? day(r.admission_date) : ""]);
  row([t("class_id"), x.classes[r.class_id]], [t("status"), t(stateOf(r))]);
  if (setup) row([t("admissionFee"), feeText(setup, r, "admission")], [t("monthlyFee"), feeText(setup, r, "tuition")]);

  text(t("declaration1"), M, inner, 1508, 18, { color: black, align: "center" });
  text(t("declaration2"), M, inner, 1546, 18, { color: black, align: "center" });
  [["guardianSign", M], ["headSign", M + inner - 290]].forEach(([key, x0]) => {
    line(x0, x0 + 290, 1650);
    text(t(key), x0, 290, 1678, 18, { color: black, align: "center" });
  });
  const seal = await sealImages();
  if (seal.signature) inkOn(c, seal.signature, rtl ? M + 145 : W - M - 145, 1616, 190, 80);
  if (seal.stamp) inkOn(c, seal.stamp, W / 2, 1640, 200, 120, -0.07);
  else {
    box((W - 200) / 2, 1586, 200, 108, { line: black, dash: [9, 7] });
    text(t("stampHere"), (W - 200) / 2, 200, 1640, 19, { align: "center" });
  }
  return p.finish();
}

const gradeFor = percent => percent >= 80 ? "A+" : percent >= 70 ? "A" : percent >= 60 ? "B" : percent >= 50 ? "C" : percent >= 40 ? "D" : "";

async function certificatePage(r, d) {
  const p = await paper(1754, 1240), { c, W, H, rtl, arabic, text, box, picture } = p;
  const { navy, brand } = CONFIG.colors;
  c.fillStyle = "#fdfbf5"; c.fillRect(0, 0, W, H);
  c.strokeStyle = navy; c.lineWidth = 16; c.strokeRect(34, 34, W - 68, H - 68);
  c.strokeStyle = GOLD; c.lineWidth = 5; c.strokeRect(56, 56, W - 112, H - 112);
  c.lineWidth = 1.5; c.strokeRect(68, 68, W - 136, H - 136);
  // Corner ornaments.
  for (const [cx, cy] of [[68, 68], [W - 68, 68], [68, H - 68], [W - 68, H - 68]]) {
    c.save(); c.translate(cx, cy);
    for (const [size, fill] of [[34, navy], [24, GOLD], [11, "#fdfbf5"]]) {
      c.fillStyle = fill; c.fillRect(-size, -size, 2 * size, 2 * size);
      c.rotate(Math.PI / 4); c.fillRect(-size, -size, 2 * size, 2 * size); c.rotate(-Math.PI / 4);
    }
    c.restore();
  }
  picture(W / 2, 650, 700, 560, .05);

  c.font = "400 34px " + arabic; c.fillStyle = "#4a4c50"; c.textAlign = "center"; c.textBaseline = "middle"; c.direction = "rtl";
  c.fillText("بِسْمِ اللّٰہِ الرَّحْمٰنِ الرَّحِیْمِ", W / 2, 118);
  picture(W / 2, 205, 240, 110);
  text(instituteName(), 150, W - 300, 310, 48, { bold: true, color: navy, align: "center" });
  text(t("certTitle"), 150, W - 300, 405, 62, { bold: true, color: brand, align: "center" });
  c.fillStyle = GOLD; c.fillRect(W / 2 - 220, 462, 440, 3);
  text(t("certGiven"), 150, W - 300, 505, 26, { color: "#5d6b7e", align: "center" });
  text(r.name, 250, W - 500, 590, 58, { bold: true, color: navy, align: "center" });
  c.fillStyle = "#c9b98c"; c.fillRect(W / 2 - 380, 640, 760, 2);
  text([r.father_name && parentLabel(r) + (r.gender ? " " : ": ") + r.father_name, t("student_no") + ": " + ltr(r.student_no)].filter(Boolean).join("    •    "), 150, W - 300, 678, 24, { color: "#4a4c50", align: "center" });
  text(t("certDid"), 150, W - 300, 735, 27, { align: "center" });
  text("« " + d.course_name + " »", 200, W - 400, 798, 38, { bold: true, color: brand, align: "center" });
  const period = [d.from_date && day(d.from_date), d.to_date && day(d.to_date)].filter(Boolean).join(" " + t("to") + " ");
  if (period) text(t("duration") + ": " + period, 150, W - 300, 852, 22, { color: "#5d6b7e", align: "center" });

  const figures = [["obtained", ltr(d.obtained + " / " + d.total)], ["percentage", ltr(d.percent + "%")], ["grade", ltr(d.grade)]];
  figures.forEach(([key, value], i) => {
    const w = 300, x0 = W / 2 - 480 + i * 330;
    box(x0, 892, w, 116, { fill: "#fff", line: GOLD, width: 2.5 });
    box(x0, 892, w, 42, { fill: navy });
    text(t(key), x0, w, 913, 19, { color: "#fff", align: "center" });
    text(value, x0, w, 972, 36, { bold: true, color: navy, align: "center" });
  });

  [["teacherSign", 170], ["headSign", W - 170 - 380]].forEach(([key, x0]) => {
    box(x0, 1095, 380, 2, { fill: "#2b2c2e" });
    text(t(key), x0, 380, 1124, 20, { color: "#4a4c50", align: "center" });
  });
  const seal = await sealImages();
  if (seal.signature) inkOn(c, seal.signature, rtl ? 360 : W - 360, 1058, 220, 90);
  if (seal.stamp) inkOn(c, seal.stamp, W / 2, 1075, 220, 140, -0.07);
  else {
    c.save(); c.strokeStyle = GOLD; c.lineWidth = 2; c.setLineDash([9, 7]); c.beginPath(); c.arc(W / 2, 1085, 62, 0, 2 * Math.PI); c.stroke(); c.restore();
    text(t("stampHere"), W / 2 - 60, 120, 1085, 19, { color: "#8a93a0", align: "center" });
  }
  text(t("certNo") + ": " + ltr(d.number) + "    •    " + t("issued") + ": " + day(today()), 300, W - 600, 1165, 17, { color: "#5d6b7e", align: "center" });
  return p.finish();
}

const admissionButton = (r, x, setup) => btn(t("admissionForm"), "primary", async e => {
  const b = e.currentTarget; b.disabled = true;
  try {
    toast(t("preparing"));
    const more = await studentDetails(r.id) || {};
    saveBlob(toPdf({ pages: [await admissionPage(r, x, setup, more)], landscape: false }), "admission " + r.student_no);
  } catch (err) { toast(t("pdfError")); } finally { b.disabled = false; }
}, "download");

// Head Admin: enter the course result, then the certificate downloads.
async function certificateForm(box, r, x) {
  const tests = await rows("test_marks", "date", false, { eq: { student_id: r.id } }).catch(() => []);
  const sum = key => tests.reduce((n, m) => n + Number(m[key]), 0);
  let made = false;
  const back = () => { go("students", { id: r.id }); if (made) toast(t("downloaded")); };
  box.append(card(t("courseCertificate") + " — " + r.name, h("p", { textContent: t("certHint") })));
  formView(box, [["details", [["course_name", "text", true], ["from_date", "date"], ["to_date", "date", true], ["obtained", "number", true], ["total", "number", true], ["grade", "text"]]]],
    { course_name: x.classes[r.class_id] || "", from_date: r.admission_date || "", to_date: today(), obtained: tests.length ? sum("obtained") : "", total: tests.length ? sum("total") : "" },
    async d => {
      if (!d.course_name || !(d.total > 0) || !(d.obtained >= 0 && d.obtained <= d.total)) return { message: "badMarks" };
      const percent = Math.round(d.obtained / d.total * 1000) / 10;
      const grade = d.grade || gradeFor(percent);
      if (!grade) return { message: "failGrade" };
      const data = { ...d, percent, grade, number: "CERT-" + r.student_no + "-" + d.to_date.slice(0, 4) };
      saveBlob(toPdf({ pages: [await certificatePage(r, data)], landscape: true }), "certificate " + r.student_no);
      made = true;
    }, back);
  box.querySelector("button[type=submit] span").textContent = t("makeCertificate");
}
