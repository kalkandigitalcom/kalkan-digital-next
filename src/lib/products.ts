/** Kalkan Digital's own products. Each runs on its own domain; kalkandigital.com only introduces them. */
export interface Product {
  slug: string;
  name: string;
  url: string;
  domain: string;
  status: "live" | "soon";
  tagline: string;
  description: string;
  audience: string;
  features: string[];
  highlight?: string;
  icon: "qr" | "sparkles";
  /** Logo for dark backgrounds and for light backgrounds (in /public). */
  logo: { onDark: string; onLight: string; icon: string };
}

const utm = "utm_source=kalkandigital&utm_medium=referral&utm_campaign=urunler";

export const products: Product[] = [
  {
    slug: "kolayqr",
    name: "KolayQR",
    url: `https://kolayqr.net/?${utm}`,
    domain: "kolayqr.net",
    status: "live",
    tagline: "Misafirleriniz her şeyi tek QR ile bulsun.",
    description:
      "Villalar için QR kodlu dijital misafir rehberi. Misafir QR kodu okutur; uygulama indirmeden Wi-Fi şifresine, kapı koduna, ev kurallarına, yol tarifine ve yakındaki işletmelere ulaşır.",
    audience: "Villa ev sahipleri ve bölgedeki işletmeler",
    features: ["Wi-Fi şifresini tek dokunuşla kopyalama", "Giriş-çıkış bilgileri ve ev kuralları", "Yakındaki işletmeler ve misafire özel indirimler", "4 dilde rehber: TR, EN, DE, RU"],
    highlight: "İlk villa ücretsiz",
    icon: "qr",
    logo: { onDark: "/brand/products/kolayqr-logo-beyaz.svg", onLight: "/brand/products/kolayqr-logo.svg", icon: "/brand/products/kolayqr-ikon.svg" },
  },
  {
    slug: "yapbirsite",
    name: "YapBirSite",
    url: "https://yapbirsite.com",
    domain: "yapbirsite.com",
    status: "soon",
    tagline: "Anlat, yapalım.",
    description: "Yapay zeka ile web sitesi oluşturma platformu. İşletmenizi ve istediğiniz siteyi anlatırsınız, siteniz hazırlanır.",
    audience: "Hızlıca web sitesine sahip olmak isteyen işletmeler",
    features: ["Kod bilgisi gerektirmez", "Anlatarak site oluşturma", "Kalkan Digital altyapısında çalışır"],
    icon: "sparkles",
    logo: { onDark: "/brand/products/yapbirsite-logo-beyaz.svg", onLight: "/brand/products/yapbirsite-logo.svg", icon: "/brand/products/yapbirsite-ikon.svg" },
  },
];
