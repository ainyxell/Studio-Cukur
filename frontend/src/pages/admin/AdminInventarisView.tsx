export default function AdminInventarisView() {
  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
          STOK &amp; PERLENGKAPAN
        </span>
        <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-neutral-900 font-headline">
          INVENTARIS &amp; STOK
        </h1>
      </div>

      <div className="metallic-glass rounded-2xl p-10 text-center bg-[#1c2432]/95 border border-white/15 space-y-2">
        <span className="material-symbols-outlined text-4xl text-slate-400">inventory_2</span>
        <h3 className="font-headline font-bold text-base text-white uppercase">
          Belum Ada Data Inventaris
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Data dummy telah dihapus. Saat ini backend belum memiliki tabel/endpoint inventaris di database.
        </p>
      </div>
    </div>
  );
}
