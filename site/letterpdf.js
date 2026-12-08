// The dispute letter as a PDF file, made in the browser: no library and nothing sent anywhere.
// It writes a plain A4 PDF in Helvetica, the standard font every PDF reader has, so the file stays small.
// German letters (ä, ö, ü, ß) and the euro sign are written in the font's WinAnsi encoding.

const PAGE_W = 595; // A4 in points
const PAGE_H = 842;
const MARGIN = 64;
const SIZE = 11; // font size in points
const LEAD = 16; // line height in points
// Helvetica is about half an em wide per character on average; wrap a little early to stay inside the margin.
const MAX_CHARS = Math.floor((PAGE_W - 2 * MARGIN) / (SIZE * 0.5)) - 4;
const LINES_PER_PAGE = Math.floor((PAGE_H - 2 * MARGIN) / LEAD);

// Characters outside Latin-1 that WinAnsi still has. Anything else that Helvetica cannot show becomes "?".
const WIN_ANSI = { "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97 };

function toWinAnsi(text) {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0);
    if (WIN_ANSI[ch]) out += String.fromCharCode(WIN_ANSI[ch]);
    else if (code >= 0x20 && code <= 0x7e) out += ch;
    else if (code >= 0xa0 && code <= 0xff) out += ch;
    else out += "?";
  }
  return out;
}

// Wrap each paragraph at word boundaries; a word longer than a line is cut.
function wrap(text) {
  const lines = [];
  for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (paragraph.trim() === "") { lines.push(""); continue; }
    let line = "";
    for (let word of paragraph.split(/ +/)) {
      while (word.length > MAX_CHARS) {
        if (line) { lines.push(line); line = ""; }
        lines.push(word.slice(0, MAX_CHARS));
        word = word.slice(MAX_CHARS);
      }
      if (!line) line = word;
      else if (line.length + 1 + word.length <= MAX_CHARS) line += " " + word;
      else { lines.push(line); line = word; }
    }
    lines.push(line);
  }
  return lines;
}

const escapePdf = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

// Returns the PDF as bytes.
export function letterPdf(text) {
  const lines = wrap(text);
  const pages = [];
  for (let i = 0; i < Math.max(lines.length, 1); i += LINES_PER_PAGE) pages.push(lines.slice(i, i + LINES_PER_PAGE));

  // Objects: 1 catalog, 2 page tree, 3 font, then per page one page object and one content stream.
  const objects = [];
  const pageIds = pages.map((_, i) => 4 + i * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  pages.forEach((pageLines, i) => {
    const pageId = pageIds[i];
    const body = [
      "BT",
      `/F1 ${SIZE} Tf`,
      `${LEAD} TL`,
      `${MARGIN} ${PAGE_H - MARGIN - SIZE} Td`,
      ...pageLines.map((l) => `(${escapePdf(toWinAnsi(l))}) Tj T*`),
      "ET",
    ].join("\n");
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${pageId + 1} 0 R >>`;
    objects[pageId + 1] = `<< /Length ${body.length} >>\nstream\n${body}\nendstream`;
  });

  // Every character here is one byte, so string positions are byte offsets for the cross-reference table.
  let pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return Uint8Array.from(pdf, (c) => c.charCodeAt(0));
}
