import { describe, expect, it } from "vitest";
import { fitSize, formatBytes, isHeicBytes, looksLikeHeic, outputName, resolveFormat, savingPercent, searchQuality, uniqueNames } from "@/lib/image-tools";
import { buildZip, crc32 } from "@/lib/zip";

const ftyp = (major: string, compat: string[] = []) => {
  const size = 16 + compat.length * 4;
  const bytes = new Uint8Array(size);
  new DataView(bytes.buffer).setUint32(0, size);
  bytes.set(new TextEncoder().encode("ftyp" + major + "\0\0\0\0" + compat.join("")), 4);
  return bytes;
};

describe("image tools", () => {
  it("detects HEIC containers but not AVIF", () => {
    expect(isHeicBytes(ftyp("heic", ["mif1", "heic"]))).toBe(true);
    expect(isHeicBytes(ftyp("mif1", ["heic"]))).toBe(true);
    expect(isHeicBytes(ftyp("avif", ["mif1", "miaf"]))).toBe(false);
    expect(isHeicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
    expect(looksLikeHeic("IMG_1234.HEIC", "")).toBe(true);
    expect(looksLikeHeic("a.jpg", "image/jpeg")).toBe(false);
  });

  it("fits without upscaling", () => {
    expect(fitSize(4032, 3024, 1920)).toEqual({ width: 1920, height: 1440 });
    expect(fitSize(3024, 4032, 1920)).toEqual({ width: 1440, height: 1920 });
    expect(fitSize(800, 600, 1920)).toEqual({ width: 800, height: 600 });
    expect(fitSize(800, 600, 0)).toEqual({ width: 800, height: 600 });
  });

  it("resolves the original format sensibly", () => {
    expect(resolveFormat("original", "", true)).toBe("jpeg");
    expect(resolveFormat("original", "image/png", false)).toBe("png");
    expect(resolveFormat("webp", "image/png", false)).toBe("webp");
  });

  it("names outputs", () => {
    expect(outputName("Kaş gün batımı.HEIC", "webp")).toBe("Kaş gün batımı.webp");
    expect(uniqueNames(["a.webp", "A.webp", "a.webp", "b.webp"])).toEqual(["a.webp", "A-2.webp", "a-3.webp", "b.webp"]);
  });

  it("formats sizes and savings", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(820 * 1024)).toBe("820 KB");
    expect(formatBytes(1.42 * 1024 * 1024)).toBe("1,4 MB");
    expect(savingPercent(1000, 250)).toBe(75);
  });

  it("searches the best quality under a target size", async () => {
    const encode = async (q: number) => Math.round(q * 1000);
    const r = await searchQuality(encode, 600);
    expect(r.fits).toBe(true);
    expect(r.size).toBeLessThanOrEqual(600);
    expect(r.quality).toBeGreaterThan(0.55);
    const impossible = await searchQuality(encode, 10);
    expect(impossible.fits).toBe(false);
  });

  it("builds a valid stored zip", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const zip = buildZip([
      { name: "şehir.txt", data: new TextEncoder().encode("merhaba") },
      { name: "b.bin", data: new Uint8Array([1, 2, 3]) },
    ]);
    const v = new DataView(zip.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(zip.length - 22 + 10, true)).toBe(2);
  });
});
