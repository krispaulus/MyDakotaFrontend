import React, { useState, useEffect, useRef } from 'react';
import {
    X, Save, Calendar, MapPin, FileText, User, Layers,
    Search, QrCode, Trash2, CheckSquare, Square, Loader2, AlertCircle
} from 'lucide-react';
import api from '../api/axios';
import Swal from 'sweetalert2';

const TambahPengembalianSuratJalan = ({ onClose, isDarkMode = false, editId = null }) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const defaultCabang = localStorage.getItem('active_agen_nama') || 'DLI PUSAT';

    // State Form Utama (Mengikuti formLoper di mkt_t_kembaliSJ_a.asp)
    const [tanggal, setTanggal] = useState(todayStr);
    const [pengirim, setPengirim] = useState(defaultCabang);
    const [keterangan, setKeterangan] = useState('');
    const [customerId, setCustomerId] = useState('');
    const [invYN, setInvYN] = useState('N'); // 'N' = TIDAK, 'Y' = YA
    const [lampDO, setLampDO] = useState('0'); // '0' = -, '1' = ASLI, '2' = COPY(ORI)

    // State Master Customer & Live Search Suggestion
    const [customerOptions, setCustomerOptions] = useState([]);
    const [customerSearch, setCustomerSearch] = useState('');
    const [showCustDropdown, setShowCustDropdown] = useState(false);
    const custDropdownRef = useRef(null);

    // State 3 Mode Pilihan Surat Jalan: '' | 'sj' | 'btt' | 'scan'
    const [optionMode, setOptionMode] = useState('');
    const [tglAwal, setTglAwal] = useState(todayStr);
    const [tglAkhir, setTglAkhir] = useState(todayStr);

    // State Scan Barcode BTT
    const [scanInput, setScanInput] = useState('');
    const [scanWarning, setScanWarning] = useState(false);
    const scanInputRef = useRef(null);

    // State Tabel Data Surat Jalan / BTT
    const [sjRows, setSjRows] = useState([]);
    const [selectedKeys, setSelectedKeys] = useState(new Set());
    const [loadingSJ, setLoadingSJ] = useState(false);
    const [saving, setSaving] = useState(false);

    // Load Seluruh Master Customer
    useEffect(() => {
        const fetchCustomers = async () => {
            try {
                const token = localStorage.getItem('token');
                const res = await api.get('/master/customer/active-list', {
                    headers: { Authorization: `Bearer ${token}` }
                }).catch(() => api.get('/customer', {
                    headers: { Authorization: `Bearer ${token}` }
                }));

                const list = res.data?.data || res.data || [];
                setCustomerOptions(Array.isArray(list) ? list : []);
            } catch (err) {
                console.error("Gagal memuat daftar customer:", err);
            }
        };
        fetchCustomers();
    }, []);

    // Tutup dropdown customer jika klik di luar
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (custDropdownRef.current && !custDropdownRef.current.contains(e.target)) {
                setShowCustDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (!editId) return;
        const loadEditData = async () => {
            setLoadingSJ(true);
            try {
                const token = localStorage.getItem('token');
                const res = await api.get(`/marketing/kembali-sj/detail/${encodeURIComponent(editId)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (res.data?.status === 'success') {
                    const h = res.data.header || {};
                    const d = Array.isArray(res.data.details) ? res.data.details : [];
                    setTanggal(h.mkt_t_kembalisj_tanggal || todayStr);
                    setKeterangan(h.mkt_t_kembalisj_keterangan || '');
                    setCustomerId(h.mkt_t_kembalisj_custid || '');
                    setCustomerSearch((h.cust_name || '').toUpperCase());
                    setInvYN(h.inv_yn || 'N');
                    setLampDO(h.lamp_do || '0');
                    setSjRows(d);
                    setSelectedKeys(new Set(d.map(r => `${r.no_sj}#${r.no_btt}`)));
                    setOptionMode('scan'); // Agar tombol hapus per baris aktif saat edit
                }
            } catch (err) {
                Swal.fire('Gagal', 'Gagal memuat data untuk diedit', 'error');
            } finally {
                setLoadingSJ(false);
            }
        };
        loadEditData();
    }, [editId]);

    // Filter customer berdasarkan ketikan user
    const filteredCustomers = customerOptions.filter(c => {
        const q = customerSearch.trim().toLowerCase();
        if (!q) return true;
        const id = String(c.cust_id || c.Cust_ID || '').toLowerCase();
        const name = String(c.cust_name || c.Cust_Name || '').toLowerCase();
        return name.includes(q) || id.includes(q);
    });

    const handleSelectCustomer = (cust) => {
        const id = cust.cust_id || cust.Cust_ID;
        const name = (cust.cust_name || cust.Cust_Name || '').toUpperCase();
        setCustomerId(id);
        setCustomerSearch(name);
        setShowCustDropdown(false);
        setSjRows([]);
        setSelectedKeys(new Set());
        setScanWarning(false);
    };

    // Ganti Mode Radio Button (Pertahankan baris yang sudah dicentang agar tidak hilang saat mode Edit)
    const handleSelectMode = (mode) => {
        setOptionMode(mode);
        setScanWarning(false);
        setScanInput('');

        // Pertahankan hanya baris yang sudah dicentang
        setSjRows(prev => prev.filter(r => selectedKeys.has(`${r.no_sj}#${r.no_btt}`)));

        if (mode === 'scan') {
            setTimeout(() => {
                if (scanInputRef.current) scanInputRef.current.focus();
            }, 100);
        }
    };

    // Cari Data by Surat Jalan (showDN) atau by BTT (showBTT)
    const handleCariData = async () => {
        if (!customerId) {
            return Swal.fire({
                icon: 'warning',
                title: 'Pilih Customer',
                text: 'Silakan pilih Customer / Pelanggan terlebih dahulu!',
                customClass: { container: 'z-[999999]' }
            });
        }

        setLoadingSJ(true);
        setScanWarning(false);
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/marketing/kembali-sj/available', {
                params: {
                    customer_id: customerId,
                    mode: optionMode,
                    tgla: tglAwal,
                    tgle: tglAkhir
                },
                headers: { Authorization: `Bearer ${token}` }
            });

            const rows = Array.isArray(res.data?.data) ? res.data.data : [];
            setSjRows(prev => {
                const keptChecked = prev.filter(r => selectedKeys.has(`${r.no_sj}#${r.no_btt}`));
                const existingKeys = new Set(keptChecked.map(r => `${r.no_sj}#${r.no_btt}`));
                const newItems = rows.filter(r => !existingKeys.has(`${r.no_sj}#${r.no_btt}`));
                return [...keptChecked, ...newItems];
            });

            if (rows.length === 0) {
                Swal.fire({
                    icon: 'info',
                    title: 'Data Kosong',
                    text: 'Tidak ditemukan Surat Jalan / BTT yang belum dikembalikan pada rentang tanggal tersebut.',
                    customClass: { container: 'z-[999999]' }
                });
            }
        } catch (err) {
            console.error("Gagal memuat data SJ:", err);
            Swal.fire({
                icon: 'error',
                title: 'Gagal',
                text: err.response?.data?.message || 'Gagal mengambil daftar Surat Jalan',
                customClass: { container: 'z-[999999]' }
            });
        } finally {
            setLoadingSJ(false);
        }
    };

    // Scan Barcode BTT
    const handleScanBarcode = async (rawCode) => {
        const bttCode = (rawCode || '').trim();
        if (!bttCode) return;

        if (!customerId) {
            setScanInput('');
            return Swal.fire({
                icon: 'warning',
                title: 'Pilih Customer',
                text: 'Pilih Customer / Pelanggan terlebih dahulu sebelum melakukan scan BTT!',
                customClass: { container: 'z-[999999]' }
            });
        }

        setLoadingSJ(true);
        setScanInput('');
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/marketing/kembali-sj/available', {
                params: {
                    customer_id: customerId,
                    mode: 'scan',
                    bttid: bttCode
                },
                headers: { Authorization: `Bearer ${token}` }
            });

            const newRows = Array.isArray(res.data?.data) ? res.data.data : [];
            if (newRows.length === 0) {
                setScanWarning(true);
            } else {
                setScanWarning(false);
                setSjRows(prev => {
                    const existingKeys = new Set(prev.map(r => `${r.no_sj}#${r.no_btt}`));
                    const filteredNew = newRows.filter(r => !existingKeys.has(`${r.no_sj}#${r.no_btt}`));
                    return [...prev, ...filteredNew];
                });
                setSelectedKeys(prev => {
                    const updated = new Set(prev);
                    newRows.forEach(r => updated.add(`${r.no_sj}#${r.no_btt}`));
                    return updated;
                });
            }
        } catch (err) {
            console.error("Error scan BTT:", err);
            setScanWarning(true);
        } finally {
            setLoadingSJ(false);
            setTimeout(() => {
                if (scanInputRef.current) scanInputRef.current.focus();
            }, 50);
        }
    };

    // Toggle Checkbox Baris
    const handleToggleRow = (row) => {
        const key = `${row.no_sj}#${row.no_btt}`;
        setSelectedKeys(prev => {
            const next = new Set(prev);
            const willCheck = !next.has(key);

            if (optionMode === 'btt' && row.no_btt) {
                sjRows.forEach(r => {
                    if (r.no_btt === row.no_btt) {
                        const rKey = `${r.no_sj}#${r.no_btt}`;
                        if (willCheck) next.add(rKey);
                        else next.delete(rKey);
                    }
                });
            } else {
                if (willCheck) next.add(key);
                else next.delete(key);
            }
            return next;
        });
    };

    const handleToggleAll = () => {
        if (selectedKeys.size === sjRows.length && sjRows.length > 0) {
            setSelectedKeys(new Set());
        } else {
            setSelectedKeys(new Set(sjRows.map(r => `${r.no_sj}#${r.no_btt}`)));
        }
    };

    const handleRemoveScannedRow = (row) => {
        const key = `${row.no_sj}#${row.no_btt}`;
        setSjRows(prev => prev.filter(r => `${r.no_sj}#${r.no_btt}` !== key));
        setSelectedKeys(prev => {
            const next = new Set(prev);
            next.delete(key);
            return next;
        });
    };

    // Submit Simpan Pengembalian Surat Jalan
    const handleSaveSubmit = async (e) => {
        e.preventDefault();

        if (!customerId) {
            return Swal.fire({
                icon: 'warning',
                title: 'Customer Wajib Dipilih',
                text: 'Silakan pilih Customer / Pelanggan dari daftar suggestion terlebih dahulu!',
                customClass: { container: 'z-[999999]' }
            });
        }

        const chosenList = sjRows
            .filter(r => selectedKeys.has(`${r.no_sj}#${r.no_btt}`))
            .map(r => ({ no_sj: r.no_sj, no_btt: r.no_btt }));

        if (chosenList.length === 0) {
            return Swal.fire({
                icon: 'warning',
                title: 'Belum Ada Surat Jalan Dipilih',
                text: 'Silakan centang minimal 1 Nomor Surat Jalan sebelum menyimpan!',
                customClass: { container: 'z-[999999]' }
            });
        }

        setSaving(true);
        try {
            const token = localStorage.getItem('token');
            const payload = {
                customer_id: customerId,
                tanggal: tanggal,
                pengirim: pengirim,
                keterangan: keterangan.toUpperCase(),
                inv_yn: invYN,
                lamp_do: lampDO,
                list_sj: chosenList
            };

            const res = editId
                ? await api.put(`/marketing/kembali-sj/${encodeURIComponent(editId)}`, payload, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                : await api.post('/marketing/kembali-sj', payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });

            Swal.fire({
                icon: 'success',
                title: editId ? 'Berhasil Diperbarui!' : 'Berhasil Disimpan!',
                text: res.data?.message || 'Data pengembalian surat jalan berhasil disimpan.',
                confirmButtonColor: '#059669',
                customClass: { container: 'z-[999999]' }
            }).then(() => {
                if (onClose) onClose();
            });
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Gagal Menyimpan',
                text: err.response?.data?.message || 'Terjadi kesalahan saat menyimpan data pengembalian SJ',
                customClass: { container: 'z-[999999]' }
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-6 space-y-5 font-sans text-slate-800">
            {/* HEADER MODAL */}
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                    <h2 className="text-xl font-black text-emerald-600 tracking-wide uppercase">
                        {editId
                            ? `EDIT DATA PENGEMBALIAN SURAT JALAN (${editId})`
                            : 'TAMBAH DATA PENGEMBALIAN SURAT JALAN CUSTOMER'}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                        Pembuatan manifes serah terima berkas dokumen loper balik kargo
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                >
                    <X size={20} />
                </button>
            </div>

            <form onSubmit={handleSaveSubmit} className="space-y-5">
                {/* CARD 1: PEMBUATAN PENGEMBALIAN SURAT JALAN */}
                <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                    <div className="flex items-center gap-2 text-indigo-700 font-black text-xs uppercase tracking-wider border-b border-slate-100 pb-2.5">
                        <FileText size={15} /> PEMBUATAN PENGEMBALIAN SURAT JALAN
                    </div>

                    {/* Baris 1: Tanggal Pengembalian, Pengirim, dan Keterangan Memo (diperlebar 2 kolom) */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-bold">
                        <div>
                            <label className="block mb-1.5 text-slate-500 uppercase">
                                <Calendar size={12} className="inline mr-1" /> TANGGAL PENGEMBALIAN
                            </label>
                            <input
                                type="date"
                                required
                                value={tanggal}
                                onChange={e => setTanggal(e.target.value)}
                                className="w-full h-11 px-3 border border-slate-200 rounded-xl font-bold text-slate-800 bg-white outline-none focus:border-indigo-500"
                            />
                        </div>

                        <div>
                            <label className="block mb-1.5 text-slate-500 uppercase">
                                <MapPin size={12} className="inline mr-1" /> PENGIRIM
                            </label>
                            <input
                                type="text"
                                readOnly
                                value={pengirim}
                                className="w-full h-11 px-3 border border-slate-200 rounded-xl font-bold text-slate-700 bg-slate-50 outline-none cursor-not-allowed uppercase"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block mb-1.5 text-slate-500 uppercase">
                                <FileText size={12} className="inline mr-1" /> KETERANGAN MEMO
                            </label>
                            <input
                                type="text"
                                placeholder="Masukkan catatan keterangan..."
                                value={keterangan}
                                onChange={e => setKeterangan(e.target.value.toUpperCase())}
                                className="w-full h-11 px-3 border border-slate-200 rounded-xl font-medium text-slate-800 bg-white outline-none focus:border-indigo-500 uppercase"
                            />
                        </div>
                    </div>

                    {/* Baris 2: Customer / Pelanggan (Lebar 2 Kolom di Kiri), Invoice Ya/Tidak, & Lampiran Dokumen */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-bold pt-1">
                        {/* CUSTOMER AUTOCOMPLETE (LEBAR & HANYA NAMA CUSTOMER) */}
                        <div className="relative md:col-span-2" ref={custDropdownRef}>
                            <label className="block mb-1.5 text-slate-500 uppercase">
                                <User size={12} className="inline mr-1" /> CUSTOMER / PELANGGAN
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    required
                                    autoComplete="off"
                                    placeholder="Ketik nama customer..."
                                    value={customerSearch}
                                    onFocus={() => setShowCustDropdown(true)}
                                    onChange={e => {
                                        const val = e.target.value.toUpperCase();
                                        setCustomerSearch(val);
                                        setCustomerId('');
                                        setShowCustDropdown(true);
                                        setSjRows([]);
                                        setSelectedKeys(new Set());
                                    }}
                                    className="w-full h-11 pl-3 pr-8 border border-indigo-300 rounded-xl font-bold text-slate-800 bg-white outline-none focus:border-indigo-600 uppercase"
                                />
                                {customerSearch && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setCustomerSearch('');
                                            setCustomerId('');
                                            setSjRows([]);
                                            setSelectedKeys(new Set());
                                            setShowCustDropdown(true);
                                        }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>

                            {showCustDropdown && (
                                <div className="absolute left-0 right-0 top-[70px] bg-white border-2 border-indigo-400 rounded-xl shadow-2xl z-[99999] max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
                                    {filteredCustomers.length === 0 ? (
                                        <div className="p-3 text-slate-400 font-medium text-center">
                                            Customer tidak ditemukan
                                        </div>
                                    ) : (
                                        filteredCustomers.slice(0, 80).map((c, idx) => {
                                            const id = c.cust_id || c.Cust_ID;
                                            const name = (c.cust_name || c.Cust_Name || '').toUpperCase();
                                            return (
                                                <div
                                                    key={idx}
                                                    onMouseDown={() => handleSelectCustomer(c)}
                                                    className={`p-3 hover:bg-indigo-50 cursor-pointer transition ${customerId === id ? 'bg-indigo-50 text-indigo-800' : 'text-slate-700'}`}
                                                >
                                                    <span className="font-bold">🏢 {name}</span>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            )}
                        </div>

                        <div>
                            <label className="block mb-1.5 text-slate-500 uppercase">INVOICE YA / TIDAK :</label>
                            <select
                                value={invYN}
                                onChange={e => setInvYN(e.target.value)}
                                className="w-full h-11 px-3 border border-slate-200 rounded-xl font-bold text-slate-800 bg-white outline-none focus:border-indigo-500 cursor-pointer"
                            >
                                <option value="N">TIDAK</option>
                                <option value="Y">YA</option>
                            </select>
                        </div>

                        <div>
                            <label className="block mb-1.5 text-slate-500 uppercase">LAMPIRAN DOKUMEN :</label>
                            <select
                                value={lampDO}
                                onChange={e => setLampDO(e.target.value)}
                                className="w-full h-11 px-3 border border-slate-200 rounded-xl font-bold text-slate-800 bg-white outline-none focus:border-indigo-500 cursor-pointer"
                            >
                                <option value="0">-</option>
                                <option value="1">ASLI</option>
                                <option value="2">COPY (ORI)</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* CARD 2: DAFTAR NOMOR SURAT JALAN (3 RADIO MODE SEPERTI ASP LAWAS) */}
                <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                    <div className="flex items-center gap-2 text-indigo-700 font-black text-xs uppercase tracking-wider border-b border-slate-100 pb-2.5">
                        <Layers size={15} /> DAFTAR NOMOR SURAT JALAN
                    </div>

                    {/* 3 Pilihan Mode Pencarian */}
                    <div className="p-3.5 bg-slate-50/80 border border-slate-200/80 rounded-xl flex flex-wrap items-center gap-3 text-xs font-bold">
                        <span className="text-slate-600 uppercase mr-1">PILIHAN SURAT JALAN:</span>

                        <label
                            onClick={() => handleSelectMode('sj')}
                            className={`px-3.5 py-2 rounded-xl border flex items-center gap-2 cursor-pointer transition ${optionMode === 'sj'
                                ? 'bg-indigo-50 border-indigo-500 text-indigo-800 shadow-2xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                        >
                            <input
                                type="radio"
                                name="optionbtt"
                                checked={optionMode === 'sj'}
                                onChange={() => { }}
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            Tampilkan SURAT JALAN
                        </label>

                        <label
                            onClick={() => handleSelectMode('btt')}
                            className={`px-3.5 py-2 rounded-xl border flex items-center gap-2 cursor-pointer transition ${optionMode === 'btt'
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-800 shadow-2xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                        >
                            <input
                                type="radio"
                                name="optionbtt"
                                checked={optionMode === 'btt'}
                                onChange={() => { }}
                                className="w-4 h-4 accent-emerald-600 cursor-pointer"
                            />
                            Tampilkan BTT
                        </label>

                        <label
                            onClick={() => handleSelectMode('scan')}
                            className={`px-3.5 py-2 rounded-xl border flex items-center gap-2 cursor-pointer transition ${optionMode === 'scan'
                                ? 'bg-amber-50 border-amber-500 text-amber-900 shadow-2xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                        >
                            <input
                                type="radio"
                                name="optionbtt"
                                checked={optionMode === 'scan'}
                                onChange={() => { }}
                                className="w-4 h-4 accent-amber-600 cursor-pointer"
                            />
                            <QrCode size={14} className="text-amber-600" />
                            TAMBAH DATA DENGAN SCAN BARCODE BTT
                        </label>
                    </div>

                    {/* Panel Filter Rentang Tanggal (Muncul untuk mode 'sj' dan 'btt') */}
                    {(optionMode === 'sj' || optionMode === 'btt') && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold animate-in fade-in duration-150">
                            <div>
                                <label className="block mb-1.5 text-slate-500 uppercase">RANGE TANGGAL :</label>
                                <input
                                    type="date"
                                    value={tglAwal}
                                    onChange={e => setTglAwal(e.target.value)}
                                    className="w-full h-10 px-3 border border-slate-300 rounded-xl bg-white font-bold text-slate-800 outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block mb-1.5 text-slate-500 uppercase">SAMPAI TANGGAL :</label>
                                <input
                                    type="date"
                                    value={tglAkhir}
                                    onChange={e => setTglAkhir(e.target.value)}
                                    className="w-full h-10 px-3 border border-slate-300 rounded-xl bg-white font-bold text-slate-800 outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <button
                                    type="button"
                                    onClick={handleCariData}
                                    disabled={loadingSJ}
                                    className={`w-full h-10 text-white font-bold rounded-xl uppercase flex items-center justify-center gap-2 shadow-xs transition cursor-pointer ${optionMode === 'btt'
                                        ? 'bg-emerald-600 hover:bg-emerald-700'
                                        : 'bg-sky-600 hover:bg-sky-700'
                                        }`}
                                >
                                    {loadingSJ ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
                                    {loadingSJ ? 'MEMUAT DATA...' : 'CARI DATA'}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Panel Scan Barcode BTT (Muncul untuk mode 'scan') */}
                    {optionMode === 'scan' && (
                        <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200 space-y-2 animate-in fade-in duration-150">
                            <label className="block text-xs font-bold text-amber-900 uppercase">
                                SCAN BARCODE BTT MENGGUNAKAN BARCODE SCANNER (TEKAN ENTER) :
                            </label>
                            <div className="flex gap-2">
                                <input
                                    ref={scanInputRef}
                                    type="text"
                                    value={scanInput}
                                    onChange={e => setScanInput(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleScanBarcode(scanInput);
                                        }
                                    }}
                                    placeholder="Arahkan kursor ke sini lalu scan barcode BTT..."
                                    className="flex-1 h-11 px-4 border-2 border-amber-400 rounded-xl bg-white font-mono font-bold text-sm text-slate-900 outline-none focus:border-amber-600"
                                />
                                <button
                                    type="button"
                                    onClick={() => handleScanBarcode(scanInput)}
                                    disabled={loadingSJ}
                                    className="px-5 h-11 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-xs uppercase shadow-xs cursor-pointer"
                                >
                                    {loadingSJ ? 'MENCARI...' : 'TAMBAH BTT'}
                                </button>
                            </div>
                            {scanWarning && (
                                <p className="text-xs font-semibold text-rose-600 flex items-center gap-1.5 pt-1">
                                    <AlertCircle size={14} />
                                    Tidak ditemukan BTT yang sudah diterima untuk customer ini atau BTT ini sudah pernah dibuatkan pengembalian sebelumnya.
                                </p>
                            )}
                        </div>
                    )}

                    {/* Tabel Daftar Surat Jalan / BTT */}
                    {sjRows.length > 0 && (
                        <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-72 overflow-y-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead className="bg-slate-800 text-white text-[11px] font-bold uppercase sticky top-0 z-10">
                                    <tr>
                                        <th className="p-2.5 text-center w-12">
                                            <button type="button" onClick={handleToggleAll} className="cursor-pointer">
                                                {selectedKeys.size === sjRows.length && sjRows.length > 0
                                                    ? <CheckSquare size={15} className="text-emerald-400" />
                                                    : <Square size={15} />}
                                            </button>
                                        </th>
                                        {optionMode === 'scan' && (
                                            <th className="p-2.5 text-center w-20">HAPUS</th>
                                        )}
                                        <th className="p-2.5">NO. BTT</th>
                                        <th className="p-2.5">NO. SURAT JALAN</th>
                                        <th className="p-2.5">TANGGAL KIRIM</th>
                                        <th className="p-2.5">CUSTOMER</th>
                                        <th className="p-2.5">TANGGAL DITERIMA</th>
                                        <th className="p-2.5">PENERIMA</th>
                                        <th className="p-2.5 text-center">COLLY</th>
                                        <th className="p-2.5 text-right">BERAT / VOL</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                                    {sjRows.map((row, idx) => {
                                        const key = `${row.no_sj}#${row.no_btt}`;
                                        const isChecked = selectedKeys.has(key);
                                        return (
                                            <tr
                                                key={idx}
                                                onClick={() => handleToggleRow(row)}
                                                className={`cursor-pointer transition ${isChecked ? 'bg-indigo-50/70' : 'hover:bg-slate-50'}`}
                                            >
                                                <td className="p-2.5 text-center" onClick={e => e.stopPropagation()}>
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => handleToggleRow(row)}
                                                        className="w-4 h-4 accent-indigo-600 cursor-pointer"
                                                    />
                                                </td>
                                                {optionMode === 'scan' && (
                                                    <td className="p-2.5 text-center" onClick={e => e.stopPropagation()}>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveScannedRow(row)}
                                                            className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold rounded-lg text-[11px] flex items-center gap-1 mx-auto cursor-pointer"
                                                        >
                                                            <Trash2 size={12} /> Hapus
                                                        </button>
                                                    </td>
                                                )}
                                                <td className="p-2.5 font-mono font-bold text-indigo-900">{row.no_btt || '-'}</td>
                                                <td className="p-2.5 font-mono font-bold text-sky-700">{row.no_sj}</td>
                                                <td className="p-2.5">{row.tgl_kirim || '-'}</td>
                                                <td className="p-2.5 uppercase font-semibold">{row.customer_name}</td>
                                                <td className="p-2.5">{row.tgl_diterima || '-'}</td>
                                                <td className="p-2.5 uppercase">{row.nama_penerima || '-'}</td>
                                                <td className="p-2.5 text-center font-bold">{row.colly || 1}</td>
                                                <td className="p-2.5 text-right font-mono">{row.berat || 0} / {row.berat_vol || 0}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* FOOTER TOMBOL AKSI */}
                <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-6 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs uppercase shadow-sm transition cursor-pointer"
                    >
                        BATAL
                    </button>

                    <button
                        type="submit"
                        disabled={saving}
                        className="px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-black rounded-xl text-xs uppercase shadow-md flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
                    >
                        <Save size={15} />
                        {saving ? 'MENYIMPAN...' : `SIMPAN DATA (${selectedKeys.size} SJ)`}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default TambahPengembalianSuratJalan;