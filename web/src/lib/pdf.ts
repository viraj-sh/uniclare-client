import type { Profile, Result, SubjectResult } from "@/lib/types";

const PAGE_WIDTH = 842;
const PAGE_HEIGHT = 595;
const MARGIN = 24;

// Standard Adobe Helvetica widths for character codes 32–126, in 1/1000 em.
const HELVETICA_WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
] as const;

const columns: Array<{
  label: string;
  width: number;
  value: (subject: SubjectResult) => string | null;
  align?: "right";
}> = [
  { label: "Subject", width: 300, value: (subject) => subject.sub },
  { label: "Type", width: 65, value: (subject) => subject.exam_type === "Th." ? "Theory" : subject.exam_type === "Pr." ? "Practical" : subject.exam_type },
  { label: "ESE", width: 55, value: (subject) => subject.ese_marks, align: "right" },
  { label: "IA", width: 45, value: (subject) => subject.ia_marks, align: "right" },
  { label: "Viva", width: 50, value: (subject) => subject.viva_marks, align: "right" },
  { label: "Total", width: 55, value: (subject) => subject.total_marks, align: "right" },
  { label: "Grade", width: 50, value: (subject) => subject.grade, align: "right" },
  { label: "Credits", width: 55, value: (subject) => subject.credits, align: "right" },
  { label: "Grade Pts", width: 60, value: (subject) => subject.grade_points, align: "right" },
  { label: "Credit Pts", width: 59, value: (subject) => subject.credit_points, align: "right" },
];

function latin1(value: string): string {
  let output = "";
  for (const character of value) {
    const code = character.codePointAt(0) ?? 63;
    output += String.fromCharCode(code <= 255 ? code : 63);
  }
  return output;
}

function pdfString(value: string): string {
  return latin1(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function valueOrDash(value: string | null | undefined): string {
  return value === null || value === undefined || value === "" ? "-" : value;
}

function textWidth(value: string, fontSize: number): number {
  let units = 0;
  for (const character of latin1(value)) {
    const code = character.charCodeAt(0);
    units += HELVETICA_WIDTHS[code >= 32 && code <= 126 ? code - 32 : 63 - 32];
  }
  return (units * fontSize) / 1000;
}

function truncate(value: string, maxWidth: number, fontSize: number): string {
  const clean = latin1(value);
  if (textWidth(clean, fontSize) <= maxWidth) return clean;
  const suffix = "...";
  let result = "";
  for (const character of clean) {
    if (textWidth(result + character + suffix, fontSize) > maxWidth) break;
    result += character;
  }
  return result + suffix;
}

function encodeLatin1(value: string): Uint8Array {
  const bytes = new Uint8Array(value.length);
  for (let index = 0; index < value.length; index += 1) bytes[index] = value.charCodeAt(index) & 0xff;
  return bytes;
}

function buildPdf(content: string): Uint8Array {
  const contentBytes = encodeLatin1(content);
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${contentBytes.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];

  let document = "%PDF-1.4\n%----\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(encodeLatin1(document).length);
    document += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }

  const xrefOffset = encodeLatin1(document).length;
  document += `xref\n0 ${objects.length + 1}\n`;
  document += "0000000000 65535 f \n";
  for (let index = 1; index <= objects.length; index += 1) {
    document += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return encodeLatin1(document);
}

function text(x: number, y: number, size: number, value: string, bold = false): string {
  return `BT /${bold ? "F2" : "F1"} ${size.toFixed(2)} Tf 0 g 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfString(value)}) Tj ET\n`;
}

function line(x1: number, y1: number, x2: number, y2: number): string {
  return `0.35 w 0 G ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S\n`;
}

export function createResultPdf(result: Result, profile?: Profile | null, regNo?: string): Uint8Array {
  const subjects = result.subjects;
  const tableTop = 444;
  const footerY = 20;
  const tableBottom = footerY + 18;
  const headerHeight = 16;
  const availableRowsHeight = tableTop - tableBottom - headerHeight;
  const rowHeight = subjects.length > 0 ? Math.min(16, availableRowsHeight / subjects.length) : 16;
  const fontSize = Math.max(6, Math.min(9, rowHeight - 3));
  const cellPadding = 3;
  let stream = "1 1 1 rg 0 0 842 595 re f\n";

  stream += text(MARGIN, 566, 10, "Unidesk", true);
  if (profile) {
    stream += text(MARGIN, 546, 14, valueOrDash(profile.full_name), true);
  }
  const registration = profile?.reg_no ?? regNo;
  if (registration) stream += text(MARGIN, profile ? 532 : 546, 8, `Registration: ${registration}`);
  const headingY = profile || registration ? 508 : 542;
  stream += text(MARGIN, headingY, 12, valueOrDash(result.student_details.full_sem), true);
  stream += text(MARGIN, headingY - 15, 8, `Exam date: ${valueOrDash(result.student_details.exam_date)}`);
  stream += text(
    MARGIN,
    headingY - 34,
    9,
    `Result: ${valueOrDash(result.result.result)}    CGPA: ${valueOrDash(result.result.cgpa)}    SGPA: ${valueOrDash(result.result.sgpa)}    Percentage: ${valueOrDash(result.result.percentage)}`,
  );

  stream += line(MARGIN, tableTop, PAGE_WIDTH - MARGIN, tableTop);
  stream += line(MARGIN, tableTop - headerHeight, PAGE_WIDTH - MARGIN, tableTop - headerHeight);
  let x = MARGIN;
  for (const column of columns) {
    const labelX = column.align === "right"
      ? x + column.width - cellPadding - textWidth(column.label, 6.5)
      : x + cellPadding;
    stream += text(labelX, tableTop - 11, 6.5, column.label, true);
    stream += line(x, tableTop, x, tableTop - headerHeight - rowHeight * subjects.length);
    x += column.width;
  }
  stream += line(x, tableTop, x, tableTop - headerHeight - rowHeight * subjects.length);

  subjects.forEach((subject, rowIndex) => {
    const rowTop = tableTop - headerHeight - rowHeight * rowIndex;
    const baseline = rowTop - Math.max(fontSize, (rowHeight + fontSize) / 2) + 1;
    let columnX = MARGIN;
    columns.forEach((column, columnIndex) => {
      const raw = valueOrDash(column.value(subject));
      const fitted = truncate(raw, column.width - cellPadding * 2, fontSize);
      const valueX = column.align === "right"
        ? columnX + column.width - cellPadding - textWidth(fitted, fontSize)
        : columnX + cellPadding;
      stream += text(valueX, baseline, fontSize, fitted);
      columnX += column.width;
      if (columnIndex === columns.length - 1) {
        stream += line(MARGIN, rowTop - rowHeight, PAGE_WIDTH - MARGIN, rowTop - rowHeight);
      }
    });
  });

  stream += line(MARGIN, 31, PAGE_WIDTH - MARGIN, 31);
  stream += text(MARGIN, footerY, 7, "Generated by Unidesk · github.com/viraj-sh/uniclare-client");
  return buildPdf(stream);
}

export function resultPdfFilename(fullSem: string | null): string {
  const value = latin1(valueOrDash(fullSem));
  const semester = value.match(/\b(?:[IVXLCDM]+|[A-Za-z0-9]+)\s+Semester\b/i)?.[0] ?? value;
  const slug = semester
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "") || "result";
  return `unidesk_${slug}_result.pdf`;
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

async function waitForBridge(): Promise<void> {
  if ((window as any).pywebview?.api) return;
  await new Promise<void>((resolve) => {
    window.addEventListener("pywebviewready", () => resolve(), { once: true });
  });
}

export async function saveResultPdf(
  bytes: Uint8Array,
  filename: string,
): Promise<"saved" | "cancelled"> {
  if (import.meta.env.VITE_TRANSPORT === "bridge") {
    await waitForBridge();
    const response:
      | { ok: true; data: { saved: boolean } }
      | { ok: false; error: { code: string; message: string } } =
      await (window as any).pywebview.api.save_file({
        filename,
        data_b64: bytesToBase64(bytes),
      });
    if (!response.ok) throw new Error(response.error.message);
    return response.data.saved ? "saved" : "cancelled";
  }

  const pdfBytes = new Uint8Array(bytes);
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  return "saved";
}
