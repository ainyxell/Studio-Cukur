import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';

interface ClosedDateItem {
  tanggal: string;
  hari: string;
  jenis: string;
  keterangan: string;
}

export default function AdminJadwalLiburView() {
  const [closedDates, setClosedDates] = useState<ClosedDateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [affectedBookings, setAffectedBookings] = useState<any[]>([]);

  const [tanggal, setTanggal] = useState('');
  const [jenis, setJenis] = useState<'Libur Nasional' | 'Cuti Bersama' | 'Manual'>('Manual');
  const [keterangan, setKeterangan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchClosedDates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/queues/operational');
      setClosedDates(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat daftar tanggal tutup.');
      setClosedDates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClosedDates();
  }, [fetchClosedDates]);

  const handleCloseDate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setAffectedBookings([]);

    if (!tanggal) {
      setError('Pilih tanggal terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/queues/operational', {
        tanggal,
        buka: false,
        jenis,
        keterangan: keterangan.trim() || 'Tutup operasional',
      });
      setSubmitting(false);
      setSuccessMsg(res.data?.message || 'Tanggal berhasil ditutup.');
      if (Array.isArray(res.data?.data?.terdampak) && res.data.data.terdampak.length > 0) {
        setAffectedBookings(res.data.data.terdampak);
      }
      setTanggal('');
      setKeterangan('');
      await fetchClosedDates();
    } catch (err: any) {
      setSubmitting(false);
      setError(err.response?.data?.message || 'Gagal menutup tanggal.');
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
      await fetchClosedDates();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal membuka tanggal.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
          PENGATURAN OPERASIONAL
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
          JADWAL &amp; TANGGAL LIBUR
        </h1>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/90 border border-rose-500/40 text-rose-200 text-xs">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 text-xs space-y-2">
          <p className="font-bold">{successMsg}</p>
          {affectedBookings.length > 0 && (
            <div className="pt-1 border-t border-emerald-500/30">
              <p className="font-bold text-amber-300">Booking terdampak ({affectedBookings.length}):</p>
              <ul className="list-disc pl-4 space-y-0.5">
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

      {/* Form Tutup Tanggal */}
      <form onSubmit={handleCloseDate} className="metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 text-white space-y-4">
        <h2 className="font-headline font-bold text-sm uppercase tracking-wider">Tutup Tanggal Operasional</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold uppercase text-slate-300 mb-1">Tanggal</label>
            <input
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="block font-bold uppercase text-slate-300 mb-1">Jenis</label>
            <select
              value={jenis}
              onChange={(e) => setJenis(e.target.value as any)}
              className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
            >
              <option value="Manual">Manual</option>
              <option value="Libur Nasional">Libur Nasional</option>
              <option value="Cuti Bersama">Cuti Bersama</option>
            </select>
          </div>
          <div>
            <label className="block font-bold uppercase text-slate-300 mb-1">Keterangan</label>
            <input
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Hari Raya / Acara Keluarga"
              className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl bg-white text-neutral-900 font-headline font-black text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'MEMPROSES...' : 'TUTUP TANGGAL'}
        </button>
      </form>

      {/* Daftar Tanggal Tutup */}
      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-headline font-bold text-sm text-white uppercase tracking-wider">
            Daftar Tanggal yang Ditutup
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
              <div key={d.tanggal} className="px-5 py-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-white">
                    {d.hari}, {d.tanggal}
                    <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-200 border border-rose-500/30">
                      {d.jenis}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{d.keterangan}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleReopenDate(d.tanggal)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold uppercase cursor-pointer"
                >
                  Buka Kembali
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
