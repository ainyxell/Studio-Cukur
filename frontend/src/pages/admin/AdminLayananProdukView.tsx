import { useState, useRef } from 'react';

const INITIAL_TREATMENTS = [
  {
    id: 1,
    name: 'Haircut (Hairwash, Styling)',
    category: 'haircut',
    categoryLabel: 'Haircut',
    duration: '35 Menit',
    price: 45000,
    active: true,
    desc: 'Potong presisi lengkap cuci rambut dan styling.',
    icon: 'content_cut',
  },
  {
    id: 2,
    name: 'Haircut Only',
    category: 'haircut',
    categoryLabel: 'Haircut',
    duration: '25 Menit',
    price: 35000,
    active: true,
    desc: 'Potong rambut cepat, blow & dry rapi.',
    icon: 'content_cut',
  },
  {
    id: 3,
    name: 'Smooth Keratin Intensive',
    category: 'keratin',
    categoryLabel: 'Keratin Service',
    duration: '180 Menit',
    price: 255000,
    active: true,
    desc: 'Perawatan nutrisi keratin rambut berkilau.',
    icon: 'spa',
  },
  {
    id: 4,
    name: 'Messy Perm Textured',
    category: 'perm',
    categoryLabel: 'Perm Service',
    duration: '150 Menit',
    price: 200000,
    active: true,
    desc: 'Pengeritingan gaya ikal natural modern.',
    icon: 'waves',
  },
  {
    id: 5,
    name: 'Down Perm Side Flattening',
    category: 'perm',
    categoryLabel: 'Perm Service',
    duration: '30 Menit',
    price: 75000,
    active: false,
    desc: 'Perapihan rambut samping agar tidak mengembang.',
    icon: 'architecture',
  },
];

export default function AdminLayananProdukView() {
  const [treatments, setTreatments] = useState(INITIAL_TREATMENTS);
  const [searchTreatment, setSearchTreatment] = useState('');

  // Editing state for Treatment
  const [editingTreatmentId, setEditingTreatmentId] = useState<number | null>(null);
  const [tName, setTName] = useState('');
  const [tDuration, setTDuration] = useState('30 Menit');
  const [tPrice, setTPrice] = useState('45000');
  const [tStatus, setTStatus] = useState('aktif');
  const [tCategory, setTCategory] = useState('haircut');
  const [tDesc, setTDesc] = useState('');

  // Error handling state for Treatment
  const [treatmentError, setTreatmentError] = useState<string | null>(null);

  // Toast state
  const [toast, setToast] = useState<string | null>(null);

  const treatmentFormRef = useRef<HTMLDivElement>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  // ================= TREATMENT CRUD =================
  const handleEditTreatment = (item: typeof INITIAL_TREATMENTS[0]) => {
    setEditingTreatmentId(item.id);
    setTName(item.name);
    setTDuration(item.duration);
    setTPrice(item.price.toString());
    setTStatus(item.active ? 'aktif' : 'nonaktif');
    setTCategory(item.category || 'haircut');
    setTDesc(item.desc || '');

    if (treatmentFormRef.current) {
      treatmentFormRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    showToast(`Memuat data "${item.name}" ke panel editor`);
  };

  const handleResetTreatmentForm = () => {
    setEditingTreatmentId(null);
    setTName('');
    setTDuration('30 Menit');
    setTPrice('45000');
    setTStatus('aktif');
    setTCategory('haircut');
    setTDesc('');
    setTreatmentError(null);
  };

  const handleDeleteTreatment = (id: number, name: string) => {
    setTreatments((prev) => prev.filter((t) => t.id !== id));
    if (editingTreatmentId === id) {
      handleResetTreatmentForm();
    }
    showToast(`Treatment "${name}" berhasil dihapus`);
  };

  const handleSaveTreatment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = tName.trim();
    if (!trimmedName) {
      setTreatmentError('Nama layanan treatment wajib diisi.');
      return;
    }

    // Cek duplikasi di database (case-insensitive)
    const isDuplicate = treatments.some(
      (t) => t.name.toLowerCase() === trimmedName.toLowerCase() && t.id !== editingTreatmentId
    );
    if (isDuplicate) {
      setTreatmentError(`Treatment "${trimmedName}" sudah ada di database. Harap gunakan nama lain.`);
      return;
    }
    setTreatmentError(null);

    const categoryMap: Record<string, string> = {
      haircut: 'Haircut',
      keratin: 'Keratin Service',
      perm: 'Perm Service',
      styling: 'Grooming & Styling',
    };

    if (editingTreatmentId) {
      // Update existing
      setTreatments((prev) =>
        prev.map((t) =>
          t.id === editingTreatmentId
            ? {
              ...t,
              name: trimmedName,
              duration: tDuration.trim() || '30 Menit',
              price: parseInt(tPrice, 10) || 45000,
              active: tStatus === 'aktif',
              category: tCategory,
              categoryLabel: categoryMap[tCategory] || 'Haircut',
              desc: tDesc.trim() || t.desc,
            }
            : t
        )
      );
      showToast(`Data "${trimmedName}" berhasil diperbarui`);
      handleResetTreatmentForm();
    } else {
      // Add new
      const newTreatment = {
        id: Date.now(),
        name: trimmedName,
        duration: tDuration.trim() || '30 Menit',
        price: parseInt(tPrice, 10) || 45000,
        active: tStatus === 'aktif',
        category: tCategory,
        categoryLabel: categoryMap[tCategory] || 'Haircut',
        desc: tDesc.trim() || 'Layanan pangkas profesional Studio Cukur.',
        icon: 'content_cut',
      };
      setTreatments((prev) => [...prev, newTreatment]);
      showToast('Treatment baru berhasil disimpan ke katalog');
      handleResetTreatmentForm();
    }
  };

  const filteredTreatments = treatments.filter((t) =>
    t.name.toLowerCase().includes(searchTreatment.toLowerCase()) ||
    t.categoryLabel.toLowerCase().includes(searchTreatment.toLowerCase())
  );

  return (
    <div className="w-full bg-transparent flex-grow pb-16">
      {/* Toast Notification with Smooth Slide & Glow */}
      {toast && (
        <div className="fixed bottom-6 right-8 px-5 py-3.5 rounded-2xl bg-[#1c2432]/95 border border-[#a7c9f8]/40 shadow-[0_10px_30px_rgba(0,0,0,0.5),0_0_20px_rgba(167,201,248,0.25)] text-white font-headline text-xs font-bold uppercase tracking-wider z-50 flex items-center gap-3 backdrop-blur-md animate-fadeSlide">
          <span className="material-symbols-outlined text-[#a7c9f8] text-[20px]">check_circle</span>
          <span>{toast}</span>
        </div>
      )}

      <div className="p-6 lg:p-10 space-y-8 max-w-[1440px]">
        {/* Top Header / Context Header (on light metallic background) */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-black/10">
          <div>
            <div className="flex items-center gap-2 text-xs font-headline font-bold uppercase tracking-widest text-slate-700">
              <span>KATALOG MASTER DATA</span>
            </div>
            <h1 className="mt-1 text-3xl sm:text-4xl font-black uppercase tracking-tight text-neutral-900 font-headline">
              KATALOG LAYANAN
            </h1>
            <p className="mt-1 text-xs sm:text-sm font-medium text-slate-700 max-w-2xl leading-relaxed">
              Pengecekan dan pengaturan tambah, edit, hapus layanan treatment barbershop.
            </p>
          </div>
        </div>

        {/* ================= TABLE: DAFTAR TREATMENT ================= */}
        <div className="relative rounded-2xl p-6 sm:p-7 shadow-2xl overflow-hidden metallic-glass bg-[#1c2432]/95 border border-white/20 transition-all duration-300 hover:border-[#a7c9f8]/40 hover:shadow-[0_20px_45px_rgba(0,0,0,0.4),0_0_24px_rgba(167,201,248,0.15)] group">
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#232d3b] border border-white/15 flex items-center justify-center text-[#a7c9f8] shadow-sm group-hover:scale-105 transition-transform duration-200">
                <span className="material-symbols-outlined text-[19px]">content_cut</span>
              </div>
              <div>
                <span className="font-headline text-[10px] uppercase tracking-widest text-[#9cb4cc] font-bold block">
                  DATA LAYANAN
                </span>
                <h2 className="font-headline font-black text-sm text-white tracking-wide">
                  DAFTAR TREATMENT ({filteredTreatments.length})
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#131922] border border-white/10 text-xs text-slate-300 w-full sm:w-64 shadow-inner focus-within:border-[#a7c9f8] focus-within:ring-2 focus-within:ring-[#a7c9f8]/30 focus-within:scale-[1.015] focus-within:shadow-[0_0_15px_rgba(167,201,248,0.25)] hover:border-white/20 transition-all duration-200">
                <span className="material-symbols-outlined text-slate-400 text-[18px]">search</span>
                <input
                  type="text"
                  value={searchTreatment}
                  onChange={(e) => setSearchTreatment(e.target.value)}
                  placeholder="Cari treatment..."
                  className="bg-transparent border-none outline-none text-xs w-full text-white placeholder:text-slate-500"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-[11px] font-headline uppercase tracking-wider text-[#9cb4cc] border-b border-white/10">
                  <th className="py-3 px-4 font-bold">NAMA LAYANAN</th>
                  <th className="py-3 px-4 font-bold text-center">DURASI</th>
                  <th className="py-3 px-4 font-bold text-right">TARIF (RP)</th>
                  <th className="py-3 px-4 font-bold text-center">STATUS</th>
                  <th className="py-3 px-4 font-bold text-right">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredTreatments.map((item) => (
                  <tr key={item.id} className="hover:bg-white/10 hover:shadow-inner transition-all duration-150 group/row">
                    <td className="py-3.5 px-4">
                      <div>
                        <div className="font-headline font-bold text-sm text-white group-hover/row:text-[#a7c9f8] transition-colors">{item.name}</div>
                        <span className="text-[11px] text-slate-400">{item.categoryLabel}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2.5 py-1 rounded-full bg-[#131922] text-slate-300 border border-white/10 text-[11px] font-medium">
                        {item.duration}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span className="font-headline font-black text-sm text-white tabular-nums">
                        Rp {item.price.toLocaleString('id-ID')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-headline font-bold uppercase tracking-wider border ${item.active
                          ? 'bg-emerald-500/10 text-emerald-300 border-emerald-400/30'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${item.active ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                            }`}
                        />
                        {item.active ? 'AKTIF' : 'NONAKTIF'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => handleEditTreatment(item)}
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white text-slate-300 hover:text-neutral-900 transition-all duration-200 cursor-pointer shadow-sm hover:scale-110 active:scale-90"
                          title="Edit Layanan"
                        >
                          <span className="material-symbols-outlined text-[16px]">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTreatment(item.id, item.name)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-all duration-200 cursor-pointer border border-white/5 hover:border-rose-500/30 hover:scale-110 active:scale-90"
                          title="Hapus Layanan"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ================= FORM: REGISTRASI / EDIT TREATMENT ================= */}
        <div
          ref={treatmentFormRef}
          className="relative rounded-2xl p-6 sm:p-7 shadow-2xl overflow-hidden metallic-glass bg-[#1c2432]/95 border border-white/20 transition-all duration-300 hover:border-[#a7c9f8]/40 hover:shadow-[0_20px_45px_rgba(0,0,0,0.4),0_0_24px_rgba(167,201,248,0.15)] group max-w-4xl"
        >
          <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none" />

          <div className="flex items-start justify-between pb-4 mb-5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#232d3b] text-[#a7c9f8] border border-white/15 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-200">
                <span className="material-symbols-outlined text-[19px]">content_cut</span>
              </div>
              <div>
                <span className="font-headline text-[10px] uppercase tracking-wider text-[#a7c9f8] font-bold block">
                  {editingTreatmentId ? 'EDIT TREATMENT' : 'TAMBAH TREATMENT BARU'}
                </span>
                <h3 className="font-headline font-black text-sm text-white">
                  {editingTreatmentId ? 'Perbarui Data Treatment' : 'Registrasi Treatment ke Katalog'}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={handleResetTreatmentForm}
              className="text-slate-400 hover:text-white transition-all duration-200 cursor-pointer p-1.5 rounded-xl hover:bg-white/10 hover:scale-110 active:scale-90"
              title="Reset Form"
            >
              <span className="material-symbols-outlined text-[20px]">refresh</span>
            </button>
          </div>

          <form onSubmit={handleSaveTreatment} className="space-y-4">
            <div className="space-y-3.5">
              <div>
                <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                  NAMA TREATMENT
                </label>

                {/* Pesan Error dengan ! merah tepat di atas kotakan input */}
                {treatmentError && (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 mb-2 rounded-lg bg-rose-500/15 border border-rose-500/50 text-rose-300 text-xs font-medium animate-fadeSlide">
                    <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white font-black text-[10px] shrink-0">
                      !
                    </span>
                    <span>{treatmentError}</span>
                  </div>
                )}

                <div>
                  <input
                    type="text"
                    value={tName}
                    onChange={(e) => {
                      setTName(e.target.value);
                      if (treatmentError) setTreatmentError(null);
                    }}
                    placeholder="Contoh: Beard Trim & Hot Towel"
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white font-body outline-none border shadow-inner placeholder:text-slate-500 transition-all duration-200 ${treatmentError
                      ? 'border-rose-500 ring-2 ring-rose-500/30'
                      : 'border-white/10 focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30 focus:shadow-[0_0_15px_rgba(167,201,248,0.2)]'
                      }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    DURASI LAYANAN
                  </label>
                  <div>
                    <input
                      type="text"
                      required
                      value={tDuration}
                      onChange={(e) => setTDuration(e.target.value)}
                      placeholder="30 Menit"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white font-body outline-none border border-white/10 shadow-inner placeholder:text-slate-500 transition-all duration-200 focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    TARIF LAYANAN (RP)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 font-headline font-bold text-xs text-slate-400">
                      Rp
                    </span>
                    <input
                      type="number"
                      required
                      step="1000"
                      value={tPrice}
                      onChange={(e) => setTPrice(e.target.value)}
                      placeholder="45000"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#131922] text-sm font-headline font-bold text-white tabular-nums outline-none border border-white/10 shadow-inner placeholder:text-slate-500 transition-all duration-200 focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    KATEGORI
                  </label>
                  <select
                    value={tCategory}
                    onChange={(e) => setTCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white font-body outline-none border border-white/10 shadow-inner cursor-pointer transition-all duration-200 focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30"
                  >
                    <option value="haircut">Haircut Series</option>
                    <option value="keratin">Keratin Treatment</option>
                    <option value="perm">Perming Style</option>
                    <option value="styling">Grooming &amp; Styling</option>
                  </select>
                </div>

                <div>
                  <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                    STATUS PUBLIKASI
                  </label>
                  <select
                    value={tStatus}
                    onChange={(e) => setTStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white font-body outline-none border border-white/10 shadow-inner cursor-pointer transition-all duration-200 focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30"
                  >
                    <option value="aktif">Aktif (Tampil di Booking &amp; Pricelist)</option>
                    <option value="nonaktif">Nonaktif (Disembunyikan)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-headline text-[11px] uppercase tracking-wider text-slate-300 font-bold mb-1.5">
                  DESKRIPSI RINGKAS
                </label>
                <textarea
                  rows={2}
                  value={tDesc}
                  onChange={(e) => setTDesc(e.target.value)}
                  placeholder="Penjelasan singkat layanan..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#131922] text-xs text-white font-body outline-none border border-white/10 shadow-inner placeholder:text-slate-500 transition-all duration-200 focus:border-[#a7c9f8] focus:ring-2 focus:ring-[#a7c9f8]/30 resize-none"
                />
              </div>
            </div>

            <div className="pt-4 mt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-white text-neutral-900 font-headline text-xs uppercase tracking-wider font-black hover:bg-slate-200 transition-all duration-200 shadow-md hover:shadow-[0_0_20px_rgba(255,255,255,0.4)] hover:scale-[1.03] active:scale-95 flex items-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">
                  {editingTreatmentId ? 'save' : 'add'}
                </span>
                <span>{editingTreatmentId ? 'SIMPAN PERUBAHAN' : 'TAMBAH TREATMENT'}</span>
              </button>

              {editingTreatmentId && (
                <button
                  type="button"
                  onClick={handleResetTreatmentForm}
                  className="text-xs text-slate-400 hover:text-white uppercase font-bold transition-colors cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
