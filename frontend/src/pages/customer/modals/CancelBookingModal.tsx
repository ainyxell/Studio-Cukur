import { useState } from 'react';
import api from '../../../services/api';

export default function CancelBookingModal({
  isOpen,
  onClose,
  onConfirm,
  ticketId = '',
  ticketCode = '-',
  ticketTime = '-',
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm?: () => void;
  ticketId?: string;
  ticketCode?: string;
  ticketTime?: string;
}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (!ticketId) {
      setError('ID antrean tidak ditemukan.');
      return;
    }
    setIsProcessing(true);
    setError('');
    try {
      await api.delete(`/queues/${ticketId}`);
      setIsProcessing(false);
      if (onConfirm) onConfirm();
      onClose();
    } catch (err: any) {
      setIsProcessing(false);
      setError(err.response?.data?.message || 'Gagal membatalkan antrean.');
    }
  };

  const handleClose = () => {
    if (isProcessing) return;
    setError('');
    setIsProcessing(false);
    onClose();
  };

  const formattedTime = ticketTime && ticketTime.toLowerCase().includes('wib')
    ? ticketTime
    : `${ticketTime} WIB`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md transition-opacity duration-300"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-[420px] max-h-[92dvh] overflow-y-auto rounded-2xl bg-[#1c2432]/98 border border-white/20 shadow-2xl p-5 sm:p-7 flex flex-col items-center text-center animate-scaleUp"
        style={{
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors p-1 cursor-pointer"
          aria-label="Tutup Dialog"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        <div className="w-14 h-14 rounded-2xl bg-[#2b1f23] border border-[#a87f87]/40 flex items-center justify-center mb-4 text-[#d6a5ab] shadow-md">
          <span className="material-symbols-outlined text-[28px]">warning</span>
        </div>

        <h3 className="font-headline font-black text-base sm:text-lg text-white uppercase tracking-wide">
          BATALKAN ANTREAN?
        </h3>
        <p className="font-body text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
          Apakah Anda yakin ingin membatalkan antrean{' '}
          <strong className="text-white">{ticketCode}</strong> pada pukul{' '}
          <strong className="text-white">{formattedTime}</strong>? Slot waktu ini akan dilepaskan untuk pelanggan lain.
        </p>

        {error && (
          <div className="mt-3 w-full p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-200 text-xs">
            {error}
          </div>
        )}

        <div className="w-full grid grid-cols-2 gap-3 mt-6">
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleClose}
            className="h-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-headline font-bold uppercase tracking-wider text-slate-200 transition-all cursor-pointer disabled:opacity-50"
          >
            TIDAK, KEMBALI
          </button>
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleConfirm}
            className="h-11 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-headline font-black uppercase tracking-wider shadow-lg transition-all cursor-pointer disabled:opacity-50"
          >
            {isProcessing ? 'MEMPROSES...' : 'YA, BATALKAN'}
          </button>
        </div>
      </div>
    </div>
  );
}
