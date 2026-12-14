/**
 * Pure helpers for the browser image optimizer (/araclar/resim-kucultme).
 * No DOM access here, so everything can be unit tested in Node.
 */

export type OutputFormat = "webp" | "jpeg" | "png" | "avif" | "original";

export const FORMAT_INFO: Record<Exclude<OutputFormat, "original">, { mime: string; ext: string; label: string; lossy: boolean }> = {
  webp: { mime: "image/webp", ext: "webp", label: "WebP", lossy: true },
  jpeg: { mime: "image/jpeg", ext: "jpg", label: "JPG", lossy: true },
  png: { mime: "image/png", ext: "png", label: "PNG", lossy: false },
  avif: { mime: "image/avif", ext: "avif", label: "AVIF", lossy: true },
};

/** File extensions we accept in the picker (browsers often report HEIC with an empty MIME type). */
export const ACCEPT = "image/*,.heic,.heif,.avif,.webp,.jpg,.jpeg,.png,.gif,.bmp";

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

/** True when the first bytes look like an HEIF/HEIC container (ISO-BMFF `ftyp` box with an HEIF brand). */
export function isHeicBytes(head: Uint8Array): boolean {
  if (head.length < 12) return false;
  const ascii = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to));
  if (ascii(4, 8) !== "ftyp") return false;
  const major = ascii(8, 12);
  if (HEIC_BRANDS.has(major)) return true;
  // AVIF also uses mif1 as a compatible brand; only treat as HEIC when the major brand is not avif.
  if (major === "avif" || major === "avis") return false;
  const boxSize = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint32(0);
  const end = Math.min(boxSize > 0 ? boxSize : head.length, head.length);
  for (let i = 16; i + 4 <= end; i += 4) if (HEIC_BRANDS.has(ascii(i, i + 4))) return true;
  return false;
}

/** HEIC by name or MIME (used before reading the bytes). */
export function looksLikeHeic(name: string, type: string): boolean {
  return /\.(heic|heif)$/i.test(name) || /image\/hei[cf]/i.test(type);
}

/** Scale (w, h) so the longest edge is at most `maxEdge`; never upscales. `maxEdge` 0 means original size. */
export function fitSize(w: number, h: number, maxEdge: number): { width: number; height: number } {
  if (!maxEdge || Math.max(w, h) <= maxEdge) return { width: w, height: h };
  const scale = maxEdge / Math.max(w, h);
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** Output format actually used for a source when "original" is selected. */
export function resolveFormat(choice: OutputFormat, sourceMime: string, heic: boolean): Exclude<OutputFormat, "original"> {
  if (choice !== "original") return choice;
  if (heic) return "jpeg";
  if (/png/i.test(sourceMime)) return "png";
  if (/webp/i.test(sourceMime)) return "webp";
  if (/avif/i.test(sourceMime)) return "avif";
  return "jpeg";
}

/** Filename with a new extension; keeps the base name (Turkish characters included). */
export function outputName(name: string, ext: string): string {
  const base = name.replace(/\.[^./\\]+$/, "").trim() || "gorsel";
  return `${base}.${ext}`;
}

/** Makes names unique inside one ZIP: "a.webp", "a-2.webp", "a-3.webp". */
export function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const key = n.toLowerCase();
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    if (count === 1) return n;
    const dot = n.lastIndexOf(".");
    const candidate = dot > 0 ? `${n.slice(0, dot)}-${count}${n.slice(dot)}` : `${n}-${count}`;
    seen.set(candidate.toLowerCase(), 1);
    return candidate;
  });
}

/** Human readable size in Turkish style: "1,4 MB", "820 KB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb).toLocaleString("tr-TR")} KB`;
  const mb = kb / 1024;
  return `${mb.toLocaleString("tr-TR", { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}

/** Percentage saved (positive = smaller). */
export function savingPercent(before: number, after: number): number {
  if (!before) return 0;
  return Math.round(((before - after) / before) * 100);
}

/**
 * Finds the highest quality whose encoded size fits `targetBytes`, by binary search.
 * `encode(q)` returns the encoded size for quality q (0..1). Returns the best quality found
 * (or the minimum when even that is too big) together with its size.
 */
export async function searchQuality(
  encode: (q: number) => Promise<number>,
  targetBytes: number,
  { min = 0.3, max = 0.95, steps = 7 }: { min?: number; max?: number; steps?: number } = {},
): Promise<{ quality: number; size: number; fits: boolean }> {
  const top = await encode(max);
  if (top <= targetBytes) return { quality: max, size: top, fits: true };
  let lo = min;
  let hi = max;
  let best: { quality: number; size: number } | null = null;
  for (let i = 0; i < steps; i++) {
    const mid = Math.round(((lo + hi) / 2) * 1000) / 1000;
    const size = await encode(mid);
    if (size <= targetBytes) {
      best = { quality: mid, size };
      lo = mid;
    } else {
      hi = mid;
    }
  }
  if (best) return { ...best, fits: true };
  const size = await encode(min);
  return { quality: min, size, fits: size <= targetBytes };
}
