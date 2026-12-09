import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  User,
  ArrowRight,
  Building2,
  X,
  ChevronLeft,
  ChevronRight,
  Truck,
  ShieldCheck,
  Eye,
  EyeOff
} from 'lucide-react';
import api from '../api/axios';
import WarningModal from '../components/WarningModal';
import logoDakota from '../assets/logo.png';

const defaultSlides = [
  {
    id: 1,
    tag: "TRANSPORT & LOGISTICS SOLUTION",
    title: "#1 Solusi Pengiriman",
    highlight: "Kargo & Ekspedisi",
    desc: "Layanan pengiriman kargo darat terpercaya ke seluruh pelosok Nusantara dengan tarif transparan dan jangkauan armada terlengkap.",
    bgImage: "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1600&q=80"
  },
  {
    id: 2,
    tag: "ARMADA DAKOTA LENGKAP & TERPERCAYA",
    title: "Layanan Carter &",
    highlight: "Paket Reguler",
    desc: "Tersedia pilihan armada Colt Diesel, Fuso, hingga Tronton untuk kebutuhan logistik korporat maupun ritel reguler.",
    bgImage: "https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=1600&q=80"
  }
];

const Login = () => {
  const [slides, setSlides] = useState(defaultSlides);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const [selectedPT, setSelectedPT] = useState('A');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  //pelacakan start
  // State Lacak Kiriman Publik
  const [trackingResi, setTrackingResi] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);
  const [trackingResult, setTrackingResult] = useState(null);
  const [trackingError, setTrackingError] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedText, setCopiedText] = useState('');

  const handleTrackResi = async (e, overrideResi) => {
    if (e) e.preventDefault();
    const targetResi = (overrideResi !== undefined ? overrideResi : trackingResi).trim().toUpperCase();
    if (!targetResi) {
      setTrackingError('Silakan masukkan nomor resi kiriman Anda terlebih dahulu.');
      setTrackingResult(null);
      setIsTrackingModalOpen(true);
      return;
    }

    setTrackingLoading(true);
    setTrackingError('');
    setTrackingResult(null);
    setIsTrackingModalOpen(true);

    try {
      const res = await api.get(`/public/track-resi?resi=${encodeURIComponent(targetResi)}`);
      setTrackingResult(res.data);
    } catch (err) {
      setTrackingError(
        err.response?.data?.message || 'Nomor resi tidak ditemukan atau terjadi gangguan koneksi.'
      );
    } finally {
      setTrackingLoading(false);
    }
  };

  // Auto-buka pelacakan jika user membuka link share ?resi=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedResi = params.get('resi');
    if (sharedResi) {
      setTrackingResi(sharedResi.toUpperCase());
      handleTrackResi(null, sharedResi);
    }
  }, []);

  //pelacakan end

  // Bersihkan sisa sesi login saat masuk ke halaman ini
  useEffect(() => {
    const hardPurgeNow = () => {
      const savedIdleTime = localStorage.getItem('max_idle_time');
      sessionStorage.clear();

      const targetedKeys = [
        'token', 'active_agen_id', 'kode_cabang', 'role_akses',
        'user_name', 'username', 'selected_pt', 'pt_id', 'active_corporate',
        'profile_kode_cabang', 'profileimage'
      ];

      targetedKeys.forEach(key => localStorage.removeItem(key));

      if (savedIdleTime) {
        localStorage.setItem('max_idle_time', savedIdleTime);
      }
    };

    hardPurgeNow();
    const intervalPurge = setInterval(hardPurgeNow, 50);
    const timeoutStop = setTimeout(() => clearInterval(intervalPurge), 300);

    return () => {
      clearInterval(intervalPurge);
      clearTimeout(timeoutStop);
    };
  }, []);

  useEffect(() => {
    api.get('/public/login-banner')
      .then((res) => {
        let bannerList = res.data?.banners || [];

        const activeBanners = bannerList.filter(b => (typeof b === 'object' ? b.url : b));

        if (activeBanners.length > 0) {
          const backendHost = api.defaults.baseURL
            ? api.defaults.baseURL.replace(/\/api\/?$/, '')
            : `${window.location.protocol}//${window.location.hostname}:9090`;

          const dynamicSlides = activeBanners.map((item, idx) => {
            const rawUrl = typeof item === 'object' ? item.url : item;
            const matchUpload = rawUrl.match(/\/uploads\/.*$/);
            const cleanPath = matchUpload ? matchUpload[0] : rawUrl;
            const fullUrl = cleanPath.startsWith('/uploads') ? `${backendHost}${cleanPath}` : cleanPath;

            return {
              id: idx + 1,
              bgImage: fullUrl,
              tag: item.tag || `DAKOTA PROMO #${idx + 1}`,
              title: item.title || 'Layanan Pengiriman',
              highlight: item.highlight || 'Cepat & Aman',
              desc: item.desc || 'Pengiriman barang ke seluruh Nusantara dengan rute terluas.'
            };
          });

          setSlides(dynamicSlides);
        }
      })
      .catch((err) => console.log('Menggunakan slide default:', err));
  }, []);

  // Auto-play Slider Carousel tiap 6 detik
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  // Manajemen Modal Warning & Pembatasan Percobaan Login
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    message: '',
    countdown: 0
  });

  const getFailedAttempts = () => parseInt(localStorage.getItem('failedAttempts') || '0', 10);
  const setFailedAttempts = (count) => localStorage.setItem('failedAttempts', count.toString());
  const setLockedUntil = (timestamp) => localStorage.setItem('lockedUntil', timestamp.toString());
  const setIsBlocked = (status) => localStorage.setItem('isBlocked', status.toString());

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await api.post('/login', {
        email: email,
        password: password,
        pt_id: selectedPT
      });

      const { token, user, pt_id, active_agen_id, active_agen_nama } = response.data;
      const finalPT = pt_id || user?.pt_id || selectedPT;

      const savedIdleTime = localStorage.getItem('max_idle_time');
      const keysToClear = [
        'token', 'user_name', 'username', 'selected_pt', 'pt_id',
        'active_corporate', 'role_akses', 'kode_cabang', 'active_agen_id'
      ];
      keysToClear.forEach(k => localStorage.removeItem(k));

      if (savedIdleTime) {
        localStorage.setItem('max_idle_time', savedIdleTime);
      } else {
        localStorage.setItem('max_idle_time', (3 * 60 * 1000).toString());
      }

      // Pemetaan Corporate
      let corpName = 'DLI';
      if (finalPT === 'A') corpName = 'DBS';
      else if (finalPT === 'B') corpName = 'DLB';
      else if (finalPT === 'C') corpName = 'DLI';

      localStorage.setItem('token', token);
      localStorage.setItem('user_name', user?.realname || user?.real_name || 'User');
      localStorage.setItem('username', user?.username || 'user');
      localStorage.setItem('selected_pt', finalPT);
      localStorage.setItem('pt_id', finalPT);
      localStorage.setItem('active_corporate', corpName);

      const userRole = user?.usertype || user?.user_type || 'U';
      localStorage.setItem('role_akses', userRole);

      const resolvedAgenId = active_agen_id || user?.agen_id || user?.agent_code || '1';
      const resolvedAgenNama = active_agen_nama || user?.agen_nama || '';

      if (userRole === 'S' || user?.all_cabangyn === 'Y') {
        localStorage.setItem('kode_cabang', 'PUSAT DAKOTA');
        localStorage.setItem('active_agen_id', String(resolvedAgenId));
        localStorage.setItem('active_agen_nama', 'PUSAT DAKOTA');
      } else {
        const cabangsArr = Array.isArray(user?.cabangs) ? user.cabangs : [];
        const rawCabangString = user?.kode_cabang || cabangsArr.join(', ') || '';

        if (rawCabangString !== '' || resolvedAgenNama !== '') {
          const firstCleanCabang = rawCabangString ? rawCabangString.split(',')[0].trim() : resolvedAgenId;
          localStorage.setItem('kode_cabang', rawCabangString || firstCleanCabang);
          localStorage.setItem('active_agen_id', String(resolvedAgenId || firstCleanCabang));
          localStorage.setItem('active_agen_nama', resolvedAgenNama || firstCleanCabang);
        } else {
          localStorage.setItem('kode_cabang', 'EMPTY');
          localStorage.setItem('active_agen_id', 'EMPTY');
          localStorage.setItem('active_agen_nama', 'EMPTY');
        }
      }

      localStorage.removeItem('failedAttempts');
      localStorage.removeItem('lockedUntil');
      localStorage.removeItem('isBlocked');

      const normalizedRole = String(userRole).toUpperCase().trim();
      if (normalizedRole === 'D') {
        navigate('/operasional/driver-portal');
      } else if (normalizedRole === 'C') {
        navigate('/operasional/scan-surat-tugas');
      } else {
        navigate('/dashboard');
      }
    } catch (error) {
      console.error('Login Gagal:', error.response?.data?.message || error.message);
      const attempts = getFailedAttempts() + 1;
      setFailedAttempts(attempts);

      const errorMessage = error.response?.data?.message?.toLowerCase() || '';

      if (attempts >= 7) {
        setIsBlocked(true);
        setModalConfig({
          isOpen: true,
          message: 'Terlalu banyak percobaan login.\nUntuk sementara, akses dari IP kamu diblokir.\nSilakan hubungi Admin untuk bantuan lebih lanjut.',
          countdown: 0
        });
      } else if (attempts === 6) {
        setLockedUntil(Date.now() + 180000);
        setModalConfig({
          isOpen: true,
          message: 'Kamu telah melakukan 6 kali percobaan login.\nSilakan coba kembali dalam\n{time}.',
          countdown: 180
        });
      } else if (attempts === 3) {
        setLockedUntil(Date.now() + 60000);
        setModalConfig({
          isOpen: true,
          message: 'Kamu telah melakukan 3 kali percobaan login.\nSilakan coba kembali dalam\n{time}.',
          countdown: 60
        });
      } else {
        let specificError = 'Email atau Password yang kamu masukkan tidak sesuai';
        if (errorMessage.includes('user') || errorMessage.includes('email') || errorMessage.includes('not found')) {
          specificError = 'Email yang kamu masukkan tidak sesuai';
        } else if (errorMessage.includes('password') || errorMessage.includes('wrong')) {
          specificError = 'Password yang kamu masukkan tidak sesuai';
        }
        setModalConfig({
          isOpen: true,
          message: specificError,
          countdown: 0
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const closeWarningModal = () => {
    setModalConfig(prev => ({ ...prev, isOpen: false }));
  };

  return (
    <div className="relative w-full h-screen overflow-hidden font-sans bg-slate-950 select-none">

      {/* NAVBAR */}
      <nav className="absolute top-0 left-0 w-full z-30 px-6 lg:px-16 py-5 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/30 to-transparent">
        <div className="flex items-center gap-3 cursor-pointer">
          <img
            src={logoDakota}
            alt="Dakota Cargo Logo"
            className="h-10 lg:h-12 w-auto object-contain drop-shadow-md"
          />
          <div className="flex flex-col">
            <span className="text-white text-xl lg:text-2xl font-black tracking-wider uppercase leading-none font-['Inter'] drop-shadow">
              DAKOTA CARGO
            </span>
            <span className="text-sky-300 text-[10px] tracking-widest font-bold uppercase mt-1">
              LOGISTICS & TRANSPORTATION
            </span>
          </div>
        </div>

        <button
          onClick={() => setIsLoginModalOpen(true)}
          className="px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm tracking-wide shadow-lg hover:shadow-blue-500/50 transition-all duration-300 transform hover:-translate-y-0.5 active:scale-95 flex items-center gap-2 cursor-pointer"
        >
          <span>Masuk Sistem</span>
          <ArrowRight size={16} />
        </button>
      </nav>

      {/* HERO CAROUSEL */}
      <div className="relative w-full h-full overflow-hidden">
        {slides.map((slide, index) => {
          const isActive = index === currentSlide;

          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
            >
              <img
                src={slide.bgImage}
                alt={slide.title}
                className={`w-full h-full object-cover transform duration-[8000ms] ease-out ${isActive ? 'scale-105' : 'scale-100'
                  }`}
              />

              <div className="absolute inset-0 bg-gradient-to-r from-[#060315]/95 via-[#060315]/75 to-transparent" />

              <div className="absolute inset-0 flex items-center px-8 lg:px-24">
                <div className="max-w-2xl text-white space-y-4">
                  <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-sky-400 text-xs font-bold tracking-widest uppercase transition-all duration-700 delay-200 ${isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                    }`}>
                    <ShieldCheck size={14} />
                    {slide.tag}
                  </div>

                  <h2 className={`text-4xl lg:text-6xl font-black leading-tight tracking-tight transition-all duration-700 delay-300 ${isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                    }`}>
                    {slide.title} <span className="text-sky-400">{slide.highlight}</span>
                  </h2>

                  <p className={`text-slate-300 text-sm lg:text-base leading-relaxed transition-all duration-700 delay-500 ${isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                    }`}>
                    {slide.desc}
                  </p>

                  <div className={`pt-4 flex flex-wrap items-center gap-3 transition-all duration-700 delay-700 ${isActive ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                    }`}>
                    <button
                      type="button"
                      onClick={() => {
                        setTrackingError('');
                        setIsTrackingModalOpen(true);
                      }}
                      className="px-8 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-sm tracking-wider uppercase shadow-xl hover:shadow-blue-500/40 transition-all duration-300 transform hover:-translate-y-0.5 active:scale-95 cursor-pointer flex items-center gap-2.5"
                    >
                      <Truck size={18} />
                      <span>Lacak Kiriman Anda</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Panah Carousel */}
        <button
          onClick={() => setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length)}
          className="absolute left-6 top-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-full bg-white/10 hover:bg-white/30 text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all cursor-pointer"
        >
          <ChevronLeft size={24} />
        </button>
        <button
          onClick={() => setCurrentSlide((prev) => (prev + 1) % slides.length)}
          className="absolute right-6 top-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-full bg-white/10 hover:bg-white/30 text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all cursor-pointer"
        >
          <ChevronRight size={24} />
        </button>

        {/* Indikator Slider */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex gap-2.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentSlide(idx)}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${idx === currentSlide ? 'w-8 bg-sky-400' : 'w-2 bg-white/40'
                }`}
            />
          ))}
        </div>
      </div>

      {/* MODAL LOGIN POP-UP HALUS */}
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-all duration-500 ${isLoginModalOpen
          ? 'opacity-100 pointer-events-auto backdrop-blur-md bg-black/60'
          : 'opacity-0 pointer-events-none backdrop-blur-none bg-transparent'
          }`}
      >
        <div
          className={`relative w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100 transition-all duration-500 transform ${isLoginModalOpen ? 'scale-100 translate-y-0' : 'scale-95 translate-y-8'
            }`}
        >
          {/* Header Popup Login */}
          <div className="px-6 py-4 bg-[#004b84] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Truck size={20} />
              <span className="font-black text-sm uppercase tracking-wider">LOGIN PORTAL DAKOTA</span>
            </div>
            <button
              onClick={() => setIsLoginModalOpen(false)}
              className="p-1 rounded-lg text-white hover:bg-white/20 transition cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {/* Form Login */}
          <div className="p-7 space-y-4">
            <div>
              <h3 className="text-xl font-black text-slate-800">Selamat Datang</h3>
              <p className="text-xs text-slate-500 font-medium">Silakan masuk menggunakan akun Dakota Anda</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">

              {/* Pilihan Corporate */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Perusahaan (Corporate) :</label>
                <div className="relative">
                  <Building2 size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <select
                    value={selectedPT}
                    onChange={(e) => setSelectedPT(e.target.value)}
                    disabled={isLoading}
                    className="w-full pl-10 pr-4 py-2.5 border-2 border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:border-blue-500 transition appearance-none bg-white cursor-pointer"
                  >
                    <option value="A">PT Dakota Buana Sarana (DBS)</option>
                    <option value="B">PT Dakota Lintas Buana (DLB)</option>
                    <option value="C">PT Dakota Logistik Indonesia (DLI)</option>
                  </select>
                </div>
              </div>

              {/* Input Username / Email */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Username / Email :</label>
                <div className="relative">
                  <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    placeholder="Masukkan username atau email..."
                    className="w-full pl-10 pr-4 py-2.5 border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-800 outline-none focus:border-blue-500 transition"
                  />
                </div>
              </div>

              {/* Input Password */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Password :</label>
                <div className="relative">
                  <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    placeholder="Masukkan password Anda..."
                    className="w-full pl-10 pr-10 py-2.5 border-2 border-slate-200 rounded-xl text-sm font-medium text-slate-800 outline-none focus:border-blue-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Tombol Masuk */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 mt-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm uppercase tracking-wider shadow-lg hover:shadow-blue-500/30 transition-all transform active:scale-95 cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                <span>{isLoading ? 'Memproses...' : 'Masuk Sekarang'}</span>
                {!isLoading && <ArrowRight size={18} />}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* MODAL POP-UP LACAK KIRIMAN (GAYA ELEGAN SEPERTI FORM LOGIN) */}
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-all duration-500 select-text ${isTrackingModalOpen
          ? 'opacity-100 pointer-events-auto backdrop-blur-md bg-black/60'
          : 'opacity-0 pointer-events-none backdrop-blur-none bg-transparent'
          }`}
      >
        <div
          className={`relative w-full ${trackingResult ? 'max-w-4xl' : 'max-w-md'} bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100 transition-all duration-500 transform flex flex-col max-h-[90vh] ${isTrackingModalOpen ? 'scale-100 translate-y-0' : 'scale-95 translate-y-8'
            }`}
        >
          {/* Header Popup (Persis Header Login Portal Dakota) */}
          <div className="px-6 py-4 bg-[#004b84] text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <Truck size={20} />
              <span className="font-black text-sm uppercase tracking-wider">LACAK KIRIMAN DAKOTA</span>
            </div>
            <button
              type="button"
              onClick={() => setIsTrackingModalOpen(false)}
              className="p-1 rounded-lg text-white hover:bg-white/20 transition cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {/* Body Popup */}
          <div className="p-7 overflow-y-auto space-y-4 text-xs text-slate-800 flex-1">
            <div>
              <h3 className="text-xl font-black text-slate-800">Lacak Kiriman Anda</h3>
              <p className="text-xs text-slate-500 font-medium">
                Masukkan nomor resi BTT atau nomor surat jalan untuk melihat posisi paket
              </p>
            </div>

            {/* Form Input Nomor Resi */}
            <form onSubmit={handleTrackResi} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 uppercase">Nomor Resi / No. BTT :</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={trackingResi}
                    onChange={(e) => setTrackingResi(e.target.value.toUpperCase())}
                    placeholder="Contoh: 001082026C002314"
                    className="flex-1 px-4 py-2.5 border-2 border-slate-200 rounded-xl font-mono font-bold text-sm text-slate-800 uppercase outline-none focus:border-blue-500 transition bg-white"
                  />
                  <button
                    type="submit"
                    disabled={trackingLoading}
                    className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider shadow-md transition-all transform active:scale-95 cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 shrink-0"
                  >
                    <span>{trackingLoading ? 'Melacak...' : 'Lacak Sekarang'}</span>
                    {!trackingLoading && <ArrowRight size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <ShieldCheck size={14} className="text-blue-600 shrink-0" />
                <span>Pastikan nomor resi terdaftar dalam sistem kami untuk menghindari penipuan.</span>
              </div>
            </form>

            {/* Hasil Pelacakan */}
            {trackingLoading && (
              <div className="py-8 text-center space-y-2 border-t border-slate-100">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="font-bold text-slate-500">Mencari riwayat perjalanan kiriman...</p>
              </div>
            )}

            {!trackingLoading && trackingError && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-1">
                <p className="font-bold text-rose-600 text-xs">{trackingError}</p>
              </div>
            )}

            {!trackingLoading && trackingResult && (
              <div className="space-y-4 pt-3 border-t border-slate-200">
                {/* Peringatan jika BTT Dibatalkan (BTTT_AktifYN = 'N') */}
                {!trackingResult.is_active && (
                  <div className="p-4 bg-rose-50 border-2 border-rose-300 rounded-xl text-center text-rose-800 font-bold space-y-1">
                    <div>MOHON MAAF, PENGIRIMAN DIBATALKAN.</div>
                    <div className="text-[11px]">
                      Mohon hubungi Marketing <b>{trackingResult.agen_asal}</b>
                      {trackingResult.agen_phones?.length > 0 && ` (${trackingResult.agen_phones.join(' / ')})`} untuk informasi lebih lanjut.
                    </div>
                  </div>
                )}

                {/* Ringkasan Pengiriman */}
                {trackingResult.summary && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Pengirim / Asal</span>
                        <span className="font-black text-slate-800 uppercase block">{trackingResult.summary.asal_name}</span>
                        <span className="text-[11px] text-slate-500">{trackingResult.summary.asal_kota}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Penerima / Tujuan</span>
                        <span className="font-black text-slate-800 uppercase block">{trackingResult.summary.tujuan_nama}</span>
                        <span className="text-[11px] text-slate-500">{trackingResult.summary.tujuan_kota}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tabel Riwayat Perjalanan */}
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-[#004b84] text-white uppercase text-[11px]">
                      <tr>
                        <th className="p-3 w-44">TANGGAL</th>
                        <th className="p-3">KETERANGAN</th>
                        <th className="p-3 w-48">POSISI BARANG</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold">
                      {(trackingResult.timeline || []).map((item, idx) => (
                        <tr key={idx} className={idx === 0 ? 'bg-sky-50/70' : idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}>
                          <td className="p-3 font-mono text-slate-700 whitespace-nowrap">
                            {item.tanggal} {item.jam && <span className="text-slate-400">[{item.jam}]</span>}
                          </td>
                          <td className="p-3 text-slate-800 leading-relaxed select-text">
                            {(() => {
                              const match = item.keterangan?.match(/^(Barang Diloper (?:Ulang )?Oleh Petugas\s*:\s*)(.+)$/i);
                              if (match) {
                                const prefix = match[1];
                                const kode = match[2].trim();
                                const isCopied = copiedText === kode;
                                return (
                                  <span className="inline-flex flex-wrap items-center gap-1.5">
                                    <span>{prefix}</span>
                                    <code className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-bold text-slate-900 select-all">
                                      {kode}
                                    </code>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard?.writeText(kode);
                                        setCopiedText(kode);
                                        setTimeout(() => setCopiedText(''), 2000);
                                      }}
                                      className="px-2 py-0.5 text-[10px] font-bold rounded bg-sky-100 hover:bg-sky-200 text-sky-800 transition cursor-pointer"
                                      title="Salin nomor manifes"
                                    >
                                      {isCopied ? 'Tersalin!' : 'Copy'}
                                    </button>
                                  </span>
                                );
                              }
                              return item.keterangan;
                            })()}
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-2.5 py-1 rounded-md text-[11px] font-black uppercase inline-block ${item.is_delivered
                                ? 'bg-emerald-100 text-emerald-700'
                                : idx === 0
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-slate-100 text-slate-700'
                                }`}
                            >
                              {item.posisi || '-'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Tombol Bagikan & Tutup */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className="text-[11px] text-slate-400 font-medium">
                    Riwayat pelacakan resi tersedia hingga 180 hari sejak tanggal pengiriman.
                  </span>
                  <div className="flex gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        const shareUrl = `${window.location.origin}/?resi=${encodeURIComponent(trackingResult.resi)}`;
                        navigator.clipboard?.writeText(shareUrl);
                        setCopiedShare(true);
                        setTimeout(() => setCopiedShare(false), 2000);
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase transition cursor-pointer"
                    >
                      {copiedShare ? 'Link Tersalin!' : 'Bagikan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsTrackingModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-bold text-xs uppercase transition cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL PERINGATAN SALAH LOGIN / COOLDOWN */}
      <WarningModal
        isOpen={modalConfig.isOpen}
        message={modalConfig.message}
        countdown={modalConfig.countdown}
        onClose={closeWarningModal}
      />
    </div>
  );
};

export default Login;