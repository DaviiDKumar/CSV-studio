export const MAX_ROWS_PER_CHUNK = 1000;
export const TARGET_CHUNK_BYTES = 650_000;
export const MAX_CHUNK_BYTES = 700_000;

const utf8Encoder = new TextEncoder();

export function utf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).length;
}

/**
 * Splits rows into chunks of up to MAX_ROWS_PER_CHUNK rows where the JSON-serialized
 * chunk payload stays below TARGET_CHUNK_BYTES (well under Firestore's 1 MiB limit).
 */
export function sliceRowsForChunks(rows: string[][]): string[][][] {
  if (!rows.length) return [];

  const slices: string[][][] = [];
  let current: string[][] = [];
  let currentBytes = 2; // "[" + "]"

  for (const row of rows) {
    const rowBytes = utf8ByteLength(JSON.stringify(row));
    if (rowBytes + 2 > MAX_CHUNK_BYTES) {
      throw new Error("A single row exceeds the 700 KB Firestore chunk limit.");
    }

    const addedBytes = current.length === 0 ? rowBytes : rowBytes + 1; // comma separator
    if (
      current.length > 0 &&
      (current.length >= MAX_ROWS_PER_CHUNK || currentBytes + addedBytes > TARGET_CHUNK_BYTES)
    ) {
      slices.push(current);
      current = [row];
      currentBytes = 2 + rowBytes;
    } else {
      current.push(row);
      currentBytes += addedBytes;
    }
  }

  if (current.length > 0) {
    slices.push(current);
  }

  return slices;
}
