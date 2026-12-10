import Papa from "papaparse";

export interface ParsedFile {
  columns: string[];
  rows: string[][];
  delimiter: string;
  encoding: string;
}

/** Meta lead exports are often UTF-16 and tab-separated: detect both. */
function decode(buffer: ArrayBuffer): { text: string; encoding: string } {
  const bytes = new Uint8Array(buffer);

  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return { text: new TextDecoder("utf-16le").decode(buffer), encoding: "utf-16le" };
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return { text: new TextDecoder("utf-16be").decode(buffer), encoding: "utf-16be" };
  }

  // UTF-16LE without BOM: every second byte is 0 for plain latin text
  const sample = Math.min(bytes.length, 200);
  let zeros = 0;
  for (let i = 1; i < sample; i += 2) if (bytes[i] === 0) zeros++;
  if (sample > 20 && zeros / (sample / 2) > 0.4) {
    return { text: new TextDecoder("utf-16le").decode(buffer), encoding: "utf-16le" };
  }

  return { text: new TextDecoder("utf-8").decode(buffer), encoding: "utf-8" };
}

export async function parseDelimitedFile(file: File): Promise<ParsedFile> {
  const { text, encoding } = decode(await file.arrayBuffer());

  // No delimiter given → PapaParse auto-detects comma / tab / semicolon / pipe
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, ""), { skipEmptyLines: "greedy" });
  const data = result.data.filter((row) => Array.isArray(row));

  if (!data.length) throw new Error("This file is empty.");

  // Clean + de-duplicate header names (email, email → email, email_2)
  const used = new Map<string, number>();
  const columns = data[0].map((cell, i) => {
    const base = String(cell ?? "").trim() || `column_${i + 1}`;
    const k = base.toLowerCase();
    const n = (used.get(k) ?? 0) + 1;
    used.set(k, n);
    return n > 1 ? `${base}_${n}` : base;
  });

  const rows = data.slice(1).map((row) => columns.map((_, i) => String(row[i] ?? "")));
  if (!rows.length) throw new Error("No data rows were found under the header row.");

  return { columns, rows, delimiter: result.meta.delimiter, encoding };
}
