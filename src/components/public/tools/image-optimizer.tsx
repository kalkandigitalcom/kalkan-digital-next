"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Columns2,
  Download,
  FileArchive,
  ImageUp,
  LoaderCircle,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  ACCEPT,
  FORMAT_INFO,
  type OutputFormat,
  fitSize,
  formatBytes,
  isHeicBytes,
  looksLikeHeic,
  outputName,
  resolveFormat,
  savingPercent,
  searchQuality,
  uniqueNames,
} from "@/lib/image-tools";
import { buildZip } from "@/lib/zip";

/* ---------------------------------------------------------------------------------------------
 * Browser image optimizer. Everything runs on the visitor's device: files are never uploaded.
 * HEIC/HEIF (iPhone photos) is decoded natively where the browser can (Safari) and otherwise by
 * a WebAssembly decoder (heic-to) that is only downloaded when an HEIC file is actually added.
 * ------------------------------------------------------------------------------------------- */

type Status = "queued" | "working" | "done" | "error";

type Item = {
  id: string;
  file: File;
  heic: boolean;
  status: Status;
  error?: string;
  srcW?: number;
  srcH?: number;
  /** Displayable source (object URL); for HEIC a decoded JPEG copy. */
  srcUrl?: string;
  out?: { blob: Blob; url: string; name: string; w: number; h: number; quality?: number; keptOriginal: boolean; missedTarget: boolean };
};

type Settings = { format: OutputFormat; maxEdge: number; mode: "quality" | "target"; quality: number; targetKB: number };

const SIZE_PRESETS = [
  { value: 0, label: "Orijinal" },
  { value: 3840, label: "3840 px (4K)" },
  { value: 2560, label: "2560 px" },
  { value: 1920, label: "1920 px (Full HD)" },
  { value: 1600, label: "1600 px" },
  { value: 1280, label: "1280 px" },
  { value: 1080, label: "1080 px (Instagram)" },
  { value: 800, label: "800 px" },
];

const DEFAULTS: Settings = { format: "webp", maxEdge: 1920, mode: "quality", quality: 0.8, targetKB: 300 };
const MAX_FILES = 60;

let idSeq = 0;
const newId = () => `f${Date.now().toString(36)}${(idSeq++).toString(36)}`;

/* ---------- decoding ---------- */

type HeicModule = typeof import("heic-to/next");
let heicModule: Promise<HeicModule> | null = null;
const loadHeic = () => (heicModule ??= import("heic-to/next"));

/** HEIC sources decoded by the wasm decoder are cached as a high quality JPEG, so changing settings is fast. */
const heicCache = new Map<string, Blob>();

async function decode(item: Item): Promise<ImageBitmap> {
  const cached = heicCache.get(item.id);
  if (cached) return createImageBitmap(cached);
  try {
    // Native first: Safari decodes HEIC itself; every browser decodes JPEG/PNG/WebP/AVIF/GIF.
    return await createImageBitmap(item.file, { imageOrientation: "from-image" });
  } catch (err) {
    if (!item.heic) throw err;
  }
  const { heicTo } = await loadHeic();
  const jpeg = await heicTo({ blob: item.file, type: "image/jpeg", quality: 0.95 });
  heicCache.set(item.id, jpeg);
  return createImageBitmap(jpeg);
}

/* ---------- encoding ---------- */

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Kodlama başarısız"))), mime, quality),
  );
}

/** Draws the bitmap at (w, h) with step-down halving, which keeps downscaled photos sharp and alias-free. */
function drawScaled(bitmap: ImageBitmap, w: number, h: number, opaque: boolean): HTMLCanvasElement {
  let source: CanvasImageSource = bitmap;
  let sw = bitmap.width;
  let sh = bitmap.height;
  while (sw / 2 >= w && sh / 2 >= h) {
    const step = document.createElement("canvas");
    step.width = Math.round(sw / 2);
    step.height = Math.round(sh / 2);
    const c = step.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(source, 0, 0, step.width, step.height);
    source = step;
    sw = step.width;
    sh = step.height;
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  if (opaque) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
}

async function detectEncoders(): Promise<Record<"webp" | "avif", boolean>> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2;
  const test = async (mime: string) => {
    try {
      return (await canvasToBlob(canvas, mime, 0.5)).type === mime;
    } catch {
      return false;
    }
  };
  return { webp: await test("image/webp"), avif: await test("image/avif") };
}

/* ---------- component ---------- */

export function ImageOptimizer() {
  const [items, setItems] = useState<Item[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [encoders, setEncoders] = useState<Record<"webp" | "avif", boolean>>({ webp: true, avif: false });
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [compare, setCompare] = useState<Item | null>(null);
  const [zipping, setZipping] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<Item[]>([]);
  const runRef = useRef(0);
  const busyRef = useRef(false);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    let alive = true;
    detectEncoders().then((e) => {
      if (!alive) return;
      setEncoders(e);
      if (!e.webp) setSettings((s) => (s.format === "webp" ? { ...s, format: "jpeg" } : s));
    });
    return () => {
      alive = false;
    };
  }, []);

  // Release object URLs on unmount.
  useEffect(
    () => () => {
      for (const it of itemsRef.current) {
        if (it.srcUrl) URL.revokeObjectURL(it.srcUrl);
        if (it.out) URL.revokeObjectURL(it.out.url);
      }
    },
    [],
  );

  const patch = useCallback((id: string, p: Partial<Item>) => {
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)));
  }, []);

  const processOne = useCallback(
    async (item: Item, s: Settings, run: number) => {
      patch(item.id, { status: "working", error: undefined });
      let bitmap: ImageBitmap | null = null;
      try {
        bitmap = await decode(item);
        if (run !== runRef.current) return;

        let srcUrl = item.srcUrl;
        if (!srcUrl) {
          const cached = heicCache.get(item.id);
          srcUrl = URL.createObjectURL(cached ?? item.file);
        }

        const fmt = resolveFormat(s.format, item.file.type, item.heic);
        const info = FORMAT_INFO[fmt];
        const { width, height } = fitSize(bitmap.width, bitmap.height, s.maxEdge);
        const canvas = drawScaled(bitmap, width, height, fmt === "jpeg");

        let blob: Blob;
        let quality: number | undefined;
        let missedTarget = false;
        if (!info.lossy) {
          blob = await canvasToBlob(canvas, info.mime);
          missedTarget = s.mode === "target" && blob.size > s.targetKB * 1024;
        } else if (s.mode === "target") {
          const cache = new Map<number, Blob>();
          const encode = async (q: number) => {
            const b = await canvasToBlob(canvas, info.mime, q);
            cache.set(q, b);
            return b.size;
          };
          const r = await searchQuality(encode, s.targetKB * 1024, { min: 0.2, max: 0.92 });
          blob = cache.get(r.quality)!;
          quality = r.quality;
          missedTarget = !r.fits;
        } else {
          quality = s.quality;
          blob = await canvasToBlob(canvas, info.mime, quality);
        }
        canvas.width = canvas.height = 0;
        if (run !== runRef.current) return;

        // Never hand back a bigger file in the same format and size: keep the original instead.
        const sameFormat = item.file.type === info.mime;
        const sameSize = width === bitmap.width && height === bitmap.height;
        const keptOriginal = sameFormat && sameSize && blob.size >= item.file.size;
        if (keptOriginal) blob = item.file;

        const prev = itemsRef.current.find((x) => x.id === item.id)?.out;
        if (prev) URL.revokeObjectURL(prev.url);
        patch(item.id, {
          status: "done",
          srcW: bitmap.width,
          srcH: bitmap.height,
          srcUrl,
          out: { blob, url: URL.createObjectURL(blob), name: outputName(item.file.name, info.ext), w: width, h: height, quality, keptOriginal, missedTarget },
        });
      } catch (err) {
        console.error(err);
        if (run !== runRef.current) return;
        patch(item.id, {
          status: "error",
          error: item.heic ? "Bu HEIC dosyası açılamadı." : "Bu dosya okunamadı veya desteklenmeyen bir biçimde.",
        });
      } finally {
        bitmap?.close();
      }
    },
    [patch],
  );

  /** Processes every queued item one by one (keeps memory low with large phone photos). */
  const pump = useCallback(
    async () => {
      if (busyRef.current) return;
      busyRef.current = true;
      try {
        for (;;) {
          const run = runRef.current;
          const next = itemsRef.current.find((it) => it.status === "queued");
          if (!next) break;
          // Settings are read per file, so a change while processing applies to the rest at once.
          await processOne(next, settingsRef.current, run);
          // Let React commit and the UI breathe between files.
          await new Promise((r) => setTimeout(r, 0));
        }
      } finally {
        busyRef.current = false;
      }
    },
    [processOne],
  );

  // New files or a settings change: (re)queue and process.
  useEffect(() => {
    if (!items.some((it) => it.status === "queued")) return;
    const t = window.setTimeout(() => void pump(), 0);
    return () => window.clearTimeout(t);
  }, [items, pump]);

  // Settings change re-runs all finished items (debounced for the sliders).
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      runRef.current++;
      setItems((list) => list.map((it) => (it.status === "error" ? it : { ...it, status: "queued" })));
    }, 350);
    return () => window.clearTimeout(t);
  }, [settings]);

  const addFiles = useCallback(async (files: File[] | FileList) => {
    const list = Array.from(files);
    if (!list.length) return;
    const room = MAX_FILES - itemsRef.current.length;
    const accepted: Item[] = [];
    let skipped = 0;
    for (const file of list) {
      if (accepted.length >= room) {
        skipped++;
        continue;
      }
      const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
      const heic = looksLikeHeic(file.name, file.type) || isHeicBytes(head);
      if (!heic && file.type && !file.type.startsWith("image/")) {
        skipped++;
        continue;
      }
      if (heic) void loadHeic(); // warm up the decoder while the first files are processed
      accepted.push({ id: newId(), file, heic, status: "queued" });
    }
    if (skipped) setNotice(accepted.length >= room ? `En fazla ${MAX_FILES} dosya eklenebilir; ${skipped} dosya atlandı.` : `${skipped} dosya görsel olmadığı için atlandı.`);
    else setNotice(null);
    if (accepted.length) setItems((prev) => [...prev, ...accepted]);
  }, []);

  // Paste images from the clipboard (Ctrl/Cmd + V).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) {
        e.preventDefault();
        void addFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles]);

  const remove = (id: string) => {
    setItems((list) => {
      const it = list.find((x) => x.id === id);
      if (it?.srcUrl) URL.revokeObjectURL(it.srcUrl);
      if (it?.out) URL.revokeObjectURL(it.out.url);
      heicCache.delete(id);
      return list.filter((x) => x.id !== id);
    });
  };

  const clearAll = () => {
    runRef.current++;
    for (const it of items) {
      if (it.srcUrl) URL.revokeObjectURL(it.srcUrl);
      if (it.out) URL.revokeObjectURL(it.out.url);
      heicCache.delete(it.id);
    }
    setItems([]);
    setNotice(null);
  };

  const done = items.filter((it) => it.status === "done" && it.out);
  const working = items.some((it) => it.status === "queued" || it.status === "working");
  const before = done.reduce((sum, it) => sum + it.file.size, 0);
  const after = done.reduce((sum, it) => sum + (it.out?.blob.size ?? 0), 0);
  const totals = { before, after, pct: savingPercent(before, after) };
  const doneNames = uniqueNames(done.map((it) => it.out!.name));

  const downloadZip = async () => {
    setZipping(true);
    try {
      const entries = await Promise.all(done.map(async (it, i) => ({ name: doneNames[i] ?? it.out!.name, data: new Uint8Array(await it.out!.blob.arrayBuffer()) })));
      const zip = buildZip(entries);
      const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "kucultulmus-gorseller.zip";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } finally {
      setZipping(false);
    }
  };

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings((s) => ({ ...s, [k]: v }));
  const lossy = settings.format === "original" || FORMAT_INFO[settings.format].lossy;

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_1fr] lg:items-start">
      {/* ---------------- settings ---------------- */}
      <aside className="order-2 rounded-2xl border border-navy-100 bg-white p-5 shadow-card lg:sticky lg:top-24 lg:order-1" aria-label="Ayarlar">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
          <SlidersHorizontal className="size-4 text-brand-600" aria-hidden /> Ayarlar
        </h2>

        <fieldset className="mt-5">
          <legend className="text-xs font-bold uppercase tracking-wider text-navy-500">Çıktı biçimi</legend>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {(["webp", "jpeg", "png", "avif", "original"] as OutputFormat[]).map((f) => {
              const disabled = (f === "webp" && !encoders.webp) || (f === "avif" && !encoders.avif);
              return (
                <button
                  key={f}
                  type="button"
                  disabled={disabled}
                  onClick={() => set("format", f)}
                  aria-pressed={settings.format === f}
                  title={disabled ? "Tarayıcınız bu biçimde kaydetmeyi desteklemiyor" : undefined}
                  className={cn(
                    "h-9 rounded-lg border text-sm font-semibold transition",
                    f === "original" && "col-span-2",
                    settings.format === f ? "border-brand-600 bg-brand-600 text-white" : "border-navy-200 text-navy-700 hover:border-navy-400",
                    disabled && "cursor-not-allowed opacity-40 hover:border-navy-200",
                  )}
                >
                  {f === "original" ? "Aynı biçim" : FORMAT_INFO[f].label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-navy-500">
            {settings.format === "webp" && "Web siteleri için önerilen: JPG'den %25–35 daha küçük."}
            {settings.format === "jpeg" && "Her yerde açılır; e-posta, WhatsApp ve baskı için güvenli."}
            {settings.format === "png" && "Kayıpsız; logo ve şeffaf görseller için. Fotoğrafta dosya büyük olur."}
            {settings.format === "avif" && "En küçük dosya; eski tarayıcılarda açılmayabilir."}
            {settings.format === "original" && "Dosyanın biçimi korunur. HEIC fotoğraflar JPG olarak kaydedilir."}
          </p>
        </fieldset>

        <label className="mt-5 block">
          <span className="text-xs font-bold uppercase tracking-wider text-navy-500">En uzun kenar</span>
          <select
            value={settings.maxEdge}
            onChange={(e) => set("maxEdge", Number(e.target.value))}
            className="mt-2 h-10 w-full rounded-lg border border-navy-200 bg-white px-3 text-sm font-medium text-navy-800 focus:border-brand-500 focus:outline-none"
          >
            {SIZE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          <span className="mt-1.5 block text-xs text-navy-500">Görsel hiçbir zaman büyütülmez.</span>
        </label>

        {lossy ? (
          <fieldset className="mt-5">
            <legend className="text-xs font-bold uppercase tracking-wider text-navy-500">Sıkıştırma</legend>
            <div className="mt-2 grid grid-cols-2 rounded-lg bg-navy-50 p-1 text-sm font-semibold">
              {(
                [
                  ["quality", "Kalite"],
                  ["target", "Hedef boyut"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set("mode", m)}
                  aria-pressed={settings.mode === m}
                  className={cn("h-8 rounded-md transition", settings.mode === m ? "bg-white text-navy-900 shadow-card" : "text-navy-500 hover:text-navy-800")}
                >
                  {label}
                </button>
              ))}
            </div>
            {settings.mode === "quality" ? (
              <label className="mt-4 block">
                <span className="flex items-baseline justify-between text-sm font-semibold text-navy-800">
                  Kalite <output className="tabular-nums text-brand-700">%{Math.round(settings.quality * 100)}</output>
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={1}
                  step={0.01}
                  value={settings.quality}
                  onChange={(e) => set("quality", Number(e.target.value))}
                  className="mt-2 w-full accent-brand-600"
                />
                <span className="mt-1 flex justify-between text-[11px] text-navy-400">
                  <span>Küçük dosya</span>
                  <span>Yüksek kalite</span>
                </span>
              </label>
            ) : (
              <label className="mt-4 block">
                <span className="text-sm font-semibold text-navy-800">Dosya başına en fazla</span>
                <span className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min={20}
                    max={20000}
                    step={10}
                    value={settings.targetKB}
                    onChange={(e) => set("targetKB", Math.max(20, Number(e.target.value) || 20))}
                    className="h-10 w-full rounded-lg border border-navy-200 px-3 text-sm font-medium tabular-nums text-navy-800 focus:border-brand-500 focus:outline-none"
                  />
                  <span className="text-sm font-semibold text-navy-500">KB</span>
                </span>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {[100, 200, 300, 500, 1000].map((kb) => (
                    <button
                      key={kb}
                      type="button"
                      onClick={() => set("targetKB", kb)}
                      className={cn(
                        "rounded-md border px-2 py-1 text-xs font-semibold",
                        settings.targetKB === kb ? "border-brand-600 bg-brand-50 text-brand-700" : "border-navy-200 text-navy-600 hover:border-navy-400",
                      )}
                    >
                      {kb >= 1000 ? `${kb / 1000} MB` : `${kb} KB`}
                    </button>
                  ))}
                </span>
                <span className="mt-2 block text-xs leading-relaxed text-navy-500">Araç, bu sınırın altında kalan en yüksek kaliteyi kendisi bulur.</span>
              </label>
            )}
          </fieldset>
        ) : null}

        <button
          type="button"
          onClick={() => setSettings(encoders.webp ? DEFAULTS : { ...DEFAULTS, format: "jpeg" })}
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-navy-500 hover:text-navy-800"
        >
          <RotateCcw className="size-3.5" aria-hidden /> Varsayılanlara dön
        </button>
      </aside>

      {/* ---------------- drop zone + results ---------------- */}
      <div className="order-1 min-w-0 space-y-4 lg:order-2">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void addFiles(e.dataTransfer.files);
          }}
          className={cn(
            "relative grid place-items-center rounded-2xl border-2 border-dashed bg-white px-6 text-center transition",
            items.length ? "py-8" : "py-16",
            dragging ? "border-brand-500 bg-brand-50" : "border-navy-200 hover:border-navy-300",
          )}
        >
          <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <ImageUp className="size-7" aria-hidden />
          </span>
          <p className="mt-4 font-display text-lg font-bold text-navy-900">Fotoğrafları buraya sürükleyin</p>
          <p className="mt-1 text-sm text-navy-500">
            veya{" "}
            <button type="button" onClick={() => inputRef.current?.click()} className="font-bold text-brand-600 underline-offset-2 hover:underline">
              bilgisayarınızdan seçin
            </button>
            <span className="hidden sm:inline"> · kopyalayıp Ctrl+V ile de yapıştırabilirsiniz</span>
          </p>
          <p className="mt-3 text-xs font-medium text-navy-400">HEIC (iPhone) · JPG · PNG · WebP · AVIF · GIF — en fazla {MAX_FILES} dosya</p>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              if (e.target.files) void addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {notice ? (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
            <TriangleAlert className="size-4 shrink-0" aria-hidden /> {notice}
          </p>
        ) : null}

        {items.length ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-card">
              <div aria-live="polite">
                {done.length ? (
                  <>
                    <p className="font-display text-sm font-bold text-navy-900">
                      {formatBytes(totals.before)} → {formatBytes(totals.after)}
                      {totals.pct > 0 ? <span className="ml-2 rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700">%{totals.pct} daha küçük</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-navy-500">
                      {done.length}/{items.length} dosya hazır{working ? " · işleniyor…" : ""}
                    </p>
                  </>
                ) : (
                  <p className="flex items-center gap-2 text-sm font-semibold text-navy-600">
                    <LoaderCircle className="size-4 animate-spin" aria-hidden /> İşleniyor…
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={clearAll} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-navy-200 px-3 text-sm font-semibold text-navy-600 hover:border-navy-400">
                  <Trash2 className="size-4" aria-hidden /> Temizle
                </button>
                {done.length > 1 ? (
                  <button
                    type="button"
                    onClick={downloadZip}
                    disabled={zipping || working}
                    className="motion-press inline-flex h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-sm font-bold text-white transition hover:bg-navy-800 disabled:opacity-50"
                  >
                    {zipping ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <FileArchive className="size-4" aria-hidden />}
                    Tümünü indir (ZIP)
                  </button>
                ) : done[0]?.out ? (
                  <a
                    href={done[0].out.url}
                    download={done[0].out.name}
                    className="motion-press inline-flex h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-sm font-bold text-white transition hover:bg-navy-800"
                  >
                    <Download className="size-4" aria-hidden /> İndir
                  </a>
                ) : null}
              </div>
            </div>

            <ul className="space-y-2">
              {items.map((it) => {
                const doneIdx = done.indexOf(it);
                const name = (doneIdx >= 0 ? doneNames[doneIdx] : undefined) ?? it.file.name;
                const pct = it.out ? savingPercent(it.file.size, it.out.blob.size) : 0;
                return (
                  <li key={it.id} className="flex items-center gap-3 rounded-xl border border-navy-100 bg-white p-2.5 pr-3 sm:gap-4">
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-navy-50">
                      {it.out ? (
                        // eslint-disable-next-line @next/next/no-img-element -- local object URL
                        <img src={it.out.url} alt="" className="size-full object-cover" />
                      ) : (
                        <span className="grid size-full place-items-center text-navy-300">
                          {it.status === "error" ? <TriangleAlert className="size-5 text-red-500" aria-hidden /> : <LoaderCircle className="size-5 animate-spin" aria-hidden />}
                        </span>
                      )}
                      {it.status === "working" && it.out ? (
                        <span className="absolute inset-0 grid place-items-center bg-white/60">
                          <LoaderCircle className="size-5 animate-spin text-navy-500" aria-hidden />
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-navy-900" title={name}>
                        {name}
                        {it.heic ? <span className="ml-1.5 rounded bg-aqua-50 px-1 py-0.5 align-middle text-[10px] font-bold uppercase text-aqua-700">HEIC</span> : null}
                      </p>
                      {it.status === "error" ? (
                        <p className="mt-0.5 text-xs text-red-600">{it.error}</p>
                      ) : it.out ? (
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-navy-500">
                          <span className="tabular-nums">
                            {formatBytes(it.file.size)} → <strong className="text-navy-800">{formatBytes(it.out.blob.size)}</strong>
                          </span>
                          <span className={cn("font-bold tabular-nums", pct > 0 ? "text-emerald-600" : "text-navy-400")}>{pct > 0 ? `−%${pct}` : pct < 0 ? `+%${-pct}` : "±0"}</span>
                          <span className="hidden tabular-nums sm:inline">
                            {it.out.w}×{it.out.h}
                          </span>
                          {it.out.quality !== undefined && settings.mode === "target" ? <span className="hidden sm:inline">kalite %{Math.round(it.out.quality * 100)}</span> : null}
                          {it.out.keptOriginal ? <span className="text-amber-700">zaten optimize, orijinal korundu</span> : null}
                          {it.out.missedTarget ? <span className="text-amber-700">hedefe inilemedi; boyutu düşürmeyi deneyin</span> : null}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-navy-400">
                          {formatBytes(it.file.size)} · {it.status === "working" ? (it.heic ? "HEIC çözülüyor…" : "küçültülüyor…") : "sırada"}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {it.out && it.srcUrl ? (
                        <button type="button" onClick={() => setCompare(it)} className="grid size-9 place-items-center rounded-lg text-navy-500 hover:bg-navy-50 hover:text-navy-900" aria-label={`${name} önce ve sonra karşılaştır`} title="Karşılaştır">
                          <Columns2 className="size-4" aria-hidden />
                        </button>
                      ) : null}
                      {it.out ? (
                        <a href={it.out.url} download={name} className="grid size-9 place-items-center rounded-lg text-brand-600 hover:bg-brand-50" aria-label={`${name} indir`} title="İndir">
                          <Download className="size-4" aria-hidden />
                        </a>
                      ) : null}
                      <button type="button" onClick={() => remove(it.id)} className="grid size-9 place-items-center rounded-lg text-navy-400 hover:bg-red-50 hover:text-red-600" aria-label={`${it.file.name} kaldır`} title="Kaldır">
                        <X className="size-4" aria-hidden />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </div>

      {compare?.out && compare.srcUrl ? <CompareDialog item={compare} onClose={() => setCompare(null)} /> : null}
    </div>
  );
}

/* ---------- before / after ---------- */

function CompareDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  const out = item.out!;
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(64rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 shadow-lift backdrop:bg-navy-950/70"
      aria-label="Önce ve sonra karşılaştırması"
    >
      <div className="flex items-center justify-between gap-3 border-b border-navy-100 px-4 py-3">
        <p className="min-w-0 truncate text-sm font-semibold text-navy-900">
          Önce {formatBytes(item.file.size)} <span className="text-navy-400">·</span> Sonra {formatBytes(out.blob.size)}
        </p>
        <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-lg text-navy-500 hover:bg-navy-50" aria-label="Kapat">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="relative select-none bg-[repeating-conic-gradient(#eef1f6_0_25%,#fff_0_50%)] bg-[length:20px_20px]">
        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
        <img src={out.url} alt="Küçültülmüş görsel" className="block h-[70vh] w-full object-contain" />
        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL */}
        <img
          src={item.srcUrl}
          alt="Orijinal görsel"
          className="absolute inset-0 size-full object-contain"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        />
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgb(11_31_58/0.3)]" style={{ left: `${pos}%` }} aria-hidden />
        <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-navy-900/80 px-2 py-1 text-xs font-bold text-white">Orijinal</span>
        <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-brand-600/90 px-2 py-1 text-xs font-bold text-white">
          <Check className="mr-1 inline size-3" aria-hidden />
          Küçültülmüş
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Karşılaştırma çizgisi"
          className="absolute inset-0 size-full cursor-ew-resize opacity-0"
        />
      </div>
      <p className="px-4 py-3 text-xs text-navy-500">Çizgiyi sürükleyin. Farkı görmek için görsele yakından bakın; çoğu fotoğrafta göz fark etmez.</p>
    </dialog>
  );
}
