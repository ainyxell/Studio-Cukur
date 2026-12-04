import { studio } from '../data/studio';

function keMenit(jam: string): number {
    const [j, m] = jam.split('.').map(Number);
    return j * 60 + m;
}

// true kalau sekarang hari buka dan jamnya di antara jam buka dan tutup
export function cekBuka(sekarang: Date = new Date()): boolean {
    const menitIni = sekarang.getHours() * 60 + sekarang.getMinutes();
    return (
        studio.hariBukaIndex.includes(sekarang.getDay()) &&
        menitIni >= keMenit(studio.jamBuka) &&
        menitIni < keMenit(studio.jamTutup)
    );
}

// Tanggal hari ini dalam format YYYY-MM-DD (mengikuti zona waktu WIB / Asia/Jakarta)
export function tanggalHariIni(sekarang: Date = new Date()): string {
    const wib = new Date(sekarang.getTime() + (sekarang.getTimezoneOffset() + 420) * 60000);
    const yyyy = wib.getFullYear();
    const mm = String(wib.getMonth() + 1).padStart(2, '0');
    const dd = String(wib.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

export interface QueueDateOption {
    id: string;
    day: string;
    shortDay: string;
    date: string;
    month: string;
    year: string;
    badge?: string;
}

export function getNext7DaysWIB(sekarang: Date = new Date()): QueueDateOption[] {
    const days = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];
    const shortDays = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
    const wibBase = new Date(sekarang.getTime() + (sekarang.getTimezoneOffset() + 420) * 60000);
    const list: QueueDateOption[] = [];

    for (let i = 0; i < 7; i++) {
        const d = new Date(wibBase.getTime() + i * 86400000);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        list.push({
            id: `${yyyy}-${mm}-${dd}`,
            day: days[d.getDay()],
            shortDay: shortDays[d.getDay()],
            date: dd,
            month: months[d.getMonth()],
            year: String(yyyy),
            badge: i === 0 ? 'HARI INI' : i === 1 ? 'BESOK' : undefined,
        });
    }
    return list;
}

