import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import type { PublicContact } from "@/server/public";
import { waHref } from "@/server/public";
import { site } from "@/lib/site";

export function SiteFooter({ contact }: { contact: PublicContact }) {
  const wa = waHref(contact.whatsapp);
  const year = new Date().getFullYear();
  return (
    <footer className="bg-navy-950 text-navy-200">
      <div className="container-page grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-6">
        <div className="sm:col-span-2">
          <Logo variant="onDark" size="lg" />
          <p className="mt-4 max-w-md text-sm leading-relaxed text-navy-300">
            Kalkan, Kaş merkezli dijital ajans. {site.foundedYear}&apos;den bu yana işletmeler için web siteleri, özel yazılımlar ve dijital büyüme çözümleri geliştiriyoruz.
          </p>
        </div>
        <nav aria-label="Web hizmetleri">
          <h2 className="font-display text-sm font-bold text-white">Web Tasarım ve Dijital Çözümler</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href="/hizmetler/kurumsal-web-tasarim">Kurumsal web tasarım</Link></li>
            <li><Link className="hover:text-white" href="/hizmetler/ozel-yazilim">Özel web yazılım</Link></li>
            <li><Link className="hover:text-white" href="/hizmetler/wordpress">WordPress</Link></li>
            <li><Link className="hover:text-white" href="/hizmetler/e-ticaret">E-ticaret</Link></li>
            <li><Link className="hover:text-white" href="/hizmetler/hosting-teknik-destek">Hosting ve teknik destek</Link></li>
            <li><Link className="hover:text-white" href="/hizmetler/kurumsal-e-posta">Kurumsal e-posta</Link></li>
            <li><Link className="hover:text-white" href="/hizmetler/google-ads">Google Ads ve dijital reklam</Link></li>
            <li><Link className="hover:text-white" href="/hizmetler/sosyal-medya-yonetimi">Sosyal medya yönetimi</Link></li>
            <li><Link className="hover:text-white" href="/hizmetler">Tüm hizmetler</Link></li>
          </ul>
        </nav>
        <nav aria-label="Villa kiralama yazılımları">
          <h2 className="font-display text-sm font-bold text-white">Villa Kiralama Yazılımları</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href="/villa-kiralama-yazilimi">Villa kiralama yazılımı</Link></li>
            <li><Link className="hover:text-white" href="/villa-kiralama-yazilimi/villa-kiralama-sitesi">Villa kiralama sitesi</Link></li>
            <li><Link className="hover:text-white" href="/villa-kiralama-yazilimi/rezervasyon-sistemi">Rezervasyon sistemi</Link></li>
          </ul>
        </nav>
        <nav aria-label="Kurumsal">
          <h2 className="font-display text-sm font-bold text-white">Kurumsal</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link className="hover:text-white" href="/projeler">Projeler</Link></li>
            <li><Link className="hover:text-white" href="/urunler">Ürünlerimiz: KolayQR, YapBirSite</Link></li>
            <li><Link className="hover:text-white" href="/araclar/resim-kucultme">Ücretsiz resim küçültme</Link></li>
            <li><Link className="hover:text-white" href="/#surec">Çalışma süreci</Link></li>
            <li><Link className="hover:text-white" href="/iletisim">İletişim ve teklif</Link></li>
            <li><Link className="hover:text-white" href="/kvkk">KVKK aydınlatma metni</Link></li>
          </ul>
        </nav>
        <div>
          <h2 className="font-display text-sm font-bold text-white">İletişim</h2>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-400" aria-hidden /> {contact.address}</li>
            {contact.phone ? <li><a className="flex gap-2.5 hover:text-white" href={`tel:${contact.phone.replace(/\s/g, "")}`}><Phone className="mt-0.5 size-4 shrink-0 text-brand-400" aria-hidden /> {contact.phone}</a></li> : null}
            {contact.email ? <li><a className="flex gap-2.5 hover:text-white" href={`mailto:${contact.email}`}><Mail className="mt-0.5 size-4 shrink-0 text-brand-400" aria-hidden /> {contact.email}</a></li> : null}
            {wa ? <li><a className="flex gap-2.5 hover:text-white" href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="mt-0.5 size-4 shrink-0 text-brand-400" aria-hidden /> WhatsApp</a></li> : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-6 text-xs text-navy-400 sm:flex-row">
          <p>© {year} {contact.companyName}. Tüm hakları saklıdır.</p>
          <p>{site.domain}</p>
        </div>
      </div>
    </footer>
  );
}
