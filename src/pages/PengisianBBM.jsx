import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import {
    RefreshCw, X as XIcon, Trash2, Fuel as FuelIcon, Printer, Edit3,
    Truck, Gauge, MapPin, Ticket, Send, RotateCcw, FileSpreadsheet, Receipt, Users
} from 'lucide-react';
import Swal from 'sweetalert2';
import logoDakota from '../assets/new_logo 2.png';

// Helper Terbilang Rupiah Otomatis (Sesuai js/terbilang.js di gl_t_cashbank_print.asp)
const angkaTerbilang = (nilai) => {
    const n = Math.floor(Math.abs(Number(nilai) || 0));
    if (n === 0) return 'Nol Rupiah';
    const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
    const konversi = (x) => {
        if (x < 12) return satuan[x];
        if (x < 20) return konversi(x - 10) + ' Belas';
        if (x < 100) return konversi(Math.floor(x / 10)) + ' Puluh ' + konversi(x % 10);
        if (x < 200) return 'Seratus ' + konversi(x - 100);
        if (x < 1000) return konversi(Math.floor(x / 100)) + ' Ratus ' + konversi(x % 100);
        if (x < 2000) return 'Seribu ' + konversi(x - 1000);
        if (x < 1000000) return konversi(Math.floor(x / 1000)) + ' Ribu ' + konversi(x % 1000);
        if (x < 1000000000) return konversi(Math.floor(x / 1000000)) + ' Juta ' + konversi(x % 1000000);
        return konversi(Math.floor(x / 1000000000)) + ' Miliar ' + konversi(x % 1000000000);
    };
    return konversi(n).replace(/\s+/g, ' ').trim() + ' Rupiah';
};

const PengisianBBM = () => {
    const { isDarkMode } = useDarkMode();
    const [bbmList, setBbmList] = useState([]);
    const [sopirList, setSopirList] = useState([]);
    const [loading, setLoading] = useState(false);

    // Filter States
    const today = new Date().toISOString().split('T')[0];
    const [filterTgla, setFilterTgla] = useState('2020-01-01');
    const [filterTgle, setFilterTgle] = useState(today);
    const [filterAgen, setFilterAgen] = useState('');
    const [filterNoMobil, setFilterNoMobil] = useState('');
    const [chkTgl, setChkTgl] = useState(false);
    const [globalSearch, setGlobalSearch] = useState('');

    // Modal Print States: 'bukti' | 'jurnal' | 'kaskeluar'
    const [printItem, setPrintItem] = useState(null);
    const [printType, setPrintType] = useState('bukti');
    const [voucherPrintData, setVoucherPrintData] = useState(null);

    // Modal Entry/Edit States
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);

    // Modal Konfirmasi Posting (Sesuai #postingModal di opr_t_isibbm_e.asp)
    const [isPostingModalOpen, setIsPostingModalOpen] = useState(false);
    const [postingLoading, setPostingLoading] = useState(false);

    const defaultForm = {
        bbm_id: '',
        bbm_agenid: '001',
        agen_nama: 'DLI PUSAT',
        bbm_date: today,
        bbm_kendid: '',
        bbm_km: 0,
        bbm_isi: 0,
        bbm_harga: 0,
        bbm_jenis: 'D',
        bbm_voucherid: '',
        bbm_lokasipengisian: '',
        bbm_nipsopir1: '',
        bbm_nipsopir2: '',
        cb_id: '',
        cb_nojurnal: ''
    };
    const [formData, setFormData] = useState(defaultForm);

    useEffect(() => {
        fetchIsiBbmData();
        fetchSopirList();
    }, []);

    const fetchSopirList = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/pengisian-bbm/sopir-list', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSopirList(res.data?.data || []);
        } catch {
            setSopirList([]);
        }
    };

    const fetchIsiBbmData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/pengisian-bbm/list', {
                params: {
                    tgla: filterTgla,
                    tgle: filterTgle,
                    agen_nama: filterAgen,
                    no_mobil: filterNoMobil,
                    chktgl: chkTgl
                },
                headers: { Authorization: `Bearer ${token}` }
            });

            const data = res.data?.data || [];
            setBbmList(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Gagal memuat data Pengisian BBM:", err);
            setBbmList([]);
            Swal.fire('Gagal', err.response?.data?.message || 'Terjadi kesalahan sistem', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = () => {
        setIsEditMode(false);
        setFormData({
            ...defaultForm,
            bbm_agenid: localStorage.getItem('active_agen_id') || '001',
            agen_nama: localStorage.getItem('active_agen_nama') || 'DLI PUSAT',
            bbm_date: new Date().toISOString().split('T')[0]
        });
        setIsModalOpen(true);
    };

    const handleEdit = (item) => {
        setIsEditMode(true);
        setFormData({
            bbm_id: item.bbm_id || '',
            bbm_agenid: item.bbm_agenid || '001',
            agen_nama: item.agen_nama || 'DLI PUSAT',
            bbm_date: item.bbm_date ? item.bbm_date.slice(0, 10) : today,
            bbm_kendid: item.bbm_kendid || '',
            bbm_km: item.bbm_km || 0,
            bbm_isi: item.bbm_isi || 0,
            bbm_harga: item.bbm_harga || 0,
            bbm_jenis: item.bbm_jenis && item.bbm_jenis !== '-' ? item.bbm_jenis : 'D',
            bbm_voucherid: item.bbm_voucherid !== '-' ? item.bbm_voucherid : '',
            bbm_lokasipengisian: item.bbm_lokasipengisian !== '-' ? item.bbm_lokasipengisian : '',
            bbm_nipsopir1: item.bbm_nipsopir1 || '',
            bbm_nipsopir2: item.bbm_nipsopir2 || '',
            cb_id: item.cb_id || '',
            cb_nojurnal: item.cb_nojurnal || ''
        });
        setIsModalOpen(true);
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: 'Hapus Transaksi BBM?',
            text: `Apakah Anda yakin ingin menghapus nomor transaksi BBM ${item.bbm_id}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#EF4444',
            cancelButtonColor: '#6B7280',
            confirmButtonText: 'Ya, Hapus!'
        }).then(async (res) => {
            if (res.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    await api.delete('/operasional/pengisian-bbm/delete', {
                        params: { bbm_id: item.bbm_id },
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    Swal.fire('Terhapus!', 'Data pengisian BBM berhasil dihapus.', 'success');
                    fetchIsiBbmData();
                } catch (err) {
                    Swal.fire('Gagal', err.response?.data?.message || 'Gagal menghapus record', 'error');
                }
            }
        });
    };

    const handleSubmitForm = async (e) => {
        e.preventDefault();
        if (!formData.bbm_kendid.trim()) {
            Swal.fire('Peringatan', 'No. Kendaraan / Plat Mobil Wajib Diisi!', 'warning');
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const endpoint = isEditMode ? '/operasional/pengisian-bbm/update' : '/operasional/pengisian-bbm/create';
            const method = isEditMode ? api.put : api.post;
            const activeAgenId = (localStorage.getItem('active_agen_id') || localStorage.getItem('agen_id') || '001').trim();

            await method(endpoint, {
                ...formData,
                bbm_agenid: formData.bbm_agenid || activeAgenId,
                bbm_km: parseFloat(formData.bbm_km) || 0,
                bbm_isi: parseFloat(formData.bbm_isi) || 0,
                bbm_harga: parseFloat(formData.bbm_harga) || 0
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            Swal.fire('Sukses!', isEditMode ? 'Data pengisian BBM berhasil diperbarui.' : 'Data pengisian BBM berhasil direkam.', 'success');
            setIsModalOpen(false);
            fetchIsiBbmData();
        } catch (err) {
            Swal.fire('Gagal', err.response?.data?.message || 'Gagal menyimpan data', 'error');
        }
    };

    // =========================================================================
    // 🚀 PROSES POSTING KE JURNAL & KAS KELUAR (proceedPosting di ASP Lawas)
    // =========================================================================
    const handleProceedPosting = async () => {
        setPostingLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await api.post('/operasional/pengisian-bbm/posting', {
                bbm_id: formData.bbm_id,
                bbm_kendid: formData.bbm_kendid,
                bbm_km: parseFloat(formData.bbm_km) || 0,
                bbm_harga: parseFloat(formData.bbm_harga) || 0,
                bbm_agenid: formData.bbm_agenid || '001',
                kode_biaya: 'E101050050',
                nama_biaya: 'BIAYA BBM',
                sumber_dana: 'kas operasional dk'
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const cbId = res.data?.cb_id || '';
            const noJur = res.data?.cb_nojurnal || '';

            setFormData(prev => ({ ...prev, cb_id: cbId, cb_nojurnal: noJur }));
            setIsPostingModalOpen(false);
            fetchIsiBbmData();

            Swal.fire({
                icon: 'success',
                title: 'Berhasil Diposting!',
                html: `No. Jurnal: <b>${noJur}</b><br/>No. Kas Keluar: <b>${cbId}</b>`,
                confirmButtonColor: '#1e1b4b',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
        } catch (err) {
            Swal.fire('Gagal Posting', err.response?.data?.message || 'Gagal memposting transaksi BBM', 'error');
        } finally {
            setPostingLoading(false);
        }
    };

    // =========================================================================
    // 🔄 PROSES UNPOSTING (unposting di ASP Lawas)
    // =========================================================================
    const handleUnposting = () => {
        Swal.fire({
            title: 'Batalkan Posting (Unposting)?',
            text: `Jurnal ${formData.cb_nojurnal} dan Kas Keluar ${formData.cb_id} akan dibatalkan.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'Ya, Unposting!',
            cancelButtonText: 'Batal'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    await api.post('/operasional/pengisian-bbm/unposting', {
                        cb_id: formData.cb_id,
                        cb_nojurnal: formData.cb_nojurnal
                    }, {
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    setFormData(prev => ({ ...prev, cb_id: '', cb_nojurnal: '' }));
                    fetchIsiBbmData();
                    Swal.fire('Berhasil Unposting!', 'Transaksi kembali ke status belum diposting.', 'success');
                } catch (err) {
                    Swal.fire('Gagal Unposting', err.response?.data?.message || 'Gagal membatalkan posting', 'error');
                }
            }
        });
    };

    // =========================================================================
    // 🖨️ BUKA CETAK JURNAL / CETAK KAS KELUAR (IMAGE 3 & IMAGE 4)
    // =========================================================================
    const handleOpenPrintVoucher = async (type, targetItem = formData) => {
        if (!targetItem.cb_id) {
            Swal.fire('Info', 'Transaksi ini belum diposting ke Jurnal / Kas Keluar!', 'info');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/pengisian-bbm/print-voucher', {
                params: { cb_id: targetItem.cb_id, no_jurnal: targetItem.cb_nojurnal },
                headers: { Authorization: `Bearer ${token}` }
            });
            setVoucherPrintData(res.data);
            setPrintType(type);
            setPrintItem(targetItem);
        } catch (err) {
            Swal.fire('Gagal', err.response?.data?.message || 'Gagal memuat data cetakan', 'error');
        }
    };

    const isPosted = Boolean(formData.cb_id && formData.cb_nojurnal);

    const columns = [
        {
            header: 'No. ISI',
            accessor: 'bbm_id',
            render: (i) => (
                <button
                    type="button"
                    onClick={() => handleEdit(i)}
                    className="font-mono font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                    ⛽ {i.bbm_id || '-'}
                </button>
            )
        },
        {
            header: 'TANGGAL',
            accessor: 'bbm_date',
            render: (i) => <span className="font-mono text-slate-600">{i.bbm_date || '-'}</span>
        },
        {
            header: 'NO. KENDARAAN',
            accessor: 'bbm_kendid',
            render: (i) => <span className="font-bold text-slate-900 font-mono bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{i.bbm_kendid || '-'}</span>
        },
        {
            header: 'KM ODOMETER',
            accessor: 'bbm_km',
            render: (i) => <span className="font-mono text-slate-700 font-semibold">{Number(i.bbm_km).toLocaleString('en-US')} KM</span>
        },
        {
            header: 'ISI (LITER)',
            accessor: 'bbm_isi',
            render: (i) => <span className="font-bold text-emerald-700">{Number(i.bbm_isi).toLocaleString('en-US', { minimumFractionDigits: 2 })} L</span>
        },
        {
            header: 'HARGA (RP)',
            accessor: 'bbm_harga',
            render: (i) => <span className="font-bold text-slate-800">Rp {Number(i.bbm_harga).toLocaleString('en-US')}</span>
        },
        {
            header: 'STATUS JURNAL',
            accessor: 'cb_nojurnal',
            render: (i) => i.cb_nojurnal ? (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    ✓ {i.cb_nojurnal}
                </span>
            ) : (
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    DRAFT
                </span>
            )
        },
        {
            header: 'AKTIF',
            accessor: 'bbm_aktifyn',
            render: (i) => (
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${i.bbm_aktifyn === 'Y' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {i.bbm_aktifyn === 'Y' ? 'YA' : 'TIDAK'}
                </span>
            )
        },
        {
            header: 'ACTION',
            accessor: 'bbm_id',
            render: (i) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => { setPrintType('bukti'); setPrintItem(i); }}
                        className="p-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg transition cursor-pointer"
                        title="Print Bukti Pengisian BBM"
                    >
                        <Printer size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleEdit(i)}
                        className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg transition cursor-pointer"
                        title="Edit / Posting Transaksi BBM"
                    >
                        <Edit3 size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(i)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition cursor-pointer"
                        title="Hapus Data BBM"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
            )
        }
    ];

    const filteredList = bbmList.filter(item => {
        if (!globalSearch.trim()) return true;
        const q = globalSearch.toLowerCase();
        return (
            (item.bbm_id && item.bbm_id.toLowerCase().includes(q)) ||
            (item.bbm_kendid && item.bbm_kendid.toLowerCase().includes(q)) ||
            (item.bbm_voucherid && item.bbm_voucherid.toLowerCase().includes(q)) ||
            (item.cb_nojurnal && item.cb_nojurnal.toLowerCase().includes(q))
        );
    });

    return (
        <div className="space-y-4 font-sans">
            {/* PANEL FILTER ATAS */}
            <div className="p-4 bg-white rounded-2xl shadow-xs border border-slate-200 space-y-3 text-xs font-bold text-slate-600">
                <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-12 md:col-span-4">
                        <div className="flex items-center gap-1 mb-1">
                            <input
                                type="checkbox"
                                id="chkTgl"
                                checked={chkTgl}
                                onChange={e => setChkTgl(e.target.checked)}
                                className="w-3.5 h-3.5 text-indigo-600 rounded cursor-pointer"
                            />
                            <label htmlFor="chkTgl" className="text-slate-600 uppercase cursor-pointer">FILTER PERIODE TANGGAL</label>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="date"
                                disabled={!chkTgl}
                                className={`w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium ${!chkTgl ? 'bg-slate-100 text-slate-400' : 'bg-white'}`}
                                value={filterTgla}
                                onChange={e => setFilterTgla(e.target.value)}
                            />
                            <input
                                type="date"
                                disabled={!chkTgl}
                                className={`w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium ${!chkTgl ? 'bg-slate-100 text-slate-400' : 'bg-white'}`}
                                value={filterTgle}
                                onChange={e => setFilterTgle(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="col-span-6 md:col-span-4">
                        <label className="block mb-1 text-slate-500 uppercase">CABANG / AGEN</label>
                        <input
                            type="text"
                            placeholder="NAMA AGEN CABANG..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium uppercase bg-white"
                            value={filterAgen}
                            onChange={e => setFilterAgen(e.target.value)}
                        />
                    </div>

                    <div className="col-span-6 md:col-span-4">
                        <label className="block mb-1 text-slate-500 uppercase">NO. KENDARAAN / MOBIL</label>
                        <input
                            type="text"
                            placeholder="PLAT NOMOR..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium uppercase bg-white"
                            value={filterNoMobil}
                            onChange={e => setFilterNoMobil(e.target.value)}
                        />
                    </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <button
                        onClick={fetchIsiBbmData}
                        className="px-5 py-2.5 bg-indigo-900 hover:bg-indigo-800 text-white rounded-lg flex items-center gap-2 font-black transition cursor-pointer text-xs uppercase shadow-md"
                    >
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> REFRESH PENGISIAN BBM
                    </button>
                </div>
            </div>

            <DataTableTemplate
                title="PENGISIAN BBM ARMADA (OPR_T_IsiBBM)"
                columns={columns}
                data={filteredList}
                loading={loading}
                isDarkMode={isDarkMode}
                searchValue={globalSearch}
                onSearchChange={(e) => setGlobalSearch(e.target.value)}
                onAdd={handleAdd}
            />

            {/* MODAL MODERN ENTRY & EDIT + POSTING / UNPOSTING / CETAK JURNAL & KAS KELUAR */}
            {isModalOpen && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 max-h-[94vh]">
                        {/* Header Modern Gradient */}
                        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-900 px-6 py-4 flex items-center justify-between text-white">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-amber-400/20 border border-amber-400/30 rounded-xl">
                                    <FuelIcon size={20} className="text-amber-300" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-sm font-black tracking-wide uppercase">
                                            {isEditMode ? 'EDIT DATA PENGISIAN BBM' : 'FORM PENGISIAN BBM ARMADA'}
                                        </h2>
                                        <span className="px-2.5 py-0.5 text-[10px] font-mono font-bold rounded-full bg-white/15 text-amber-200">
                                            {isEditMode ? formData.bbm_id : 'AUTO-ID'}
                                        </span>
                                        {isEditMode && (
                                            <span className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full ${isPosted ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40' : 'bg-amber-500/25 text-amber-200 border border-amber-400/40'}`}>
                                                {isPosted ? `POSTED (${formData.cb_nojurnal})` : 'BELUM POSTING'}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-300 mt-0.5">
                                        Pencatatan Odometer, Volume Liter, Biaya BBM &amp; Integrasi Jurnal Kas Keluar
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                            >
                                <XIcon size={18} />
                            </button>
                        </div>

                        {/* Form Body */}
                        <form onSubmit={handleSubmitForm} className="p-6 overflow-y-auto space-y-5 text-xs bg-slate-50/70">
                            {/* CARD 1: IDENTITAS ARMADA & PENGEMUDI */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center gap-2 text-indigo-800 font-black uppercase tracking-wider text-[11px] border-b border-slate-100 pb-2.5">
                                    <Truck size={15} />
                                    <span>1. Identitas Armada, Voucher &amp; Pengemudi</span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Nomor Pengisian :
                                        </label>
                                        <input
                                            type="text"
                                            disabled
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-bold uppercase bg-slate-100 text-slate-600"
                                            placeholder="AUTO-GENERATE"
                                            value={formData.bbm_id}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Cabang Pengisian :
                                        </label>
                                        <input
                                            type="text"
                                            readOnly
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-bold uppercase bg-slate-100 text-slate-600"
                                            value={formData.agen_nama}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Tanggal Pengisian :
                                        </label>
                                        <input
                                            type="date"
                                            readOnly={isEditMode}
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-bold bg-sky-50/50 text-slate-800"
                                            value={formData.bbm_date}
                                            onChange={e => setFormData({ ...formData, bbm_date: e.target.value })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Nomor Kendaraan <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 uppercase bg-white font-mono font-black text-slate-900"
                                            placeholder="Contoh: B9518KXY"
                                            value={formData.bbm_kendid}
                                            onChange={e => setFormData({ ...formData, bbm_kendid: e.target.value.toUpperCase() })}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <Ticket size={13} className="text-amber-600" /> Kode Voucher BBM :
                                        </label>
                                        <input
                                            type="text"
                                            readOnly={isEditMode}
                                            className={`w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none font-mono font-bold uppercase ${isEditMode ? 'bg-slate-100 text-slate-500' : 'bg-white text-amber-800 focus:border-indigo-600'}`}
                                            placeholder="Opsional..."
                                            value={formData.bbm_voucherid}
                                            onChange={e => setFormData({ ...formData, bbm_voucherid: e.target.value.toUpperCase() })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <MapPin size={13} className="text-rose-500" /> Lokasi Pengisian :
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 bg-white font-semibold uppercase"
                                            placeholder="Contoh: JATI ASIH"
                                            value={formData.bbm_lokasipengisian}
                                            onChange={e => setFormData({ ...formData, bbm_lokasipengisian: e.target.value.toUpperCase() })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <Users size={13} className="text-indigo-600" /> Pengemudi 1 :
                                        </label>
                                        <select
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 bg-white font-semibold"
                                            value={formData.bbm_nipsopir1}
                                            onChange={e => setFormData({ ...formData, bbm_nipsopir1: e.target.value })}
                                        >
                                            <option value="">-- Pilih Pengemudi 1 --</option>
                                            {sopirList.map((s, i) => (
                                                <option key={i} value={s.kry_nip}>{s.kry_nip} | {s.kry_nama}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <Users size={13} className="text-slate-500" /> Pengemudi 2 :
                                        </label>
                                        <select
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 bg-white font-semibold"
                                            value={formData.bbm_nipsopir2}
                                            onChange={e => setFormData({ ...formData, bbm_nipsopir2: e.target.value })}
                                        >
                                            <option value="">-- Pilih Pengemudi 2 --</option>
                                            {sopirList.map((s, i) => (
                                                <option key={i} value={s.kry_nip}>{s.kry_nip} | {s.kry_nama}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* CARD 2: ODOMETER, VOLUME & BIAYA */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                    <div className="flex items-center gap-2 text-emerald-700 font-black uppercase tracking-wider text-[11px]">
                                        <Gauge size={15} />
                                        <span>2. Kilometer, Isi Liter, Harga &amp; Jenis BBM</span>
                                    </div>
                                    {Number(formData.bbm_isi) > 0 && Number(formData.bbm_harga) > 0 && (
                                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold text-[11px]">
                                            Estimasi: Rp {Math.round(Number(formData.bbm_harga) / Number(formData.bbm_isi)).toLocaleString('id-ID')} / Liter
                                        </span>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Kilometer : <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            required
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-bold text-slate-900"
                                            value={formData.bbm_km}
                                            onChange={e => setFormData({ ...formData, bbm_km: e.target.value })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Isi (Liter) : <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            required
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-bold text-emerald-700 text-right"
                                            value={formData.bbm_isi}
                                            onChange={e => setFormData({ ...formData, bbm_isi: e.target.value })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Harga (Rp) : <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            required
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-black text-slate-900 text-right"
                                            value={formData.bbm_harga}
                                            onChange={e => setFormData({ ...formData, bbm_harga: e.target.value })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Jenis BBM : <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-bold text-slate-800 cursor-pointer"
                                            value={formData.bbm_jenis}
                                            onChange={e => setFormData({ ...formData, bbm_jenis: e.target.value })}
                                            required
                                        >
                                            <option value="P">Premium</option>
                                            <option value="U">Pertalite</option>
                                            <option value="L">Pertamax</option>
                                            <option value="T">Pertamax Turbo</option>
                                            <option value="D">Solar</option>
                                            <option value="X">Dexlite</option>
                                            <option value="S">Pertamina Dex</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* FOOTER TOMBOL AKSI (SIMPAN | POSTING / UNPOSTING | CETAK JURNAL | CETAK KAS KELUAR | BATAL) */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="submit"
                                        className="px-5 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-950 font-black rounded-xl shadow-xs transition uppercase tracking-wider text-xs cursor-pointer"
                                    >
                                        SIMPAN
                                    </button>

                                    {isEditMode && !isPosted && (
                                        <button
                                            type="button"
                                            onClick={() => setIsPostingModalOpen(true)}
                                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl shadow-sm transition uppercase tracking-wider text-xs flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Send size={14} /> POSTING
                                        </button>
                                    )}

                                    {isEditMode && isPosted && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={handleUnposting}
                                                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl shadow-sm transition uppercase tracking-wider text-xs flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <RotateCcw size={14} /> UNPOSTING
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenPrintVoucher('jurnal', formData)}
                                                className="px-4 py-2.5 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-xl shadow-sm transition uppercase tracking-wider text-xs flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <FileSpreadsheet size={14} /> CETAK JURNAL
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenPrintVoucher('kaskeluar', formData)}
                                                className="px-4 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl shadow-sm transition uppercase tracking-wider text-xs flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <Receipt size={14} /> CETAK KAS KELUAR
                                            </button>
                                        </>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-5 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl transition uppercase tracking-wider text-xs cursor-pointer"
                                >
                                    BATAL
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL KONFIRMASI POSTING (SESUAI #postingModal DI opr_t_isibbm_e.asp) */}
            {isPostingModalOpen && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[999999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 bg-indigo-950 text-white text-center">
                            <h3 className="text-sm font-black uppercase tracking-wider">Konfirmasi Posting</h3>
                        </div>
                        <div className="p-6 space-y-4 text-xs">
                            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                                <div className="flex justify-between"><span className="text-slate-500">No. Pengisian BBM:</span><b className="font-mono">{formData.bbm_id}</b></div>
                                <div className="flex justify-between"><span className="text-slate-500">Kode Biaya:</span><b className="font-mono">E101050050 (Biaya BBM)</b></div>
                                <div className="flex justify-between"><span className="text-slate-500">Nominal:</span><b className="text-emerald-700">Rp {Number(formData.bbm_harga || 0).toLocaleString('id-ID')}</b></div>
                            </div>

                            <div>
                                <p className="font-bold text-slate-700 mb-2">Pilih Sumber Dana:</p>
                                <label className="flex items-center gap-2.5 p-3 border-2 border-indigo-600 bg-indigo-50/60 rounded-xl font-black text-indigo-950 cursor-pointer">
                                    <input type="radio" name="sumberDana" value="kas operasional dk" checked readOnly className="w-4 h-4 text-indigo-600" />
                                    <span>Kas Ops DK (A101010001 - Kas Operasional DK)</span>
                                </label>
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsPostingModalOpen(false)}
                                    className="px-5 py-2 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl uppercase cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    disabled={postingLoading}
                                    onClick={handleProceedPosting}
                                    className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl uppercase shadow cursor-pointer"
                                >
                                    {postingLoading ? 'Memposting...' : 'Posting'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL CETAK MODERN: 1. VOUCHER PENGELUARAN KAS (JURNAL) | 2. TANDA BUKTI KAS KELUAR | 3. BUKTI BBM */}
            {printItem && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[999999] bg-slate-950/75 backdrop-blur-xs overflow-y-auto p-4 md:p-8 print:p-0 print:bg-white">
                    {/* Floating Action Toolbar */}
                    <div className="max-w-3xl mx-auto bg-white/95 backdrop-blur-md rounded-2xl px-5 py-3 mb-5 flex items-center justify-between shadow-xl border border-slate-200 print:hidden">
                        <button
                            type="button"
                            onClick={() => { setPrintItem(null); setVoucherPrintData(null); }}
                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                        >
                            ← Tutup Preview
                        </button>
                        <div className="text-center">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Document Preview</span>
                            <span className="font-mono font-black text-xs text-indigo-900 uppercase">
                                {printType === 'jurnal'
                                    ? 'Voucher Pengeluaran Kas (Jurnal)'
                                    : printType === 'kaskeluar'
                                        ? 'Tanda Bukti Kas / Bank Keluar'
                                        : `Bukti Pengisian BBM • ${printItem.bbm_id}`}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="px-5 py-2 bg-gradient-to-r from-indigo-900 to-indigo-700 hover:from-indigo-950 hover:to-indigo-800 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-md transition cursor-pointer"
                        >
                            <Printer size={15} /> Cetak / PDF
                        </button>
                    </div>

                    {/* FORMAT CETAK 1: VOUCHER PENGELUARAN KAS / JURNAL (MODERN) */}
                    {printType === 'jurnal' && voucherPrintData && (() => {
                        const cb = voucherPrintData.cashbank || {};
                        const jDetails = voucherPrintData.jurnal_details || [];
                        const totalDebet = jDetails.reduce((acc, r) => acc + (Number(r.debet) || 0), 0);
                        const totalKredit = jDetails.reduce((acc, r) => acc + (Number(r.kredit) || 0), 0);
                        const totalNominal = Number(cb.cb_total) || totalDebet || Number(printItem.bbm_harga) || 0;

                        return (
                            <div className="max-w-3xl mx-auto bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:rounded-none print:shadow-none print:border-none font-sans text-xs">
                                {/* Top Accent Bar */}
                                <div className="h-2 bg-gradient-to-r from-indigo-900 via-blue-700 to-amber-500"></div>

                                <div className="p-8 space-y-6">
                                    {/* Kop Perusahaan & Cabang Dinamis */}
                                    <div className="flex justify-between items-start border-b border-slate-200 pb-5">
                                        <div className="space-y-0.5">
                                            <div className="font-black text-sm text-indigo-950 tracking-wide uppercase">
                                                {cb.pt_nama || printItem.pt_nama || 'DAKOTA LOGISTIK INDONESIA'}
                                            </div>
                                            {(cb.agen_nama || printItem.agen_nama) && (
                                                <div className="font-bold text-xs text-slate-700 uppercase">
                                                    {cb.agen_nama || printItem.agen_nama}
                                                </div>
                                            )}
                                            {(cb.agen_alamat || printItem.agen_alamat) && (
                                                <div className="text-[11px] text-slate-500">{cb.agen_alamat || printItem.agen_alamat}</div>
                                            )}
                                            {(cb.agen_kota || printItem.agen_kota) && (
                                                <div className="text-[11px] text-slate-500">{cb.agen_kota || printItem.agen_kota}</div>
                                            )}
                                            {(cb.agen_phone || printItem.agen_phone) && (
                                                <div className="text-[11px] text-slate-500">{cb.agen_phone || printItem.agen_phone}</div>
                                            )}
                                        </div>
                                        <div className="text-right flex flex-col items-end">
                                            <img src={logoDakota} alt="Dakota" className="h-10 object-contain mb-2" />
                                            <span className="px-3 py-1 bg-indigo-50 text-indigo-900 border border-indigo-200 rounded-lg font-mono font-black text-[11px]">
                                                {cb.cb_nojurnal || printItem.cb_nojurnal || '-'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Judul Dokumen */}
                                    <div className="text-center">
                                        <h2 className="text-base font-black text-slate-900 tracking-wider uppercase">
                                            VOUCHER PENGELUARAN KAS
                                        </h2>
                                        <p className="text-[11px] text-slate-400 font-medium mt-0.5">Jurnal Akuntansi Pengeluaran Operasional BBM</p>
                                    </div>

                                    {/* Info Ringkas Transaksi */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase block">No. Transaksi Jurnal</span>
                                            <span className="font-mono font-black text-slate-900">{cb.cb_nojurnal || printItem.cb_nojurnal || '-'}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Tanggal Transaksi</span>
                                            <span className="font-mono font-bold text-slate-800">
                                                {cb.cb_tanggal || (printItem.bbm_date ? printItem.bbm_date.slice(0, 10) : '-')}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Keterangan</span>
                                            <span className="font-bold text-slate-800">
                                                {cb.cb_ket || `${printItem.bbm_id} - ${printItem.bbm_kendid} - ${printItem.bbm_km} - BBM`}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Tabel Jurnal Modern */}
                                    <div className="overflow-hidden rounded-xl border border-slate-200">
                                        <table className="w-full border-collapse text-xs">
                                            <thead>
                                                <tr className="bg-slate-900 text-white uppercase text-[11px] tracking-wider">
                                                    <th className="py-2.5 px-3 text-left">Account</th>
                                                    <th className="py-2.5 px-2 text-center">CC</th>
                                                    <th className="py-2.5 px-3 text-left">Keterangan</th>
                                                    <th className="py-2.5 px-3 text-right">Debet (Rp)</th>
                                                    <th className="py-2.5 px-3 text-right">Kredit (Rp)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {jDetails.map((jd, idx) => (
                                                    <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}>
                                                        <td className="py-2.5 px-3 font-mono font-bold text-indigo-900">{jd.acc_code}</td>
                                                        <td className="py-2.5 px-2 text-center font-mono text-slate-600">{jd.cc}</td>
                                                        <td className="py-2.5 px-3">
                                                            <span className="font-bold text-slate-900">{jd.acc_name}</span>
                                                            {jd.keterangan && <span className="text-slate-600"> : {jd.keterangan}</span>}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">
                                                            {Number(jd.debet || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                                        </td>
                                                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">
                                                            {Number(jd.kredit || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                            <tfoot>
                                                <tr className="bg-indigo-50/80 font-black text-slate-900 border-t-2 border-slate-300">
                                                    <td colSpan={3} className="py-2.5 px-3 uppercase tracking-wider">TOTAL</td>
                                                    <td className="py-2.5 px-3 text-right font-mono text-indigo-950">
                                                        {(totalDebet || totalNominal).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-mono text-indigo-950">
                                                        {(totalKredit || totalNominal).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>

                                    {/* Tanda Tangan */}
                                    <div className="grid grid-cols-3 gap-6 text-center pt-4">
                                        <div className="p-3 rounded-xl border border-dashed border-slate-200">
                                            <p className="text-[11px] font-bold text-slate-500 mb-14">Diterima</p>
                                            <p className="font-bold text-slate-800">( Keuangan )</p>
                                        </div>
                                        <div className="p-3 rounded-xl border border-dashed border-slate-200">
                                            <p className="text-[11px] font-bold text-slate-500 mb-14">Disetujui</p>
                                            <p className="font-bold text-slate-800">( Direksi )</p>
                                        </div>
                                        <div className="p-3 rounded-xl border border-dashed border-slate-200">
                                            <p className="text-[11px] font-bold text-slate-500 mb-14">Diketahui</p>
                                            <p className="font-bold text-slate-800">( Akunting )</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}

                    {/* FORMAT CETAK 2: TANDA BUKTI KAS / BANK KELUAR (MODERN) */}
                    {printType === 'kaskeluar' && voucherPrintData && (() => {
                        const cb = voucherPrintData.cashbank || {};
                        const cbDetails = voucherPrintData.cb_details || [];
                        const jDetails = voucherPrintData.jurnal_details || [];
                        const totalBiaya = Number(cb.cb_total) || cbDetails.reduce((s, d) => s + (Number(d.cbd_hargasatuan) || 0), 0) || Number(printItem.bbm_harga) || 0;

                        return (
                            <div className="max-w-3xl mx-auto bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:rounded-none print:shadow-none print:border-none font-sans text-xs">
                                <div className="h-2 bg-gradient-to-r from-slate-900 via-indigo-800 to-emerald-600"></div>

                                <div className="p-8 space-y-5">
                                    {/* Header Kop & Info Nomor */}
                                    <div className="flex flex-col md:flex-row justify-between items-start gap-4 border-b border-slate-200 pb-5">
                                        <div className="space-y-0.5">
                                            <img src={logoDakota} alt="Dakota" className="h-9 object-contain mb-2" />
                                            <div className="font-black text-sm text-indigo-950 uppercase">
                                                {cb.pt_nama || printItem.pt_nama || 'DAKOTA LOGISTIK INDONESIA'}
                                            </div>
                                            {(cb.agen_nama || printItem.agen_nama) && (
                                                <div className="font-bold text-slate-700 uppercase">{cb.agen_nama || printItem.agen_nama}</div>
                                            )}
                                            {(cb.agen_alamat || printItem.agen_alamat) && (
                                                <div className="text-[11px] text-slate-500">{cb.agen_alamat || printItem.agen_alamat}</div>
                                            )}
                                            {(cb.agen_kota || printItem.agen_kota) && (
                                                <div className="text-[11px] text-slate-500">{cb.agen_kota || printItem.agen_kota}</div>
                                            )}
                                            {(cb.agen_phone || printItem.agen_phone) && (
                                                <div className="text-[11px] text-slate-500">{cb.agen_phone || printItem.agen_phone}</div>
                                            )}
                                        </div>

                                        <div className="w-full md:w-auto md:min-w-[300px] space-y-2.5">
                                            <div className="bg-slate-900 text-white font-black text-center py-2.5 px-4 rounded-xl text-xs tracking-widest uppercase">
                                                TANDA BUKTI KAS / BANK KELUAR
                                            </div>
                                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1 text-[11px]">
                                                <div className="flex justify-between gap-4">
                                                    <span className="text-slate-500 font-semibold">No. Jurnal :</span>
                                                    <span className="font-mono font-black text-indigo-900">{cb.cb_nojurnal || printItem.cb_nojurnal || '-'}</span>
                                                </div>
                                                <div className="flex justify-between gap-4">
                                                    <span className="text-slate-500 font-semibold">No. Kas/Bank :</span>
                                                    <span className="font-mono font-black text-slate-900">{cb.cb_id || printItem.cb_id || '-'}</span>
                                                </div>
                                                <div className="flex justify-between gap-4">
                                                    <span className="text-slate-500 font-semibold">Tanggal Pembuatan :</span>
                                                    <span className="font-mono font-bold text-slate-800">
                                                        {cb.cb_tanggal || (printItem.bbm_date ? printItem.bbm_date.slice(0, 10) : '-')}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Dibayar Kepada */}
                                    <div className="bg-indigo-50/60 border border-indigo-100 px-4 py-2.5 rounded-xl">
                                        <span className="font-bold text-indigo-950">Dibayar Kepada : </span>
                                        <span className="font-semibold text-slate-800">
                                            {cb.cb_ket || `${printItem.bbm_id} - ${printItem.bbm_kendid} - ${printItem.bbm_km} - BBM`}
                                        </span>
                                    </div>

                                    {/* Tabel Rincian Kas Keluar */}
                                    <div className="overflow-hidden rounded-xl border border-slate-200">
                                        <table className="w-full border-collapse text-xs">
                                            <thead>
                                                <tr className="bg-slate-800 text-white uppercase text-[11px]">
                                                    <th className="py-2 px-3 text-center w-12">No.</th>
                                                    <th className="py-2 px-3 text-left">Keterangan Singkat</th>
                                                    <th className="py-2 px-3 text-center w-36">Kode Perkiraan</th>
                                                    <th className="py-2 px-3 text-right w-36">Jumlah (Rp)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {cbDetails.length > 0 ? cbDetails.map((d, idx) => (
                                                    <tr key={idx}>
                                                        <td className="py-2.5 px-3 text-center font-bold">{idx + 1}</td>
                                                        <td className="py-2.5 px-3 font-medium">{d.cbd_ket}</td>
                                                        <td className="py-2.5 px-3 text-center font-mono font-bold text-indigo-800">{d.cbd_itemid}</td>
                                                        <td className="py-2.5 px-3 text-right font-mono font-bold">{Number(d.cbd_hargasatuan || 0).toLocaleString('en-US')}</td>
                                                    </tr>
                                                )) : (
                                                    <tr>
                                                        <td className="py-2.5 px-3 text-center font-bold">1</td>
                                                        <td className="py-2.5 px-3 font-medium">{cb.cb_ket || `${printItem.bbm_id} - ${printItem.bbm_kendid} - ${printItem.bbm_km} - BBM`}</td>
                                                        <td className="py-2.5 px-3 text-center font-mono font-bold text-indigo-800">E101050050</td>
                                                        <td className="py-2.5 px-3 text-right font-mono font-bold">{totalBiaya.toLocaleString('en-US')}</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                            <tfoot>
                                                <tr className="bg-slate-100 font-black text-slate-900 border-t border-slate-300">
                                                    <td colSpan={3} className="py-2.5 px-3 text-right uppercase">Total Biaya</td>
                                                    <td className="py-2.5 px-3 text-right font-mono text-sm text-emerald-700">
                                                        Rp {totalBiaya.toLocaleString('en-US')}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>

                                    {/* Terbilang */}
                                    <div className="px-4 py-2.5 bg-amber-50/70 border border-amber-200/80 rounded-xl">
                                        <span className="font-bold text-slate-700">Terbilang : </span>
                                        <span className="italic font-bold text-amber-900">{angkaTerbilang(totalBiaya)}</span>
                                    </div>

                                    {/* Detail Jurnal */}
                                    <div className="space-y-1.5">
                                        <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider">Detail Jurnal</div>
                                        <div className="overflow-x-auto bg-slate-50 p-3 rounded-xl border border-slate-200">
                                            <table className="w-full text-[11px] font-mono">
                                                <tbody className="divide-y divide-slate-200/60">
                                                    {jDetails.map((jd, idx) => (
                                                        <tr key={idx}>
                                                            <td className="py-1 pr-2 font-bold text-indigo-900">{jd.acc_code}</td>
                                                            <td className="py-1 px-2 text-center">{jd.cc}</td>
                                                            <td className="py-1 px-2 font-sans font-semibold">{jd.acc_name}</td>
                                                            <td className="py-1 px-2 text-right">{Number(jd.debet || 0).toLocaleString('en-US')}</td>
                                                            <td className="py-1 px-2 text-right">{Number(jd.kredit || 0).toLocaleString('en-US')}</td>
                                                            <td className="py-1 pl-2 font-sans text-slate-600">{jd.keterangan}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    {/* Kolom Otorisasi & Tanda Tangan */}
                                    <div className="grid grid-cols-12 gap-4 pt-2 items-stretch">
                                        <div className="col-span-12 md:col-span-6">
                                            <table className="w-full border-collapse border border-slate-300 text-center rounded-lg overflow-hidden">
                                                <thead>
                                                    <tr className="bg-slate-200 font-bold text-[11px]">
                                                        <th className="border border-slate-300 py-1.5">DIREKSI</th>
                                                        <th className="border border-slate-300 py-1.5">Fiat Byr.</th>
                                                        <th className="border border-slate-300 py-1.5">Pembk.</th>
                                                        <th className="border border-slate-300 py-1.5">Kabag.</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr>
                                                        <td className="border border-slate-300 h-16"></td>
                                                        <td className="border border-slate-300 h-16"></td>
                                                        <td className="border border-slate-300 h-16"></td>
                                                        <td className="border border-slate-300 h-16"></td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                        <div className="col-span-6 md:col-span-3 p-3 rounded-xl border border-dashed border-slate-300 text-center flex flex-col justify-between">
                                            <div>
                                                <p className="font-bold text-slate-800">Kasir / Keuangan</p>
                                                <p className="text-[10px] text-slate-400">Paraf &amp; Nama Pembuat Bukti</p>
                                            </div>
                                            <p className="font-mono font-bold text-slate-800 mt-8">[ {cb.cb_pembuat || 'ADMIN'} ]</p>
                                        </div>
                                        <div className="col-span-6 md:col-span-3 p-3 rounded-xl border border-dashed border-slate-300 text-center flex flex-col justify-between">
                                            <div>
                                                <p className="text-[10px] font-mono text-slate-500">[ {cb.cb_tanggal || '-'} ]</p>
                                                <p className="font-bold text-slate-800">Penerima</p>
                                                <p className="text-[10px] text-slate-400">Paraf &amp; Nama Jelas Penerima</p>
                                            </div>
                                            <p className="font-mono text-slate-600 mt-6">[ ______________ ]</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}

                    {/* FORMAT CETAK 3: BUKTI PENGISIAN BBM ARMADA (MODERN) */}
                    {printType === 'bukti' && (
                        <div className="max-w-2xl mx-auto bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden print:rounded-none print:shadow-none print:border-none font-sans text-xs">
                            <div className="h-2 bg-gradient-to-r from-amber-500 via-indigo-800 to-slate-900"></div>
                            <div className="p-7 space-y-5">
                                <div className="flex justify-between items-start border-b border-slate-200 pb-4">
                                    <div className="space-y-0.5">
                                        <h2 className="font-black text-sm text-indigo-950 tracking-wide uppercase">
                                            {printItem.pt_nama || 'DAKOTA LOGISTIK INDONESIA'}
                                        </h2>
                                        {printItem.agen_nama && <p className="font-bold text-slate-700 uppercase">{printItem.agen_nama}</p>}
                                        {printItem.agen_alamat && <p className="text-[11px] text-slate-500">{printItem.agen_alamat}</p>}
                                        {printItem.agen_kota && <p className="text-[11px] text-slate-500">{printItem.agen_kota}</p>}
                                        {printItem.agen_phone && <p className="text-[11px] text-slate-500">{printItem.agen_phone}</p>}
                                    </div>
                                    <img src={logoDakota} alt="Dakota Cargo" className="h-10 w-auto object-contain" />
                                </div>

                                <div className="text-center">
                                    <h3 className="font-black text-base uppercase tracking-wider text-slate-900">BUKTI PENGISIAN BBM ARMADA</h3>
                                    <span className="inline-block mt-1 px-3 py-0.5 bg-slate-100 border border-slate-200 rounded-full font-mono font-bold text-[11px] text-indigo-900">
                                        NO. TRANSAKSI : {printItem.bbm_id || '-'}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 p-4 rounded-xl">
                                    <div className="space-y-1.5">
                                        <div className="flex"><span className="w-28 text-slate-500 font-semibold">Cabang / Agen</span><span className="font-bold">: {printItem.agen_nama || '-'}</span></div>
                                        <div className="flex"><span className="w-28 text-slate-500 font-semibold">Tgl. Pengisian</span><span className="font-mono font-bold">: {printItem.bbm_date || '-'}</span></div>
                                        <div className="flex"><span className="w-28 text-slate-500 font-semibold">No. Voucher</span><span className="font-mono font-bold">: {printItem.bbm_voucherid && printItem.bbm_voucherid !== '-' ? printItem.bbm_voucherid : '-'}</span></div>
                                    </div>
                                    <div className="space-y-1.5">
                                        <div className="flex"><span className="w-28 text-slate-500 font-semibold">No. Kendaraan</span><span className="font-mono font-black">: {printItem.bbm_kendid || '-'}</span></div>
                                        <div className="flex"><span className="w-28 text-slate-500 font-semibold">KM Odometer</span><span className="font-mono font-bold">: {Number(printItem.bbm_km || 0).toLocaleString('en-US')} KM</span></div>
                                        <div className="flex"><span className="w-28 text-slate-500 font-semibold">Lokasi SPBU</span><span className="font-bold">: {printItem.bbm_lokasipengisian || '-'}</span></div>
                                    </div>
                                </div>

                                <div className="overflow-hidden rounded-xl border border-slate-200">
                                    <table className="w-full border-collapse">
                                        <thead>
                                            <tr className="bg-slate-900 text-white font-bold text-[11px] uppercase">
                                                <th className="p-2.5 text-left">Jenis BBM</th>
                                                <th className="p-2.5 text-right">Volume Isi (Liter)</th>
                                                <th className="p-2.5 text-right">Harga Satuan</th>
                                                <th className="p-2.5 text-right">Total Biaya (Rp)</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(() => {
                                                const jenisMap = { P: 'PREMIUM', U: 'PERTALITE', L: 'PERTAMAX', T: 'PERTAMAX TURBO', D: 'SOLAR', X: 'DEXLITE', S: 'PERTAMINA DEX' };
                                                const liter = Number(printItem.bbm_isi) || 0;
                                                const harga = Number(printItem.bbm_harga) || 0;
                                                const satuan = liter > 0 ? Math.round(harga / liter) : 0;
                                                return (
                                                    <tr>
                                                        <td className="p-3 font-bold uppercase">{jenisMap[printItem.bbm_jenis] || printItem.bbm_jenis || 'SOLAR'}</td>
                                                        <td className="p-3 text-right font-mono font-bold">{liter.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L</td>
                                                        <td className="p-3 text-right font-mono">Rp {satuan.toLocaleString('en-US')}</td>
                                                        <td className="p-3 text-right font-mono font-black text-emerald-700">Rp {harga.toLocaleString('en-US')}</td>
                                                    </tr>
                                                );
                                            })()}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="grid grid-cols-3 gap-4 text-center pt-4">
                                    <div className="p-3 rounded-xl border border-dashed border-slate-300">
                                        <p className="text-[11px] text-slate-500 font-bold mb-12">Pengemudi / Sopir</p>
                                        <p className="font-bold">( ........................ )</p>
                                    </div>
                                    <div className="p-3 rounded-xl border border-dashed border-slate-300">
                                        <p className="text-[11px] text-slate-500 font-bold mb-12">Operasional / Admin</p>
                                        <p className="font-bold">( {(localStorage.getItem('realname') || localStorage.getItem('username') || 'ADMIN').toUpperCase()} )</p>
                                    </div>
                                    <div className="p-3 rounded-xl border border-dashed border-slate-300">
                                        <p className="text-[11px] text-slate-500 font-bold mb-12">Kasir / Keuangan</p>
                                        <p className="font-bold">( ........................ )</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>,
                document.body
            )}
        </div>
    );
};

export default PengisianBBM;