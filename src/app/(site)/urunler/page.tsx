import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, QrCode, Sparkles } from "lucide-react";
import { SplitWords } from "@/components/public/split-words";
import { products } from "@/lib/products";
import { site } from "@/lib/site";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Ürünlerimiz: KolayQR ve YapBirSite",
  description:
    "Kalkan Digital'in geliştirdiği ürünler: villalar için QR kodlu dijital misafir rehberi KolayQR ve yapay zeka ile web sitesi oluşturma platformu YapBirSite.",
  alternates: { canonical: "/urunler" },
};

const ICONS = { qr: QrCode, sparkles: Sparkles };

export default function ProductsPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "SoftwareApplication", name: p.name, url: `https://${p.domain}`, applicationCategory: "BusinessApplication", description: p.description, publisher: { "@type": "Organization", name: site.name, url: site.url } },
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="bg-navy-900 pb-16 pt-36">
        <div className="container-page intro">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-300">Ürünlerimiz</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            <SplitWords text="Kendi geliştirdiğimiz ürünler" />
          </h1>
          <p className="mt-4 max-w-2xl text-navy-200">
            Müşterilerimize yaptığımız işlerin yanında, kendi markalarımızı da geliştiriyoruz. Her ürün kendi sitesinde çalışır ve Kalkan Digital altyapısıyla desteklenir.
          </p>
        </div>
      </section>

      <section className="bg-surface py-16">
        <div data-reveal-group className="container-page grid gap-6 lg:grid-cols-2">
          {products.map((p) => {
            const Icon = ICONS[p.icon];
            const live = p.status === "live";
            return (
              <article key={p.slug} id={p.slug} className="flex scroll-mt-28 flex-col rounded-2xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <span className="grid size-12 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <span className={cn("rounded-full px-3 py-1 text-xs font-bold", live ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
                    {live ? "Yayında" : "Yakında"}
                  </span>
                </div>
                <h2 className="mt-5 font-display text-2xl font-extrabold text-navy-900">{p.name}</h2>
                <p className="mt-1 font-semibold text-brand-700">{p.tagline}</p>
                <p className="mt-4 leading-relaxed text-navy-600">{p.description}</p>
                <p className="mt-3 text-sm text-navy-500">
                  <span className="font-semibold text-navy-700">Kimler için:</span> {p.audience}
                </p>
                <ul className="mt-5 space-y-2">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2.5 text-sm text-navy-700">
                      <Check className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden /> {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-7">
                  {live ? (
                    <a href={p.url} target="_blank" rel="noopener" className="motion-press inline-flex h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white transition hover:bg-navy-800">
                      {p.domain} adresine git <ArrowUpRight className="size-4" aria-hidden />
                    </a>
                  ) : (
                    <span className="inline-flex h-11 items-center rounded-xl border border-navy-200 px-5 text-sm font-bold text-navy-500">Çok yakında: {p.domain}</span>
                  )}
                  {p.highlight ? <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-700">{p.highlight}</span> : null}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="py-16">
        <div className="container-page flex flex-col items-start justify-between gap-6 rounded-2xl bg-navy-900 p-8 sm:flex-row sm:items-center sm:p-10">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white">İşletmenize özel bir ürün mü düşünüyorsunuz?</h2>
            <p className="mt-2 max-w-xl text-navy-200">Kendi ürünlerimizi geliştirdiğimiz altyapıyla sizin fikrinizi de hayata geçirebiliriz.</p>
          </div>
          <Link href="/hizmetler/ozel-yazilim" className="motion-press inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-navy-900 transition hover:bg-navy-50">
            Özel yazılım <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </>
  );
}
