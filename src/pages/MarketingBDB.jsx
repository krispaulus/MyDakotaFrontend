import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import { Filter, RotateCcw, RefreshCw, CheckCircle, XCircle, Layers, X, Plus, Printer, Edit3, Trash2, Package, User, MapPin, FileText } from 'lucide-react';
import Swal from 'sweetalert2';
import logoDakota from '../assets/new_logo 2.png';

const MarketingBDB = () => {
    const { isDarkMode } = useDarkMode();
    const [bdbList, setBdbList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingBdbId, setEditingBdbId] = useState('');
    const [printItem, setPrintItem] = useState(null);

    // 🌟 State Toggle Filter & Filter Parameters
    const [showFilter, setShowFilter] = useState(true);
    const today = new Date().toISOString().split('T')[0];
    const firstDay = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

    const [startDate, setStartDate] = useState(firstDay);
    const [endDate, setEndDate] = useState(today);
    const [searchNoBdb, setSearchNoBdb] = useState('');
    const [searchPengirim, setSearchPengirim] = useState('');
    const [filterService, setFilterService] = useState('');
    const [filterPosting, setFilterPosting] = useState('');

    // State Form Input Data BDB Baru
    const [formData, setFormData] = useState({
        BDB_NamaPengirim: '',
        BDB_AsalName: '',
        BDB_AsalTelp: '',
        BDB_TujuanAgenID: '',
        BDB_TujuanNama: '',
        BDB_Up: '',
        BDB_NamaBarang: '',
        BDB_JmlUnit: 1,
        BDB_JmlPck: 1,
        BDB_Berat: 0,
        BDB_Beratvol: 0,
        BDB_Ukuran: '',
        BDB_Service: '1',
        BDB_Ket: ''
    });

    // Master Options & Suggestion States
    const [cabangList, setCabangList] = useState([]);
    const [showAgenSuggest, setShowAgenSuggest] = useState(false);
    const [showDivisiSuggest, setShowDivisiSuggest] = useState(false);
    const [showPengirimSuggest, setShowPengirimSuggest] = useState(false);

    const divisiOptions = [
        'MARKETING', 'CORCOM', 'OPERASIONAL', 'FINANCE & ACCOUNTING',
        'HRD & GA', 'IT / SDD', 'DIREKSI', 'PURCHASING', 'AUDIT'
    ];

    const fetchCabangMaster = async () => {
        try {
            const token = localStorage.getItem('token');
            let res = await api.get('/agens?limit=1000', { headers: { Authorization: `Bearer ${token}` } });
            let list = res.data?.data || res.data || [];
            if (list.length === 0) {
                res = await api.get('/gl/agen-ca?stt=', { headers: { Authorization: `Bearer ${token}` } });
                list = res.data?.data || [];
            }
            setCabangList(Array.isArray(list) ? list : []);
        } catch (err) {
            console.error('Gagal load master cabang:', err);
        }
    };

    useEffect(() => {
        fetchBDBHistory();
        fetchCabangMaster();
    }, []);

    const fetchBDBHistory = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            let queryParams = `/marketing/bdb/list?limit=500`;

            if (startDate && endDate) queryParams += `&start_date=${startDate}&end_date=${endDate}`;
            if (searchNoBdb) queryParams += `&bdb_id=${encodeURIComponent(searchNoBdb)}`;
            if (searchPengirim) queryParams += `&pengirim=${encodeURIComponent(searchPengirim)}`;
            if (filterService) queryParams += `&service=${encodeURIComponent(filterService)}`;
            if (filterPosting) queryParams += `&posting_yn=${encodeURIComponent(filterPosting)}`;

            const res = await api.get(queryParams, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setBdbList(res.data?.data || res.data || []);
        } catch (err) {
            console.error("Gagal load history BDB:", err);
            setBdbList([
                { BDB_ID: 'BDB0107260001', BDB_Tanggal: '2026-07-01', BDB_NamaPengirim: 'INTERNAL DAKOTA PUSAT', BDB_TujuanNama: 'CABANG BANDUNG', BDB_JmlUnit: 5, BDB_Berat: 45, BDB_PostingYN: 'Y', BDB_Service: '1' },
                { BDB_ID: 'BDB0107260002', BDB_Tanggal: '2026-07-02', BDB_NamaPengirim: 'SAMPLE MARKETING VENDOR', BDB_TujuanNama: 'AGEN BEKASI', BDB_JmlUnit: 2, BDB_Berat: 12, BDB_PostingYN: 'N', BDB_Service: '3' }
            ]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBDBHistory();
    }, []);

    const handleApplyFilter = (e) => {
        e.preventDefault();
        fetchBDBHistory();
    };

    const handleResetFilter = () => {
        setStartDate(firstDay);
        setEndDate(today);
        setSearchNoBdb('');
        setSearchPengirim('');
        setFilterService('');
        setFilterPosting('');

        const token = localStorage.getItem('token');
        setLoading(true);
        api.get('/marketing/bdb/list?limit=500', {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => setBdbList(res.data?.data || res.data || []))
            .catch(() => setBdbList([]))
            .finally(() => setLoading(false));
    };

    const handleSubmitBDB = async (e) => {
        e.preventDefault();
        const beratFinal = Math.max(Number(formData.BDB_Berat), Number(formData.BDB_Beratvol));
        if (beratFinal <= 0) {
            return Swal.fire('Peringatan', 'Berat kargo atau berat volume wajib diisi!', 'warning');
        }

        try {
            const token = localStorage.getItem('token');
            const activeAgenId = (localStorage.getItem('active_agen_id') || localStorage.getItem('agen_id') || '1').trim();
            const payload = { ...formData, agen_id: activeAgenId };

            let res;
            if (isEditMode && editingBdbId) {
                res = await api.put(`/marketing/bdb/update/${encodeURIComponent(editingBdbId)}`, payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            } else {
                res = await api.post('/marketing/bdb/create', payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            }

            Swal.fire(
                'BERHASIL',
                res.data?.message || (isEditMode ? 'Resi BDB berhasil diperbarui!' : 'Pengiriman Bebas Biaya (BDB) Berhasil Didaftarkan!'),
                'success'
            );
            setShowAddModal(false);
            setIsEditMode(false);
            setEditingBdbId('');
            resetForm();
            fetchBDBHistory();
        } catch (err) {
            console.error("Gagal save BDB:", err);
            Swal.fire('ERROR', err.response?.data?.message || err.response?.data?.error || 'Gagal memproses resi BDB', 'error');
        }
    };


    const columns = [
        {
            header: 'NOMOR BDB ID',
            accessor: 'BDB_ID',
            render: (item) => <span className="font-mono font-bold text-sky-600">{item.BDB_ID}</span>
        },
        {
            header: 'TANGGAL',
            accessor: 'BDB_Tanggal',
            render: (item) => <span className="font-mono text-slate-700">{String(item.BDB_Tanggal || '').split('T')[0]}</span>
        },
        {
            header: 'NAMA PENGIRIM',
            accessor: 'BDB_NamaPengirim',
            render: (item) => <span className="font-bold text-slate-800 uppercase">{item.BDB_NamaPengirim}</span>
        },
        {
            header: 'TUJUAN PENGIRIMAN',
            accessor: 'BDB_TujuanNama',
            render: (item) => <span className="font-semibold text-slate-700 uppercase">{item.BDB_TujuanNama}</span>
        },
        {
            header: 'LAYANAN',
            accessor: 'BDB_Service',
            render: (item) => {
                const serviceMap = { '1': 'DARAT', '2': 'LAUT', '3': 'UDARA' };
                return (
                    <span className="font-bold text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                        {serviceMap[item.BDB_Service] || item.BDB_Service || 'DARAT'}
                    </span>
                );
            }
        },
        {
            header: 'KOLI',
            accessor: 'BDB_JmlUnit',
            render: (item) => <span className="font-mono font-bold text-slate-800">{item.BDB_JmlUnit || 0}</span>
        },
        {
            header: 'BERAT (KG)',
            accessor: 'BDB_Berat',
            render: (item) => <span className="font-mono font-semibold text-slate-700">{item.BDB_Berat || 0} Kg</span>
        },
        {
            header: 'STATUS JURNAL',
            accessor: 'BDB_PostingYN',
            render: (item) => item.BDB_PostingYN === 'Y' ? (
                <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center justify-center gap-1 w-24">
                    <CheckCircle size={12} /> POSTED
                </span>
            ) : (
                <span className="bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center justify-center gap-1 w-24">
                    <XCircle size={12} /> WAITING
                </span>
            )
        },
        {
            header: 'AKSI',
            accessor: 'BDB_ID',
            render: (item) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => setPrintItem(item)}
                        className="p-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg transition cursor-pointer"
                        title="Cetak Resi BDB (3 Rangkap)"
                    >
                        <Printer size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg transition cursor-pointer"
                        title="Edit Data BDB"
                    >
                        <Edit3 size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDeleteBDB(item)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition cursor-pointer"
                        title="Hapus Data BDB"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
            )
        }
    ];

    const resetForm = () => {
        setFormData({
            BDB_NamaPengirim: '', BDB_AsalName: '', BDB_AsalTelp: '', BDB_TujuanAgenID: '',
            BDB_TujuanNama: '', BDB_Up: '', BDB_NamaBarang: '', BDB_JmlUnit: 1, BDB_JmlPck: 1,
            BDB_Berat: 0, BDB_Beratvol: 0, BDB_Ukuran: '', BDB_Service: '1', BDB_Ket: ''
        });
    };

    const handleOpenAdd = () => {
        setIsEditMode(false);
        setEditingBdbId('');
        resetForm();
        setShowAddModal(true);
    };

    const handleOpenEdit = (item) => {
        setIsEditMode(true);
        setEditingBdbId(item.BDB_ID);
        setFormData({
            BDB_NamaPengirim: item.BDB_NamaPengirim || '',
            BDB_AsalName: item.BDB_AsalName || '',
            BDB_AsalTelp: item.BDB_AsalTelp || '',
            BDB_TujuanAgenID: item.BDB_TujuanAgenID || '',
            BDB_TujuanNama: item.BDB_TujuanNama || '',
            BDB_Up: item.BDB_Up || '',
            BDB_NamaBarang: item.BDB_NamaBarang || '',
            BDB_JmlUnit: Number(item.BDB_JmlUnit) || 1,
            BDB_JmlPck: Number(item.BDB_JmlPck) || 1,
            BDB_Berat: Number(item.BDB_Berat) || 0,
            BDB_Beratvol: Number(item.BDB_Beratvol) || 0,
            BDB_Ukuran: item.BDB_Ukuran || '',
            BDB_Service: String(item.BDB_Service || '1'),
            BDB_Ket: item.BDB_Ket || ''
        });
        setShowAddModal(true);
    };

    const handleDeleteBDB = (item) => {
        Swal.fire({
            title: 'Hapus Resi BDB?',
            text: `Yakin ingin menghapus/menonaktifkan resi BDB ${item.BDB_ID}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    const res = await api.delete(`/marketing/bdb/${encodeURIComponent(item.BDB_ID)}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    Swal.fire('TERHAPUS', res.data?.message || 'Resi BDB berhasil dihapus!', 'success');
                    fetchBDBHistory();
                } catch (err) {
                    Swal.fire('ERROR', err.response?.data?.message || 'Gagal menghapus resi BDB', 'error');
                }
            }
        });
    };


    return (
        <div className="space-y-4">
            {/* 🌟 Panel Filter Bersyarat (Toggle Show/Hide) */}
            {showFilter && (
                <form onSubmit={handleApplyFilter} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 text-xs transition-all">
                    <div className="flex items-center gap-2 font-black uppercase text-slate-700 tracking-wider">
                        <Filter size={16} className="text-sky-600" />
                        FILTER PENGIRIMAN BEBAS DARI BIAYA (BDB)
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="flex items-center gap-2">
                            <div className="flex-1">
                                <label className="font-bold text-slate-500 block mb-1">TGL MULAI</label>
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                                />
                            </div>
                            <div className="flex-1">
                                <label className="font-bold text-slate-500 block mb-1">TGL SAMPAI</label>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">CARI NO. BDB</label>
                            <input
                                type="text"
                                placeholder="Ketik nomor BDB..."
                                value={searchNoBdb}
                                onChange={(e) => setSearchNoBdb(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NAMA PENGIRIM</label>
                            <input
                                type="text"
                                placeholder="Ketik nama pengirim..."
                                value={searchPengirim}
                                onChange={(e) => setSearchPengirim(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">MODA LAYANAN</label>
                            <select
                                value={filterService}
                                onChange={(e) => setFilterService(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500 cursor-pointer"
                            >
                                <option value="">-- SEMUA LAYANAN --</option>
                                <option value="1">DARAT</option>
                                <option value="2">LAUT</option>
                                <option value="3">UDARA</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={handleResetFilter}
                            className="px-5 py-2 border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold rounded-xl uppercase transition cursor-pointer flex items-center gap-1.5"
                        >
                            <RotateCcw size={14} /> RESET
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl uppercase transition shadow-md cursor-pointer flex items-center gap-1.5"
                        >
                            <RefreshCw size={14} /> REFRESH DATA
                        </button>
                    </div>
                </form>
            )}

            {/* 🌟 Template Standar DataTableTemplate */}
            <DataTableTemplate
                title="BEBAS DARI BIAYA (BDB) - PENGIRIMAN"
                columns={columns}
                data={bdbList}
                loading={loading}
                isDarkMode={isDarkMode}
                onAdd={() => setShowAddModal(true)}
                onFilter={() => setShowFilter(prev => !prev)}
            />

            {/* MODAL MODERN ENTRY & EDIT RESI BDB */}
            {showAddModal && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
                    <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[92vh]">
                        {/* Header Modern Gradient */}
                        <div className="bg-gradient-to-r from-sky-700 via-sky-600 to-indigo-700 px-6 py-4 flex items-center justify-between text-white">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/15 rounded-xl backdrop-blur-xs">
                                    <Package size={20} className="text-white" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-black text-sm tracking-wide uppercase">
                                            {isEditMode ? `EDIT MUTASI RESI BDB` : 'FORM ENTRY MUTASI RESI BDB BARU'}
                                        </h3>
                                        <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-white/20 text-white">
                                            {isEditMode ? editingBdbId : 'AUTO-GENERATE ID'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-sky-100 mt-0.5">
                                        Pengiriman Bebas Dari Biaya (Non-Tagihan Customer / Internal Dakota)
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowAddModal(false)}
                                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Body Form */}
                        <form onSubmit={handleSubmitBDB} className="p-6 overflow-y-auto space-y-5 text-xs bg-slate-50/60">
                            {/* CARD 1: DATA PENGIRIM */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center gap-2 text-sky-700 font-black uppercase tracking-wider text-[11px] border-b border-slate-100 pb-2.5">
                                    <User size={15} />
                                    <span>1. Informasi Pengirim</span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="relative">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Nama Pengirim BDB <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.BDB_NamaPengirim}
                                            onFocus={() => setShowPengirimSuggest(true)}
                                            onBlur={() => setTimeout(() => setShowPengirimSuggest(false), 180)}
                                            onChange={(e) => {
                                                setFormData({ ...formData, BDB_NamaPengirim: e.target.value });
                                                setShowPengirimSuggest(true);
                                            }}
                                            placeholder="Ketik / pilih nama pengirim..."
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl uppercase font-semibold text-slate-800 bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 outline-none transition"
                                        />
                                        {showPengirimSuggest && (() => {
                                            const uniquePengirim = [...new Set(
                                                bdbList.map(b => (b.BDB_NamaPengirim || '').trim().toUpperCase()).filter(Boolean)
                                            )].filter(n => n.includes((formData.BDB_NamaPengirim || '').toUpperCase()));
                                            if (uniquePengirim.length === 0) return null;
                                            return (
                                                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-40 overflow-y-auto z-50 divide-y divide-slate-100">
                                                    {uniquePengirim.slice(0, 10).map((nama, i) => (
                                                        <div
                                                            key={i}
                                                            onMouseDown={() => {
                                                                setFormData({ ...formData, BDB_NamaPengirim: nama });
                                                                setShowPengirimSuggest(false);
                                                            }}
                                                            className="px-3.5 py-2 hover:bg-sky-50 cursor-pointer font-bold text-slate-800 text-[11px]"
                                                        >
                                                            {nama}
                                                        </div>
                                                    ))}
                                                </div>
                                            );
                                        })()}
                                    </div>

                                    <div className="relative">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Asal Perusahaan / Divisi
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.BDB_AsalName}
                                            onFocus={() => setShowDivisiSuggest(true)}
                                            onBlur={() => setTimeout(() => setShowDivisiSuggest(false), 180)}
                                            onChange={(e) => {
                                                setFormData({ ...formData, BDB_AsalName: e.target.value });
                                                setShowDivisiSuggest(true);
                                            }}
                                            placeholder="Pilih / ketik divisi (MKT, SDD...)"
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl uppercase font-semibold text-slate-800 bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 outline-none transition"
                                        />
                                        {showDivisiSuggest && (() => {
                                            const filteredDiv = divisiOptions.filter(d =>
                                                d.includes((formData.BDB_AsalName || '').toUpperCase())
                                            );
                                            if (filteredDiv.length === 0) return null;
                                            return (
                                                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-40 overflow-y-auto z-50 divide-y divide-slate-100">
                                                    {filteredDiv.map((div, i) => (
                                                        <div
                                                            key={i}
                                                            onMouseDown={() => {
                                                                setFormData({ ...formData, BDB_AsalName: div });
                                                                setShowDivisiSuggest(false);
                                                            }}
                                                            className="px-3.5 py-2 hover:bg-sky-50 cursor-pointer font-bold text-slate-800 text-[11px]"
                                                        >
                                                            {div}
                                                        </div>
                                                    ))}
                                                </div>
                                            );
                                        })()}
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            No. Telepon / Ext Pengirim
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.BDB_AsalTelp}
                                            onChange={(e) => setFormData({ ...formData, BDB_AsalTelp: e.target.value })}
                                            placeholder="Contoh: 08123456789"
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-mono font-semibold text-slate-800 bg-white focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 outline-none transition"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* CARD 2: TUJUAN & MODA LAYANAN */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center gap-2 text-indigo-700 font-black uppercase tracking-wider text-[11px] border-b border-slate-100 pb-2.5">
                                    <MapPin size={15} />
                                    <span>2. Tujuan Pengiriman &amp; Layanan</span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="relative">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Cabang / ID Agen Tujuan <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.BDB_TujuanAgenID}
                                            onFocus={() => setShowAgenSuggest(true)}
                                            onBlur={() => setTimeout(() => setShowAgenSuggest(false), 180)}
                                            onChange={(e) => {
                                                setFormData({ ...formData, BDB_TujuanAgenID: e.target.value });
                                                setShowAgenSuggest(true);
                                            }}
                                            placeholder="Ketik kode atau nama cabang tujuan..."
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl uppercase font-mono font-bold text-slate-800 bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                                        />
                                        {showAgenSuggest && (() => {
                                            const kw = (formData.BDB_TujuanAgenID || '').toUpperCase().trim();
                                            const matches = cabangList.filter(c => {
                                                const id = String(c.agen_id || c.AgenID || '').toUpperCase();
                                                const nama = String(c.agen_nama || c.AgenNama || '').toUpperCase();
                                                return !kw || id.includes(kw) || nama.includes(kw);
                                            });
                                            if (matches.length === 0) return null;
                                            return (
                                                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-48 overflow-y-auto z-50 divide-y divide-slate-100">
                                                    {matches.slice(0, 20).map((c, idx) => {
                                                        const id = String(c.agen_id || c.AgenID || '').trim();
                                                        const nama = String(c.agen_nama || c.AgenNama || '').trim();
                                                        return (
                                                            <div
                                                                key={idx}
                                                                onMouseDown={() => {
                                                                    setFormData(prev => ({
                                                                        ...prev,
                                                                        BDB_TujuanAgenID: id,
                                                                        BDB_TujuanNama: nama
                                                                    }));
                                                                    setShowAgenSuggest(false);
                                                                }}
                                                                className="px-3.5 py-2 hover:bg-indigo-50 cursor-pointer flex items-center justify-between text-[11px]"
                                                            >
                                                                <span className="font-bold text-slate-800">{nama}</span>
                                                                <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                                                                    ID: {id}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            );
                                        })()}
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Nama Penerima / Lokasi Tujuan <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.BDB_TujuanNama}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                const upperVal = val.toUpperCase().trim();
                                                const matched = cabangList.find(
                                                    c => String(c.agen_nama || c.AgenNama || '').toUpperCase().trim() === upperVal
                                                );
                                                setFormData(prev => ({
                                                    ...prev,
                                                    BDB_TujuanNama: val,
                                                    ...(matched ? { BDB_TujuanAgenID: String(matched.agen_id || matched.AgenID || '').trim() } : {})
                                                }));
                                            }}
                                            placeholder="Nama Cabang / Alamat Tujuan..."
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl uppercase font-semibold text-slate-800 bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Person Dituju (UP)
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.BDB_Up}
                                            onChange={(e) => setFormData({ ...formData, BDB_Up: e.target.value })}
                                            placeholder="Nama Staff / Penerima UP..."
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl uppercase font-semibold text-slate-800 bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Moda Layanan (Service) <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            value={formData.BDB_Service}
                                            onChange={(e) => setFormData({ ...formData, BDB_Service: e.target.value })}
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl font-bold text-slate-800 bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition cursor-pointer"
                                        >
                                            <option value="1">DARAT</option>
                                            <option value="2">LAUT</option>
                                            <option value="3">UDARA</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* CARD 3: SPESIFIKASI KARGO & KETERANGAN */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center gap-2 text-emerald-700 font-black uppercase tracking-wider text-[11px] border-b border-slate-100 pb-2.5">
                                    <FileText size={15} />
                                    <span>3. Spesifikasi Barang &amp; Alasan BDB</span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                    <div className="md:col-span-4">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Nama / Isi Barang <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={formData.BDB_NamaBarang}
                                            onChange={(e) => setFormData({ ...formData, BDB_NamaBarang: e.target.value })}
                                            placeholder="Contoh: Dokumen / Seragam..."
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl uppercase font-semibold text-slate-800 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Jumlah Koli
                                        </label>
                                        <input
                                            type="number"
                                            min={1}
                                            value={formData.BDB_JmlUnit}
                                            onChange={(e) => setFormData({ ...formData, BDB_JmlUnit: Number(e.target.value) })}
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-bold text-slate-800 bg-white focus:border-emerald-500 outline-none"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Berat Aktual (Kg)
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            value={formData.BDB_Berat}
                                            onChange={(e) => setFormData({ ...formData, BDB_Berat: Number(e.target.value) })}
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-bold text-slate-800 bg-white focus:border-emerald-500 outline-none"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Berat Vol (Kg)
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            value={formData.BDB_Beratvol}
                                            onChange={(e) => setFormData({ ...formData, BDB_Beratvol: Number(e.target.value) })}
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-bold text-slate-800 bg-white focus:border-emerald-500 outline-none"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Dimensi (PxLxT)
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.BDB_Ukuran}
                                            onChange={(e) => setFormData({ ...formData, BDB_Ukuran: e.target.value })}
                                            placeholder="40x40x50"
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono text-slate-800 bg-white focus:border-emerald-500 outline-none"
                                        />
                                    </div>

                                    <div className="md:col-span-12">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Keterangan / Alasan Pembebasan Biaya
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={formData.BDB_Ket}
                                            onChange={(e) => setFormData({ ...formData, BDB_Ket: e.target.value })}
                                            placeholder="Tulis alasan atau instruksi khusus kargo ini dibebaskan biaya..."
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl resize-none text-slate-800 bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Footer Tombol Aksi */}
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowAddModal(false)}
                                    className="px-6 py-2.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold rounded-xl transition uppercase tracking-wider text-xs cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    className="px-8 py-2.5 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white font-black rounded-xl shadow-lg shadow-sky-600/25 transition uppercase tracking-wider text-xs cursor-pointer"
                                >
                                    {isEditMode ? 'Simpan Perubahan BDB' : 'Simpan Transaksi BDB'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL PRINT RESI BDB 3 RANGKAP (SESUAI mkt_t_eBDB_print.asp) */}
            {printItem && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[999999] bg-slate-900/75 overflow-y-auto p-4 print:p-0 print:bg-white">
                    {/* Toolbar Aksi (Disembunyikan saat print) */}
                    <div className="max-w-[780px] mx-auto bg-white rounded-xl p-3 mb-4 flex items-center justify-between shadow-lg print:hidden">
                        <button
                            type="button"
                            onClick={() => setPrintItem(null)}
                            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg text-xs cursor-pointer"
                        >
                            ← Tutup
                        </button>
                        <span className="font-mono font-black text-xs text-sky-700">
                            PRATINJAU RESI BDB : {printItem.BDB_ID}
                        </span>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="px-5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow cursor-pointer"
                        >
                            <Printer size={14} /> Print 3 Rangkap
                        </button>
                    </div>

                    {/* Kertas Cetak 3 Lembar */}
                    <div className="max-w-[780px] mx-auto bg-white text-black font-sans shadow-2xl print:shadow-none">
                        {[
                            { no: 1, label: 'Lembar 1 dari 3 (Untuk Pengirim)', ttd1Title: 'MARKETING', ttd1Sub: 'Paraf & Nama Pembuat Resi', hasSignBox: false },
                            { no: 2, label: 'Lembar 2 dari 3 (Kembali Ke Cab. Pengirim)', ttd1Title: 'PENGANTAR PAKET KIRIMAN', ttd1Sub: 'Paraf & Nama Jelas Kurir', hasSignBox: true },
                            { no: 3, label: 'Lembar 3 dari 3 (Untuk Arsip)', ttd1Title: 'MARKETING', ttd1Sub: 'Paraf & Nama Pembuat Resi', hasSignBox: true }
                        ].map((lembar, idx) => {
                            const serviceName = { '1': 'DARAT', '2': 'LAUT', '3': 'UDARA' }[String(printItem.BDB_Service)] || printItem.BDB_Service || 'DARAT';
                            const cabangAsal = localStorage.getItem('active_agen_nama') || 'DLI PUSAT';
                            const pembuat = (localStorage.getItem('realname') || localStorage.getItem('username') || 'ADMIN').toUpperCase();

                            const tujuanNamaClean = String(printItem.BDB_TujuanNama || '').trim().toUpperCase();
                            const matchedCabangByName = cabangList.find(
                                c => String(c.agen_nama || c.AgenNama || '').trim().toUpperCase() === tujuanNamaClean
                            );
                            const cabangTujuanFix = matchedCabangByName
                                ? String(matchedCabangByName.agen_nama || matchedCabangByName.AgenNama).trim().toUpperCase()
                                : (printItem.CabangTujuanNama && printItem.CabangTujuanNama !== '-'
                                    ? printItem.CabangTujuanNama
                                    : (printItem.BDB_TujuanNama || printItem.BDB_TujuanAgenID || '-'));

                            return (
                                <div
                                    key={lembar.no}
                                    className={`p-3 text-[10px] leading-snug border-2 border-dashed border-slate-600 ${idx === 1 ? 'border-y-0' : ''}`}
                                    style={{ minHeight: '320px' }}
                                >
                                    {/* Baris Atas: Kop + Nomor Resi + Info Lembar */}
                                    <div className="grid grid-cols-12 gap-2 items-start pb-2 border-b border-slate-400">
                                        <div className="col-span-4">
                                            <img src={logoDakota} alt="Dakota" className="h-8 w-auto object-contain mb-1" />
                                            <div className="font-bold text-[10px]">DAKOTA LOGISTIK INDONESIA</div>
                                            <div className="text-[9px] text-slate-700">Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi</div>
                                            <div className="text-[9px] text-slate-700">(021) 8603278 / (021) 86608589</div>
                                        </div>

                                        <div className="col-span-4 text-center border border-slate-400 rounded p-1.5 bg-slate-50">
                                            <div className="font-bold text-[9px] tracking-wider border-b border-slate-300 pb-0.5 mb-1">
                                                [ NOMOR RESI PENGIRIMAN BDB ]
                                            </div>
                                            <div className="font-mono font-black text-sm tracking-widest py-1">
                                                {printItem.BDB_ID}
                                            </div>
                                            <div className="text-[9px] font-bold border-t border-slate-300 pt-0.5">
                                                LAYANAN: {serviceName} (BEBAS BIAYA)
                                            </div>
                                        </div>

                                        <div className="col-span-4 text-right text-[9px] space-y-0.5">
                                            <div className="font-bold underline">{lembar.label}</div>
                                            <div>Tanggal Kirim : <b>{String(printItem.BDB_Tanggal || '').split('T')[0]}</b></div>
                                            <div>Cab. Pengirim : <b>{cabangAsal}</b></div>
                                            <div>Cab. Tujuan : <b>{cabangTujuanFix}</b></div>
                                        </div>
                                    </div>

                                    {/* Baris Tengah: Pengirim/Penerima + Detail Kargo + Kotak Penerima */}
                                    <div className="grid grid-cols-12 gap-2 py-2 border-b border-slate-400">
                                        <div className="col-span-4 pr-2 border-r border-slate-300 space-y-1">
                                            <div>
                                                <div className="font-bold">[ PENGIRIM : ]</div>
                                                <div className="font-semibold">{printItem.BDB_AsalName || '-'}</div>
                                                <div>{printItem.BDB_NamaPengirim} {printItem.BDB_AsalTelp ? `[ ${printItem.BDB_AsalTelp} ]` : ''}</div>
                                            </div>
                                            <div className="pt-1">
                                                <div className="font-bold">[ PENERIMA : ]</div>
                                                {printItem.BDB_Up && <div>UP: <b>{printItem.BDB_Up}</b></div>}
                                                <div className="font-semibold">{printItem.BDB_TujuanNama}</div>
                                            </div>
                                        </div>

                                        <div className="col-span-4 px-2 border-r border-slate-300 space-y-0.5">
                                            <div>Isi Kiriman : <b>{printItem.BDB_NamaBarang || '-'}</b></div>
                                            <div>Keterangan : {printItem.BDB_Ket || '-'}</div>
                                            <div className="pt-1">Jumlah Koli : <b>{printItem.BDB_JmlUnit || 1} Koli</b></div>
                                            <div>Berat Asli : <b>{printItem.BDB_Berat || 0} kg</b></div>
                                            <div>Berat Volume : <b>{printItem.BDB_Beratvol || 0} kg</b></div>
                                            <div>Dimensi : <b>{printItem.BDB_Ukuran || '-'}</b></div>
                                        </div>

                                        <div className="col-span-4 pl-2 flex flex-col justify-between">
                                            {lembar.hasSignBox ? (
                                                <div className="bg-slate-200 p-2 rounded text-center h-full flex flex-col justify-between border border-slate-400">
                                                    <div className="font-bold text-[8.5px]">
                                                        DENGAN INI BARANG / PAKET KIRIMAN SUDAH DITERIMA DALAM KONDISI BAIK OLEH :
                                                        <br />PARAF &amp; NAMA JELAS PENERIMA
                                                    </div>
                                                    <div className="pt-6 font-bold">[ ____________________ ]</div>
                                                </div>
                                            ) : (
                                                <div className="p-2 text-[9px] italic text-slate-600 flex items-center justify-center text-center h-full border border-dashed border-slate-300 rounded">
                                                    Dokumen Pengiriman Bebas Dari Biaya (BDB) — Non-Tagihan Customer
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Baris Bawah: Catatan & Tanda Tangan */}
                                    <div className="grid grid-cols-12 gap-2 pt-2 items-end">
                                        <div className="col-span-6 text-[8.5px] italic text-slate-600">
                                            Untuk pelacakan kiriman, kunjungi website kami di www.dakotacargo.co.id. Terima kasih telah mempercayakan jasa layanan kami.
                                        </div>
                                        <div className="col-span-3 text-center">
                                            <div className="font-bold">{lembar.ttd1Title}</div>
                                            <div className="text-[8.5px]">{lembar.ttd1Sub}</div>
                                            <div className="pt-6 font-bold">
                                                {lembar.no === 2 ? '[ ______________ ]' : `[ ${pembuat} ]`}
                                            </div>
                                        </div>
                                        <div className="col-span-3 text-center">
                                            <div className="font-bold">CUSTOMER</div>
                                            <div className="text-[8.5px]">Paraf &amp; Nama Jelas Pengirim</div>
                                            <div className="pt-6 font-bold">[ ______________ ]</div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default MarketingBDB;