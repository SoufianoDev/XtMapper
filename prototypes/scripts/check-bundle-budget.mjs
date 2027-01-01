import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

const assetsDirectory = resolve(import.meta.dirname, "../dist/assets");
const entries = await readdir(assetsDirectory, { withFileTypes: true });
const scriptFiles = entries.filter(entry => entry.isFile() && entry.name.endsWith(".js"));

assert.ok(scriptFiles.length > 0, "Vite did not emit any JavaScript assets.");

const chunks = await Promise.all(scriptFiles.map(async entry => {
  const content = await readFile(resolve(assetsDirectory, entry.name));
  return {
    name: entry.name,
    rawBytes: content.byteLength,
    gzipBytes: gzipSync(content, { level: 9 }).byteLength
  };
}));

const totalRawBytes = chunks.reduce((total, chunk) => total + chunk.rawBytes, 0);
const totalGzipBytes = chunks.reduce((total, chunk) => total + chunk.gzipBytes, 0);
const largestChunk = chunks.reduce((largest, chunk) =>
  chunk.gzipBytes > largest.gzipBytes ? chunk : largest
);

const maximumChunkGzipBytes = 70 * 1024;
const maximumTotalGzipBytes = 140 * 1024;

console.table(chunks.map(chunk => ({
  chunk: chunk.name,
  rawKB: (chunk.rawBytes / 1024).toFixed(2),
  gzipKB: (chunk.gzipBytes / 1024).toFixed(2)
})));
console.log(
  "JavaScript bundle budget: " +
  (totalRawBytes / 1024).toFixed(2) + " KB raw / " +
  (totalGzipBytes / 1024).toFixed(2) + " KB gzip across " +
  chunks.length + " chunks."
);

assert.ok(
  largestChunk.gzipBytes <= maximumChunkGzipBytes,
  largestChunk.name + " exceeds the 70 KB per-chunk gzip budget."
);
assert.ok(
  totalGzipBytes <= maximumTotalGzipBytes,
  "Total JavaScript exceeds the 140 KB gzip budget."
);
console.log("JavaScript bundle budget passed.");
