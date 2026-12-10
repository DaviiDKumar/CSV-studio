import * as XLSX from "xlsx";
import Papa from "papaparse";

const EXCEL_CELL_LIMIT = 32000;

/**
 * Neutralize spreadsheet formula-injection prefixes (=, @, tab, CR, or +/- followed by non-numeric text)
 * while preserving legitimate phone numbers (+91...) and negative numbers (-42.5).
 */
function sanitizeFormulaCell(value: string): string {
  if (!value) return value;
  const first = value[0];
  if (first === "=" || first === "@" || first === "\t" || first === "\r") {
    return `'${value}`;
  }
  if ((first === "+" || first === "-") && !/^[+-]\d[\d\s\-().]*$/.test(value)) {
    return `'${value}`;
  }
  return value;
}

/** Every cell is written as TEXT, so ids like l:1107402842144385 and +91… phones are never altered. */
export function toXlsxBuffer(labels: string[], rows: string[][], sheetName = "Data"): Buffer {
  const safe = rows.map((r) =>
    r.map((v) => {
      const clean = sanitizeFormulaCell(v);
      return clean.length > EXCEL_CELL_LIMIT ? clean.slice(0, EXCEL_CELL_LIMIT) : clean;
    })
  );
  const sheet = XLSX.utils.aoa_to_sheet([labels.map(sanitizeFormulaCell), ...safe]);

  sheet["!cols"] = labels.map((label, c) => {
    let width = label.length;
    for (let r = 0; r < Math.min(safe.length, 200); r++) width = Math.max(width, safe[r][c]?.length ?? 0);
    return { wch: Math.min(48, width + 2) };
  });

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, sheetName.slice(0, 31));
  return XLSX.write(book, { type: "buffer", bookType: "xlsx", compression: true }) as Buffer;
}

/** UTF-8 with BOM so Excel opens non-English text correctly. */
export function toCsvString(labels: string[], rows: string[][]): string {
  const safeLabels = labels.map(sanitizeFormulaCell);
  const safeRows = rows.map((r) => r.map(sanitizeFormulaCell));
  return "\uFEFF" + Papa.unparse({ fields: safeLabels, data: safeRows }, { newline: "\r\n" });
}
