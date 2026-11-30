import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';

function getTodayWIB() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function AdminRekapOmsetView() {
  const [tanggal, setTanggal] = useState(getTodayWIB());
  const [queues, setQueues] = useState<any[]>([]);
  const [priceMap, setPriceMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const fetchRekap = useCallback(async () => {
    setLoading(true);
    try {
      const [liveRes, treatRes] = await Promise.all([
        api.get('/queues/live', { params: { tanggal } }),
        api.get('/treatments', { params: { is_active: 'all' } }),
      ]);
      const tMap: Record<string, number> = {};
      (Array.isArray(treatRes.data?.data) ? treatRes.data.data : []).forEach((t: any) => {
        tMap[String(t.nama_treatment || '').toLowerCase()] = Number(t.harga || 0);
      });
      setPriceMap(tMap);
      setQueues(Array.isArray(liveRes.data?.data) ? liveRes.data.data : []);
    } catch {
      setQueues([]);
    } finally {
      setLoading(false);
    }
  }, [tanggal]);

  useEffect(() => {
    fetchRekap();
  }, [fetchRekap]);

  const completed = queues.filter((q) => String(q.status).toLowerCase() === 'selesai');
  const totalOmset = completed.reduce((sum, q) => {
    const harga = priceMap[String(q.treatment || '').toLowerCase()] || 0;
    return sum + harga;
  }, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            LAPORAN HARIAN
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            REKAP &amp; OMSET
          </h1>
        </div>
        <input
          type="date"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
          className="h-10 px-3 rounded-xl bg-[#1c2432] border border-white/15 text-white text-xs font-bold"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Omset (Selesai)</span>
          <div className="font-headline font-black text-2xl mt-1 text-emerald-300">
            Rp {totalOmset.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Layanan Selesai</span>
          <div className="font-headline font-black text-2xl mt-1">{completed.length}</div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Antrean Tanggal Ini</span>
          <div className="font-headline font-black text-2xl mt-1">{queues.length}</div>
        </div>
      </div>

      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat rekap dari database...</div>
        ) : completed.length === 0 ? (
          <div className="p-10 text-center text-slate-400 text-xs">
            Belum ada layanan berstatus Selesai pada tanggal {tanggal}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3">Nomor</th>
                  <th className="px-5 py-3">Pelanggan</th>
                  <th className="px-5 py-3">Layanan</th>
                  <th className="px-5 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {completed.map((q) => {
                  const harga = priceMap[String(q.treatment || '').toLowerCase()] || 0;
                  return (
                    <tr key={q.id || q.nomor}>
                      <td className="px-5 py-3.5 font-bold text-white">{q.nomor}</td>
                      <td className="px-5 py-3.5">{q.nama}</td>
                      <td className="px-5 py-3.5">{q.treatment}</td>
                      <td className="px-5 py-3.5 text-right font-bold text-emerald-300">
                        Rp {harga.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
