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
                confirmButtonColor: '#1e1b4b'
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

            {/* MODAL CETAK: 1. VOUCHER PENGELUARAN KAS (JURNAL) | 2. TANDA BUKTI KAS KELUAR | 3. BUKTI BBM */}
            {printItem && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[999999] bg-slate-900/75 overflow-y-auto p-6 print:p-0 print:bg-white">
                    <div className="max-w-3xl mx-auto bg-white rounded-xl p-3 mb-4 flex items-center justify-between shadow-lg print:hidden">
                        <button
                            type="button"
                            onClick={() => { setPrintItem(null); setVoucherPrintData(null); }}
                            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg text-xs cursor-pointer"
                        >
                            ← Tutup
                        </button>
                        <span className="font-mono font-black text-xs text-indigo-700 uppercase">
                            {printType === 'jurnal' ? 'CETAK VOUCHER PENGELUARAN KAS (JURNAL)' : printType === 'kaskeluar' ? 'CETAK TANDA BUKTI KAS / BANK KELUAR' : `BUKTI PENGISIAN BBM : ${printItem.bbm_id}`}
                        </span>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="px-5 py-1.5 bg-indigo-900 hover:bg-indigo-800 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow cursor-pointer"
                        >
                            <Printer size={14} /> Print Dokumen
                        </button>
                    </div>

                    {/* FORMAT CETAK 1: VOUCHER PENGELUARAN KAS / JURNAL (IMAGE 3) */}
                    {printType === 'jurnal' && voucherPrintData && (
                        <div className="max-w-3xl mx-auto bg-white text-black p-8 rounded-xl shadow-xl print:shadow-none print:p-0 font-serif text-xs">
                            <div className="flex justify-between items-start mb-3">
                                <div>
                                    <div className="font-bold text-sm">DAKOTA LOGISTIK INDONESIA</div>
                                    <div>{voucherPrintData.cashbank?.agen_alamat || 'Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi'}</div>
                                    <div>{voucherPrintData.cashbank?.agen_kota || 'BEKASI KOTA'}</div>
                                    <div>{voucherPrintData.cashbank?.agen_phone || '(021) 8603278 / (021) 86608589'}</div>
                                </div>
                                <img src={logoDakota} alt="Dakota" className="h-10 object-contain" />
                            </div>

                            <h2 className="text-center font-bold text-base underline tracking-wide my-3">
                                VOUCHER PENGELUARAN KAS
                            </h2>

                            <div className="space-y-1 mb-3 text-xs">
                                <div className="flex"><span className="w-32">No. Transaksi</span><span>: {voucherPrintData.cashbank?.cb_nojurnal || printItem.cb_nojurnal}</span></div>
                                <div className="flex"><span className="w-32">Tanggal</span><span>: {voucherPrintData.cashbank?.cb_tanggal || '-'}</span></div>
                                <div className="flex"><span className="w-32">Keterangan</span><span>: {voucherPrintData.cashbank?.cb_ket || '-'}</span></div>
                            </div>

                            <table className="w-full border-collapse border-t border-b border-black text-xs mb-6">
                                <thead>
                                    <tr className="bg-slate-200 font-bold border-b border-black">
                                        <th className="py-1.5 px-2 text-left">Account</th>
                                        <th className="py-1.5 px-2 text-center">CC</th>
                                        <th className="py-1.5 px-2 text-left">Keterangan</th>
                                        <th className="py-1.5 px-2 text-right">Debet</th>
                                        <th className="py-1.5 px-2 text-right">Kredit</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(voucherPrintData.jurnal_details || []).map((jd, idx) => (
                                        <tr key={idx}>
                                            <td className="py-1.5 px-2 font-mono">{jd.acc_code}</td>
                                            <td className="py-1.5 px-2 text-center">{jd.cc}</td>
                                            <td className="py-1.5 px-2"><b>{jd.acc_name}</b> : {jd.keterangan}</td>
                                            <td className="py-1.5 px-2 text-right font-mono">{Number(jd.debet || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                            <td className="py-1.5 px-2 text-right font-mono">{Number(jd.kredit || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-200 font-bold border-t border-black">
                                        <td colSpan={3} className="py-1.5 px-2">TOTAL</td>
                                        <td className="py-1.5 px-2 text-right font-mono">
                                            {Number(voucherPrintData.cashbank?.cb_total || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="py-1.5 px-2 text-right font-mono">
                                            {Number(voucherPrintData.cashbank?.cb_total || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>

                            <div className="grid grid-cols-3 text-center pt-2 text-xs">
                                <div>
                                    <p className="mb-14">Diterima</p>
                                    <p>( Keuangan )</p>
                                </div>
                                <div>
                                    <p className="mb-14">Disetujui</p>
                                    <p>( Direksi )</p>
                                </div>
                                <div>
                                    <p className="mb-14">Diketahui</p>
                                    <p>( Akunting )</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* FORMAT CETAK 2: TANDA BUKTI KAS / BANK KELUAR (IMAGE 4 & gl_t_cashbank_print.asp) */}
                    {printType === 'kaskeluar' && voucherPrintData && (
                        <div className="max-w-3xl mx-auto bg-white text-black p-8 rounded-xl shadow-xl print:shadow-none print:p-0 font-serif text-xs">
                            <div className="flex justify-between items-start gap-4 mb-3">
                                <div className="w-1/3">
                                    <img src={logoDakota} alt="Dakota" className="h-9 object-contain mb-1" />
                                    <div className="font-bold">DAKOTA LOGISTIK INDONESIA</div>
                                    <div className="font-bold">{voucherPrintData.cashbank?.agen_nama || 'DLI PUSAT'}</div>
                                    <div>{voucherPrintData.cashbank?.agen_alamat || 'Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi'}</div>
                                    <div>{voucherPrintData.cashbank?.agen_kota || 'BEKASI KOTA'}</div>
                                    <div>{voucherPrintData.cashbank?.agen_phone || '(021) 8603278 / (021) 86608589'}</div>
                                </div>
                                <div className="w-2/3">
                                    <div className="bg-slate-400 text-black font-bold text-center py-3 text-sm tracking-wider uppercase mb-2">
                                        TANDA BUKTI KAS / BANK KELUAR
                                    </div>
                                    <div className="text-right space-y-0.5 font-bold">
                                        <div>No Jurnal : {voucherPrintData.cashbank?.cb_nojurnal}</div>
                                        <div>No Kas/Bank : {voucherPrintData.cashbank?.cb_id}</div>
                                        <div>Tanggal Pembuatan : {voucherPrintData.cashbank?.cb_tanggal}</div>
                                    </div>
                                </div>
                            </div>

                            <div className="mb-2">
                                <b>Dibayar Kepada :</b> {voucherPrintData.cashbank?.cb_ket}
                            </div>

                            <table className="w-full border-collapse border border-black mb-2">
                                <thead>
                                    <tr className="bg-slate-400 font-bold">
                                        <th className="border border-black p-1.5 text-center w-10">No.</th>
                                        <th className="border border-black p-1.5 text-center">Keterangan Singkat</th>
                                        <th className="border border-black p-1.5 text-center w-36">Kode Perkiraan</th>
                                        <th className="border border-black p-1.5 text-center w-32">Jumlah</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(voucherPrintData.cb_details || []).map((d, idx) => (
                                        <tr key={idx}>
                                            <td className="border border-black p-1.5 text-right">{idx + 1}</td>
                                            <td className="border border-black p-1.5">{d.cbd_ket}</td>
                                            <td className="border border-black p-1.5 font-mono">{d.cbd_itemid}</td>
                                            <td className="border border-black p-1.5 text-right font-mono">{Number(d.cbd_hargasatuan || 0).toLocaleString('en-US')}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="font-bold">
                                        <td colSpan={2} className="border border-black p-1.5 text-right">Total Biaya</td>
                                        <td className="border border-black p-1.5"></td>
                                        <td className="border border-black p-1.5 text-right font-mono">
                                            {Number(voucherPrintData.cashbank?.cb_total || 0).toLocaleString('en-US')}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>

                            <div className="mb-2">
                                <b>Terbilang :</b> <span className="italic">{angkaTerbilang(voucherPrintData.cashbank?.cb_total)}</span>
                            </div>

                            <div className="border-t border-b border-black py-1 font-bold mb-1">:DETAIL JURNAL:</div>
                            <table className="w-full text-xs mb-4">
                                <tbody>
                                    {(voucherPrintData.jurnal_details || []).map((jd, idx) => (
                                        <tr key={idx}>
                                            <td className="py-0.5 font-mono">{jd.acc_code}</td>
                                            <td className="px-1">|</td>
                                            <td className="text-right">{jd.cc}</td>
                                            <td className="px-1">|</td>
                                            <td>{jd.acc_name}</td>
                                            <td className="px-1">|</td>
                                            <td className="text-right font-mono">{Number(jd.debet || 0).toLocaleString('en-US')}</td>
                                            <td className="px-1">|</td>
                                            <td className="text-right font-mono">{Number(jd.kredit || 0).toLocaleString('en-US')}</td>
                                            <td className="px-1">|</td>
                                            <td>{jd.keterangan}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            <div className="grid grid-cols-12 gap-4 pt-2 items-start">
                                <div className="col-span-6">
                                    <table className="w-full border-collapse border border-black text-center">
                                        <thead>
                                            <tr className="bg-slate-400 font-bold">
                                                <th className="border border-black p-1">DIREKSI</th>
                                                <th className="border border-black p-1">Fiat Byr.</th>
                                                <th className="border border-black p-1">Pembk.</th>
                                                <th className="border border-black p-1">Kabag.</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr>
                                                <td className="border border-black h-14"></td>
                                                <td className="border border-black h-14"></td>
                                                <td className="border border-black h-14"></td>
                                                <td className="border border-black h-14"></td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                <div className="col-span-3 text-center">
                                    <p className="font-bold">Kasir / Keuangan</p>
                                    <p className="text-[10px] mb-10">Paraf &amp; Nama Pembuat Bukti</p>
                                    <p>[ {voucherPrintData.cashbank?.cb_pembuat || 'ADMIN'} ]</p>
                                </div>
                                <div className="col-span-3 text-center">
                                    <p className="text-[10px]">[ {voucherPrintData.cashbank?.cb_tanggal} ]</p>
                                    <p className="font-bold">Penerima</p>
                                    <p className="text-[10px] mb-10">Paraf &amp; Nama Jelas Penerima</p>
                                    <p>[ ______________ ]</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* FORMAT CETAK 3: BUKTI PENGISIAN BBM ARMADA */}
                    {printType === 'bukti' && (
                        <div className="max-w-2xl mx-auto bg-white text-black border border-slate-400 p-7 rounded-xl shadow-xl print:border-none print:shadow-none print:p-0 font-sans text-xs">
                            <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-4">
                                <div>
                                    <h2 className="font-black text-sm tracking-wider">DAKOTA LOGISTIK INDONESIA</h2>
                                    <p>Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi</p>
                                    <p>BEKASI KOTA</p>
                                    <p>(021) 8603278 / (021) 86608589</p>
                                </div>
                                <img src={logoDakota} alt="Dakota Cargo" className="h-10 w-auto object-contain" />
                            </div>
                            <div className="text-center my-4">
                                <h3 className="font-black text-base uppercase underline tracking-wider">BUKTI PENGISIAN BBM ARMADA</h3>
                                <p className="font-mono font-bold text-xs mt-1">NO. TRANSAKSI : {printItem.bbm_id || '-'}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-4 border border-slate-400 p-3.5 rounded mb-4">
                                <div className="space-y-1.5">
                                    <div className="flex"><span className="w-28 font-bold">Cabang / Agen</span><span>: {printItem.agen_nama || '-'}</span></div>
                                    <div className="flex"><span className="w-28 font-bold">Tgl. Pengisian</span><span>: {printItem.bbm_date || '-'}</span></div>
                                    <div className="flex"><span className="w-28 font-bold">No. Voucher</span><span className="font-mono font-bold">: {printItem.bbm_voucherid && printItem.bbm_voucherid !== '-' ? printItem.bbm_voucherid : '-'}</span></div>
                                </div>
                                <div className="space-y-1.5">
                                    <div className="flex"><span className="w-28 font-bold">No. Kendaraan</span><span className="font-mono font-bold">: {printItem.bbm_kendid || '-'}</span></div>
                                    <div className="flex"><span className="w-28 font-bold">KM Odometer</span><span className="font-mono">: {Number(printItem.bbm_km || 0).toLocaleString('en-US')} KM</span></div>
                                    <div className="flex"><span className="w-28 font-bold">Lokasi SPBU</span><span>: {printItem.bbm_lokasipengisian || '-'}</span></div>
                                </div>
                            </div>
                            <table className="w-full border-collapse border border-slate-400 mb-6">
                                <thead>
                                    <tr className="bg-slate-100 font-bold">
                                        <th className="border border-slate-400 p-2 text-left">Jenis BBM</th>
                                        <th className="border border-slate-400 p-2 text-right">Volume Isi (Liter)</th>
                                        <th className="border border-slate-400 p-2 text-right">Harga Satuan</th>
                                        <th className="border border-slate-400 p-2 text-right">Total Biaya (Rp)</th>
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
                                                <td className="border border-slate-400 p-2.5 font-bold uppercase">{jenisMap[printItem.bbm_jenis] || printItem.bbm_jenis || 'SOLAR'}</td>
                                                <td className="border border-slate-400 p-2.5 text-right font-mono font-bold">{liter.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L</td>
                                                <td className="border border-slate-400 p-2.5 text-right font-mono">Rp {satuan.toLocaleString('en-US')}</td>
                                                <td className="border border-slate-400 p-2.5 text-right font-mono font-black">Rp {harga.toLocaleString('en-US')}</td>
                                            </tr>
                                        );
                                    })()}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>,
                document.body
            )}
        </div>
    );
};

export default PengisianBBM;