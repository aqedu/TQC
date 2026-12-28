// Donations: numbered receipts, list and report. Head Admin and Accountant only.
const FUNDS = ["zakat","sadaqah","donation","fitrah","other"];
const AYAH = "مَّثَلُ الَّذِينَ يُنفِقُونَ أَمْوَالَهُمْ فِي سَبِيلِ اللَّهِ كَمَثَلِ حَبَّةٍ أَنبَتَتْ سَبْعَ سَنَابِلَ فِي كُلِّ سُنبُلَةٍ مِّائَةُ حَبَّةٍ ۗ وَاللَّهُ يُضَاعِفُ لِمَن يَشَاءُ ۗ وَاللَّهُ وَاسِعٌ عَلِيمٌ";
const AYAH_URDU = "جو لوگ اپنا مال خدا کی راہ میں خرچ کرتے ہیں ان (کے مال) کی مثال اس دانے کی سی ہے جس سے سات بالیں اگیں اور ہر ایک بال میں سو سو دانے ہوں اور خدا جس (کے مال) کو چاہتا ہے زیادہ کرتا ہے۔ وہ بڑی کشائش والا اور سب کچھ جاننے والا ہے۔";
const SCHOOL = CONFIG.school;

const ONES_EN = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS_EN = "x x twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const ONES_UR = ("صفر ایک دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس اکاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر اکہتر بہتر تہتر چوہتر پچھتر چھہتر ستتر اٹھہتر اناسی اسی اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے اکانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے").split(" ");

// South Asian grouping: crore, lakh, thousand, hundred.
function numberWords(n, ur) {
  if (ur ? n < 100 : n < 20) return (ur ? ONES_UR : ONES_EN)[n];
  if (!ur && n < 100) return TENS_EN[Math.floor(n / 10)] + (n % 10 ? "-" + ONES_EN[n % 10] : "");
  for (const [size, en, urdu] of [[10000000, "crore", "کروڑ"], [100000, "lakh", "لاکھ"], [1000, "thousand", "ہزار"], [100, "hundred", "سو"]])
    if (n >= size) return numberWords(Math.floor(n / size), ur) + " " + (ur ? urdu : en) + (n % size ? " " + numberWords(n % size, ur) : "");
}
function amountWords(amount, ur) {
  const total = Math.round(Number(amount) * 100), whole = Math.floor(total / 100), paisa = total % 100;
  if (ur) return numberWords(whole, true) + " روپے" + (paisa ? " " + numberWords(paisa, true) + " پیسے" : "") + " صرف";
  const s = numberWords(whole, false) + " rupees" + (paisa ? " and " + numberWords(paisa, false) + " paisa" : "") + " only";
  return s[0].toUpperCase() + s.slice(1);
}

const fundName = d => d.fund === "other" && d.purpose ? d.purpose : t("fund_" + d.fund);

Object.assign(TEXT.ur, { period_note: "مدت (اختیاری، مثلاً 1 جولائی تا 1 نومبر)", rcDate: "تاریخِ وصولی", rcMonthly: "ماہانہ تعاون", rcAmount: "وصول شدہ رقم", rcDonor: "خصوصی معاون", rcPhone: "فون نمبر", rcContact: "رابطہ",
  rcThanks: "دینی تعلیم کے لیے آپ کے فراخدلانہ تعاون کا شکریہ۔", rcDua: "اللہ تعالیٰ اسے قبول فرمائے اور آپ اور آپ کے اہلِ خانہ کے لیے صدقۂ جاریہ بنائے۔ آمین", rcSign: "دستخط ذمہ دار و مہتمم", rcReceived: "وصول شدہ",
  shareReceipt: "رسید کی تصویر بھیجیں", receiptImage: "رسید ڈاؤن لوڈ", periodSql: "مدت محفوظ کرنے کے لیے پہلے update_5.0.sql چلائیں، یا یہ خانہ خالی چھوڑیں" });
Object.assign(TEXT.en, { period_note: "Period (optional, e.g. 1 July to 1 November)", rcDate: "Date of Receipt", rcMonthly: "MONTHLY CONTRIBUTION", rcAmount: "Amount Received", rcDonor: "Special Contributor", rcPhone: "Phone Number", rcContact: "Contact",
  rcThanks: "Thank you for your generous support for Islamic education.", rcDua: "May Allah accept it and make it a Sadaqah Jariyah for you and your family. Ameen.", rcSign: "Signature of Head / In-charge", rcReceived: "RECEIVED",
  shareReceipt: "Send receipt picture", receiptImage: "Download receipt", periodSql: "To save a period, run update_5.0.sql first, or leave that box empty" });

Object.assign(TEXT.ur, { editAmount: "رقم بدلیں", amountEdits: "رقم میں کی گئی تبدیلیاں", amountBefore: "پہلے", amountAfter: "اب", editedBy: "کس نے بدلی", amountEdited: "رقم بدلی گئی", editSql: "رقم بدلنے کے لیے پہلے update_5.1.sql چلائیں" });
Object.assign(TEXT.en, { editAmount: "Change amount", amountEdits: "Changes made to amounts", amountBefore: "Before", amountAfter: "After", editedBy: "Changed by", amountEdited: "Amount changed", editSql: "Run update_5.1.sql first to change an amount" });

// Darul Furqan's receipt: building on the left and logo on the right in both languages.
async function drawSchoolReceipt(d) {
  const R = CONFIG.receipt, S = R[lang], ur = lang === "ur", family = PDF_FONTS[lang];
  await Promise.allSettled([document.fonts.load("24px " + family, ur ? "ابجد" : "abc"), document.fonts.load("700 24px " + family, ur ? "ابجد" : "abc")]);
  const [logo, building] = await Promise.all([loadImage("logo.png?v=2.4.0"), loadImage("building.png?v=1")]);
  const W = 1754, H = 1240, M = 90, inner = W - 2 * M, green = "#0f5a45", gold = "#c29a3d";
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  const at = (s, w) => ur ? W - M - s - w : M + s;
  const write = (str, x, y, size, { bold, color = "#1c2b25", align = "center", rtl = ur, max, font = family } = {}) => {
    c.font = (bold ? "700 " : "400 ") + size + "px " + font;
    c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.direction = rtl ? "rtl" : "ltr";
    c.fillText(str, x, y, max);
  };
  const box = (x, y, w, h, radius, fill, stroke, line = 3) => {
    c.beginPath(); c.moveTo(x + radius, y);
    for (const [ax, ay, bx, by] of [[x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y], [x, y, x + w, y]]) c.arcTo(ax, ay, bx, by, radius);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = line; c.stroke(); }
  };
  // A label on the reading side, then the value on a dashed line.
  const field = (label, value, s, w, y, { size = 40, color, lw = 360 } = {}) => {
    write(label + ":", ur ? W - M - s : M + s, y, 34, { bold: true, color: "#14468c", align: ur ? "right" : "left", max: lw - 16 });
    const x = at(s + lw, w - lw);
    c.save(); c.setLineDash([14, 10]); c.fillStyle = c.strokeStyle = "#b79a55"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, y + 32); c.lineTo(x + w - lw, y + 32); c.stroke(); c.restore();
    write(value, x + (w - lw) / 2, y - 2, size, { bold: true, color, max: w - lw - 20 });
  };

  c.fillStyle = "#fffdf8"; c.fillRect(0, 0, W, H);
  box(20, 20, W - 40, H - 40, 28, null, green, 7);
  box(36, 36, W - 72, H - 72, 16, null, gold, 2);
  const shade = c.createLinearGradient(0, 48, W, 390);
  shade.addColorStop(0, "#0f5a45"); shade.addColorStop(1, "#0a3f31");
  box(48, 48, W - 96, 340, 12, shade);
  c.fillStyle = gold; c.fillRect(48, 388, W - 96, 8);
  box(78, 132, 236, 172, 18, "#fff");
  if (building) c.drawImage(building, 85, 139, 222, 158);
  box(78, 132, 236, 172, 18, null, "#e6c56a", 6);
  box(1440, 90, 236, 256, 18, "#fff", "#e6c56a", 6);
  if (logo) { const k = Math.min(206 / logo.width, 226 / logo.height); c.drawImage(logo, 1558 - logo.width * k / 2, 218 - logo.height * k / 2, logo.width * k, logo.height * k); }
  write(S.name, W / 2, ur ? 135 : 130, ur ? 58 : 46, { bold: true, color: "#fff", max: 1070 });
  write(S.address, W / 2, 232, ur ? 38 : 30, { color: "#f3dc9b", max: 1070 });
  write(t("rcContact") + ": " + ltr(R.phone) + "     " + S.head, W / 2, 322, ur ? 36 : 32, { color: "#fff", max: 1070 });

  field(t("receiptNo"), ltr(String(d.receipt_no)), 0, 330, 470, { lw: 200, size: 36 });
  field(t("rcDate"), d.period_note || day(d.received_on), 360, 790, 470, { lw: 270, size: 36 });
  box(at(1180, inner - 1180), 434, inner - 1180, 76, 38, green, gold, 3);
  write(d.period_note ? t("rcMonthly") : fundName(d), at(1180, inner - 1180) + (inner - 1180) / 2, 472, ur ? 34 : 24, { bold: true, color: "#fff", max: inner - 1210 });

  box(M - 12, 536, inner + 24, 362, 20, "#f6f1e1", "#dcc786", 2);
  field(t("rcAmount"), money(d.amount), 10, inner - 20, 600, { size: 60, color: green });
  field(t("rcDonor"), d.donor_name, 10, inner - 20, 690, { size: 46 });
  field(t("rcPhone"), d.donor_phone ? ltr(d.donor_phone) : "", 10, inner - 20, 775);
  field(t("sumOf"), amountWords(d.amount, ur), 10, inner - 20, 855, { size: 34 });
  write([t("fund") + ": " + fundName(d), t("payBy") + ": " + [t(d.method), d.account, d.ref_no && ltr(d.ref_no)].filter(Boolean).join(" — "),
    t("receivedBy") + ": " + nameOf(d.received_by), d.period_note ? t("date") + ": " + day(d.received_on) : ""].filter(Boolean).join("     "), W / 2, 930, ur ? 28 : 24, { color: "#5d6b7e", max: inner });
  write(t("rcThanks"), W / 2, 982, ur ? 32 : 28, { max: inner });
  write(t("rcDua"), W / 2, 1036, ur ? 34 : 28, { bold: true, color: green, max: inner });

  c.fillStyle = green; c.fillRect(M, 1108, 500, 3);
  write(S.head, M + 250, 1138, ur ? 34 : 32, { max: 490 });
  write(t("rcSign"), M + 250, 1184, ur ? 26 : 22, { color: "#555", max: 490 });
  const color = d.cancelled ? "#9b1c1c" : "#167c68";
  c.save(); c.translate(810, 1135); c.rotate(-0.12); c.globalAlpha = .9;
  box(-145, -50, 290, 100, 14, null, color, 7); box(-134, -39, 268, 78, 8, null, color, 2);
  write(d.cancelled ? t("stampCancelled") : t("rcReceived"), 0, 0, ur ? 44 : 38, { bold: true, color, max: 250 });
  c.restore();
  box(1070, 1085, W - M - 1070, 112, 16, "#fff", "#9b1c1c", 3);
  for (const [i, line] of [R.bank, R.jazz].entries()) write(line, 1092, 1120 + i * 44, 27, { bold: true, color: "#9b1c1c", align: "left", rtl: false, font: "monospace", max: W - M - 1070 - 40 });

  if (guest || practiceDirty()) { c.save(); c.translate(W / 2, H / 2); c.rotate(-0.5); write(guest ? "نمونہ SAMPLE" : t("practiceTag"), 0, 0, 150, { bold: true, color: "#b4423c2e" }); c.restore(); }
  return canvas;
}

async function drawReceipt(d) {
  if (CONFIG.receipt) return drawSchoolReceipt(d);
  const ur = lang === "ur", family = PDF_FONTS[lang], arabic = '"Noto Naskh Arabic", serif', urdu = PDF_FONTS.ur;
  await Promise.allSettled([document.fonts.load("24px " + family, ur ? "ابجد" : "abc"), document.fonts.load("700 24px " + family, ur ? "ابجد" : "abc"),
    document.fonts.load("700 40px " + arabic, AYAH), document.fonts.load("24px " + urdu, AYAH_URDU)]);
  const logo = await loadImage("logo.png?v=2.4.0");
  const W = 1754, H = 1240, M = 90, inner = W - 2 * M;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  // s is the distance from the side where reading starts.
  const at = (s, w) => ur ? W - M - s - w : M + s;
  const write = (str, x, y, size, { bold, color = "#2b2c2e", align = "left", font = family, rtl = ur, max } = {}) => {
    c.font = (bold ? "700 " : "400 ") + size + "px " + font;
    c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.direction = rtl ? "rtl" : "ltr";
    c.fillText(str, x, y, max);
  };
  const start = (str, s, y, size, o = {}) => write(str, ur ? W - M - s : M + s, y, size, { ...o, align: ur ? "right" : "left" });
  // A label, then the value written on a ruled line.
  const field = (label, value, s, w, y, size = 34) => {
    start(label, s, y, 30, { color: "#5d6b7e" });
    const lw = c.measureText(label).width + 20;
    c.fillStyle = "#9a9ca0"; c.fillRect(at(s + lw, w - lw), y + 30, w - lw, 2);
    write(value, at(s + lw, w - lw) + (w - lw) / 2, y, size, { bold: true, color: "#1c2a6b", align: "center", max: w - lw - 16 });
  };

  c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
  c.strokeStyle = CONFIG.colors.brand; c.lineWidth = 6; c.strokeRect(30, 30, W - 60, H - 60);
  if (logo) { const lw = Math.min(300, 150 * logo.width / logo.height); c.drawImage(logo, at(0, lw), 70, lw, lw * logo.height / logo.width); }
  const school = SCHOOL[lang], cx = at(320, inner - 320) + (inner - 320) / 2;
  write(CONFIG.receiptName || school.name, cx, ur ? 115 : 105, 68, { bold: true, align: "center", max: inner - 340 });
  if (!CONFIG.receiptName) write(school.address, cx, ur ? 200 : 180, 26, { color: "#5d6b7e", align: "center", max: inner - 340 });
  c.fillStyle = CONFIG.colors.brand; c.fillRect(M, 235, inner, 4);

  // Without the verse (TQC) the lines spread out to fill the page.
  const verse = !CONFIG.noVerse, row = n => verse ? 295 + n * 85 : 310 + n * 115, drop = verse ? 0 : 180;
  field(t("receiptNo"), ltr(String(d.receipt_no)), 0, 500, row(0));
  field(t("date"), day(d.received_on), inner - 500, 500, row(0));
  field(t("receivedFrom"), d.donor_name, 0, inner, row(1));
  field(t("sumOf"), amountWords(d.amount, ur), 0, inner, row(2));
  field(t("onAccountOf"), fundName(d), 0, inner, row(3));
  field(t("payBy"), [t(d.method), d.account, d.ref_no && ltr(d.ref_no)].filter(Boolean).join(" — "), 0, inner, row(4));

  // Amount box on the reading side, signature line on the other.
  c.strokeStyle = CONFIG.colors.navy; c.lineWidth = 4; c.strokeRect(at(0, 470), 700 + drop, 470, 100);
  write(money(d.amount), at(0, 470) + 235, 752 + drop, 46, { bold: true, align: "center", rtl: false, max: 440 });
  const sx = at(inner - 520, 520);
  c.fillStyle = CONFIG.colors.navy; c.fillRect(sx, 795 + drop, 520, 2);
  write(t("signature") + ": " + nameOf(d.received_by), sx + 260, 828 + drop, 26, { color: "#5d6b7e", align: "center", max: 510 });
  const stamp = d.cancelled ? { text: t("stampCancelled"), color: CONFIG.colors.brand } : { text: t("stampReceived"), color: "#167c68" };
  c.save();
  c.translate(sx + 260, 728 + drop); c.rotate(-0.12);
  c.strokeStyle = stamp.color; c.globalAlpha = .88; c.lineWidth = 7; c.strokeRect(-180, -58, 360, 116);
  c.lineWidth = 2; c.strokeRect(-168, -46, 336, 92);
  write(stamp.text, 0, 0, ur ? 46 : 50, { bold: true, color: stamp.color, align: "center", max: 320 });
  c.restore();

  // The verse, always in Arabic, with its Urdu translation in smaller type.
  if (verse) {
  c.fillStyle = "#f7f5ef"; c.fillRect(M, 865, inner, 285);
  const lines = (str, size, font, top, gap, color, bold) => {
    c.font = (bold ? "700 " : "400 ") + size + "px " + font;
    const out = [""];
    for (const word of str.split(" ")) {
      const next = out[out.length - 1] ? out[out.length - 1] + " " + word : word;
      if (c.measureText(next).width > inner - 80 && out[out.length - 1]) out.push(word); else out[out.length - 1] = next;
    }
    out.forEach((l, i) => write(l, W / 2, top + i * gap, size, { bold, color, font, align: "center", rtl: true }));
    return top + out.length * gap;
  };
  let y = lines(AYAH, 36, arabic, 905, 62, "#1f2022", true);
  y = lines(AYAH_URDU, 27, urdu, y + 8, 54, "#4a4c50");
  write("سورۃ البقرۃ 2:261", W / 2, y + 4, 20, { color: CONFIG.colors.brand, font: urdu, align: "center", rtl: true });
  }

  // Sample data must never pass for a real record.
  if (guest || practiceDirty()) { c.save(); c.translate(W / 2, H / 2); c.rotate(-0.5); write(guest ? "نمونہ SAMPLE" : t("practiceTag"), 0, 0, 150, { bold: true, color: "#b4423c2e", align: "center" }); c.restore(); }
  return canvas;
}

// A school with its own receipt design hands it out as a picture; the others as a PDF.
const receiptName = d => (CONFIG.code + " receipt " + d.receipt_no + " " + d.donor_name).replace(/[\\/:*?"<>|#&']+/g, " ").trim().replace(/\s+/g, "-") + ".jpg";
const receiptImage = async d => { const canvas = await drawReceipt(d); return new Promise((done, fail) => canvas.toBlob(b => b ? done(b) : fail(new Error("image")), "image/jpeg", 0.92)); };
function saveImage(blob, d) {
  const a = h("a", { href: URL.createObjectURL(blob), download: receiptName(d) });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function downloadReceipt(d) {
  toast(t("preparing"));
  if (CONFIG.receipt) return saveImage(await receiptImage(d), d);
  saveBlob(toPdf({ pages: [await drawReceipt(d)], landscape: true }), "receipt " + d.receipt_no + " " + d.donor_name);
}
// The picture, through the phone's share sheet (a web app cannot put a file straight into a number's chat).
const shareButton = d => !CONFIG.receipt || d.cancelled ? null : btn(t("shareReceipt"), "primary", async e => {
  const b = e.currentTarget; b.disabled = true;
  try {
    toast(t("preparing"));
    const blob = await receiptImage(d), file = new File([blob], receiptName(d), { type: "image/jpeg" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (err) { if (err.name === "AbortError") return; }
    }
    saveImage(blob, d);
  } catch (err) { toast(t("pdfError")); }
  finally { b.disabled = false; }
}, "download");
const receiptButton = (d, label = "receiptPdf", kind = "outline") => btn(t(CONFIG.receipt ? "receiptImage" : label), kind, async e => {
  const b = e.currentTarget; b.disabled = true;
  try { await downloadReceipt(d); } finally { b.disabled = false; }
}, "download");

// The receipt as a WhatsApp message to the donor's own number, in both schools.
function donorButton(d) {
  if (!canMoney() || d.cancelled || !waNumber(d.donor_phone)) return null;
  const line = (label, value) => value ? label + ": " + value : null;
  const message = [
    practiceDirty() ? t("practiceTag") : null,
    "*" + (CONFIG.receiptName || SCHOOL[lang].name) + " — " + t("donationSlip") + "*", t("waHello"), "",
    line(t("receiptNo"), ltr(String(d.receipt_no))), line(t("date"), day(d.received_on)), line(t("donor_name"), d.donor_name),
    "*" + t("received") + ": PKR " + Number(d.amount).toLocaleString("en-US", { maximumFractionDigits: 2 }) + "*",
    line(t("sumOf"), amountWords(d.amount, lang === "ur")), line(t("fund"), fundName(d)), line(t("purpose"), d.fund === "other" ? "" : d.purpose),
    line(t("payBy"), [t(d.method), d.account, d.ref_no && ltr(d.ref_no)].filter(Boolean).join(" — ")),
    line(t("receivedBy"), nameOf(d.received_by)), "", t("waDonationThanks")
  ].filter(v => v !== null).join("\n");
  return h("a", { className: "wa", target: "_blank", rel: "noopener", textContent: t("sendDonor"),
    href: "https://wa.me/" + waNumber(d.donor_phone) + "?text=" + encodeURIComponent(message) });
}

async function donationsView(box) {
  const all = await rows("donations", "receipt_no", false);
  const back = () => go("donations", { month: view.month });
  if (view.add && canMoney()) {
    return formView(box, [["details", [["donor_name","text",true],["donor_phone","tel"],["amount","number",true],["fund","select",true,FUNDS.map(f => [f, t("fund_" + f)])],["purpose","text"],["method","select",true,["cash","cheque","draft","bank","online"].map(m => [m, t(m)])],["account","text"],["ref_no","text"],["received_on","date",true],...(CONFIG.receipt ? [["period_note","text"]] : [])]]],
      { fund: "donation", method: "cash", received_on: today() },
      async values => {
        if (!(values.amount > 0)) return { message: "amount" };
        if (values.method !== "cash" && !values.account) return { message: "accountNeeded" };
        if (!values.account) delete values.account;
        if (!values.period_note) delete values.period_note;
        const { data, error } = await client.from("donations").insert(values).select();
        if (error) return /period_note/.test(error.message) ? { message: "periodSql" } : error;
        view.saved = data[0].id;
        await loadStaff();
        await downloadReceipt(data[0]);
      }, () => go("donations", { saved: view.saved }));
  }
  if (view.cancel && role === "head") {
    const d = all.find(r => r.id === view.cancel);
    box.append(card(t("cancelReceipt") + " " + ltr(String(d.receipt_no)), h("p", { textContent: d.donor_name + " — " + money(d.amount) })));
    return formView(box, [["details", [["cancel_reason","text",true]]]], {}, async values => {
      if (!values.cancel_reason) return { message: "reason" };
      return (await client.from("donations").update({ cancelled: true, cancel_reason: values.cancel_reason }).eq("id", d.id)).error;
    }, back);
  }
  // Only the Head Admin sees what an amount used to be; the donor's receipt carries no mark.
  const edits = role === "head" && !guest ? await rows("donation_edits", "id").catch(() => []) : [];
  const editsOf = d => edits.filter(e => String(e.donation_id) === String(d.id));
  if (view.amend && role === "head") {
    const d = all.find(r => r.id === view.amend);
    box.append(card(t("editAmount") + " " + ltr(String(d.receipt_no)), h("p", { textContent: d.donor_name + " — " + money(d.amount) })));
    return formView(box, [["details", [["amount","number",true]]]], { amount: Number(d.amount) }, async values => {
      if (!(values.amount > 0)) return { message: "amount" };
      if (values.amount !== Number(d.amount)) {
        const { error } = await client.from("donations").update({ amount: values.amount }).eq("id", d.id);
        if (error) return /cannot be changed/.test(error.message) ? { message: "editSql" } : error;
      }
      view.saved = d.id;
    }, () => go("donations", { month: view.month, saved: view.saved }));
  }
  const month = view.month == null ? thisMonth() : view.month, fund = view.fund || "";
  const shown = all.filter(d => (!month || d.received_on.startsWith(month)) && (!fund || d.fund === fund));
  const valid = shown.filter(d => !d.cancelled), sum = list => list.reduce((n, d) => n + Number(d.amount), 0);
  const period = month ? monthName(month) : t("allTime");
  const changed = shown.flatMap(d => editsOf(d).map(e => [ltr(String(d.receipt_no)), d.donor_name, money(e.old_amount), money(e.new_amount), day(e.edited_at), nameOf(e.edited_by)]));
  const report = () => ({
    title: t("donationReport"), subtitle: period + (fund ? " — " + t("fund_" + fund) : ""),
    blocks: [
      { type: "table", columns: [[t("receiptNo"), .8], [t("date"), 1.3], [t("donor_name"), 2.4], [t("fund"), 1.6], [t("method"), 1.1], ...(CONFIG.challan ? [[t("receivedBy"), 1.8]] : []), [t("amount"), 1.5]],
        rows: [...shown].reverse().map(d => [ltr(String(d.receipt_no)), day(d.received_on), d.donor_name, fundName(d) + (d.cancelled ? " (" + t("stampCancelled") + ")" : ""), t(d.method), ...(CONFIG.challan ? [nameOf(d.received_by)] : []), money(d.amount)]) },
      { type: "totals", items: [...FUNDS.filter(f => valid.some(d => d.fund === f)).map(f => [t("fund_" + f), money(sum(valid.filter(d => d.fund === f)))]), [t("total_sum"), money(sum(valid))]] },
      ...(changed.length ? [{ type: "table", title: t("amountEdits"), columns: [[t("receiptNo"), .8], [t("donor_name"), 2.2], [t("amountBefore"), 1.4], [t("amountAfter"), 1.4], [t("date"), 1.3], [t("editedBy"), 1.6]], rows: changed }] : [])
    ]
  });
  const months = [...new Set([thisMonth(), ...all.map(d => d.received_on.slice(0, 7))])].sort().reverse();
  const saved = all.find(d => d.id === view.saved);
  box.append(h("div", { className: "toolbar" },
    canMoney() ? btn(t("receiveDonation"), "primary", () => go("donations", { add: true, edit: true }), "plus") : null,
    shown.length ? pdfButton("downloadPdf", "donations " + (month || "all"), report) : null));
  if (saved) box.append(card(t("receiptReady") + " " + ltr(String(saved.receipt_no)),
    waNumber(saved.donor_phone) ? null : h("p", { textContent: t("noDonorNumber") }),
    h("div", { className: "toolbar" }, donorButton(saved), shareButton(saved), receiptButton(saved, "receiptPdf", "primary"))));
  box.append(h("div", { className: "filters" },
    chooser(month, t("month"), [["", t("allTime")], ...months.map(m => [m, monthName(m)])], v => { view.month = v; draw(); }),
    chooser(fund, t("fund"), [["", t("allFunds")], ...FUNDS.map(f => [f, t("fund_" + f)])], v => { view.fund = v; draw(); })));
  box.append(card(t("total_sum") + " — " + period, FUNDS.filter(f => valid.some(d => d.fund === f)).map(f => h("div", { className: "line" }, h("span", { textContent: t("fund_" + f) }), h("b", { textContent: money(sum(valid.filter(d => d.fund === f))) }))),
    h("div", { className: "line" }, h("span", { textContent: t("total_sum") }), h("b", { textContent: money(sum(valid)) }))));
  box.append(card(null, shown.length ? shown.map(d => h("div", { className: "donation" },
    h("div", { className: "line" }, h("b", { textContent: d.donor_name, dir: "auto" }), h("b", { textContent: money(d.amount) })),
    h("small", { textContent: [t("receiptNo") + " " + d.receipt_no, day(d.received_on), fundName(d), nameOf(d.received_by)].join(" · ") }),
    d.cancelled ? h("p", { className: "error", textContent: t("stampCancelled") + ": " + d.cancel_reason }) : null,
    editsOf(d).map(e => h("small", { className: "error", textContent: [t("amountEdited") + ": " + t("amountBefore") + " " + money(e.old_amount) + "، " + t("amountAfter") + " " + money(e.new_amount), day(e.edited_at), nameOf(e.edited_by)].join(" · ") })),
    h("div", { className: "toolbar" }, donorButton(d), shareButton(d), receiptButton(d),
      role === "head" && !guest && !d.cancelled ? btn(t("editAmount"), "outline", () => go("donations", { amend: d.id, month, edit: true })) : null, role === "head" && !guest && !d.cancelled ? btn(t("cancelReceipt"), "danger", () => go("donations", { cancel: d.id, month, edit: true })) : null)))
    : emptyState("fees", t("empty"))));
}
