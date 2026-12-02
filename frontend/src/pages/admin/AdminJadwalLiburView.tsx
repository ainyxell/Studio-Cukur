import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

interface ClosedDateItem {
  tanggal: string;
  hari?: string;
  jenis?: string;
  keterangan?: string;
}

interface HolidayRow {
  id: string;
  startDate: string;
  endDate: string;
  dateRange: string;
  days: string;
  reason: string;
  type: string;
  bannerActive: boolean;
  dates: string[];
}

const formatIndoDate = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parts[2];
  return `${day} ${MONTH_NAMES[monthIdx] || parts[1]} ${year}`;
};

const calculateDaysCount = (start, end) => {
  if (!end || start === end) return '1 Hari';
  const d1 = new Date(start);
  const d2 = new Date(end);
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  return `${diffDays} Hari`;
};

const isRegularOffDay = (dateStr) => {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map((v) => parseInt(v, 10));
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  const dateObj = new Date(y, m - 1, d);
  const day = dateObj.getDay(); // 0 = Minggu, 1 = Senin, 2 = Selasa
  if (day === 0) return 'Minggu';
  if (day === 1) return 'Senin';
  if (day === 2) return 'Selasa';
  return null;
};

const enumerateDates = (start: string, end: string): string[] => {
  const result: string[] = [];
  if (!start) return result;
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = (end || start).split('-').map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const last = new Date(ey, em - 1, ed);
  while (cursor <= last && result.length < 366) {
    result.push(
      `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
    );
    cursor.setDate(cursor.getDate() + 1);
  }
  return result;
};

type KategoriTutup = 'Libur Nasional' | 'Cuti Bersama' | 'Manual';

const KATEGORI_OPTIONS: { value: KategoriTutup; label: string }[] = [
  { value: 'Libur Nasional', label: 'Libur Hari Raya/Nasional' },
  { value: 'Cuti Bersama', label: 'Libur Cuti Bersama' },
  { value: 'Manual', label: 'Lainnya' },
];

const labelKategori = (value?: string): string => {
  if (value === 'Libur Nasional') return 'Libur Hari Raya/Nasional';
  if (value === 'Cuti Bersama') return 'Libur Cuti Bersama';
  if (value === 'Manual') return 'Lainnya';
  return value || 'Lainnya';
};

const toDateTime = (date: string) => new Date(`${date}T00:00:00`).getTime();

const buildHolidayRows = (items: ClosedDateItem[]): HolidayRow[] => {
  const sorted = [...items].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const rows: HolidayRow[] = [];

  sorted.forEach((item) => {
    const reason = item.keterangan || 'Tutup operasional';
    const type = item.jenis || 'Manual';
    const last = rows[rows.length - 1];
    const consecutive =
      last && toDateTime(item.tanggal) - toDateTime(last.endDate) === 86400000;
    const sameMeta = last && last.reason === reason && last.type === type;

    if (last && consecutive && sameMeta) {
      last.endDate = item.tanggal;
      last.dates.push(item.tanggal);
      last.dateRange = `${formatIndoDate(last.startDate)} s/d ${formatIndoDate(last.endDate)}`;
      last.days = calculateDaysCount(last.startDate, last.endDate);
      return;
    }

    rows.push({
      id: item.tanggal,
      startDate: item.tanggal,
      endDate: item.tanggal,
      dateRange: formatIndoDate(item.tanggal),
      days: '1 Hari',
      reason,
      type,
      bannerActive: false,
      dates: [item.tanggal],
    });
  });

  return rows;
};

export default function AdminJadwalLiburView() {
  const [isQueueClosed, setIsQueueClosed] = useState(false);
  const [isBannerActive] = useState(false);
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [loadingHolidays, setLoadingHolidays] = useState(true);
  const [jamBuka, setJamBuka] = useState('08:00');
  const [jamTutup, setJamTutup] = useState('12:30');
  const [statusReason, setStatusReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const now = new Date();
  const todayDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // Form fields
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [kategori, setKategori] = useState<KategoriTutup>('Manual');
  const [keterangan, setKeterangan] = useState('');

  // Error handling state (muncul di atas kotakan intervensi jadwal)
  const [formError, setFormError] = useState(null);

  // Modal states
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [pendingHoliday, setPendingHoliday] = useState(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [holidayToDelete, setHolidayToDelete] = useState(null);

  const [toast, setToast] = useState(null);

  const showToast = (title, msg) => {
    setToast({ title, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const loadOperational = useCallback(async () => {
    try {
      const [liveRes, closedRes] = await Promise.all([
        api.get('/queues/live'),
        api.get('/queues/operational'),
      ]);
      const live = liveRes.data || {};
      setIsQueueClosed(
        typeof live.buka_sekarang === 'boolean' ? !live.buka_sekarang : false
      );
      setJamBuka(live.jam_buka || '08:00');
      setJamTutup(live.jam_tutup || '12:30');
      setStatusReason(typeof live.alasan_tutup === 'string' ? live.alasan_tutup : '');
      setHolidays(
        buildHolidayRows(
          Array.isArray(closedRes.data?.data) ? closedRes.data.data : []
        )
      );
    } catch (err: any) {
      setFormError(
        err.response?.data?.message || 'Gagal memuat data operasional studio.'
      );
    } finally {
      setLoadingHolidays(false);
    }
  }, []);

  useEffect(() => {
    loadOperational();
  }, [loadOperational]);

  const handleToggleQueue = async () => {
    const willOpen = isQueueClosed;
    setSubmitting(true);
    try {
      await api.post('/queues/operational', {
        tanggal: todayDateStr,
        buka: willOpen,
        ...(willOpen
          ? {}
          : {
              jenis: 'Manual',
              keterangan: 'Ditutup sementara dari halaman Jadwal & Libur',
            }),
      });
      await loadOperational();
      showToast(
        willOpen ? 'Penerimaan Antrean Dibuka' : 'Pengaturan Tutup Diaktifkan',
        willOpen
          ? 'Penerimaan antrean kembali normal untuk hari ini.'
          : 'Penerimaan antrean ditutup sementara untuk hari ini.'
      );
    } catch (err: any) {
      setFormError(
        err.response?.data?.message ||
          'Gagal mengubah status penerimaan antrean.'
      );
      scrollToFormError();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleBanner = () => {
    showToast(
      'Belum Tersedia',
      'Status banner belum disimpan ke database, jadi belum bisa diubah dari sini.'
    );
  };

  const scrollToFormError = () => {
    setTimeout(() => {
      const el =
        document.getElementById('error-alert-libur') ||
        document.getElementById('form-atur-libur');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  // Validasi form sebelum memunculkan popup konfirmasi
  const handleValidateAndOpenApplyModal = (e) => {
    e.preventDefault();
    setFormError(null);

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    // 1. Validasi keberadaan tanggal mulai & kelengkapan data
    if (!startDate || !startDate.trim()) {
      setFormError(
        'Tanggal mulai libur belum diisi. Harap isi tanggal mulai libur terlebih dahulu.'
      );
      scrollToFormError();
      return;
    }

    const trimmedKeterangan = keterangan.trim();
    if (!trimmedKeterangan) {
      setFormError(
        'Keterangan libur belum diisi. Harap jelaskan alasan libur pada kolom KETERANGAN.'
      );
      scrollToFormError();
      return;
    }

    if (trimmedKeterangan.length < 3) {
      setFormError('Keterangan libur minimal 3 karakter.');
      scrollToFormError();
      return;
    }

    if (trimmedKeterangan.length > 150) {
      setFormError('Keterangan libur maksimal 150 karakter.');
      scrollToFormError();
      return;
    }

    // 2. Validasi tahun masuk akal (misal diisi 0000, 0001, atau sebelum 2026)
    const startParts = startDate.split('-');
    const startYear = parseInt(startParts[0], 10);
    if (isNaN(startYear) || startYear < 2026) {
      setFormError(
        `Tahun tanggal mulai tidak valid (${startParts[0] || '0000'}). Harap masukkan tanggal dengan tahun yang valid (2026 ke atas).`
      );
      scrollToFormError();
      return;
    }

    if (startYear > 2035) {
      setFormError(
        `Tahun tanggal mulai (${startYear}) terlalu jauh. Harap pilih rentang tahun maksimal 2035.`
      );
      scrollToFormError();
      return;
    }

    // 3. Validasi minimal tanggal adalah hari ini
    if (startDate < todayStr) {
      setFormError(
        `Tanggal mulai libur tidak boleh di masa lalu. Tanggal minimal yang dapat dipilih adalah hari ini (${formatIndoDate(todayStr)}).`
      );
      scrollToFormError();
      return;
    }

    // 4. Validasi tanggal selesai bila diisi
    const effectiveEndDate = endDate && endDate.trim() ? endDate : startDate;
    if (endDate && endDate.trim()) {
      const endParts = endDate.split('-');
      const endYear = parseInt(endParts[0], 10);
      if (isNaN(endYear) || endYear < 2026) {
        setFormError(
          `Tahun tanggal selesai tidak masuk akal (${endParts[0]}). Harap periksa kembali tanggal selesai.`
        );
        scrollToFormError();
        return;
      }
      if (endYear > 2035) {
        setFormError(
          `Tahun tanggal selesai (${endYear}) terlalu jauh di masa depan.`
        );
        scrollToFormError();
        return;
      }
      if (endDate < todayStr) {
        setFormError(
          `Tanggal selesai tidak boleh di masa lalu. Minimal adalah hari ini (${formatIndoDate(todayStr)}).`
        );
        scrollToFormError();
        return;
      }
      if (endDate < startDate) {
        setFormError(
          `Tanggal selesai (${formatIndoDate(endDate)}) tidak boleh lebih awal dari tanggal mulai libur (${formatIndoDate(startDate)}).`
        );
        scrollToFormError();
        return;
      }
    }

    // 4. Cek apakah tanggal/rentang sudah tercatat sebagai hari libur khusus yang ada
    const existingConflict = holidays.find((h) => {
      const hStart = h.startDate || '9999-99-99';
      const hEnd = h.endDate || h.startDate || '9999-99-99';
      return startDate <= hEnd && effectiveEndDate >= hStart;
    });

    if (existingConflict) {
      setFormError(
        `Tanggal yang dipilih (${formatIndoDate(startDate)}${endDate && endDate !== startDate
          ? ` s/d ${formatIndoDate(endDate)}`
          : ''
        }) sudah tercatat dalam jadwal libur: "${existingConflict.reason}" (${existingConflict.dateRange}).`
      );
      scrollToFormError();
      return;
    }

    // 5. Cek apakah tanggal bertepatan dengan Libur Rutin mingguan studio (Minggu, Senin, Selasa)
    if (startDate === effectiveEndDate) {
      const offDayName = isRegularOffDay(startDate);
      if (offDayName) {
        setFormError(
          `Tanggal ${formatIndoDate(startDate)} bertepatan dengan hari ${offDayName} yang merupakan jadwal Libur Rutin mingguan. Tidak perlu menambahkan libur khusus.`
        );
        scrollToFormError();
        return;
      }
    }

    // Semua validasi lolos -> Munculkan pop-up konfirmasi
    const daysCount = calculateDaysCount(startDate, effectiveEndDate);
    const dateRangeStr =
      endDate && endDate !== startDate
        ? `${formatIndoDate(startDate)} s/d ${formatIndoDate(endDate)}`
        : formatIndoDate(startDate);

    setPendingHoliday({
      id: Date.now(),
      startDate,
      endDate: effectiveEndDate,
      dateRange: dateRangeStr,
      days: daysCount,
      reason: trimmedKeterangan,
      type: kategori,
      bannerActive: isBannerActive,
    });
    setShowApplyModal(true);
  };

  // Konfirmasi final dari pop up
  const handleConfirmApply = async () => {
    if (!pendingHoliday) return;
    setSubmitting(true);
    try {
      let affected = 0;
      for (const tanggal of enumerateDates(
        pendingHoliday.startDate,
        pendingHoliday.endDate
      )) {
        const res = await api.post('/queues/operational', {
          tanggal,
          buka: false,
          jenis: pendingHoliday.type,
          keterangan: pendingHoliday.reason,
        });
        affected += Number(res.data?.data?.jumlah_terdampak || 0);
      }
      await loadOperational();
      showToast(
        'Libur Studio Disimpan!',
        `Tanggal ${pendingHoliday.dateRange} berhasil ditetapkan sebagai libur studio (${pendingHoliday.reason}).${
          affected > 0 ? ` ${affected} booking terdampak.` : ''
        }`
      );
      setStartDate('');
      setEndDate('');
      setKeterangan('');
      setKategori('Manual');
      setPendingHoliday(null);
      setShowApplyModal(false);
      setFormError(null);
    } catch (err: any) {
      setFormError(
        err.response?.data?.message || 'Gagal menyimpan jadwal libur.'
      );
      setShowApplyModal(false);
      await loadOperational();
      scrollToFormError();
    } finally {
      setSubmitting(false);
    }
  };

  // Permintaan hapus dari tabel -> Munculkan pop up konfirmasi
  const handleRequestDelete = (item) => {
    setHolidayToDelete(item);
    setShowDeleteModal(true);
  };

  // Konfirmasi final hapus dari pop up
  const handleConfirmDelete = async () => {
    if (!holidayToDelete) return;
    setSubmitting(true);
    try {
      for (const tanggal of enumerateDates(
        holidayToDelete.startDate,
        holidayToDelete.endDate
      )) {
        await api.post('/queues/operational', { tanggal, buka: true });
      }
      await loadOperational();
      showToast(
        'Jadwal Dihapus',
        `Jadwal libur ${holidayToDelete.dateRange} telah dibatalkan dari kalender.`
      );
      setHolidayToDelete(null);
      setShowDeleteModal(false);
    } catch (err: any) {
      setFormError(
        err.response?.data?.message || 'Gagal membatalkan jadwal libur.'
      );
      setShowDeleteModal(false);
      await loadOperational();
      scrollToFormError();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full bg-transparent flex-grow pb-12">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-[#1c2432] border border-[#a7c9f8]/40 shadow-2xl text-white animate-fadeSlide">
          <span className="material-symbols-outlined text-[#a7c9f8] text-[22px]">
            event_busy
          </span>
          <div>
            <p className="font-headline font-bold text-xs uppercase tracking-wider text-[#a7c9f8]">
              {toast.title}
            </p>
            <p className="text-xs text-slate-200">{toast.msg}</p>
          </div>
        </div>
      )}

      <div className="p-6 lg:p-8 space-y-8 max-w-[1440px] mx-auto w-full">
        {/* Top Breadcrumb & Executive Head (on light metallic background) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-black/10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-slate-700 text-xs font-headline uppercase tracking-widest font-bold">
              <span>Pengaturan Operasional</span>
            </div>
            <h1 className="mt-1 text-3xl sm:text-4xl font-black uppercase tracking-tight text-neutral-900 font-headline">
              MANAJEMEN KALENDER
            </h1>
            <p className="mt-1 text-xs sm:text-sm font-medium text-slate-700 max-w-2xl leading-relaxed">
              Konfigurasi status antrean live, jam kerja operasional rutin, dan
              penetapan jadwal libur khusus studio.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('form-atur-libur');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="px-4 py-2.5 bg-white text-neutral-900 hover:bg-slate-200 rounded-xl font-headline font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all duration-200 shadow-md cursor-pointer self-start md:self-auto hover:scale-[1.03] active:scale-95 hover:shadow-[0_0_25px_rgba(255,255,255,0.45)]"
          >
            <span className="material-symbols-outlined text-[18px]">
              add_circle
            </span>
            <span>Atur Libur Khusus</span>
          </button>
        </div>

        {/* Main Grid: Kontrol Operasional & Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Column: Kontrol Operasional Studio (5 Cols) */}
          <div className="lg:col-span-5 flex">
            {/* Operational Status Toggle Card */}
            <div className="relative rounded-2xl p-6 shadow-2xl overflow-hidden metallic-glass bg-[#1c2432]/95 border border-white/20 transition-all duration-300 hover:border-[#a7c9f8]/40 hover:shadow-[0_20px_45px_rgba(0,0,0,0.4),0_0_24px_rgba(167,201,248,0.15)] group space-y-5 h-full flex flex-col justify-between w-full">
              <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
              <div className="pb-3 border-b border-white/10">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-headline uppercase tracking-widest text-[#9cb4cc] font-bold">
                    GERBANG ANTREAN
                  </span>
                  <h2 className="text-base font-headline font-black text-white uppercase">
                    Status Penerimaan Saat Ini
                  </h2>
                </div>
              </div>

              {/* Master Switch Control */}
              <div className="group/switch relative overflow-hidden bg-[#131922] rounded-xl p-4 border border-white/10 space-y-3 shadow-inner transition-all duration-300 ease-out hover:scale-[1.015] hover:-translate-y-0.5 hover:border-[#a7c9f8]/40 hover:bg-[#18212d] hover:shadow-[0_12px_28px_rgba(0,0,0,0.4),0_0_18px_rgba(167,201,248,0.18)]">
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none group-hover/switch:via-[#a7c9f8]/40 transition-all" />
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-sm font-headline font-bold text-white">
                      Tutup Penerimaan Antrean
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isQueueClosed
                        ? statusReason || 'Studio penuh atau sedang istirahat operasional'
                        : 'Sistem menerima tiket walk-in & booking online'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleQueue}
                    disabled={submitting}
                    className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full transition-all duration-200 ease-in-out focus:outline-none hover:scale-105 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${isQueueClosed ? 'bg-rose-900/90 border border-rose-500/50 shadow-[0_0_12px_rgba(244,63,94,0.4)]' : 'bg-slate-700'
                      }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 rounded-full shadow-md ring-0 transition duration-200 ease-in-out mt-1 ml-1 ${isQueueClosed
                        ? 'translate-x-7 bg-rose-200'
                        : 'translate-x-0 bg-slate-400'
                        }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[11px] text-slate-400 font-headline uppercase tracking-wider">
                  <span>Status :</span>
                  <span
                    className={`font-headline font-black ${isQueueClosed ? 'text-rose-300' : 'text-emerald-400'
                      }`}
                  >
                    {isQueueClosed
                      ? (statusReason || 'Ditangguhkan Sementara').toUpperCase()
                      : 'AKTIF'}
                  </span>
                </div>
              </div>

              {/* Jam Operasional Rutin */}
              <div className="space-y-3 mt-auto">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-headline font-bold uppercase tracking-wider text-white">
                    Jam Operasional Rutin
                  </span>
                  <span className="text-[10px] font-headline uppercase px-2.5 py-0.5 rounded-full bg-white/5 text-slate-300 border border-white/10 font-bold">
                    Pola Tetap
                  </span>
                </div>

                <div className="bg-[#131922] rounded-xl border border-white/10 divide-y divide-white/5 overflow-hidden text-xs shadow-inner">
                  <div className="p-3.5 flex items-center justify-between bg-white/5 hover:bg-white/10 transition-all duration-200 hover:scale-[1.01] hover:shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                      <span className="font-headline font-bold text-white uppercase tracking-wide">
                        Rabu — Sabtu
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-headline font-bold text-[#a7c9f8] tabular-nums">
                        {jamBuka.replace(':', '.')} – {jamTutup.replace(':', '.')} WIB
                      </span>
                      <span className="text-[10px] font-headline px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 uppercase font-black">
                        Buka
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 flex items-center justify-between hover:bg-white/5 transition-all duration-200 hover:scale-[1.01] hover:shadow-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                      <span className="font-headline font-bold text-slate-300 uppercase tracking-wide">
                        Minggu
                      </span>
                    </div>
                    <span className="font-headline font-medium text-slate-400 uppercase tracking-wider">
                      Libur Rutin
                    </span>
                  </div>

                  <div className="p-3.5 flex items-center justify-between hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                      <span className="font-headline font-bold text-slate-300 uppercase tracking-wide">
                        Senin
                      </span>
                    </div>
                    <span className="font-headline font-medium text-slate-400 uppercase tracking-wider">
                      Libur Rutin
                    </span>
                  </div>

                  <div className="p-3.5 flex items-center justify-between hover:bg-white/5 transition-colors">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                      <span className="font-headline font-bold text-slate-300 uppercase tracking-wide">
                        Selasa
                      </span>
                    </div>
                    <span className="font-headline font-medium text-slate-400 uppercase tracking-wider">
                      Libur Rutin
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Form Atur Libur Khusus & Riwayat (7 Cols) */}
          <div className="lg:col-span-7 flex flex-col space-y-6">
            {/* Error Alert Box TEPAT DI ATAS KOTAKAN INTERVENSI JADWAL */}
            {formError && (
              <div
                id="error-alert-libur"
                className="relative rounded-2xl p-5 bg-[#2d1216]/95 border-2 border-rose-500/70 shadow-[0_10px_35px_rgba(244,63,94,0.35)] text-white flex items-start gap-4 animate-fadeSlide"
              >
                <div className="w-8 h-8 rounded-full bg-rose-500 flex items-center justify-center text-white font-black text-base shrink-0 mt-0.5 shadow-md">
                  !
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-headline font-black uppercase tracking-wider bg-rose-500/30 text-rose-300 border border-rose-500/40">
                      PERINGATAN
                    </span>
                    <h4 className="font-headline font-bold text-sm text-white uppercase tracking-wide">
                      Jadwal Tanggal Tidak Masuk Akal
                    </h4>
                  </div>
                  <p className="text-xs text-rose-100 mt-1.5 font-medium leading-relaxed">
                    {formError}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormError(null)}
                  className="text-rose-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                  title="Tutup Pesan Error"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    close
                  </span>
                </button>
              </div>
            )}

            {/* Form Atur Libur Khusus */}
            <div
              id="form-atur-libur"
              className={`relative rounded-2xl p-6 shadow-2xl overflow-hidden metallic-glass bg-[#1c2432]/95 border transition-all duration-300 group space-y-5 flex-1 flex flex-col ${formError
                ? 'border-rose-500/50 shadow-[0_0_25px_rgba(244,63,94,0.15)]'
                : 'border-white/20 hover:border-[#a7c9f8]/40 hover:shadow-[0_20px_45px_rgba(0,0,0,0.4),0_0_24px_rgba(167,201,248,0.15)]'
                }`}
            >
              <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
              <div className="pb-3 border-b border-white/10">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-headline uppercase tracking-widest text-[#9cb4cc] font-bold">
                    INTERVENSI JADWAL
                  </span>
                  <h2 className="text-base font-headline font-black text-white uppercase">
                    Atur Libur Khusus
                  </h2>
                </div>
              </div>

              <form
                onSubmit={handleValidateAndOpenApplyModal}
                noValidate
                className="space-y-4 text-xs flex-1 flex flex-col justify-between"
              >
                {/* Pesan Error dengan ! merah tepat di atas kotakan input */}
                {formError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-300 text-xs font-medium animate-fadeSlide">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white font-black text-[10px] shrink-0">
                      !
                    </span>
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-headline uppercase tracking-wider text-slate-300 font-bold mb-1">
                      Tanggal Mulai Libur
                    </label>
                    <input
                      type="date"
                      min={todayDateStr}
                      max="2035-12-31"
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      className={`w-full bg-[#131922] text-white px-3.5 py-2.5 rounded-xl border transition-all ${formError
                        ? 'border-rose-500/80 focus:border-rose-400 focus:ring-2 focus:ring-rose-500/30'
                        : 'border-white/10 focus:outline-none focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30 focus:shadow-[0_0_15px_rgba(167,201,248,0.2)]'
                        }`}
                    />
                  </div>
                  <div>
                    <label className="block font-headline uppercase tracking-wider text-slate-300 font-bold mb-1">
                      Tanggal Selesai (Opsional)
                    </label>
                    <input
                      type="date"
                      min={startDate || todayDateStr}
                      max="2035-12-31"
                      value={endDate}
                      onChange={(e) => {
                        setEndDate(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      className={`w-full bg-[#131922] text-white px-3.5 py-2.5 rounded-xl border transition-all ${formError
                        ? 'border-rose-500/80 focus:border-rose-400 focus:ring-2 focus:ring-rose-500/30'
                        : 'border-white/10 focus:outline-none focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30 focus:shadow-[0_0_15px_rgba(167,201,248,0.2)]'
                        }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-headline uppercase tracking-wider text-slate-300 font-bold mb-1">
                    KATEGORI
                  </label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value as KategoriTutup)}
                    className="w-full bg-[#131922] text-white px-3.5 py-2.5 rounded-xl border border-white/10 focus:outline-none focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30 focus:shadow-[0_0_15px_rgba(167,201,248,0.2)] transition-all cursor-pointer"
                  >
                    {KATEGORI_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-headline uppercase tracking-wider text-slate-300 font-bold mb-1">
                    KETERANGAN
                  </label>
                  <input
                    type="text"
                    value={keterangan}
                    onChange={(e) => {
                      setKeterangan(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    maxLength={150}
                    placeholder="Contoh: Renovasi studio & maintenance"
                    className={`w-full bg-[#131922] text-white px-3.5 py-2.5 rounded-xl border transition-all placeholder:text-slate-500 ${formError
                      ? 'border-rose-500/80 focus:border-rose-400 focus:ring-2 focus:ring-rose-500/30'
                      : 'border-white/10 focus:outline-none focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30 focus:shadow-[0_0_15px_rgba(167,201,248,0.2)]'
                      }`}
                  />
                  <p className="mt-1 text-[10px] text-slate-400">
                    {keterangan.trim().length}/150 karakter — tampil di tabel riwayat.
                  </p>
                </div>

                {/* Banner Darurat Switch */}
                <div className="p-4 rounded-xl bg-[#131922] border border-white/10 flex items-center justify-between shadow-inner">
                  <div className="flex flex-col">
                    <span className="font-headline font-bold text-white text-xs">
                      Tampilkan Banner di Layar Pelanggan
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleBanner}
                    disabled
                    title="Status banner belum tersimpan di database"
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-not-allowed rounded-full opacity-60 transition-all duration-200 ease-in-out focus:outline-none ${isBannerActive ? 'bg-[#274b73]' : 'bg-slate-700'
                      }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 rounded-full shadow ring-0 transition duration-200 ease-in-out mt-1 ml-1 ${isBannerActive
                        ? 'translate-x-5 bg-[#a7c9f8]'
                        : 'translate-x-0 bg-slate-400'
                        }`}
                    />
                  </button>
                </div>

                {/* Submit buttons */}
                <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-3 mt-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                      setKategori('Manual');
                      setKeterangan('');
                      setFormError(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-headline font-bold uppercase text-[11px] cursor-pointer hover:scale-105 active:scale-95 transition-all"
                  >
                    Reset Draft
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-200 text-neutral-900 font-headline font-black uppercase text-xs shadow-md transition-all duration-200 cursor-pointer hover:scale-[1.03] active:scale-95 hover:shadow-[0_0_25px_rgba(255,255,255,0.45)] disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      check_circle
                    </span>
                    <span>Terapkan Libur</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Riwayat & Rencana Libur Khusus Table (full width) */}
        <div>
            <div className="relative rounded-2xl p-6 shadow-2xl overflow-hidden metallic-glass bg-[#1c2432]/95 border border-white/20 transition-all duration-300 hover:border-[#a7c9f8]/40 hover:shadow-[0_20px_45px_rgba(0,0,0,0.4),0_0_24px_rgba(167,201,248,0.15)] group">
              <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-headline text-sm font-black uppercase tracking-wider text-white">
                  RIWAYAT &amp; RENCANA LIBUR KHUSUS ({holidays.length})
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] font-headline font-bold uppercase tracking-wider text-[#9cb4cc]">
                      <th className="py-3 px-4 whitespace-nowrap">Tanggal / Periode</th>
                      <th className="py-3 px-4 min-w-[140px]">Keterangan</th>
                      <th className="py-3 px-4 whitespace-nowrap">Kategori</th>
                      <th className="py-3 px-4 whitespace-nowrap">Status Banner</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {loadingHolidays ? (
                      <tr>
                        <td colSpan={5} className="py-8 px-4 text-center text-slate-400">
                          Memuat data libur...
                        </td>
                      </tr>
                    ) : holidays.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 px-4 text-center text-slate-400">
                          Belum ada jadwal libur khusus.
                        </td>
                      </tr>
                    ) : (
                      holidays.map((h) => (
                      <tr
                        key={h.id}
                        className="hover:bg-white/10 hover:shadow-inner hover:scale-[1.005] transition-all duration-150 group/row"
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-headline font-bold text-white group-hover/row:text-[#a7c9f8] transition-colors">
                            {h.dateRange}
                          </div>
                          <div className="text-[10px] text-slate-400 font-medium">
                            {h.days}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 font-medium">
                          {h.reason}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-[#131922] border border-white/10 text-slate-300 text-[10px] font-headline uppercase font-bold whitespace-nowrap shadow-sm">
                            {labelKategori(h.type)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-center px-3 py-0.5 rounded-full text-[10px] font-headline font-bold uppercase whitespace-nowrap shadow-sm ${h.bannerActive
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-white/5 text-slate-400 border border-white/10'
                              }`}
                          >
                            {h.bannerActive ? 'Aktif' : 'Non-aktif'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleRequestDelete(h)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-all duration-200 cursor-pointer border border-white/5 hover:border-rose-500/30 hover:scale-110 active:scale-90"
                            title="Hapus jadwal libur"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              delete
                            </span>
                          </button>
                        </td>
                      </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
        </div>
      </div>

      {/* Pop-up Modal Konfirmasi Terapkan Libur */}
      {showApplyModal && pendingHoliday && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeSlide">
          <div className="w-full max-w-lg rounded-2xl bg-[#1c2432] border border-white/20 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#131922] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#232d3b] border border-white/15 flex items-center justify-center text-[#a7c9f8] shadow-sm">
                  <span className="material-symbols-outlined text-[20px]">
                    calendar_month
                  </span>
                </div>
                <div>
                  <h3 className="font-headline text-sm font-black text-white uppercase tracking-wide">
                    Konfirmasi Penerapan Libur
                  </h3>
                  <span className="text-[11px] text-slate-400 font-headline font-bold uppercase">
                    Verifikasi Jadwal Operasional
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowApplyModal(false)}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-300 leading-relaxed font-medium">
                Apakah Anda yakin ingin menetapkan jadwal libur ini ke sistem
                studio? Pelanggan tidak dapat booking pada periode tersebut.
              </p>

              <div className="p-4 rounded-xl bg-[#131922] border border-white/10 space-y-2.5 shadow-inner">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 uppercase font-headline font-bold">
                    Periode Libur:
                  </span>
                  <span className="font-headline text-[#a7c9f8] font-black text-sm">
                    {pendingHoliday.dateRange} ({pendingHoliday.days})
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 uppercase font-headline font-bold">
                    Kategori:
                  </span>
                  <span className="font-headline text-white font-bold">
                    {labelKategori(pendingHoliday.type)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 uppercase font-headline font-bold">
                    Keterangan:
                  </span>
                  <span className="font-headline text-white font-bold text-right max-w-[60%]">
                    {pendingHoliday.reason}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 uppercase font-headline font-bold">
                    Banner Pengumuman:
                  </span>
                  <span
                    className={`inline-flex items-center justify-center whitespace-nowrap font-headline font-bold uppercase text-[10px] px-2.5 py-0.5 rounded-full ${pendingHoliday.bannerActive
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : 'bg-white/5 text-slate-400 border border-white/10'
                      }`}
                  >
                    {pendingHoliday.bannerActive
                      ? 'Aktif di Layar Customer'
                      : 'Non-aktif'}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-amber-200 text-[11px]">
                <span className="material-symbols-outlined text-[18px] text-amber-400 shrink-0">
                  info
                </span>
                <span>
                  Portal antrean online otomatis menyesuaikan
                  jadwal operasional ini.
                </span>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#131922] border-t border-white/10 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowApplyModal(false)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-headline font-bold uppercase text-[11px] cursor-pointer hover:scale-105 active:scale-95 transition-all"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmApply}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-200 text-neutral-900 font-headline font-black uppercase text-xs shadow-md transition-all cursor-pointer hover:scale-[1.03] active:scale-95 hover:shadow-[0_0_20px_rgba(255,255,255,0.4)] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[16px]">
                  check_circle
                </span>
                <span>{submitting ? 'Menyimpan...' : 'Ya, Terapkan Libur'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pop-up Modal Konfirmasi Hapus Libur */}
      {showDeleteModal && holidayToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeSlide">
          <div className="w-full max-w-lg rounded-2xl bg-[#1c2432] border border-white/20 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#131922] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 shadow-sm">
                  <span className="material-symbols-outlined text-[20px]">
                    delete_forever
                  </span>
                </div>
                <div>
                  <h3 className="font-headline text-sm font-black text-white uppercase tracking-wide">
                    Hapus Jadwal Libur
                  </h3>
                  <span className="text-[11px] text-slate-400 font-headline font-bold uppercase">
                    Konfirmasi Pembatalan Libur
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-300 leading-relaxed font-medium">
                Apakah Anda yakin ingin menghapus jadwal libur ini dari kalender
                operasional studio?
              </p>

              <div className="p-4 rounded-xl bg-[#131922] border border-white/10 space-y-2 shadow-inner">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 uppercase font-headline font-bold">
                    Periode:
                  </span>
                  <span className="font-headline text-rose-300 font-black text-sm">
                    {holidayToDelete.dateRange} ({holidayToDelete.days})
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 uppercase font-headline font-bold">
                    Alasan:
                  </span>
                  <span className="font-headline text-white font-bold">
                    {holidayToDelete.reason}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-rose-200 text-[11px]">
                <span className="material-symbols-outlined text-[18px] text-rose-400 shrink-0">
                  warning
                </span>
                <span>
                  Jadwal operasional normal akan dipulihkan. Booking
                  untuk tanggal ini akan kembali dibuka bagi pelanggan.
                </span>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#131922] border-t border-white/10 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-headline font-bold uppercase text-[11px] cursor-pointer hover:scale-105 active:scale-95 transition-all"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={submitting}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-headline font-black uppercase text-xs shadow-md transition-all cursor-pointer hover:scale-[1.03] active:scale-95 hover:shadow-[0_0_20px_rgba(244,63,94,0.4)] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[16px]">
                  delete
                </span>
                <span>{submitting ? 'Menghapus...' : 'Ya, Hapus Jadwal'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
