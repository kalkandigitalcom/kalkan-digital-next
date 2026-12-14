import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock, Smartphone, Sparkles, Zap } from "lucide-react";
import { SplitWords } from "@/components/public/split-words";
import { ImageOptimizer } from "@/components/public/tools/image-optimizer";
import { site } from "@/lib/site";

const PATH = "/araclar/resim-kucultme";

export const metadata: Metadata = {
  title: "Resim küçültme ve HEIC dönüştürme aracı (ücretsiz)",
  description:
    "Fotoğraflarınızı kalitesini bozmadan küçültün: iPhone HEIC fotoğraflarını JPG veya WebP'ye çevirin, toplu boyutlandırın, hedef KB belirleyin. Dosyalar yüklenmez, her şey tarayıcınızda.",
  alternates: { canonical: PATH },
  openGraph: {
    title: "Ücretsiz resim küçültme aracı | Kalkan Digital",
    description: "HEIC, JPG, PNG, WebP ve AVIF fotoğrafları toplu küçültün. Dosyalarınız cihazınızdan çıkmaz.",
    url: PATH,
  },
};

const FAQ = [
  {
    q: "Fotoğraflarım bir sunucuya yükleniyor mu?",
    a: "Hayır. Küçültme işlemi tamamen tarayıcınızda, kendi cihazınızda yapılır. Dosyalarınız internete gönderilmez; sayfayı kapattığınızda hiçbir iz kalmaz.",
  },
  {
    q: "iPhone'daki HEIC fotoğrafları nasıl JPG'ye çeviririm?",
    a: "HEIC dosyalarını sürükleyip bırakın, çıktı biçimi olarak JPG'yi seçin ve indirin. WebP seçerseniz web siteleri için daha da küçük bir dosya elde edersiniz.",
  },
  {
    q: "Web sitem için hangi ayarları seçmeliyim?",
    a: "Çoğu site için WebP, en uzun kenar 1920 px ve %75–80 kalite idealdir. Galeri ve kapak görselleri genellikle 200–400 KB arasına iner ve sayfanız belirgin şekilde hızlanır.",
  },
  {
    q: "Hedef boyut seçeneği ne işe yarar?",
    a: "Bir form veya platform “en fazla 500 KB” gibi bir sınır koyuyorsa hedef boyutu girin. Araç her fotoğraf için bu sınırın altında kalan en yüksek kaliteyi kendisi bulur.",
  },
  {
    q: "Fotoğrafın konum (GPS) bilgisi ne olur?",
    a: "Küçültülen dosyalarda konum, cihaz modeli gibi EXIF bilgileri bulunmaz. Fotoğrafları paylaşmadan önce gizliliğiniz için de faydalıdır.",
  },
];

const FEATURES = [
  { icon: Lock, title: "Dosyalar yüklenmez", text: "Tüm işlem cihazınızda yapılır; fotoğraflarınız kimseyle paylaşılmaz." },
  { icon: Smartphone, title: "iPhone HEIC desteği", text: "HEIC fotoğrafları doğrudan açar, JPG, WebP veya PNG olarak kaydeder." },
  { icon: Zap, title: "Toplu ve hızlı", text: "60 fotoğrafa kadar tek seferde küçültün, hepsini tek ZIP ile indirin." },
  { icon: Sparkles, title: "Net sonuç", text: "Kademeli ölçekleme ile küçük boyutta bile keskin, temiz fotoğraflar." },
];

export default function ImageOptimizerPage() {
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Resim küçültme ve HEIC dönüştürme aracı",
      url: `${site.url}${PATH}`,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Tüm modern tarayıcılar",
      offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
      provider: { "@type": "Organization", name: site.name, url: site.url },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="bg-navy-900 pb-14 pt-36">
        <div className="container-page intro">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-300">Ücretsiz araç</p>
          <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            <SplitWords text="Resim küçültme ve HEIC dönüştürme" />
          </h1>
          <p className="mt-4 max-w-2xl text-navy-200">
            Fotoğraflarınızı kalitesini bozmadan küçültün, iPhone HEIC dosyalarını JPG veya WebP&apos;ye çevirin. Dosyalarınız yüklenmez; her şey kendi tarayıcınızda yapılır.
          </p>
        </div>
      </section>

      <section className="bg-surface py-10 sm:py-14">
        <div className="container-page">
          <ImageOptimizer />
        </div>
      </section>

      <section className="py-16">
        <div data-reveal-group className="container-page grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-navy-100 bg-white p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <f.icon className="size-5" aria-hidden />
              </span>
              <h2 className="mt-4 font-display text-base font-bold text-navy-900">{f.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-navy-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-navy-100 py-16">
        <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-navy-900">Sık sorulan sorular</h2>
            <p className="mt-3 text-navy-600">Sitenizin görselleri yavaş mı yükleniyor? Hız ve SEO için sitenizi birlikte inceleyelim.</p>
            <Link href="/iletisim#teklif" className="motion-press mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-navy-900 px-5 text-sm font-bold text-white transition hover:bg-navy-800">
              Ücretsiz site incelemesi <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div className="divide-y divide-navy-100 rounded-2xl border border-navy-100 bg-white">
            {FAQ.map((f) => (
              <details key={f.q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display font-bold text-navy-900 [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="text-xl leading-none text-navy-400 transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-navy-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
