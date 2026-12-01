import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';

interface ClosedDateItem {
  tanggal: string;
  hari: string;
  jenis: string;
  keterangan: string;
}

const ALASAN_PRESETS = [
  'Acara Keluarga / Urusan Internal',
  'Libur Nasional',
  'Cuti Bersama',
  'Perawatan / Renovasi Studio',
  'Keperluan Operasional Lainnya',
];

function getTodayWIB() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDateID(dateStr: string) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function enumerateDates(start: string, end: string): string[] {
  const result: string[] = [];
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = (end || start).split('-').map(Number);
  const cur = new Date(sy, sm - 1, sd);
  const last = new Date(ey, em - 1, ed);
  let guard = 0;
  while (cur <= last && guard < 31) {
    const yyyy = cur.getFullYear();
    const mm = String(cur.getMonth() + 1).padStart(2, '0');
    const dd = String(cur.getDate()).padStart(2, '0');
    result.push(`${yyyy}-${mm}-${dd}`);
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return result;
}

export default function AdminJadwalLiburView() {
  const todayWIB = getTodayWIB();

  const [closedDates, setClosedDates] = useState<ClosedDateItem[]>([]);
  const [todayOpen, setTodayOpen] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [affectedBookings, setAffectedBookings] = useState<any[]>([]);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [jenis, setJenis] = useState<'Manual' | 'Libur Nasional' | 'Cuti Bersama'>('Manual');
  const [alasan, setAlasan] = useState(ALASAN_PRESETS[0]);
  const [showBanner, setShowBanner] = useState(true);

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [togglingToday, setTogglingToday] = useState(false);

  const fetchOperationalData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [opRes, liveRes] = await Promise.all([
        api.get('/queues/operational'),
        api.get('/queues/live').catch(() => ({ data: { buka: true } })),
      ]);
      setClosedDates(Array.isArray(opRes.data?.data) ? opRes.data.data : []);
      if (typeof liveRes.data?.buka === 'boolean') {
        setTodayOpen(liveRes.data.buka);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat daftar tanggal tutup.');
      setClosedDates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOperationalData();
  }, [fetchOperationalData]);

  const handleToggleToday = async () => {
    setTogglingToday(true);
    setError('');
    setSuccessMsg('');
    setAffectedBookings([]);
    try {
      const nextBuka = !todayOpen;
      const res = await api.post('/queues/operational', {
        tanggal: todayWIB,
        buka: nextBuka,
        ...(nextBuka ? {} : { jenis: 'Manual', keterangan: 'Penerimaan antrean ditutup sementara oleh admin' }),
      });
      setTodayOpen(nextBuka);
      setSuccessMsg(res.data?.message || (nextBuka ? 'Penerimaan antrean hari ini dibuka.' : 'Penerimaan antrean hari ini ditutup.'));
      if (Array.isArray(res.data?.data?.terdampak) && res.data.data.terdampak.length > 0) {
        setAffectedBookings(res.data.data.terdampak);
      }
      await fetchOperationalData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah status penerimaan hari ini.');
    } finally {
      setTogglingToday(false);
    }
  };

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!startDate) {
      setError('Pilih tanggal mulai libur terlebih dahulu.');
      return;
    }
    if (startDate < todayWIB) {
      setError(`Tanggal mulai libur tidak boleh di masa lalu. Tanggal minimal yang dapat dipilih adalah hari ini (${formatDateID(todayWIB)}).`);
      return;
    }
    if (endDate && endDate < startDate) {
      setError('Tanggal selesai libur tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    setShowConfirmModal(true);
  };

  const handleConfirmApply = async () => {
    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    setAffectedBookings([]);

    const datesToClose = enumerateDates(startDate, endDate || startDate);
    const allAffected: any[] = [];

    try {
      for (const tgl of datesToClose) {
        const res = await api.post('/queues/operational', {
          tanggal: tgl,
          buka: false,
          jenis,
          keterangan: alasan.trim() || 'Libur operasional studio',
        });
        if (Array.isArray(res.data?.data?.terdampak)) {
          allAffected.push(...res.data.data.terdampak);
        }
      }

      setShowConfirmModal(false);
      setSuccessMsg(`Berhasil menutup ${datesToClose.length} hari jadwal operasional.`);
      if (allAffected.length > 0) {
        setAffectedBookings(allAffected);
      }
      setStartDate('');
      setEndDate('');
      await fetchOperationalData();
    } catch (err: any) {
      setShowConfirmModal(false);
      setError(err.response?.data?.message || 'Gagal menerapkan jadwal libur.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopenDate = async (tgl: string) => {
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.post('/queues/operational', {
        tanggal: tgl,
        buka: true,
      });
      setSuccessMsg(res.data?.message || 'Tanggal berhasil dibuka kembali.');
      await fetchOperationalData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal membuka tanggal.');
    }
  };

  const selectedDaysCount = startDate ? enumerateDates(startDate, endDate || startDate).length : 0;

  return (
    <div className="space-y-6">
      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-5 space-y-6">
          <div className="metallic-glass rounded-2xl p-6 bg-[#1c2432]/95 border border-white/15 shadow-2xl space-y-6">
            {/* Gerbang Antrean */}
            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  GERBANG ANTREAN
                </span>
                <h2 className="font-headline font-black text-base sm:text-lg text-white uppercase tracking-wide mt-0.5">
                  STATUS PENERIMAAN SAAT INI
                </h2>
              </div>

              <div className="p-4 rounded-xl bg-[#131a24] border border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-white">
                      Tutup Penerimaan Antrean
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {todayOpen
                        ? 'Sistem menerima tiket walk-in & booking online'
                        : 'Penerimaan antrean hari ini ditutup sementara'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingToday}
                    onClick={handleToggleToday}
                    className={`relative w-12 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                      !todayOpen ? 'bg-rose-500' : 'bg-slate-600'
                    }`}
                    aria-label="Toggle Tutup Penerimaan Antrean"
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                        !todayOpen ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
                  <span className="text-slate-400">STATUS :</span>
                  <span className={todayOpen ? 'text-emerald-400' : 'text-rose-400'}>
                    {todayOpen ? 'AKTIF' : 'DITUTUP'}
                  </span>
                </div>
              </div>
            </div>

            {/* Jam Operasional Rutin */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-headline font-black text-xs sm:text-sm text-white uppercase tracking-wider">
                  JAM OPERASIONAL RUTIN
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold uppercase text-slate-300">
                  POLA TETAP
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-[#131a24] border border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>RABU — SABTU</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-300 font-semibold">08.00 - 12.30 WIB</span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                      BUKA
                    </span>
                  </div>
                </div>

                {['MINGGU', 'SENIN', 'SELASA'].map((hari) => (
                  <div
                    key={hari}
                    className="p-3 rounded-xl bg-[#131a24]/70 border border-white/5 flex items-center justify-between text-slate-400"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <span className="w-2 h-2 rounded-full bg-slate-500" />
                      <span>{hari}</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider">LIBUR RUTIN</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-7 space-y-5">
          {/* Error Banner */}
          {error && (
            <div className="p-4 rounded-2xl bg-[#3b151e]/95 border border-rose-500/50 text-rose-100 shadow-xl flex items-start justify-between gap-3 animate-fadeSlide">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0 font-black">
                  !
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-rose-500/30 text-[10px] font-black uppercase tracking-wider text-rose-200">
                      PERINGATAN
                    </span>
                    <span className="font-headline font-black text-xs sm:text-sm uppercase text-white">
                      JADWAL TANGGAL TIDAK MASUK AKAL
                    </span>
                  </div>
                  <p className="text-xs text-rose-200 mt-1 leading-relaxed">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-rose-200 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
          )}

          {/* Success Banner */}
          {successMsg && (
            <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 text-xs space-y-2">
              <p className="font-bold">{successMsg}</p>
              {affectedBookings.length > 0 && (
                <div className="pt-1.5 border-t border-emerald-500/30">
                  <p className="font-bold text-amber-300">Booking terdampak ({affectedBookings.length}):</p>
                  <ul className="list-disc pl-4 space-y-0.5 mt-1">
                    {affectedBookings.map((b, i) => (
                      <li key={i}>
                        {b.nomor} — {b.nama} ({b.no_whatsapp || '-'})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Form Atur Libur Khusus */}
          <form
            onSubmit={handleOpenConfirm}
            className="metallic-glass rounded-2xl p-6 bg-[#1c2432]/95 border border-white/15 shadow-2xl space-y-5 text-white"
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                INTERVENSI JADWAL
              </span>
              <h2 className="font-headline font-black text-base sm:text-lg text-white uppercase tracking-wide mt-0.5">
                ATUR LIBUR KHUSUS
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  TANGGAL MULAI LIBUR
                </label>
                <input
                  type="date"
                  min={todayWIB}
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-[#0f141c] border border-white/15 focus:border-amber-400 focus:outline-none text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  TANGGAL SELESAI (OPSIONAL)
                </label>
                <input
                  type="date"
                  min={startDate || todayWIB}
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-[#0f141c] border border-white/15 focus:border-amber-400 focus:outline-none text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  JENIS LIBUR
                </label>
                <select
                  value={jenis}
                  onChange={(e) => setJenis(e.target.value as any)}
                  className="w-full h-11 px-3 rounded-xl bg-[#0f141c] border border-white/15 text-white"
                >
                  <option value="Manual">Manual</option>
                  <option value="Libur Nasional">Libur Nasional</option>
                  <option value="Cuti Bersama">Cuti Bersama</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  ALASAN LIBUR / KETERANGAN
                </label>
                <select
                  value={alasan}
                  onChange={(e) => setAlasan(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#0f141c] border border-white/15 text-white"
                >
                  {ALASAN_PRESETS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Banner Pengumuman Toggle */}
            <div className="p-3.5 rounded-xl bg-[#131a24] border border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white">Tampilkan Banner di Layar Pelanggan</div>
                <div className="text-[11px] text-slate-400">
                  Pelanggan mendapat informasi jadwal tutup saat membuka jadwal.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBanner(!showBanner)}
                className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                  showBanner ? 'bg-blue-500' : 'bg-slate-600'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                    showBanner ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 font-headline font-black text-xs uppercase tracking-wider shadow-lg transition-all cursor-pointer"
            >
              TERAPKAN JADWAL LIBUR
            </button>
          </form>
        </div>
      </div>

      {/* Daftar Tanggal yang Ditutup (Database) */}
      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-headline font-bold text-sm text-white uppercase tracking-wider">
            DAFTAR TANGGAL YANG DITUTUP
          </h3>
          <span className="text-xs text-slate-400">{closedDates.length} tanggal</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat daftar tanggal tutup...</div>
        ) : closedDates.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            Belum ada tanggal libur / tutup khusus di database.
          </div>
        ) : (
          <div className="divide-y divide-white/5 text-xs sm:text-sm text-slate-200">
            {closedDates.map((d) => (
              <div key={d.tanggal} className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-white/5">
                <div>
                  <div className="font-bold text-white flex items-center gap-2 flex-wrap">
                    <span>
                      {d.hari}, {d.tanggal}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-200 border border-rose-500/30">
                      {d.jenis}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{d.keterangan}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleReopenDate(d.tanggal)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold uppercase cursor-pointer shrink-0"
                >
                  BUKA KEMBALI
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Konfirmasi Penerapan Libur */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#161e29] border border-white/20 p-6 text-white space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-blue-300">
                  <span className="material-symbols-outlined">event_busy</span>
                </div>
                <div>
                  <h3 className="font-headline font-black text-sm sm:text-base uppercase">
                    KONFIRMASI PENERAPAN LIBUR
                  </h3>
                  <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">
                    VERIFIKASI JADWAL OPERASIONAL
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Apakah Anda yakin ingin menetapkan jadwal libur ini ke sistem studio? Pelanggan tidak dapat booking pada periode tersebut.
            </p>

            <div className="p-4 rounded-xl bg-[#0f141c] border border-white/10 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 font-bold uppercase text-[10px]">PERIODE LIBUR:</span>
                <span className="text-blue-300 font-bold text-right">
                  {formatDateID(startDate)}
                  {endDate && endDate !== startDate ? ` s/d ${formatDateID(endDate)}` : ''} ({selectedDaysCount} Hari)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 font-bold uppercase text-[10px]">ALASAN:</span>
                <span className="text-white font-bold text-right">{alasan}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-400 font-bold uppercase text-[10px]">BANNER PENGUMUMAN:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    showBanner
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {showBanner ? 'AKTIF DI LAYAR CUSTOMER' : 'NONAKTIF'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px] flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px] text-amber-300">info</span>
              <span>Portal antrean online otomatis menyesuaikan jadwal operasional ini.</span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                BATAL
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmApply}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-neutral-900 font-headline font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>{submitting ? 'MENYIMPAN...' : 'YA, TERAPKAN LIBUR'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
