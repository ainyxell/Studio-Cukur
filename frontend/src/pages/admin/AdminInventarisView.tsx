import { useState, useEffect, useCallback } from 'react';
import api from '../../services/api';

interface InventoryItem {
  id: string;
  nama_barang: string;
  kategori: string;
  kondisi: 'Baik' | 'Rusak' | 'Perlu Ganti';
  satuan: string;
  jumlah: number;
}

const KONDISI_OPTIONS: InventoryItem['kondisi'][] = ['Baik', 'Rusak', 'Perlu Ganti'];

export default function AdminInventarisView() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterKondisi, setFilterKondisi] = useState<'all' | InventoryItem['kondisi']>('all');

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState({
    nama_barang: '',
    kategori: '',
    kondisi: 'Baik' as InventoryItem['kondisi'],
    satuan: 'pcs',
    jumlah: '0',
  });
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState('');

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/inventories', {
        params: {
          ...(filterKondisi !== 'all' ? { kondisi: filterKondisi } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        },
      });
      setItems(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat data inventaris.');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [filterKondisi, search]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const openAdd = () => {
    setEditingItem(null);
    setForm({ nama_barang: '', kategori: '', kondisi: 'Baik', satuan: 'pcs', jumlah: '0' });
    setShowModal(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setForm({
      nama_barang: item.nama_barang,
      kategori: item.kategori,
      kondisi: item.kondisi,
      satuan: item.satuan,
      jumlah: String(item.jumlah),
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        nama_barang: form.nama_barang.trim(),
        kategori: form.kategori.trim(),
        kondisi: form.kondisi,
        satuan: form.satuan.trim() || 'pcs',
        jumlah: Math.max(0, Number(form.jumlah) || 0),
      };
      if (editingItem) {
        await api.patch(`/inventories/${editingItem.id}`, payload);
      } else {
        await api.post('/inventories', payload);
      }
      setSubmitting(false);
      setShowModal(false);
      await fetchItems();
    } catch (err: any) {
      setSubmitting(false);
      setError(err.response?.data?.message || 'Gagal menyimpan barang inventaris.');
    }
  };

  const handleAdjustStock = async (item: InventoryItem, delta: number) => {
    const nextJumlah = Math.max(0, item.jumlah + delta);
    if (nextJumlah === item.jumlah) return;
    setBusyId(item.id);
    setError('');
    try {
      await api.patch(`/inventories/${item.id}`, { jumlah: nextJumlah });
      await fetchItems();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mengubah jumlah stok.');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (item: InventoryItem) => {
    if (!window.confirm(`Hapus barang "${item.nama_barang}" dari inventaris?`)) return;
    setBusyId(item.id);
    setError('');
    try {
      await api.delete(`/inventories/${item.id}`);
      await fetchItems();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal menghapus barang.');
    } finally {
      setBusyId('');
    }
  };

  const getKondisiBadge = (kondisi: InventoryItem['kondisi']) => {
    if (kondisi === 'Baik') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    if (kondisi === 'Perlu Ganti') return 'bg-amber-500/20 text-amber-200 border-amber-500/30';
    return 'bg-rose-500/20 text-rose-200 border-rose-500/30';
  };

  const baikCount = items.filter((i) => i.kondisi === 'Baik').length;
  const issueCount = items.filter((i) => i.kondisi !== 'Baik').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
            STOK &amp; PERLENGKAPAN
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
            INVENTARIS &amp; STOK
          </h1>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg cursor-pointer hover:bg-neutral-800 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
          <span>Tambah Barang</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/90 border border-rose-500/40 text-rose-200 text-xs">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Total Item</span>
          <div className="font-headline font-black text-3xl mt-1">{items.length}</div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Kondisi Baik</span>
          <div className="font-headline font-black text-3xl mt-1 text-emerald-300">{baikCount}</div>
        </div>
        <div className="metallic-glass rounded-2xl p-5 bg-[#1c2432]/95 border border-white/15 text-white">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Rusak / Perlu Ganti</span>
          <div className="font-headline font-black text-3xl mt-1 text-amber-300">{issueCount}</div>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama barang atau kategori..."
          className="flex-1 h-10 px-3.5 rounded-xl bg-[#1c2432] border border-white/15 text-white placeholder:text-slate-400 text-xs"
        />
        <select
          value={filterKondisi}
          onChange={(e) => setFilterKondisi(e.target.value as any)}
          className="h-10 px-3.5 rounded-xl bg-[#1c2432] border border-white/15 text-white text-xs font-bold"
        >
          <option value="all">Semua Kondisi</option>
          {KONDISI_OPTIONS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="metallic-glass rounded-2xl overflow-hidden bg-[#1c2432]/95 border border-white/15 shadow-2xl">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Memuat inventaris dari database...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-2">
            <span className="material-symbols-outlined text-4xl text-slate-400">inventory_2</span>
            <h3 className="font-headline font-bold text-base text-white uppercase">
              Belum Ada Data Inventaris
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Belum ada barang inventaris di database. Klik "Tambah Barang" untuk mulai mencatat stok &amp; perlengkapan studio.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-200">
              <thead className="bg-[#141b25] text-[10px] uppercase tracking-wider text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-5 py-3">Nama Barang</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3">Kondisi</th>
                  <th className="px-5 py-3">Jumlah</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((item) => {
                  const isBusy = busyId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-white/5">
                      <td className="px-5 py-3.5 font-bold text-white">{item.nama_barang}</td>
                      <td className="px-5 py-3.5 text-slate-300">{item.kategori}</td>
                      <td className="px-5 py-3.5">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${getKondisiBadge(item.kondisi)}`}>
                          {item.kondisi}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy || item.jumlah <= 0}
                            onClick={() => handleAdjustStock(item, -1)}
                            className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white font-bold cursor-pointer disabled:opacity-40"
                          >
                            -
                          </button>
                          <span className="font-headline font-bold text-white min-w-[48px] text-center">
                            {item.jumlah} {item.satuan}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAdjustStock(item, 1)}
                            className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-white font-bold cursor-pointer disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openEdit(item)}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(item)}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer"
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Barang */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#1c2432] border border-white/20 p-6 text-white space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline font-black text-base uppercase">
                {editingItem ? 'Edit Barang Inventaris' : 'Tambah Barang Inventaris'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Nama Barang</label>
                <input
                  type="text"
                  required
                  value={form.nama_barang}
                  onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
                  placeholder="Contoh: Clipper Wahl Magic Clip"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block font-bold uppercase text-slate-300 mb-1">Kategori</label>
                <input
                  type="text"
                  required
                  value={form.kategori}
                  onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                  placeholder="Contoh: Alat Cukur / Bahan Kimia / Perlengkapan"
                  className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Kondisi</label>
                  <select
                    value={form.kondisi}
                    onChange={(e) => setForm({ ...form, kondisi: e.target.value as InventoryItem['kondisi'] })}
                    className="w-full h-10 px-2 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  >
                    {KONDISI_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Jumlah</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.jumlah}
                    onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase text-slate-300 mb-1">Satuan</label>
                  <input
                    type="text"
                    required
                    value={form.satuan}
                    onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                    placeholder="pcs / botol"
                    className="w-full h-10 px-3 rounded-lg bg-[#0f141c] border border-white/15 text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-xl bg-white text-neutral-900 font-headline font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'MENYIMPAN...' : 'SIMPAN'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
