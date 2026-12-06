import Section from '../components/Section'
import Reveal from '../components/Reveal'
import Footer from '../components/Footer'
import { ClockIcon, CardIcon, WhatsAppIcon, ExternalIcon, StorePinIcon } from '../components/Icons'
import { studio } from '../data/studio'

export default function AboutSection() {
    return (
        <Section id="info" footer={<Footer />}>
            <div className="grid grid-cols-1 items-center gap-5 sm:gap-6 lg:grid-cols-12 lg:gap-8">
                <Reveal className="space-y-3 sm:space-y-3.5 lg:col-span-6">
                    <span className="block text-[11px] sm:text-xs font-bold uppercase tracking-widest text-slate-600">MORE OF</span>
                    <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-neutral-900">
                        {studio.nama}
                    </h2>
                    <p className="max-w-lg text-xs sm:text-sm lg:text-[15px] leading-relaxed text-slate-700">
                        Terletak di pusat kota Boyolali dengan fasilitas lengkap. Kami mengutamakan kenyamanan pelanggan.
                    </p>

                    <div className="space-y-2 sm:space-y-2.5 pt-1 text-xs sm:text-sm lg:text-[15px] font-medium text-slate-800">
                        <div className="flex items-center gap-2.5">
                            <ClockIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 lg:h-5 lg:w-5 shrink-0 text-slate-700" />
                            <span>Buka {studio.hariBuka}: {studio.jamBuka} - {studio.jamTutup} WIB</span>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <CardIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 lg:h-5 lg:w-5 shrink-0 text-slate-700" />
                            <span>Metode Pembayaran: {studio.pembayaran}</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                            <StorePinIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 lg:h-5 lg:w-5 shrink-0 text-slate-700 mt-0.5" />
                            <span>Alamat: {studio.alamat}</span>
                        </div>
                        <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-3">
                            <a
                                href={`https://wa.me/${studio.whatsapp}?text=Halo%20Mas%20Fahmi%20Studio%20Cukur,%20saya%20ingin%20tanya%20jadwal%20dan%20layanan`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 rounded-xl bg-[#0b7a4b] hover:bg-[#0c8a55] px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-[13px] font-bold uppercase tracking-wider text-white shadow-lg hover:shadow-[0_8px_25px_rgba(11,122,75,0.4)] transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                            >
                                <WhatsAppIcon className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" />
                                <span>+62 815-4834-0065 (Fahmi)</span>
                            </a>
                        </div>
                    </div>
                </Reveal>

                <Reveal delay={100} className="lg:col-span-6 flex items-center justify-center lg:justify-end">
                    <a
                        href={studio.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Buka lokasi Studio Cukur di Google Maps"
                        className="group relative block w-full max-w-md lg:max-w-[460px] h-[180px] sm:h-[200px] lg:h-[235px] overflow-hidden rounded-xl sm:rounded-2xl border border-white/20 bg-[#161d27]/95 shadow-2xl backdrop-blur-md transition-all duration-300 hover:border-slate-300/40 hover:shadow-[0_20px_45px_rgba(0,0,0,0.5)] cursor-pointer"
                    >
                        {/* Tampilan Penuh Peta Google Maps (klik area peta langsung redirect ke Google Maps) */}
                        <iframe
                            title="Peta Google Maps Studio Cukur"
                            src="https://maps.google.com/maps?q=Griya+Pasific+Indah+1+Teras+Boyolali&t=&z=16&ie=UTF8&iwloc=&output=embed"
                            className="w-full h-full border-0 filter contrast-[1.05] brightness-[0.98] pointer-events-none"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            tabIndex={-1}
                        />
                        {/* Badge label Google Maps di pojok kiri atas */}
                        <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5 rounded-md bg-neutral-900/80 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-md backdrop-blur-sm border border-white/10 pointer-events-none">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            Google Maps
                        </div>
                        {/* Tombol Buka Google Maps di dalam area peta */}
                        <div className="absolute top-2 right-2 z-10 inline-flex items-center gap-1.5 rounded-lg bg-white/95 group-hover:bg-white border border-slate-300 px-2.5 py-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-neutral-900 shadow-md transition-all duration-200 group-hover:scale-105 pointer-events-none">
                            <span>Buka Google Maps</span>
                            <ExternalIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                        </div>
                    </a>
                </Reveal>
            </div>
        </Section>
    )
}
