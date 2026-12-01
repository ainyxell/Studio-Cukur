import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';

interface Treatment {
  id: string;
  nama_treatment: string;
  deskripsi: string;
  harga: number;
  durasi: number;
  is_active: boolean;
}

export default function AdminLayananProdukView() {
  const [treatments, setTreatments] = useState<Treatment[]>([]);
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
  const [successMsg, setSuccessMsg] = useState('');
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
    setError('');
    setSuccessMsg('');
    try {
      await api.patch(`/treatments/${item.id}`, { is_active: !item.is_active });
      await fetchTreatments();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah status layanan.');
    }
  };

  const handleDelete = async () => {
    if (!editingItem) return;
    setDeleting(true);
    setDeleteError('');
    setSuccessMsg('');
    try {
      const res = await api.delete(`/treatments/${editingItem.id}`);
      setShowDeleteConfirm(false);
      setShowModal(false);
      setEditingItem(null);
      setSuccessMsg(res.data?.message || 'Layanan berhasil dihapus.');
      await fetchTreatments();
    } catch (err: any) {
      setDeleteError(err.response?.data?.message || 'Gagal menghapus layanan.');
    } finally {
      setDeleting(false);
    }
  };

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

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between gap-3">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg('')} className="text-emerald-400 hover:text-white cursor-pointer">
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
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat layanan dari database...</div>
        ) : treatments.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-1">
            <p className="text-sm font-bold text-white uppercase">Belum Ada Layanan di Database</p>
            <p className="text-xs">Klik "Tambah Layanan" untuk memasukkan layanan pertama.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3">Nama Layanan</th>
                  <th className="px-5 py-3">Harga</th>
                  <th className="px-5 py-3">Durasi</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {treatments.map((t) => (
                  <tr key={t.id} className="hover:bg-white/5">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-white">{t.nama_treatment}</div>
                      <div className="text-[11px] text-slate-400">{t.deskripsi}</div>
                    </td>
                    <td className="px-5 py-3.5 font-headline font-bold text-white">
                      Rp {Number(t.harga).toLocaleString('id-ID')}
                    </td>
                    <td className="px-5 py-3.5">{t.durasi} menit</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          t.is_active
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-600/30 text-slate-300 border border-white/10'
                        }`}
                      >
                        {t.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(t)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        {t.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </td>
                  </tr>
                ))}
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
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeSlide">
          <div className="w-full max-w-sm rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4 shadow-2xl text-center">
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
