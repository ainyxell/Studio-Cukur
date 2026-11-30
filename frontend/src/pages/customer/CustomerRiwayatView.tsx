import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface TransactionItem {
  jenis: string;
  id: string;
  waktu: string;
  status: string;
  nominal: number;
  nomor: string;
  treatment: string;
  jam_mulai: string;
  jam_selesai: string;
}

const ITEMS_PER_PAGE = 5;

export default function CustomerRiwayatView({
  onOpenTicket,
}: {
  onOpenTicket?: (ticket: any) => void;
}) {
  const { user } = useAuth();
  const [items, setItems] = useState<TransactionItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTransactions = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/users/${user.id}/transactions`, {
        params: { jenis: 'layanan', page: currentPage, limit: ITEMS_PER_PAGE },
      });
      const rows = Array.isArray(res.data?.data) ? res.data.data : [];
      const pag = res.data?.pagination;
      setItems(rows);
      setTotalPages(Math.max(1, pag?.total_pages || 1));
      setTotalItems(pag?.total ?? rows.length);
    } catch (err: any) {
      setItems([]);
      setError(err.response?.data?.message || 'Gagal memuat riwayat transaksi.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, currentPage]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const formatRupiah = (amount: number) => `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;

  const getStatusBadge = (status: string) => {
    const s = String(status || '').toLowerCase();
    if (s === 'selesai') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    if (s === 'batal') return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
    if (s === 'dilayani') return 'bg-white text-neutral-900 border-white';
    if (s === 'dipanggil') return 'bg-blue-500/25 text-blue-200 border-blue-400/40';
    return 'bg-[#2a3647] text-slate-200 border-white/15';
  };

  return (
    <div className="w-full max-w-full min-w-0 bg-transparent flex-grow overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8 pb-28 sm:pb-16 min-w-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-5 pb-3 sm:pb-4 border-b border-black/10">
          <div className="space-y-1 sm:space-y-1.5">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-widest text-slate-700 font-headline">
              ARSIP LAYANAN
            </span>
            <h1 className="text-xl sm:text-4xl lg:text-5xl font-black uppercase tracking-tight text-neutral-900 font-headline">
              HISTORY &amp; TRANSACTIONS
            </h1>
            <p className="font-body text-[11px] sm:text-sm font-medium text-slate-700 max-w-2xl leading-relaxed">
              Riwayat reservasi dan layanan Studio Cukur yang tercatat di akun Anda.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full bg-[#18212c]/90 border border-white/15 px-3 py-1.5 text-[10px] sm:text-xs font-semibold tracking-wider text-white shadow-md">
            <span>TOTAL: {totalItems} TRANSAKSI</span>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-950/90 border border-rose-500/40 text-rose-200 text-xs">
            {error}
          </div>
        )}

        {loading ? (
          <div className="metallic-glass rounded-2xl p-8 text-center text-slate-300 text-sm bg-[#1c2432]/95 border border-white/20">
            Memuat riwayat transaksi dari database...
          </div>
        ) : items.length === 0 ? (
          <div className="metallic-glass rounded-2xl p-10 text-center bg-[#1c2432]/95 border border-white/20 space-y-2">
            <span className="material-symbols-outlined text-4xl text-slate-400">receipt_long</span>
            <h3 className="font-headline font-bold text-base text-white uppercase">
              Belum Ada Riwayat Layanan
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Belum ada transaksi layanan yang tercatat di database untuk akun Anda.
            </p>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="metallic-glass rounded-2xl p-4 sm:p-6 bg-[#1c2432]/95 border border-white/15 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-white/30 transition-all"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-white/10 border border-white/15 font-headline font-black text-xs text-white">
                      {item.nomor}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-headline font-bold uppercase tracking-wider border ${getStatusBadge(item.status)}`}>
                      {item.status}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {item.waktu ? new Date(item.waktu).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                      {item.jam_mulai ? ` • ${item.jam_mulai} - ${item.jam_selesai} WIB` : ''}
                    </span>
                  </div>
                  <h3 className="font-headline font-bold text-sm sm:text-base text-white">
                    {item.treatment}
                  </h3>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
                  <div className="text-left sm:text-right">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">Nominal</span>
                    <span className="font-headline font-black text-sm sm:text-base text-white">
                      {formatRupiah(item.nominal)}
                    </span>
                  </div>
                  {onOpenTicket && (
                    <button
                      type="button"
                      onClick={() => onOpenTicket(item)}
                      className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-headline font-bold uppercase tracking-wider text-white transition-all cursor-pointer"
                    >
                      Lihat Tiket
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-2 rounded-xl bg-[#1c2432] border border-white/15 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <span className="text-xs font-bold text-neutral-800 px-3">
                  Halaman {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3.5 py-2 rounded-xl bg-[#1c2432] border border-white/15 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
