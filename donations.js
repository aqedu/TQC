// Donations: numbered receipts, list and report. Head Admin and Accountant only.
const FUNDS = ["zakat","sadaqah","donation","fitrah",...(CONFIG.simplePay ? ["madrasa", "masjid"] : []),"other"];
const payMethods = usual => CONFIG.simplePay ? ["cash", "jazzcash", "ubl"] : usual;
Object.assign(TEXT.ur, { jazzcash: "جاز کیش", ubl: "یو بی ایل", fund_madrasa: "مدرسہ فنڈ", fund_masjid: "مسجد فنڈ", waBenefactor: "محترم محسنِ مدرسہ", waBenefactorMasjid: "محترم محسنِ مسجد", no_phone: "موبائل نمبر نہیں ہے", phoneNeeded: "موبائل نمبر لکھیں، یا «موبائل نمبر نہیں ہے» پر ٹک کریں", newSql: "پہلے ڈیٹابیس میں نئی SQL (update_6.3) چلائیں" });
Object.assign(TEXT.en, { jazzcash: "JazzCash", ubl: "UBL", fund_madrasa: "Madrasa fund", fund_masjid: "Masjid fund", waBenefactor: "Respected benefactor of the Madrasa", waBenefactorMasjid: "Respected benefactor of the Masjid", no_phone: "No mobile number", phoneNeeded: "Enter the mobile number, or tick \"No mobile number\"", newSql: "First run the new SQL (update_6.3) in the database" });
// Until update_6.2.sql has been run, the database refuses the new choices.
const saveProblem = error => CONFIG.simplePay && /_(fund|method)_check/.test(error.message) ? { message: "newSql" } : error;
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

// The head's signature and the office stamp. They are kept in the database (update_5.2.sql), never in this
// public repository. Only the Head Admin uploads them; teachers, guests and practice mode never get them.
let sealCache = null;
// Developer practice mode gets made-up ones, so the layout can be checked without the real ones.
function sampleSeals() {
  const make = (w, hgt, paint) => {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = hgt;
    const c = cv.getContext("2d");
    c.strokeStyle = c.fillStyle = "#1d3f8f"; c.lineCap = "round"; c.textAlign = "center"; c.textBaseline = "middle"; c.direction = "rtl";
    paint(c); cv.src = cv.toDataURL("image/png"); return cv;
  };
  return {
    signature: make(480, 220, c => {
      c.lineWidth = 6; c.beginPath(); c.moveTo(30, 150);
      c.bezierCurveTo(110, 10, 170, 20, 150, 110); c.bezierCurveTo(135, 180, 230, 150, 270, 90);
      c.bezierCurveTo(300, 50, 290, 170, 350, 130); c.quadraticCurveTo(400, 100, 455, 115); c.stroke();
      c.font = "44px " + PDF_FONTS.ur; c.fillText("نمونہ", 395, 48);
    }),
    stamp: make(480, 310, c => {
      for (const [rx, ry, line] of [[225, 142, 9], [205, 124, 3]]) { c.lineWidth = line; c.beginPath(); c.ellipse(240, 155, rx, ry, 0, 0, 2 * Math.PI); c.stroke(); }
      c.font = "70px " + PDF_FONTS.ur; c.fillText("نمونہ مہر", 240, 130);
      c.direction = "ltr"; c.font = "bold 34px Inter, sans-serif"; c.fillText("SAMPLE STAMP", 240, 215);
    })
  };
}
async function sealImages() {
  if (CONFIG.receipt && practice.on) { await document.fonts.load("44px " + PDF_FONTS.ur, "نمونہ"); return sampleSeals(); }
  if (!CONFIG.receipt || guest || !client || !user) return {};
  if (sealCache && sealCache.email === user.email) return sealCache.images;
  try {
    const { data, error } = await client.from("school_seal").select("kind,image");
    if (error || !data.length) return {};
    const images = {};
    for (const r of data) images[r.kind] = await loadImage(r.image);
    sealCache = { email: user.email, images };
    return images;
  } catch (e) { return {}; }
}
// Ink goes onto the paper, so a white background in an uploaded picture does not cover anything.
function inkOn(c, img, cx, cy, maxW, maxH, angle = 0) {
  const k = Math.min(maxW / img.width, maxH / img.height);
  c.save(); c.globalCompositeOperation = "multiply"; c.translate(cx, cy); c.rotate(angle);
  c.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k);
  c.restore();
}
async function saveSeal(kind, file) {
  const url = URL.createObjectURL(file), img = await loadImage(url);
  URL.revokeObjectURL(url);
  if (!img) return toast(t("sealBad"));
  const k = Math.min(1, 900 / img.width), canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const image = canvas.toDataURL("image/png");
  if (image.length > 700000) return toast(t("sealBig"));
  const { data, error } = await client.from("school_seal").upsert({ kind, image }).select("kind");
  sealCache = null;
  toast(t(error || !data.length ? "sealSql" : "saved"));
  draw();
}
function sealCard() {
  if (!CONFIG.receipt || role !== "head" || guest || practice.on) return null;
  const rows = ["signature", "stamp"].map(kind => {
    const preview = h("div", {});
    sealImages().then(s => { if (s[kind]) preview.append(h("img", { src: s[kind].src, alt: "", style: "max-width:180px;max-height:90px;background:#fff;border-radius:8px;padding:4px" })); });
    const input = h("input", { type: "file", accept: "image/png,image/jpeg", hidden: true, name: "seal_" + kind, onchange: () => { if (input.files[0]) saveSeal(kind, input.files[0]); } });
    return h("div", {}, preview, input, btn(t(kind === "signature" ? "sealSignature" : "sealStamp"), "outline", () => input.click()));
  });
  return card(t("sealTitle"), h("p", { textContent: t("sealHint") }), ...rows);
}

Object.assign(TEXT.ur, { sealTitle: "دستخط اور مہر", sealHint: "یہ صرف ایک بار لگانے ہیں۔ رسید اور ضروری PDF پر خود آ جائیں گے۔", sealSignature: "دستخط کی تصویر لگائیں", sealStamp: "مہر کی تصویر لگائیں",
  sealSql: "پہلے update_5.2.sql چلائیں، پھر دوبارہ تصویر لگائیں", sealBad: "یہ تصویر نہیں کھلی", sealBig: "تصویر بہت بڑی ہے" });
Object.assign(TEXT.en, { sealTitle: "Signature and stamp", sealHint: "Add these once. They then appear on receipts and the PDFs that need them.", sealSignature: "Choose signature picture", sealStamp: "Choose stamp picture",
  sealSql: "Run update_5.2.sql first, then choose the picture again", sealBad: "This picture could not be opened", sealBig: "This picture is too large" });

// Darul Furqan's receipt. Field names are English on the left and Arabic on the right in both languages;
// what is filled in follows the app's language. Sizes are in 1200 x 700 units, drawn at twice that.
async function drawSchoolReceipt(d) {
  const R = CONFIG.receipt, S = R[lang], ur = lang === "ur", family = PDF_FONTS[lang];
  const latin = '"Times New Roman", "Liberation Serif", serif', arabic = 'Amiri, "Noto Naskh Arabic", serif';
  await Promise.allSettled([document.fonts.load("24px " + family, ur ? "ابجد" : "abc"), document.fonts.load("700 24px " + family, ur ? "ابجد" : "abc"),
    document.fonts.load("24px Amiri", "ابجد"), document.fonts.load("700 24px Amiri", "ابجد")]);
  const [logo, building, seal] = await Promise.all([loadImage("logo.png?v=2.4.0"), loadImage("building.png?v=1"), d.cancelled ? {} : sealImages()]);
  const W = 1200, H = 700, green = "#0f5a45", gold = "#c29a3d", ink = "#1c2b25", red = "#9b1c1c", blue = "#14468c", grey = "#5d6b7e";
  const canvas = document.createElement("canvas");
  canvas.width = 2 * W; canvas.height = 2 * H;
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  const write = (str, x, y, size, { bold, italic, color = ink, align = "center", rtl = ur, max, font = family } = {}) => {
    c.font = (italic ? "italic " : "") + (bold ? "700 " : "400 ") + size + "px " + font;
    c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle"; c.direction = rtl ? "rtl" : "ltr";
    c.fillText(str, x, y, max);
  };
  const path = (x, y, w, h, radius) => {
    c.beginPath(); c.moveTo(x + radius, y);
    for (const [ax, ay, bx, by] of [[x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y], [x, y, x + w, y]]) c.arcTo(ax, ay, bx, by, radius);
    c.closePath();
  };
  const box = (x, y, w, h, radius, fill, stroke, line = 1.5) => {
    path(x, y, w, h, radius);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = line; c.stroke(); }
  };
  const dashed = (x1, x2, y) => {
    c.save(); c.setLineDash([7, 5]); c.strokeStyle = "#b79a55"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke(); c.restore();
  };

  c.fillStyle = "#fffdf7"; c.fillRect(0, 0, W, H);
  box(16, 16, W - 32, H - 32, 16, null, green, 4);
  box(25, 25, W - 50, H - 50, 10, null, gold);

  // Header: cream with a border of eight-pointed stars.
  c.save(); path(32, 32, 1136, 178, 8); c.clip();
  const shade = c.createLinearGradient(32, 32, 400, 400);
  shade.addColorStop(0, "#fbf4de"); shade.addColorStop(1, "#f1e5bf");
  c.fillStyle = shade; c.fillRect(32, 32, 1136, 178);
  c.fillStyle = "#b8902f";
  for (const y of [43, 194]) for (let x = 45; x < 1168; x += 26) {
    c.beginPath();
    for (let i = 0; i < 16; i++) { const a = Math.PI * i / 8 - Math.PI / 2, r = i % 2 ? 4.86 : 9; c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
    c.fill();
    c.beginPath(); c.arc(x + 13, y, 2.5, 0, 2 * Math.PI); c.fill();
  }
  c.fillStyle = green; c.fillRect(32, 205, 1136, 5);
  c.restore();
  box(54, 69, 140, 100, 12, "#fff");
  if (building) {
    const k = Math.max(134 / building.width, 94 / building.height), sw = 134 / k, sh = 94 / k;
    c.save(); path(57, 72, 134, 94, 9); c.clip();
    c.drawImage(building, (building.width - sw) / 2, (building.height - sh) / 2, sw, sh, 57, 72, 134, 94);
    c.restore();
  }
  box(55.5, 70.5, 137, 97, 11, null, green, 3);
  box(1020, 56, 126, 126, 12, "#fff");
  if (logo) { const k = Math.min(104 / logo.width, 104 / logo.height); c.drawImage(logo, 1083 - logo.width * k / 2, 119 - logo.height * k / 2, logo.width * k, logo.height * k); }
  box(1021.5, 57.5, 123, 123, 11, null, green, 3);
  write(S.name, 607, ur ? 83 : 91, ur ? 35 : 28, { bold: true, color: green, max: 800 });
  write(S.address, 607, ur ? 131 : 129, ur ? 27 : 18, { color: "#7a1f2b", max: 800 });
  write(S.head + " " + S.title + (ur ? "          " : "      ") + t("rcContact") + (ur ? ": " : " ") + ltr(R.phone), 607, ur ? 172 : 159, ur ? 21 : 19, { color: green, max: 800 });

  const value = (str, x, y, size, max, color) => write(str, x, y, size, { bold: true, color, max });
  write("Date of Receipt:", 56, 241, 24, { italic: true, font: latin, align: "left", rtl: false });
  dashed(227, 1023, 262);
  value(d.period_note || day(d.received_on), 625, 241, 26, 780);
  write("تاريخ الإيصال", 1144, 241, 24, { color: red, font: arabic, align: "right", rtl: true });

  box(56, 270, 1088, 206, 14, "#f6f1e1", "#dcc786");
  [["Receipt No.", "رقم الإيصال", ltr(String(d.receipt_no))], ["Amount Received", "المبلغ المستلم", (ur ? "" : "Rs. ") + Number(d.amount).toLocaleString("en-US", { maximumFractionDigits: 2 }) + (ur ? " روپے" : "")],
    ["SPECIAL CONTRIBUTOR", "اسم المتبرع", d.donor_name], ["Phone Number", "رقم الهاتف", d.donor_phone ? ltr(d.donor_phone) : ""], ["Fund", "المد", fundName(d)]].forEach(([en, ar, text], i) => {
    const y = 292 + i * 41;
    write(en + ":", 81, y, 22, { bold: true, color: blue, font: latin, align: "left", rtl: false, max: 305 });
    write(ar, 1119, y, 28, { bold: true, color: red, font: arabic, align: "right", rtl: true });
    dashed(395, 905, y + 17);
    value(text, 650, y - 1, i === 1 ? 36 : ur ? 30 : 28, 490, i === 1 ? green : ink);
  });

  // "Received by: name :المستلم", centred as one line.
  const parts = [["Received by:", { bold: true, font: latin, rtl: false }], [nameOf(d.received_by), { font: ur ? family : latin }], [":المستلم", { font: arabic, rtl: false }]]
    .map(([text, o]) => { c.font = (o.bold ? "700 " : "400 ") + "18px " + o.font; return [text, o, Math.min(c.measureText(text).width, 400)]; });
  let x = (W - parts.reduce((sum, p) => sum + p[2], 24)) / 2;
  for (const [text, o, w] of parts) { write(text, x, 492, 18, { ...o, color: grey, align: "left", max: w }); x += w + 12; }
  write(ur ? t("rcThanks") : t("rcThanks").toUpperCase(), 600, ur ? 524 : 521, ur ? 22 : 18, { max: 1100 });
  write(ur ? t("rcDua") : t("rcDua").toUpperCase(), 600, ur ? 557 : 547, ur ? 22 : 18, { bold: true, color: green, max: 1100 });

  // Signature above the line, the name below it; the stamp beside them.
  const line = ur ? 608 : 616;
  c.fillStyle = green; c.fillRect(56, line, 390, 2);
  if (seal.signature) inkOn(c, seal.signature, 251, line - 16, 150, 62);
  write(S.head, 251, ur ? 627 : 632, ur ? 23 : 21, { max: 390 });
  write("Signature of Principal", 56, 654, 16, { color: "#555", font: latin, align: "left", rtl: false });
  write("توقيع المدير", 446, 654, 16, { color: "#555", font: arabic, align: "right", rtl: true });
  if (seal.stamp) inkOn(c, seal.stamp, 578, 625, 152, 99, -4 * Math.PI / 180);
  box(786, 580, 358, 74, 12, "#fff", red, 2);
  [R.bank, R.jazz].forEach((text, i) => write(text, 804, 603 + i * 29, 17, { bold: true, color: red, font: '"Courier New", monospace', align: "left", rtl: false, max: 326 }));

  if (d.cancelled) {
    c.save(); c.translate(600, 380); c.rotate(-0.2); c.globalAlpha = .85;
    box(-200, -62, 400, 124, 16, null, red, 8);
    write(t("stampCancelled"), 0, 0, ur ? 60 : 56, { bold: true, color: red, max: 360 });
    c.restore();
  }
  if (guest || practiceDirty()) { c.save(); c.translate(W / 2, H / 2); c.rotate(-0.5); write(guest ? "نمونہ SAMPLE" : t("practiceTag"), 0, 0, 100, { bold: true, color: "#b4423c2e" }); c.restore(); }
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
  if (CONFIG.receipt) return previewImages("receipt " + d.receipt_no + " " + d.donor_name, [await drawReceipt(d)]);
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
// Furqan's receipt is a picture of its own; TQC's is a page. Both can be kept either way.
function donationButtons(d) {
  const name = "receipt " + d.receipt_no + " " + d.donor_name;
  const page = async () => CONFIG.receipt ? onA4(await drawReceipt(d)) : { pages: [await drawReceipt(d)], landscape: true };
  if (d.cancelled) return [receiptButton(d)];
  return [pdfOnlyButton(name, page), imageButton(name, async () => ({ pages: [await drawReceipt(d)] })), CONFIG.receipt ? shareButton(d) : waPdfButton(name, page)];
}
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
    line(t("receiptNo"), ltr(String(d.receipt_no))), line(t("date"), day(d.received_on)), line(CONFIG.receipt ? t(d.fund === "masjid" ? "waBenefactorMasjid" : "waBenefactor") : t("donor_name"), d.donor_name),
    CONFIG.receipt ? line(t("fund"), fundName(d)) : null,
    "*" + t("received") + ": PKR " + Number(d.amount).toLocaleString("en-US", { maximumFractionDigits: 2 }) + "*",
    line(t("sumOf"), amountWords(d.amount, lang === "ur")), ...(CONFIG.receipt ? [] : [line(t("fund"), fundName(d)), line(t("purpose"), d.fund === "other" ? "" : d.purpose),
    line(t("payBy"), [t(d.method), d.account, d.ref_no && ltr(d.ref_no)].filter(Boolean).join(" — "))]),
    line(t("receivedBy"), nameOf(d.received_by)), "", t("waDonationThanks")
  ].filter(v => v !== null).join("\n");
  return h("a", { className: "wa", target: "_blank", rel: "noopener", textContent: t("sendDonor"),
    href: "https://wa.me/" + waNumber(d.donor_phone) + "?text=" + encodeURIComponent(message) });
}

async function donationsView(box) {
  const all = await rows("donations", "receipt_no", false);
  const back = () => go("donations", { month: view.month });
  if (view.add && canMoney()) {
    const simple = !!CONFIG.simplePay;
    const fields = simple ? [["donor_name","text",true],["donor_phone","tel"],["no_phone","tick"],["amount","number",true],["fund","select",true,FUNDS.map(f => [f, t("fund_" + f)])],["purpose","text"],["method","select",true,payMethods().map(m => [m, t(m)])]]
      : [["donor_name","text",true],["donor_phone","tel"],["amount","number",true],["fund","select",true,FUNDS.map(f => [f, t("fund_" + f)])],["purpose","text"],["method","select",true,["cash","cheque","draft","bank","online"].map(m => [m, t(m)])],["account","text"],["ref_no","text"],["received_on","date",true],...(CONFIG.receipt ? [["period_note","text"]] : [])];
    formView(box, [["details", fields]],
      simple ? { method: "cash" } : { fund: "donation", method: "cash", received_on: today() },
      async values => {
        if (!(values.amount > 0)) return { message: "amount" };
        if (values.fund === "other" && !values.purpose) return { message: "otherNeeded" };
        if (simple && !values.no_phone && !values.donor_phone) return { message: "phoneNeeded" };
        if (simple && values.no_phone) values.donor_phone = "";
        delete values.no_phone;
        // The short form has no date box: a receipt carries the day it is saved.
        if (simple) values.received_on = today();
        if (simple && values.fund !== "other") values.purpose = "";
        if (!simple && values.method !== "cash" && !values.account) return { message: "accountNeeded" };
        if (!values.account) delete values.account;
        if (!values.period_note) delete values.period_note;
        const { data, error } = await client.from("donations").insert(values).select();
        if (error) return /period_note/.test(error.message) ? { message: "periodSql" } : saveProblem(error);
        view.saved = data[0].id;
        await loadStaff();
      }, () => go("donations", { saved: view.saved }));
    requireForOther(box, ["fund"], "purpose");
    if (simple) {
      const el = name => box.querySelector("[name=" + name + "]");
      // The description box shows only for "Other"; ticking "no number" closes the number box.
      const show = () => el("purpose").closest("label").style.display = el("fund").value === "other" ? "" : "none";
      el("fund").addEventListener("change", show); show();
      el("donor_phone").closest("label").querySelector("span").textContent += " *";
      el("no_phone").addEventListener("change", () => { el("donor_phone").disabled = el("no_phone").checked; if (el("no_phone").checked) el("donor_phone").value = ""; });
    }
    return;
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
    h("div", { className: "toolbar" }, donorButton(saved), ...donationButtons(saved))));
  box.append(h("div", { className: "filters" },
    chooser(month, t("month"), [["", t("allTime")], ...months.map(m => [m, monthName(m)])], v => { view.month = v; draw(); }),
    chooser(fund, t("fund"), [["", t("allFunds")], ...FUNDS.map(f => [f, t("fund_" + f)])], v => { view.fund = v; draw(); })));
  box.append(card(t("total_sum") + " — " + period, FUNDS.filter(f => valid.some(d => d.fund === f)).map(f => h("div", { className: "line" }, h("span", { textContent: t("fund_" + f) }), h("b", { textContent: money(sum(valid.filter(d => d.fund === f))) }))),
    h("div", { className: "line" }, h("span", { textContent: t("total_sum") }), h("b", { textContent: money(sum(valid)) }))));
  box.append(card(null, shown.length ? shown.map(d => h("div", { className: "donation" },
    h("div", { className: "line" }, h("b", { textContent: d.donor_name, dir: "auto" }), h("b", { textContent: money(d.amount) })),
    h("small", { textContent: [t("receiptNo") + " " + d.receipt_no, day(d.received_on), fundName(d), [t(d.method), d.account, d.ref_no && ltr(d.ref_no)].filter(Boolean).join(" — "), nameOf(d.received_by)].join(" · ") }),
    d.cancelled ? h("p", { className: "error", textContent: t("stampCancelled") + ": " + d.cancel_reason }) : null,
    editsOf(d).map(e => h("small", { className: "error", textContent: [t("amountEdited") + ": " + t("amountBefore") + " " + money(e.old_amount) + "، " + t("amountAfter") + " " + money(e.new_amount), day(e.edited_at), nameOf(e.edited_by)].join(" · ") })),
    h("div", { className: "toolbar" }, donorButton(d), ...donationButtons(d),
      role === "head" && !guest && !d.cancelled ? btn(t("editAmount"), "outline", () => go("donations", { amend: d.id, month, edit: true })) : null, role === "head" && !guest && !d.cancelled ? btn(t("cancelReceipt"), "danger", () => go("donations", { cancel: d.id, month, edit: true })) : null)))
    : emptyState("fees", t("empty"))));
}
