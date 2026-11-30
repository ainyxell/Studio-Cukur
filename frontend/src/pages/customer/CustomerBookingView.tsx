import { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';

interface Treatment {
  treatment_id: string;
  nama_treatment: string;
  deskripsi: string;
  harga: number;
  durasi: number;
  perlu_konsultasi: boolean | null;
}

interface SlotItem {
  blok: number;
  jam_mulai: string;
  jam_selesai: string;
  status: 'tersedia' | 'terisi' | 'terlewat' | 'ditutup' | 'belum_dibuka';
  is_mine?: boolean;
}

function getNext7DaysWIB() {
  const days = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
  const now = new Date();
  const list: { id: string; day: string; date: string; month: string; badge?: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    list.push({
      id: `${yyyy}-${mm}-${dd}`,
      day: days[d.getDay()],
      date: dd,
      month: months[d.getMonth()],
      badge: i === 0 ? 'HARI INI' : undefined,
    });
  }
  return list;
}

export default function CustomerBookingView({
  preselectedTreatment,
  onSlotFull,
  onBookingSuccess,
}: {
  preselectedTreatment?: string | null;
  onSlotFull?: () => void;
  onBookingSuccess?: (bookingData: any) => void;
}) {
  const dates = useMemo(() => getNext7DaysWIB(), []);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [loadingTreatments, setLoadingTreatments] = useState(true);
  const [selectedTreatmentId, setSelectedTreatmentId] = useState('');
  const [selectedDate, setSelectedDate] = useState(dates[0].id);

  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [slotMeta, setSlotMeta] = useState<{ buka: boolean; alasan_tutup: string | null }>({ buka: true, alasan_tutup: null });
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [selectedBlok, setSelectedBlok] = useState<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Ambil daftar treatment aktif dari database
  useEffect(() => {
    api.get('/treatments')
      .then((res) => {
        const items: Treatment[] = Array.isArray(res.data?.data) ? res.data.data : [];
        setTreatments(items);
        if (items.length > 0) {
          const matched = preselectedTreatment
            ? items.find((t) => t.nama_treatment.toLowerCase() === preselectedTreatment.toLowerCase() && !t.perlu_konsultasi)
            : null;
          const firstBookable = matched || items.find((t) => !t.perlu_konsultasi) || items[0];
          setSelectedTreatmentId(firstBookable.treatment_id);
        }
      })
      .catch(() => setTreatments([]))
      .finally(() => setLoadingTreatments(false));
  }, [preselectedTreatment]);

  // Ambil daftar slot blok waktu berdasarkan tanggal dari database
  useEffect(() => {
    setLoadingSlots(true);
    setSelectedBlok(null);
    setError('');
    api.get('/queues/slots', { params: { tanggal: selectedDate } })
      .then((res) => {
        setSlotMeta({
          buka: Boolean(res.data?.buka),
          alasan_tutup: res.data?.alasan_tutup || null,
        });
        setSlots(Array.isArray(res.data?.data) ? res.data.data : []);
      })
      .catch((err) => {
        setSlots([]);
        setError(err.response?.data?.message || 'Gagal memuat slot jadwal.');
      })
      .finally(() => setLoadingSlots(false));
  }, [selectedDate]);

  const selectedTreatment = treatments.find((t) => t.treatment_id === selectedTreatmentId);
  const selectedSlot = slots.find((s) => s.blok === selectedBlok);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedTreatmentId) {
      setError('Pilih layanan terlebih dahulu.');
      return;
    }
    if (selectedTreatment?.perlu_konsultasi) {
      setError('Layanan ini berdurasi panjang dan memerlukan konsultasi/pemesanan melalui admin studio.');
      return;
    }
    if (!selectedBlok) {
      setError('Pilih slot waktu yang tersedia terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/queues', {
        treatment_id: selectedTreatmentId,
        tanggal: selectedDate,
        blok: selectedBlok,
      });
      setSubmitting(false);
      if (onBookingSuccess) {
        onBookingSuccess({
          ...res.data?.data,
          treatment: selectedTreatment?.nama_treatment,
          harga: selectedTreatment?.harga,
        });
      }
    } catch (err: any) {
      setSubmitting(false);
      const msg = err.response?.data?.message || 'Gagal membuat booking.';
      setError(msg);
      if (err.response?.status === 409 && msg.toLowerCase().includes('terisi') && onSlotFull) {
        onSlotFull();
      }
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 bg-transparent flex-grow overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-6 pb-28 sm:pb-16">
        <div className="pb-4 border-b border-black/10 space-y-1">
          <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-700 font-headline">
            RESERVASI ONLINE
          </span>
          <h1 className="text-xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            BOOKING SCHEDULE
          </h1>
          <p className="font-body text-[11px] sm:text-sm font-medium text-slate-700">
            Pilih layanan, tanggal, dan blok waktu yang tersedia langsung dari database studio.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-950/90 border border-rose-500/40 text-rose-200 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Service & Date & Slots */}
          <div className="lg:col-span-8 space-y-6">
            {/* Step 1: Pilih Layanan */}
            <div className="metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 space-y-4">
              <h2 className="font-headline font-bold text-sm text-white uppercase tracking-wider">
                1. Pilih Layanan
              </h2>
              {loadingTreatments ? (
                <p className="text-xs text-slate-400">Memuat layanan dari database...</p>
              ) : treatments.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada layanan aktif di database.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {treatments.map((t) => {
                    const isSelected = t.treatment_id === selectedTreatmentId;
                    const disabled = Boolean(t.perlu_konsultasi);
                    return (
                      <button
                        key={t.treatment_id}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedTreatmentId(t.treatment_id)}
                        className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                          disabled
                            ? 'bg-[#141b25]/50 border-white/5 opacity-50 cursor-not-allowed'
                            : isSelected
                            ? 'bg-white text-neutral-900 border-white shadow-lg'
                            : 'bg-[#141b25] text-white border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-headline font-bold text-xs sm:text-sm">{t.nama_treatment}</span>
                          <span className="font-headline font-black text-xs shrink-0">
                            Rp {Number(t.harga).toLocaleString('id-ID')}
                          </span>
                        </div>
                        <p className={`text-[11px] mt-1 ${isSelected ? 'text-neutral-600' : 'text-slate-400'}`}>
                          {t.durasi} menit {disabled ? '• Perlu konsultasi admin' : ''}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 2: Pilih Tanggal */}
            <div className="metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 space-y-4">
              <h2 className="font-headline font-bold text-sm text-white uppercase tracking-wider">
                2. Pilih Tanggal
              </h2>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {dates.map((d) => {
                  const isSelected = d.id === selectedDate;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDate(d.id)}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-white text-neutral-900 border-white shadow-lg'
                          : 'bg-[#141b25] text-white border-white/10 hover:border-white/30'
                      }`}
                    >
                      <span className="block text-[9px] font-bold uppercase opacity-75">{d.day}</span>
                      <span className="block font-headline font-black text-lg leading-tight">{d.date}</span>
                      <span className="block text-[9px] font-bold uppercase opacity-75">{d.month}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Pilih Blok Waktu */}
            <div className="metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 space-y-4">
              <h2 className="font-headline font-bold text-sm text-white uppercase tracking-wider">
                3. Pilih Slot Waktu
              </h2>
              {loadingSlots ? (
                <p className="text-xs text-slate-400">Memuat ketersediaan slot...</p>
              ) : !slotMeta.buka ? (
                <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/30 text-rose-200 text-xs">
                  {slotMeta.alasan_tutup || 'Studio tutup pada tanggal ini.'}
                </div>
              ) : slots.length === 0 ? (
                <p className="text-xs text-slate-400">Tidak ada slot waktu tersedia untuk tanggal ini.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {slots.map((s) => {
                    const available = s.status === 'tersedia';
                    const isSelected = selectedBlok === s.blok;
                    return (
                      <button
                        key={s.blok}
                        type="button"
                        disabled={!available}
                        onClick={() => setSelectedBlok(s.blok)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          !available
                            ? 'bg-[#141b25]/50 border-white/5 text-slate-500 cursor-not-allowed'
                            : isSelected
                            ? 'bg-white text-neutral-900 border-white shadow-lg cursor-pointer'
                            : 'bg-[#141b25] text-white border-white/10 hover:border-white/30 cursor-pointer'
                        }`}
                      >
                        <div className="font-headline font-bold text-xs">
                          {s.jam_mulai} - {s.jam_selesai}
                        </div>
                        <div className={`text-[10px] uppercase mt-0.5 font-semibold ${isSelected ? 'text-neutral-600' : 'text-slate-400'}`}>
                          {s.is_mine ? 'Slot Anda' : s.status}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Summary */}
          <div className="lg:col-span-4">
            <div className="metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/20 space-y-4 sticky top-24">
              <h3 className="font-headline font-black text-sm text-white uppercase tracking-wider border-b border-white/10 pb-3">
                Ringkasan Booking
              </h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Layanan</span>
                  <span className="text-white font-bold text-right">{selectedTreatment?.nama_treatment || '-'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Tanggal</span>
                  <span className="text-white font-bold">{selectedDate}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Waktu</span>
                  <span className="text-white font-bold">
                    {selectedSlot ? `${selectedSlot.jam_mulai} - ${selectedSlot.jam_selesai} WIB` : '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="text-slate-300 font-bold">Estimasi Biaya</span>
                  <span className="text-white font-headline font-black text-base">
                    {selectedTreatment ? `Rp ${Number(selectedTreatment.harga).toLocaleString('id-ID')}` : '-'}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedBlok || !selectedTreatmentId}
                className="w-full h-11 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 font-headline font-black text-xs uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'MEMPROSES...' : 'KONFIRMASI BOOKING'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
