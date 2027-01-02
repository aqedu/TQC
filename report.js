// Makes real PDF files in the browser. Each page is drawn on a canvas, so the browser
// joins Urdu letters and lays out right-to-left text itself. No outside library.
const PDF_FONTS = { en: 'Inter, "Noto Naskh Arabic", sans-serif', ur: '"Jameel Noori Nastaleeq", "Noto Naskh Arabic", serif' };

// Numbers, ids and phones keep their own left-to-right order inside Urdu text.
const ltr = v => "\u2066" + v + "\u2069";

function loadImage(src) {
  return new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
}

// blocks: {type:"pairs",title,items:[[label,value]]} | {type:"table",title,columns:[[label,width]],rows} |
//         {type:"totals",items} | {type:"sign",labels}
async function drawPages({ title, subtitle, band, blocks, landscape, sample, stamp, org, showAddress }) {
  const rtl = lang === "ur", family = PDF_FONTS[lang];
  await Promise.allSettled([document.fonts.load("24px " + family, rtl ? "ابجد" : "abc"), document.fonts.load("700 24px " + family, rtl ? "ابجد" : "abc")]);
  const logo = await loadImage("logo.png?v=2.4.0");
  const cancelled = stamp && stamp.text === t("stampCancelled");
  const seal = !cancelled && blocks.some(b => b && b.type === "sign") ? await sealImages() : {};
  const W = landscape ? 1754 : 1240, H = landscape ? 1240 : 1754, M = 70, inner = W - 2 * M;
  const pages = [];
  let c, y;

  const font = (size, bold) => { c.font = (bold ? "700 " : "400 ") + (rtl ? size * 1.22 : size + 1) + "px " + family; };
  const lineH = size => Math.round(size * (rtl ? 2 : 1.45));
  // s is the distance from the side where reading starts.
  const left = (s, w) => rtl ? W - M - s - w : M + s;
  const write = (str, s, w, top, size, { bold, color = "#2b2c2e", align = "start" } = {}) => {
    font(size, bold);
    c.fillStyle = color;
    c.direction = rtl ? "rtl" : "ltr";
    c.textBaseline = "middle";
    const x = left(s, w);
    c.textAlign = align;
    const at = align === "center" ? x + w / 2 : (align === "start") === !rtl ? x : x + w;
    c.fillText(str, at, top + lineH(size) / 2);
  };
  const wrap = (str, w, size, bold) => {
    font(size, bold);
    const out = [];
    let line = "";
    for (const word of String(str).split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (c.measureText(next).width <= w) { line = next; continue; }
      if (line) out.push(line);
      line = word;
      // A single word wider than the cell is broken.
      while (c.measureText(line).width > w && line.length > 1) {
        let n = line.length - 1;
        while (n > 1 && c.measureText(line.slice(0, n)).width > w) n--;
        out.push(line.slice(0, n)); line = line.slice(n);
      }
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
    c.fillStyle = CONFIG.colors.brand; c.fillRect(0, 150, W, 6);
    if (logo) {
      const lw = Math.min(250, 130 * logo.width / logo.height), lh = lw * logo.height / logo.width;
      c.drawImage(logo, left(0, lw), (150 - lh) / 2, lw, lh);
    }
    if (CONFIG.receiptName) {
      // Logo at the side, the institute's name on its own in the middle, the document title below.
      write(CONFIG.receiptName, 0, inner, 34, 36, { bold: true, color: CONFIG.colors.navy, align: "center" });
      // TQC prints its address on the admission form only.
      if (showAddress) write(SCHOOL[lang].address, 0, inner, 108, 15, { color: "#5d6b7e", align: "center" });
      y = 170;
      write(title, 0, inner, y, 28, { bold: true, color: CONFIG.colors.brand, align: "center" });
      y += lineH(28) + 4;
    } else {
      write(title, inner - 640, 640, 40, 32, { bold: true, color: CONFIG.colors.navy, align: "end" });
      write(org || SCHOOL[lang].name, inner - 640, 640, 84, 20, { bold: true, color: CONFIG.colors.brand, align: "end" });
      wrap(SCHOOL[lang].address, 640, 15).slice(0, 2).forEach((line, i) => write(line, inner - 640, 640, 112 + i * (rtl ? 26 : 20), 15, { color: "#5d6b7e", align: "end" }));
      y = 185;
    }
    // A coloured strip on every page, for reports where the month must be seen at once.
    if (band) {
      const h = lineH(30) + lineH(17) + 18;
      c.fillStyle = CONFIG.colors.navy; c.fillRect(M, y, inner, h);
      write(band[0], 0, inner, y + 6, 30, { bold: true, color: "#fff", align: "center" });
      write(band[1], 0, inner, y + 8 + lineH(30), 17, { color: CONFIG.colors.accent, align: "center" });
      y += h + 18;
    }
    if (subtitle) { write(subtitle, 0, inner, y, 21, { color: "#5d6b7e" }); y += lineH(21) + 12; }
  };
  const room = h => { if (y + h > H - 100) { newPage(); return true; } return false; };
  const heading = text => {
    if (!text) return;
    room(lineH(24) + 90);
    write(text, 0, inner, y, 24, { bold: true, color: CONFIG.colors.navy });
    y += lineH(24) + 6;
  };

  newPage();
  for (const b of blocks) {
    if (b.type === "break") { newPage(); continue; }
    if (b.type === "section") {
      room(lineH(24) + 120);
      c.fillStyle = "#f1ede8"; c.fillRect(M, y, inner, lineH(24) + 10);
      write(b.text, 14, inner - 200, y + 5, 24, { bold: true });
      write("(" + b.marks + ")", inner - 130, 116, y + 5, 22, { bold: true, align: "end" });
      y += lineH(24) + 14;
    }
    if (b.type === "cards") {
      heading(b.title);
      const gap = 18, w = (inner - 2 * gap) / 3, h = lineH(19) + lineH(28) + 34;
      b.items.forEach(([label, value, color], i) => {
        if (i % 3 === 0) { if (i) y += h + gap; room(h); }
        const x = left((i % 3) * (w + gap), w);
        c.fillStyle = "#f6f4f1"; c.fillRect(x, y, w, h);
        c.fillStyle = color || CONFIG.colors.navy; c.fillRect(x, y, w, 8);
        write(label, (i % 3) * (w + gap) + 10, w - 20, y + 16, 19, { color: "#5d6b7e", align: "center" });
        write(value, (i % 3) * (w + gap) + 10, w - 20, y + 16 + lineH(19), 28, { bold: true, color: color || CONFIG.colors.navy, align: "center" });
      });
      y += h;
    }
    if (b.type === "checks") {
      heading(b.title);
      const h = lineH(20) + 22;
      for (const [i, item] of b.items.entries()) {
        // The last three lines stay with the signature under them.
        const tail = b.items.length - i;
        room(tail === 3 ? 3 * h + 200 : h);
        const color = item.ok === undefined ? "#8a8d91" : item.ok ? "#1f7a4d" : "#a23b2a";
        c.fillStyle = item.ok === false ? "#fbefec" : "#fff"; c.fillRect(M, y + 2, inner, h - 4);
        const x = left(14, 34), top = y + (h - 34) / 2;
        c.strokeStyle = color; c.lineWidth = 3; c.strokeRect(x, top, 34, 34);
        if (item.ok) { c.lineWidth = 5; c.beginPath(); c.moveTo(x + 7, top + 18); c.lineTo(x + 15, top + 26); c.lineTo(x + 28, top + 8); c.stroke(); }
        write(item.label, 66, 620, y + 11, 20, { bold: item.ok === false });
        if (item.note) write(item.note, 700, inner - 712, y + 11, 19, { bold: true, color, align: "end" });
        y += h;
        c.fillStyle = "#e8edf2"; c.fillRect(M, y - 1, inner, 1);
      }
    }
    // Horizontal bars: [label, amount, text beside the bar, colour]. The longest bar is the largest amount.
    if (b.type === "bars") {
      const h = lineH(19) + 18, max = Math.max(1, ...b.items.map(x => x[1]));
      // The heading never stands without its bars.
      room(lineH(24) + 6 + b.items.length * h);
      heading(b.title);
      for (const [label, value, shown, color] of b.items) {
        write(label, 0, 250, y + 9, 19, { bold: true });
        const full = inner - 270 - 330, w = Math.max(value > 0 ? 8 : 0, full * value / max);
        c.fillStyle = "#efece7"; c.fillRect(left(270, full), y + 14, full, h - 28);
        c.fillStyle = color; c.fillRect(left(270, w), y + 14, w, h - 28);
        write(shown, inner - 320, 320, y + 9, 19, { bold: true, color, align: "end" });
        y += h;
      }
    }
    if (b.type === "pairs") {
      heading(b.title);
      for (const [label, value] of b.items) {
        const lines = wrap(value || "—", inner - 340, 21);
        const h = lines.length * lineH(21) + 12;
        room(h);
        write(label, 12, 300, y + 6, 21, { color: "#5d6b7e" });
        lines.forEach((l, i) => write(l, 340, inner - 340, y + 6 + i * lineH(21), 21, { bold: true }));
        y += h;
        c.fillStyle = "#e8edf2"; c.fillRect(M, y - 1, inner, 1);
      }
    }
    if (b.type === "table") {
      heading(b.title);
      const sum = b.columns.reduce((n, col) => n + col[1], 0);
      const widths = b.columns.map(col => col[1] / sum * inner);
      const n = b.columns.length, size = n > 11 ? 13 : n > 7 ? 15 : 18, pad = n > 7 ? 4 : 8;
      const row = (cells, head, shade, extra = 0) => {
        const lines = cells.map((v, i) => wrap(v === 0 ? "0" : v || "—", widths[i] - 2 * pad, size, head));
        const h = Math.max(...lines.map(l => l.length)) * lineH(size) + 12;
        if (!head && room(h + extra)) row(b.columns.map(col => col[0]), true);
        if (head) room(h + 80);
        if (head || shade) { c.fillStyle = head ? CONFIG.colors.navy : "#f5f7fa"; c.fillRect(M, y, inner, h); }
        let s = 0;
        lines.forEach((l, i) => {
          l.forEach((text, n) => write(text, s + pad, widths[i] - 2 * pad, y + 6 + n * lineH(size), size, { bold: head, color: head ? "#fff" : "#2b2c2e" }));
          s += widths[i];
        });
        y += h;
        c.fillStyle = "#e8edf2"; c.fillRect(M, y - 1, inner, 1);
      };
      row(b.columns.map(col => col[0]), true);
      // The last row takes the total with it to the next page, so a total never stands alone.
      b.rows.forEach((cells, i) => row(cells, false, i % 2, b.foot && i === b.rows.length - 1 ? lineH(size + 2) + 16 : 0));
      // The total sits under its own column, in a tinted row with a line above it.
      if (b.foot && b.rows.length) {
        const h = lineH(size + 2) + 16;
        room(h);
        c.fillStyle = "#efe9df"; c.fillRect(M, y, inner, h);
        c.fillStyle = CONFIG.colors.navy; c.fillRect(M, y, inner, 3);
        let s = 0;
        b.foot.forEach((text, i) => { if (text) write(text, s + pad, widths[i] - 2 * pad, y + 8, size + 2, { bold: true, color: CONFIG.colors.navy }); s += widths[i]; });
        y += h;
      }
      if (!b.rows.length) { write(t("empty"), 0, inner, y + 10, 20, { align: "center", color: "#5d6b7e" }); y += lineH(20) + 20; }
    }
    if (b.type === "totals") {
      const h = lineH(24) + 20;
      for (const [label, value] of b.items) {
        room(h);
        c.fillStyle = CONFIG.colors.navy; c.fillRect(left(inner - 560, 560), y + 6, 560, h - 4);
        write(label, inner - 540, 250, y + 14, 22, { color: CONFIG.colors.accent });
        write(value, inner - 280, 260, y + 14, 24, { bold: true, color: "#fff", align: "end" });
        y += h + 2;
      }
    }
    if (b.type === "sign") {
      room(170);
      y += 110;
      b.labels.forEach((label, i) => {
        const s = i ? inner - 340 : 0;
        c.fillStyle = "#2b2c2e"; c.fillRect(left(s, 340), y, 340, 2);
        write(label, s, 340, y + 8, 18, { align: "center", color: "#5d6b7e" });
        if (label !== t("head") && label !== t("headSign")) return;
        if (seal.signature) inkOn(c, seal.signature, left(s, 340) + 170, y - 26, 170, 72);
        if (seal.stamp) inkOn(c, seal.stamp, W / 2, y - 26, 170, 110, -0.07);
      });
      y += 60;
    }
    // The stamp sits beside the totals, on the side the figures do not use.
    if (b.type === "totals" && stamp) {
      c.save();
      c.translate(left(180, 0), y + 6);
      c.rotate(-0.25);
      c.strokeStyle = c.fillStyle = stamp.color; c.globalAlpha = .85; c.lineWidth = 7;
      c.strokeRect(-150, -60, 300, 120); c.lineWidth = 2; c.strokeRect(-138, -48, 276, 96);
      c.font = "700 " + (rtl ? 50 : 46) + "px " + family; c.textAlign = "center"; c.textBaseline = "middle"; c.direction = rtl ? "rtl" : "ltr";
      c.fillText(stamp.text, 0, 0);
      c.restore();
    }
    y += 22;
  }

  pages.forEach((canvas, i) => {
    c = canvas.getContext("2d");
    c.fillStyle = CONFIG.colors.brand; c.fillRect(M, H - 72, inner, 2);
    write(t("printedOn") + " " + day(new Date()), 0, 500, H - 62, 16, { color: "#5d6b7e" });
    write(ltr((i + 1) + " / " + pages.length), inner - 200, 200, H - 62, 16, { color: "#5d6b7e", align: "end" });
    // Sample data must never pass for a real record.
    if (sample || practiceDirty()) {
      c.save();
      c.translate(W / 2, H / 2); c.rotate(-0.6);
      c.font = "700 150px " + family; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#b4423c2e";
      c.fillText(sample ? "نمونہ SAMPLE" : t("practiceTag"), 0, 0);
      c.restore();
    }
  });
  return { pages, landscape };
}

// A minimal PDF: one JPEG picture per A4 page.
function toPdf({ pages, landscape }) {
  const [pw, ph] = landscape ? [842, 595] : [595, 842];
  const parts = [], offsets = [];
  let length = 0;
  const add = x => { const bytes = typeof x === "string" ? new TextEncoder().encode(x) : x; parts.push(bytes); length += bytes.length; };
  const object = (n, ...body) => { offsets[n] = length; add(n + " 0 obj\n"); body.forEach(add); add("\nendobj\n"); };
  add("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + pages.map((p, i) => (3 + i * 3) + " 0 R").join(" ") + "] >>");
  pages.forEach((canvas, i) => {
    const n = 3 + i * 3;
    const jpg = Uint8Array.from(atob(canvas.toDataURL("image/jpeg", 0.9).split(",")[1]), ch => ch.charCodeAt(0));
    const draw = "q " + pw + " 0 0 " + ph + " 0 0 cm /I Do Q";
    object(n, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pw + " " + ph + "] /Resources << /XObject << /I " + (n + 2) + " 0 R >> >> /Contents " + (n + 1) + " 0 R >>");
    object(n + 1, "<< /Length " + draw.length + " >>\nstream\n" + draw + "\nendstream");
    object(n + 2, "<< /Type /XObject /Subtype /Image /Width " + canvas.width + " /Height " + canvas.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpg.length + " >>\nstream\n", jpg, "\nendstream");
  });
  const xref = length, count = offsets.length;
  add("xref\n0 " + count + "\n0000000000 65535 f \n");
  for (let n = 1; n < count; n++) add(String(offsets[n]).padStart(10, "0") + " 00000 n \n");
  add("trailer\n<< /Size " + count + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
  const blob = new Blob(parts, { type: "application/pdf" });
  blob.pages = pages;   // kept so the PDF can be looked at before it is downloaded
  return blob;
}

Object.assign(TEXT.ur, { pvTitle: "ڈاؤن لوڈ سے پہلے دیکھ لیں", pvZoom: "بڑا دیکھنے کے لیے صفحے پر ٹچ کریں", pvPdf: "PDF ڈاؤن لوڈ کریں", pvImage: "تصویر ڈاؤن لوڈ کریں", pvWa: "واٹس ایپ پر بھیجیں", pvClose: "بند کریں" });
Object.assign(TEXT.en, { pvTitle: "Check before downloading", pvZoom: "Tap the page to see it larger", pvPdf: "Download PDF", pvImage: "Download picture", pvWa: "Send on WhatsApp", pvClose: "Close" });
// Nothing reaches the phone until the person has seen it and pressed Download.
function showPreview(pages, label, save, files) {
  const sheets = h("div", { className: "pvPages" }, pages.map(canvas => {
    const img = h("img", { src: canvas.toDataURL("image/jpeg", 0.9), alt: "" });
    img.onclick = () => img.classList.toggle("big");
    return img;
  }));
  const d = h("dialog", { className: "preview" }, h("h3", { textContent: t("pvTitle") + (pages.length > 1 ? " (" + pages.length + ")" : "") }),
    h("small", { textContent: t("pvZoom") }), sheets,
    h("div", { className: "pvActions" },
      btn(t(label), "primary", () => { save(); d.close(); }, "download"),
      btn(t("pvWa"), "outline", async () => {
        if (navigator.canShare && navigator.canShare({ files })) {
          try { await navigator.share({ files }); d.close(); return; }
          catch (e) { if (e.name === "AbortError") return; }
        }
        save(); toast(t("mbShareFail")); d.close();
      }, "chat"),
      btn(t("pvClose"), "outline", () => d.close())));
  d.onclose = () => d.remove();
  document.body.append(d);
  d.showModal();
  sheets.scrollTop = 0;
}

function saveBlob(blob, name) {
  const fileName = (CONFIG.code + " " + name.trim()).replace(/[\\/:*?"<>|#&']+/g, " ").replace(/\s+/g, "-") + ".pdf";
  const write = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast(t("downloaded"));
  };
  const file = new File([blob], fileName, { type: "application/pdf" });
  if (blob.pages) return showPreview(blob.pages, "pvPdf", write, [file]);
  write();   // a ready-made PDF file has no pages to show
  if (navigator.canShare && navigator.canShare({ files: [file] })) offerShare(file, true);
}

async function downloadPdf(name, doc) {
  toast(t("preparing"));
  try {
    const blob = toPdf(await drawPages({ ...doc, sample: guest }));
    saveBlob(blob, typeof name === "function" ? name() : name);
  } catch (e) {
    toast(t("pdfError"));
  }
}
const pdfButton = (label, name, make, kind = "outline") => btn(t(label), kind, async e => {
  const b = e.currentTarget;
  b.disabled = true;
  try { await downloadPdf(name, await make()); } finally { b.disabled = false; }
}, "download");
