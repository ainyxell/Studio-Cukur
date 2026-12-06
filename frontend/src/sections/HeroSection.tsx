import { useState, useEffect } from 'react'
import api from '../services/api'
import Section from '../components/Section'
import Reveal from '../components/Reveal'
import { PinIcon } from '../components/Icons'
import { studio } from '../data/studio'

export default function HeroSection() {
    const [buka, setBuka] = useState<boolean | null>(null)
    const [sedangDilayani, setSedangDilayani] = useState<any>(null)
    const [sisa, setSisa] = useState(0)

    useEffect(() => {
        const fetchLive = () => {
            api.get('/queues/live')
                .then((res) => {
                    if (typeof res.data?.buka_sekarang === 'boolean') {
                        setBuka(res.data.buka_sekarang)
                    } else if (typeof res.data?.buka === 'boolean') {
                        setBuka(res.data.buka)
                    } else {
                        setBuka(null)
                    }
                    const items = Array.isArray(res.data?.data) ? res.data.data : []
                    const active = items.find((a) => String(a.status).toLowerCase() === 'dilayani')
                    const waiting = items.filter((a) => String(a.status).toLowerCase() === 'menunggu').length
                    if (active) {
                        setSedangDilayani({
                            token: active.nomor || `Q-${active.blok}`,
                            layanan: active.treatment || 'Layanan Studio',
                        })
                    } else {
                        setSedangDilayani(null)
                    }
                    setSisa(waiting)
                })
                .catch(() => {
                    setBuka(null)
                    setSedangDilayani(null)
                    setSisa(0)
                })
        }

        fetchLive()
        const timer = setInterval(fetchLive, 60000)
        return () => clearInterval(timer)
    }, [])

    return (
        <Section id="beranda">
            <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12 md:gap-10 lg:gap-12">
                <div className="max-w-2xl md:col-span-7 md:max-w-none space-y-4 sm:space-y-6">
                    <Reveal className="space-y-4 sm:space-y-6 md:space-y-7">
                        {/* Status Lokasi dan Jam Operasional */}
                        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 md:gap-3">
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#25303d]/85 backdrop-blur-sm px-3 sm:px-3.5 md:px-4 py-1 md:py-1.5 text-[11px] sm:text-xs md:text-[13px] font-semibold uppercase tracking-wider text-white/90 shadow-sm">
                                <PinIcon className="h-3.5 w-3.5 md:h-4 md:w-4 text-blue-400" />
                                <span>{studio.kota}</span>
                            </div>
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#313f50]/90 backdrop-blur-sm px-3.5 sm:px-4 md:px-4.5 py-1 md:py-1.5 text-[11px] sm:text-xs md:text-[13px] font-semibold tracking-wide text-white shadow-inner">
                                <span className={`live-dot h-2 sm:h-2.5 w-2 sm:w-2.5 rounded-full ${buka ? 'bg-[#499cf5]' : 'bg-slate-400'}`} />
                                <span>
                                    {buka ? 'BUKA' : 'TUTUP'} ({studio.jamBuka} - {studio.jamTutup} WIB)
                                </span>
                            </div>
                        </div>

                        {/* Headline */}
                        <div className="space-y-1 sm:space-y-1.5 md:space-y-2">
                            <h1 className="text-3xl sm:text-5xl lg:text-6xl xl:text-[68px] font-black uppercase tracking-tight text-neutral-900 leading-[0.95]">
                                {studio.nama}
                            </h1>
                            <p className="text-xs sm:text-base lg:text-lg font-black uppercase tracking-[0.2em] sm:tracking-[0.25em] text-[#334155]">
                                {studio.tagline}
                            </p>
                        </div>

                        {/* Deskripsi */}
                        <p className="max-w-xl lg:max-w-2xl text-xs sm:text-base lg:text-[17px] leading-relaxed text-slate-800 font-medium">
                            Studio Cukur Boyolali menghadirkan layanan hairdo secara private. Ambil nomor digital Anda dan pantau antrean secara real-time dari mana saja tanpa menunggu lama.
                        </p>

                        {/* Live Status Card */}
                        <div className="metallic-glass w-full max-w-xl lg:max-w-2xl rounded-xl sm:rounded-2xl p-3.5 sm:p-6 lg:p-7 text-white transition-all duration-300 hover:scale-[1.01] hover:border-blue-400/40 hover:shadow-[0_16px_40px_rgba(0,0,0,0.35),0_0_24px_rgba(73,156,245,0.2)] group">
                            <div className="grid grid-cols-12 items-center gap-2 sm:gap-5">
                                <div className="col-span-7 space-y-0.5 sm:space-y-1">
                                    <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs lg:text-[13px] font-semibold uppercase tracking-wider text-slate-300">
                                        <span className="live-dot h-1.5 sm:h-2 w-1.5 sm:w-2 rounded-full bg-blue-400 shadow-[0_0_8px_#60a5fa] animate-pulse" />
                                        <span>SEDANG DILAYANI</span>
                                    </div>
                                    <div className="pt-0.5 text-2xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight group-hover:text-blue-300 transition-colors tabular-nums">
                                        {sedangDilayani?.token ?? '—'}
                                    </div>
                                    <div className="text-[11px] sm:text-sm lg:text-[15px] font-medium text-slate-300 truncate">
                                        {sedangDilayani?.layanan ?? 'Belum ada yang dilayani'}
                                    </div>
                                </div>
                                <div className="col-span-1 mx-auto h-10 sm:h-16 lg:h-20 border-r border-white/15" />
                                <div className="col-span-4 flex flex-col justify-center text-right">
                                    <span className="text-[10px] sm:text-xs lg:text-[13px] font-semibold uppercase tracking-wider text-slate-300">
                                        SISA ANTREAN
                                    </span>
                                    <div className="mt-0.5 text-lg sm:text-3xl lg:text-4xl font-bold tracking-tight tabular-nums">{sisa} Orang</div>
                                </div>
                            </div>
                        </div>
                    </Reveal>
                </div>

                {/* Foto Studio (Desktop only) */}
                <div className="hidden md:flex md:col-span-5 md:justify-end">
                    <Reveal delay={120}>
                        <div className="group relative overflow-hidden rounded-2xl border border-white/25 bg-[#18212c]/70 shadow-[0_24px_60px_rgba(0,0,0,0.4)] backdrop-blur-sm transition-all duration-300 hover:border-white/40 hover:shadow-[0_28px_70px_rgba(0,0,0,0.5)]">
                            <img
                                src={studio.foto || '/foto-studio.jpg'}
                                alt={`${studio.nama} - ${studio.kota}`}
                                className="md:h-[420px] lg:h-[465px] xl:h-[500px] aspect-[9/15] w-auto object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                            <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/15" />
                        </div>
                    </Reveal>
                </div>
            </div>
        </Section>
    )
}
