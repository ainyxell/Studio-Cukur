import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../../services/api';
import { kategoriLayanan, type KategoriLayanan } from '../../lib/kategori';

interface Treatment {
  id: string;
  nama_treatment: string;
  deskripsi: string;
  harga: number;
  durasi: number;
  is_active: boolean;
}

const CATEGORY_FILTERS: Array<{ id: 'SEMUA' | KategoriLayanan; label: string }> = [
  { id: 'SEMUA', label: 'Semua' },
  { id: 'HAIRCUT', label: 'Haircut' },
  { id: 'KERATIN SERVICE', label: 'Keratin' },
  { id: 'PERM SERVICE', label: 'Perm' },
];

function formatCategoryLabel(cat: KategoriLayanan): string {
  switch (cat) {
    case 'HAIRCUT':
      return 'Haircut';
    case 'KERATIN SERVICE':
      return 'Keratin Service';
    case 'PERM SERVICE':
      return 'Perm Service';
    default:
      return 'Layanan Lainnya';
  }
}

export default function AdminLayananProdukView() {
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'SEMUA' | KategoriLayanan>('SEMUA');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Treatment | null>(null);
  const [form, setForm] = useState({
    nama_treatment: '',
    deskripsi: '',
    harga: '',
    durasi: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ message: string; variant: 'success' | 'danger' } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const fetchTreatments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/treatments', { params: { is_active: 'all' } });
      setTreatments(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat daftar layanan.');
      setTreatments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTreatments();
  }, [fetchTreatments]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const openAdd = () => {
    setEditingItem(null);
    setForm({ nama_treatment: '', deskripsi: '', harga: '', durasi: '' });
    setShowModal(true);
  };

  const openEdit = (item: Treatment) => {
    setEditingItem(item);
    setForm({
      nama_treatment: item.nama_treatment,
      deskripsi: item.deskripsi || '',
      harga: String(item.harga),
      durasi: String(item.durasi),
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        nama_treatment: form.nama_treatment.trim(),
        deskripsi: form.deskripsi.trim(),
        harga: Number(form.harga),
        durasi: Number(form.durasi),
      };
      if (editingItem) {
        await api.patch(`/treatments/${editingItem.id}`, payload);
      } else {
        await api.post('/treatments', payload);
      }
      setSubmitting(false);
      setShowModal(false);
      await fetchTreatments();
    } catch (err: any) {
      setSubmitting(false);
      setError(err.response?.data?.message || 'Gagal menyimpan layanan.');
    }
  };

  const handleToggleActive = async (item: Treatment) => {
    const nextActive = !Boolean(item.is_active);
    setError('');
    setNotice(null);
    setTogglingId(item.id);
    try {
      await api.patch(`/treatments/${item.id}`, { is_active: nextActive });
      await fetchTreatments();
      setNotice({
        message: nextActive
          ? `Layanan "${item.nama_treatment}" berhasil diaktifkan.`
          : `Layanan "${item.nama_treatment}" berhasil dinonaktifkan.`,
        variant: nextActive ? 'success' : 'danger',
      });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah status layanan.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!editingItem) return;
    setDeleting(true);
    setDeleteError('');
    setNotice(null);
    try {
      const res = await api.delete(`/treatments/${editingItem.id}`);
      setShowDeleteConfirm(false);
      setShowModal(false);
      setEditingItem(null);
      setNotice({
        message: res.data?.message || 'Layanan berhasil dihapus.',
        variant: 'danger',
      });
      await fetchTreatments();
    } catch (err: any) {
      setDeleteError(err.response?.data?.message || 'Gagal menghapus layanan.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredTreatments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return treatments.filter((t) => {
      const cat = kategoriLayanan(t.nama_treatment);
      if (categoryFilter !== 'SEMUA' && cat !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [t.nama_treatment, t.deskripsi, formatCategoryLabel(cat)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [treatments, searchQuery, categoryFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            MASTER KATALOG
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            KATALOG LAYANAN
          </h1>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-neutral-800 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
          <span>Tambah Layanan</span>
        </button>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            notice.variant === 'danger'
              ? 'bg-[#2b151a]/95 border-[#d68894]/40 text-rose-200'
              : 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className={`cursor-pointer ${
              notice.variant === 'danger' ? 'text-rose-300 hover:text-white' : 'text-emerald-400 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/90 border border-rose-500/40 text-rose-200 text-xs">
          {error}
        </div>
      )}

      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl">
        {/* Toolbar Search & Filter Kategori */}
        <div className="px-5 py-4 border-b border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <span className="material-symbols-outlined text-[18px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama layanan atau deskripsi..."
              className="w-full h-9 pl-9 pr-9 rounded-xl bg-[#101620] border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#9cb4cc]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer p-0.5"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {CATEGORY_FILTERS.map((opt) => {
                const active = categoryFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategoryFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-headline font-bold uppercase tracking-wider transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#7b92ad]/30 text-white border-[#a4b8ce] shadow-[0_0_10px_rgba(156,180,204,0.35)]'
                        : 'bg-[#101620] text-slate-300 border-white/10 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <span className="text-xs text-slate-400 shrink-0">
              {filteredTreatments.length !== treatments.length
                ? `${filteredTreatments.length} dari ${treatments.length} layanan`
                : `${treatments.length} layanan`}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat layanan dari database...</div>
        ) : treatments.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-1">
            <p className="text-sm font-bold text-white uppercase">Belum Ada Layanan di Database</p>
            <p className="text-xs">Klik "Tambah Layanan" untuk memasukkan layanan pertama.</p>
          </div>
        ) : filteredTreatments.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-3">
            <p className="text-sm font-bold text-white uppercase">Tidak Ada Layanan yang Cocok</p>
            <p className="text-xs">Ubah kata kunci pencarian atau pilih kategori lain.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('SEMUA');
              }}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-headline font-bold uppercase tracking-wider cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[480px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(156,180,204,0.4)_transparent]">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="sticky top-0 z-10 bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3.5">Nama Layanan</th>
                  <th className="px-4 py-3.5 text-center">Durasi</th>
                  <th className="px-4 py-3.5 text-right">Tarif (Rp)</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredTreatments.map((t) => {
                  const categoryName = formatCategoryLabel(kategoriLayanan(t.nama_treatment));
                  return (
                    <tr key={t.id} className="group hover:bg-white/10 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-headline font-black text-xs sm:text-sm uppercase text-white group-hover:text-[#9cb4cc] transition-colors">
                          {t.nama_treatment}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{categoryName}</div>
                      </td>
                      <td className="px-4 py-4 text-center whitespace-nowrap">
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#101620] border border-white/10 text-[11px] font-semibold text-slate-200 tabular-nums">
                          {t.durasi} Menit
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right font-headline font-black text-white tabular-nums whitespace-nowrap">
                        Rp {Number(t.harga).toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-headline font-black uppercase tracking-wider border ${
                            t.is_active
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                              : 'bg-slate-600/25 text-slate-300 border-white/15'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              t.is_active ? 'bg-emerald-400' : 'bg-slate-400'
                            }`}
                          />
                          <span>{t.is_active ? 'AKTIF' : 'NONAKTIF'}</span>
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            title="Edit Layanan"
                            aria-label={`Edit ${t.nama_treatment}`}
                            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white inline-flex items-center justify-center transition-all cursor-pointer active:scale-95"
                          >
                            <span className="material-symbols-outlined text-[17px]">edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={togglingId === t.id}
                            onClick={() => handleToggleActive(t)}
                            title={t.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                            aria-label={`${t.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${t.nama_treatment}`}
                            className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
                              t.is_active
                                ? 'bg-white/10 hover:bg-[#9e3546]/35 border-white/10 hover:border-[#d68894]/40 text-slate-300 hover:text-rose-200'
                                : 'bg-white/10 hover:bg-emerald-500/25 border-white/10 hover:border-emerald-400/40 text-slate-300 hover:text-emerald-200'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[17px]">
                              {t.is_active ? 'block' : 'check_circle'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-black text-base uppercase">
                {editingItem ? 'Edit Layanan' : 'Tambah Layanan Baru'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Nama Layanan</label>
                <input
                  type="text"
                  required
                  value={form.nama_treatment}
                  onChange={(e) => setForm({ ...form, nama_treatment: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Deskripsi</label>
                <textarea
                  required
                  rows={2}
                  value={form.deskripsi}
                  onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                  className="w-full p-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    min={1}
                    max={1000000}
                    required
                    value={form.harga}
                    onChange={(e) => setForm({ ...form, harga: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Durasi (Menit)</label>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    required
                    value={form.durasi}
                    onChange={(e) => setForm({ ...form, durasi: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 rounded-xl bg-white hover:bg-slate-200 text-neutral-900 font-headline font-black uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
                >
                  {submitting ? 'MENYIMPAN...' : 'SIMPAN'}
                </button>
                {editingItem && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('');
                      setShowDeleteConfirm(true);
                    }}
                    disabled={submitting}
                    className="px-5 h-11 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 hover:text-rose-200 border border-rose-500/35 font-headline font-black uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
                  >
                    HAPUS
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteConfirm && editingItem && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4 shadow-2xl text-center animate-fadeSlide">
            <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-rose-500/15 text-rose-300 border border-rose-500/35 shadow-lg">
              <span className="material-symbols-outlined text-[26px]">delete_forever</span>
            </div>

            <div>
              <h3 className="font-headline font-black text-base uppercase text-white">
                Hapus Layanan?
              </h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Apakah Anda yakin ingin menghapus layanan{' '}
                <strong className="text-white">{editingItem.nama_treatment}</strong>?
              </p>
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-950/90 border border-rose-500/40 text-rose-200 text-xs text-left">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteError('');
                }}
                disabled={deleting}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-5 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-500/40 font-headline font-black text-xs uppercase tracking-wider cursor-pointer transition-all disabled:opacity-50"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
