import { useState, useEffect } from 'react';
import api from './services/api';
import Navbar from './components/Navbar';
import HeroSection from './sections/HeroSection';
import PricelistSection from './sections/PricelistSection';
import QueueSection from './sections/QueueSection';
import AboutSection from './sections/AboutSection';

// Halaman-halaman autentikasi:
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';

// Halaman Customer Portal:
import CustomerPortal from './pages/customer/CustomerPortal';
// Halaman Admin Portal:
import AdminPortal from './pages/admin/AdminPortal';
import { getActiveUser, clearActiveUser } from './utils/authStorage';
import {
  getStudioQueueClosed,
  subscribeStudioQueueStatus,
} from './utils/studioStorage';

export default function App() {
  // 'home' | 'login' | 'register' | 'forgot-password' | 'reset-password' | 'customer' | 'admin'
  const [currentPage, setCurrentPage] = useState('home');
  const [isQueueClosed, setIsQueueClosed] = useState(getStudioQueueClosed);

  // Monitor perubahan status penutupan studio secara real-time
  useEffect(() => {
    return subscribeStudioQueueStatus((isClosed) => {
      setIsQueueClosed(isClosed);
    });
  }, []);

  // Interactive mouse & touch light follower across homescreen and portals
  useEffect(() => {
    let animFrameId: number;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.35;
    let currentX = targetX;
    let currentY = targetY;
    let lastActiveTime = Date.now();
    let isTouching = false;

    const setCoordinates = (x: number, y: number) => {
      targetX = x;
      targetY = y;
      lastActiveTime = Date.now();
    };

    const handlePointerMove = (e: PointerEvent) => {
      // Desktop mouse pointer or active stylus
      if (e.pointerType === 'mouse') {
        setCoordinates(e.clientX, e.clientY);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      isTouching = true;
      if (e.touches && e.touches[0]) {
        setCoordinates(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches[0]) {
        setCoordinates(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleTouchEnd = () => {
      isTouching = false;
      lastActiveTime = Date.now();
    };

    // Smooth animation loop: LERPs toward target and creates organic ambient metallic shimmer when idle on mobile
    let angle = 0;
    const updateMotion = () => {
      const now = Date.now();
      const isMobile = window.innerWidth < 768;

      // When idle on mobile (no finger down for >1.2s), create a subtle ambient specular glint across aluminium
      if (isMobile && !isTouching && now - lastActiveTime > 1200) {
        angle += 0.012;
        const width = window.innerWidth;
        const height = window.innerHeight;
        targetX = width * 0.5 + Math.sin(angle) * (width * 0.26);
        targetY = height * 0.35 + Math.sin(angle * 2) * (height * 0.14);
      }

      // Smooth lerp (0.2 factor) for silky organic response without jitter
      currentX += (targetX - currentX) * 0.2;
      currentY += (targetY - currentY) * 0.2;

      document.documentElement.style.setProperty('--cursor-x', `${currentX.toFixed(1)}px`);
      document.documentElement.style.setProperty('--cursor-y', `${currentY.toFixed(1)}px`);

      animFrameId = requestAnimationFrame(updateMotion);
    };

    animFrameId = requestAnimationFrame(updateMotion);

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, []);

  useEffect(() => {
    if (currentPage === 'home') {
      document.documentElement.classList.add('homescreen-mode');
    } else {
      document.documentElement.classList.remove('homescreen-mode');
      window.scrollTo(0, 0);
    }
    return () => {
      document.documentElement.classList.remove('homescreen-mode');
    };
  }, [currentPage]);

  // Desktop Landing Page: section-by-section wheel scroll snapping
  useEffect(() => {
    if (currentPage !== 'home') return;

    let isThrottled = false;
    const sections = ['beranda', 'pricelist', 'antrean', 'info'];

    const handleWheel = (e: WheelEvent) => {
      // Hanya aktif khusus untuk Desktop
      if (window.innerWidth < 768) return;

      // Izinkan scroll normal jika kursor berada di dalam elemen scrollable internal (seperti daftar perm atau tabel)
      const target = e.target as HTMLElement | null;
      if (target && target.closest('.overflow-y-auto, .custom-scrollbar')) {
        const scrollable = target.closest('.overflow-y-auto, .custom-scrollbar') as HTMLElement | null;
        if (scrollable) {
          const atTop = scrollable.scrollTop <= 2 && e.deltaY < 0;
          const atBottom = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 2 && e.deltaY > 0;
          if (!atTop && !atBottom) {
            return;
          }
        }
      }

      if (Math.abs(e.deltaY) < 20) return;

      if (isThrottled) {
        e.preventDefault();
        return;
      }

      // Cari section mana yang paling dekat dengan pandangan viewport saat ini
      let currentIndex = 0;
      let minDistance = Infinity;

      sections.forEach((id, index) => {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          const distance = Math.abs(rect.top);
          if (distance < minDistance) {
            minDistance = distance;
            currentIndex = index;
          }
        }
      });

      let nextIndex = currentIndex;
      if (e.deltaY > 0) {
        if (currentIndex < sections.length - 1) {
          nextIndex = currentIndex + 1;
        }
      } else {
        if (currentIndex > 0) {
          nextIndex = currentIndex - 1;
        }
      }

      if (nextIndex !== currentIndex) {
        e.preventDefault();
        const targetEl = document.getElementById(sections[nextIndex]);
        if (targetEl) {
          isThrottled = true;
          targetEl.scrollIntoView({ behavior: 'smooth' });
          setTimeout(() => {
            isThrottled = false;
          }, 700);
        }
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', handleWheel);
    };
  }, [currentPage]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Abaikan jika network error atau offline
    }
    clearActiveUser();
    localStorage.removeItem('token');
    setCurrentPage('home');
  };

  // Navigasi Satu Pintu: jika sudah login diarahkan ke portal sesuai rolenya, jika belum diarahkan ke login
  const handlePortalEntry = () => {
    const user = getActiveUser();
    if (user) {
      const role = String(user.role || '').toLowerCase();
      if (role === 'admin' || role === 'superadmin') {
        setCurrentPage('admin');
      } else {
        setCurrentPage('customer');
      }
    } else {
      setCurrentPage('login');
    }
  };

  if (currentPage === 'admin') {
    return (
      <AdminPortal
        onNavigateHome={() => setCurrentPage('home')}
        onNavigateCustomer={() => setCurrentPage('customer')}
        onLogout={handleLogout}
      />
    );
  }

  if (currentPage === 'customer') {
    return (
      <CustomerPortal
        onLogout={handleLogout}
        onNavigateHome={() => setCurrentPage('home')}
        onNavigateAdmin={() => setCurrentPage('admin')}
      />
    );
  }

  if (currentPage === 'login') {
    return <LoginPage onNavigate={setCurrentPage} />;
  }
  if (currentPage === 'register') {
    return <RegisterPage onNavigate={setCurrentPage} />;
  }
  if (currentPage === 'forgot-password') {
    return <ForgotPasswordPage onNavigate={setCurrentPage} />;
  }
  if (currentPage === 'reset-password') {
    return <ResetPasswordPage onNavigate={setCurrentPage} />;
  }

  return (
    <div className="homescreen-metallic-flow relative min-h-screen w-full flex flex-col">
      {/* Dynamic spotlight layer that follows mouse cursor */}
      <div className="cursor-spotlight-overlay" aria-hidden="true" />
      <Navbar onLoginClick={handlePortalEntry} onLogout={handleLogout} />

      {/* Operational Alert Banner: Antrean Ditutup Sementara */}
      {isQueueClosed && (
        <div className="w-full bg-[#1c1316]/95 border-b border-rose-500/40 text-rose-200 shadow-[0_4px_25px_rgba(244,63,94,0.25)] backdrop-blur-md fixed top-16 sm:top-20 left-0 right-0 z-40 animate-fadeSlide">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-3 text-xs sm:text-sm">
            <div>
              <span className="font-headline font-black uppercase tracking-wider text-rose-300 mr-2 text-xs sm:text-sm">
                PEMBERITAHUAN STUDIO:
              </span>
              <span className="font-body text-slate-200 text-xs sm:text-sm">
                Penerimaan antrean saat ini <strong>ditutup sementara</strong>. Pengambilan nomor antrean baru dan booking dijeda hingga sesi pelayanan dibuka kembali.
              </span>
            </div>
            <span className="shrink-0 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-headline font-black uppercase tracking-wider bg-rose-500/20 border border-rose-400/40 text-rose-200 shadow-sm hidden md:inline-block">
              DITANGGUHKAN
            </span>
          </div>
        </div>
      )}

      <main className="flex-1 w-full">
        <HeroSection />
        <PricelistSection />
        <QueueSection onBookingClick={handlePortalEntry} />
        <AboutSection />
      </main>
    </div>
  );
}
