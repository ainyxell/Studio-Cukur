import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';

function getTodayWIB() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function AdminLiveAntreanView() {
  const [queues, setQueues] = useState<any[]>([]);
  const [unfinished, setUnfinished] = useState<any[]>([]);
  const [treatments, setTreatments] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [meta, setMeta] = useState<{ tanggal?: string; hari?: string; buka?: boolean; alasan_tutup?: string | null }>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  // Modal Walk-in Manual
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    tanggal: getTodayWIB(),
    blok: '',
    treatment_id: '',
    nama: '',
    no_whatsapp: '',
  });
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [manualError, setManualError] = useState('');

  const fetchAll = useCallback(async () => {
    try {
      const [liveRes, unfinishedRes, treatRes] = await Promise.all([
        api.get('/queues/live'),
        api.get('/queues/unfinished').catch(() => ({ data: { data: [] } })),
        api.get('/treatments').catch(() => ({ data: { data: [] } })),
      ]);

      setMeta({
        tanggal: liveRes.data?.tanggal,
        hari: liveRes.data?.hari,
        buka: liveRes.data?.buka,
        alasan_tutup: liveRes.data?.alasan_tutup,
      });
      setQueues(Array.isArray(liveRes.data?.data) ? liveRes.data.data : []);
      setUnfinished(Array.isArray(unfinishedRes.data?.data) ? unfinishedRes.data.data : []);
      const treatList = Array.isArray(treatRes.data?.data) ? treatRes.data.data : [];
      setTreatments(treatList);
      if (treatList.length > 0 && !manualForm.treatment_id) {
        setManualForm((f) => ({ ...f, treatment_id: treatList[0].treatment_id }));
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat antrean dari database.');
    } finally {
      setLoading(false);
    }
  }, [manualForm.treatment_id]);

  useEffect(() => {
    fetchAll();
    const timer = setInterval(fetchAll, 10000);
    return () => clearInterval(timer);
  }, [fetchAll]);

  // Load slots saat modal manual dibuka atau tanggal berubah
  useEffect(() => {
    if (!showManualModal) return;
    api.get('/queues/slots', { params: { tanggal: manualForm.tanggal } })
      .then((res) => {
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        setSlots(list);
        const firstAvail = list.find((s: any) => s.status === 'tersedia');
        setManualForm((f) => ({ ...f, blok: firstAvail ? String(firstAvail.blok) : '' }));
      })
      .catch(() => setSlots([]));
  }, [showManualModal, manualForm.tanggal]);

  const handleAction = async (id: string, aksi: 'panggil' | 'konfirmasi' | 'selesai' | 'skip' | 'batal') => {
    setError('');
    setBusyId(id);
    try {
      await api.patch(`/queues/${id}/status`, { aksi });
      await fetchAll();
    } catch (err: any) {
      setError(err.response?.data?.message || `Gagal menjalankan aksi ${aksi}.`);
    } finally {
      setBusyId('');
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError('');
    if (!manualForm.nama.trim() || !manualForm.treatment_id || !manualForm.blok) {
      setManualError('Lengkapi nama pelanggan, layanan, dan blok waktu.');
      return;
    }
    setManualSubmitting(true);
    try {
      await api.post('/queues/manual', {
        tanggal: manualForm.tanggal,
        blok: Number(manualForm.blok),
        treatment_id: manualForm.treatment_id,
        nama: manualForm.nama.trim(),
        ...(manualForm.no_whatsapp.trim() ? { no_whatsapp: manualForm.no_whatsapp.trim() } : {}),
      });
      setManualSubmitting(false);
      setShowManualModal(false);
      setManualForm((f) => ({ ...f, nama: '', no_whatsapp: '' }));
      await fetchAll();
    } catch (err: any) {
      setManualSubmitting(false);
      setManualError(err.response?.data?.message || 'Gagal menambah antrean manual.');
    }
  };

  const activeServing = queues.find((q) => String(q.status).toLowerCase() === 'dilayani');
  const waitingCount = queues.filter((q) => String(q.status).toLowerCase() === 'menunggu').length;
  const doneCount = queues.filter((q) => String(q.status).toLowerCase() === 'selesai').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            KONTROL ANTREAN HARIAN
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            LIVE ANTREAN {meta.tanggal ? `(${meta.hari}, ${meta.tanggal})` : ''}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchAll}
            className="px-3.5 py-2.5 rounded-xl bg-[#1c2432] border border-white/15 text-white text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-[#253042]"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowManualModal(true)}
            className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-neutral-800 flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            <span>Walk-In / Manual</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/90 border border-rose-500/40 text-rose-200 text-xs">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Sedang Dilayani</span>
          <div className="font-headline font-black text-2xl mt-1">
            {activeServing ? `${activeServing.nomor} — ${activeServing.nama}` : 'Tidak Ada'}
          </div>
          <span className="text-xs text-slate-400">{activeServing?.treatment || '-'}</span>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Menunggu</span>
          <div className="font-headline font-black text-3xl mt-1">{waitingCount}</div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Selesai Hari Ini</span>
          <div className="font-headline font-black text-3xl mt-1 text-emerald-300">{doneCount}</div>
        </div>
      </div>

      {/* Antrean Hari Ini */}
      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="font-headline font-bold text-sm text-white uppercase tracking-wider">
            Daftar Antrean Hari Ini
          </h2>
          <span className="text-xs text-slate-400">{queues.length} data</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat antrean dari database...</div>
        ) : queues.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-1">
            <p className="text-sm font-bold text-white uppercase">Belum Ada Antrean Hari Ini</p>
            <p className="text-xs">Database antrean hari ini masih kosong.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-4 py-3">Nomor</th>
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Layanan</th>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {queues.map((q) => {
                  const st = String(q.status || '').toLowerCase();
                  const isBusy = busyId === q.id;
                  return (
                    <tr key={q.id || q.nomor} className="hover:bg-white/5">
                      <td className="px-4 py-3.5 font-headline font-black text-white">{q.nomor}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-white">{q.nama}</div>
                        {q.no_whatsapp && <div className="text-[11px] text-slate-400">{q.no_whatsapp}</div>}
                      </td>
                      <td className="px-4 py-3.5">{q.treatment}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {q.jam_mulai} - {q.jam_selesai}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-white/10 text-white">
                          {q.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                        {st === 'menunggu' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(q.id, 'panggil')}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Panggil
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(q.id, 'skip')}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Skip
                            </button>
                          </>
                        )}
                        {st === 'dipanggil' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(q.id, 'konfirmasi')}
                              className="px-2.5 py-1.5 rounded-lg bg-white text-neutral-900 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Layani
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAction(q.id, 'skip')}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Skip
                            </button>
                          </>
                        )}
                        {st === 'dilayani' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAction(q.id, 'selesai')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            Selesai
                          </button>
                        )}
                        {['menunggu', 'dipanggil', 'dilayani'].includes(st) && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAction(q.id, 'batal')}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            Batal
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Antrean Tanggal Lalu yang Belum Selesai */}
      {unfinished.length > 0 && (
        <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-amber-500/30 shadow-xl">
          <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
            <h3 className="font-headline font-bold text-xs text-amber-300 uppercase tracking-wider">
              Antrean Tanggal Lalu yang Belum Diselesaikan ({unfinished.length})
            </h3>
          </div>
          <div className="divide-y divide-white/5">
            {unfinished.map((u) => (
              <div key={u.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs text-slate-200">
                <div>
                  <span className="font-bold text-white mr-2">{u.nomor}</span>
                  <span>{u.nama} — {u.treatment} ({u.tanggal}) [{u.status}]</span>
                </div>
                <div className="space-x-2 shrink-0">
                  {String(u.status).toLowerCase() === 'dilayani' && (
                    <button
                      type="button"
                      onClick={() => handleAction(u.id, 'selesai')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-bold cursor-pointer"
                    >
                      Selesai
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleAction(u.id, 'batal')}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-200 font-bold cursor-pointer"
                  >
                    Batalkan
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Tambah Walk-in / Manual */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-black text-base uppercase">Tambah Antrean Manual</h3>
              <button type="button" onClick={() => setShowManualModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {manualError && (
              <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs">
                {manualError}
              </div>
            )}

            <form onSubmit={handleManualSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Nama Pelanggan</label>
                <input
                  type="text"
                  value={manualForm.nama}
                  onChange={(e) => setManualForm({ ...manualForm, nama: e.target.value })}
                  placeholder="Contoh: Pak Hendra"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">No. WhatsApp (Opsional)</label>
                <input
                  type="tel"
                  value={manualForm.no_whatsapp}
                  onChange={(e) => setManualForm({ ...manualForm, no_whatsapp: e.target.value })}
                  placeholder="08xxxxxxxxxx"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Layanan</label>
                <select
                  value={manualForm.treatment_id}
                  onChange={(e) => setManualForm({ ...manualForm, treatment_id: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                >
                  {treatments.map((t) => (
                    <option key={t.treatment_id} value={t.treatment_id}>
                      {t.nama_treatment} ({t.durasi} mnt - Rp {Number(t.harga).toLocaleString('id-ID')})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={manualForm.tanggal}
                    onChange={(e) => setManualForm({ ...manualForm, tanggal: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Blok Waktu</label>
                  <select
                    value={manualForm.blok}
                    onChange={(e) => setManualForm({ ...manualForm, blok: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  >
                    <option value="">-- Pilih Blok --</option>
                    {slots
                      .filter((s) => s.status === 'tersedia')
                      .map((s) => (
                        <option key={s.blok} value={s.blok}>
                          Blok {s.blok} ({s.jam_mulai} - {s.jam_selesai})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={manualSubmitting}
                className="w-full h-11 rounded-xl bg-white text-neutral-900 font-headline font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {manualSubmitting ? 'MENYIMPAN...' : 'SIMPAN ANTREAN'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
