import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import { Fuel, RefreshCw, X as XIcon, Plus, Trash2, Fuel as FuelIcon, Printer, Edit3, Truck, Gauge, MapPin, Ticket } from 'lucide-react';
import Swal from 'sweetalert2';
import logoDakota from '../assets/new_logo 2.png';

const PengisianBBM = () => {
    const { isDarkMode } = useDarkMode();
    const [bbmList, setBbmList] = useState([]);
    const [loading, setLoading] = useState(false);

    // Filter States
    const today = new Date().toISOString().split('T')[0];
    const [filterTgla, setFilterTgla] = useState('2020-01-01');
    const [filterTgle, setFilterTgle] = useState(today);
    const [filterAgen, setFilterAgen] = useState('');
    const [filterNoMobil, setFilterNoMobil] = useState('');
    const [chkTgl, setChkTgl] = useState(false);
    const [printItem, setPrintItem] = useState(null);
    const [globalSearch, setGlobalSearch] = useState('');

    // Modal States
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);

    const defaultForm = {
        bbm_id: '',
        bbm_kendid: '',
        bbm_km: 0,
        bbm_isi: 0,
        bbm_harga: 0,
        bbm_jenis: 'SOLAR',
        bbm_voucherid: '',
        bbm_lokasipengisian: '',
        bbm_nipsopir1: '',
        bbm_agenid: '1'
    };
    const [formData, setFormData] = useState(defaultForm);

    useEffect(() => {
        fetchIsiBbmData();
    }, []);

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
        setFormData(defaultForm);
        setIsModalOpen(true);
    };

    const handleEdit = (item) => {
        setIsEditMode(true);
        setFormData({
            bbm_id: item.bbm_id || '',
            bbm_kendid: item.bbm_kendid || '',
            bbm_km: item.bbm_km || 0,
            bbm_isi: item.bbm_isi || 0,
            bbm_harga: item.bbm_harga || 0,
            bbm_jenis: item.bbm_jenis !== '-' ? item.bbm_jenis : 'SOLAR',
            bbm_voucherid: item.bbm_voucherid !== '-' ? item.bbm_voucherid : '',
            bbm_lokasipengisian: item.bbm_lokasipengisian !== '-' ? item.bbm_lokasipengisian : '',
            bbm_nipsopir1: '',
            bbm_agenid: '1'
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
            const activeAgenId = (localStorage.getItem('active_agen_id') || localStorage.getItem('agen_id') || '1').trim();

            await method(endpoint, {
                ...formData,
                bbm_agenid: formData.bbm_agenid && formData.bbm_agenid !== '1' ? formData.bbm_agenid : activeAgenId,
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

    const columns = [
        {
            header: 'No. ISI',
            accessor: 'bbm_id',
            render: (i) => <span className="font-mono font-bold text-indigo-700">⛽ {i.bbm_id || '-'}</span>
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
            header: 'VOUCHER ID',
            accessor: 'bbm_voucherid',
            render: (i) => <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">{i.bbm_voucherid !== '' ? i.bbm_voucherid : '-'}</span>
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
                        onClick={() => setPrintItem(i)}
                        className="p-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg transition cursor-pointer"
                        title="Print Bukti / Voucher Pengisian BBM"
                    >
                        <Printer size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleEdit(i)}
                        className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg transition cursor-pointer"
                        title="Edit Data BBM"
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
            (item.bbm_voucherid && item.bbm_voucherid.toLowerCase().includes(q))
        );
    });

    return (
        <div className="space-y-4 font-sans">
            {/* PANEL FILTER ATAS */}
            <div className="p-4 bg-white rounded-2xl shadow-xs border border-slate-200 space-y-3 text-xs font-bold text-slate-600">
                <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-3">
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

                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">CABANG / AGEN</label>
                        <input
                            type="text"
                            placeholder="NAMA AGEN CABANG..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium uppercase bg-white"
                            value={filterAgen}
                            onChange={e => setFilterAgen(e.target.value)}
                        />
                    </div>

                    <div className="col-span-3">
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
                        <RefreshCw size={15} /> REFRESH PENGISIAN BBM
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

            {/* MODAL MODERN ENTRY & EDIT PENGISIAN BBM */}
            {isModalOpen && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 max-h-[92vh]">
                        {/* Header Modern Gradient */}
                        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-900 px-6 py-4 flex items-center justify-between text-white">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-amber-400/20 border border-amber-400/30 rounded-xl">
                                    <FuelIcon size={20} className="text-amber-300" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-sm font-black tracking-wide uppercase">
                                            {isEditMode ? 'EDIT TRANSAKSI PENGISIAN BBM' : 'FORM PENGISIAN BBM ARMADA'}
                                        </h2>
                                        <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-white/15 text-amber-200">
                                            {isEditMode ? formData.bbm_id : 'AUTO-ID'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-300 mt-0.5">
                                        Pencatatan Odometer, Volume Liter, dan Biaya Bahan Bakar Kendaraan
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
                            {/* CARD 1: IDENTITAS ARMADA & VOUCHER */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center gap-2 text-indigo-800 font-black uppercase tracking-wider text-[11px] border-b border-slate-100 pb-2.5">
                                    <Truck size={15} />
                                    <span>1. Identitas Armada &amp; Lokasi Pengisian</span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            No. Transaksi Pengisian BBM
                                        </label>
                                        <input
                                            type="text"
                                            disabled={isEditMode}
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 transition font-mono font-bold uppercase bg-white disabled:bg-slate-100 disabled:text-slate-500"
                                            placeholder="Kosongkan untuk auto-generate..."
                                            value={formData.bbm_id}
                                            onChange={e => setFormData({ ...formData, bbm_id: e.target.value.toUpperCase() })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            No. Kendaraan / Plat Mobil <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 transition uppercase bg-white font-mono font-black text-slate-900"
                                            placeholder="Contoh: B 9123 UXT"
                                            value={formData.bbm_kendid}
                                            onChange={e => setFormData({ ...formData, bbm_kendid: e.target.value.toUpperCase() })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <Ticket size={13} className="text-amber-600" /> No. Voucher BBM (Opsional)
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 transition bg-white font-mono font-bold uppercase text-amber-800"
                                            placeholder="Contoh: VB00626..."
                                            value={formData.bbm_voucherid}
                                            onChange={e => setFormData({ ...formData, bbm_voucherid: e.target.value.toUpperCase() })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <MapPin size={13} className="text-rose-500" /> Lokasi SPBU / Pengisian
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 transition bg-white font-semibold uppercase"
                                            placeholder="Contoh: SPBU PERTAMINA KALIGAWE"
                                            value={formData.bbm_lokasipengisian}
                                            onChange={e => setFormData({ ...formData, bbm_lokasipengisian: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* CARD 2: ODOMETER, VOLUME & BIAYA */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                    <div className="flex items-center gap-2 text-emerald-700 font-black uppercase tracking-wider text-[11px]">
                                        <Gauge size={15} />
                                        <span>2. Odometer, Volume &amp; Rincian Biaya</span>
                                    </div>
                                    {Number(formData.bbm_isi) > 0 && Number(formData.bbm_harga) > 0 && (
                                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold text-[11px]">
                                            Estimasi: Rp {Math.round(Number(formData.bbm_harga) / Number(formData.bbm_isi)).toLocaleString('id-ID')} / Liter
                                        </span>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Jenis Bahan Bakar (BBM) <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-bold text-slate-800 cursor-pointer"
                                            value={formData.bbm_jenis}
                                            onChange={e => setFormData({ ...formData, bbm_jenis: e.target.value })}
                                        >
                                            <option value="SOLAR">SOLAR / BIOSOLAR</option>
                                            <option value="DEXLITE">DEXLITE</option>
                                            <option value="PERTAMINA DEX">PERTAMINA DEX</option>
                                            <option value="PERTALITE">PERTALITE</option>
                                            <option value="PERTAMAX">PERTAMAX</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Odometer Kilometer (KM) <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                step="any"
                                                required
                                                className="w-full pl-3.5 pr-12 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-bold text-slate-900"
                                                placeholder="0"
                                                value={formData.bbm_km}
                                                onChange={e => setFormData({ ...formData, bbm_km: e.target.value })}
                                            />
                                            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-slate-400 text-[11px]">KM</span>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Jumlah Isi (Liter) <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                step="any"
                                                required
                                                className="w-full pl-3.5 pr-14 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-bold text-emerald-700"
                                                placeholder="0.00"
                                                value={formData.bbm_isi}
                                                onChange={e => setFormData({ ...formData, bbm_isi: e.target.value })}
                                            />
                                            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-slate-400 text-[11px]">LITER</span>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Total Harga Pembelian (Rp) <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-slate-400 text-[11px]">Rp</span>
                                            <input
                                                type="number"
                                                step="any"
                                                required
                                                className="w-full pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-black text-slate-900"
                                                placeholder="0"
                                                value={formData.bbm_harga}
                                                onChange={e => setFormData({ ...formData, bbm_harga: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Footer Tombol Aksi */}
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-6 py-2.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold rounded-xl transition uppercase tracking-wider text-xs cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    className="px-8 py-2.5 bg-gradient-to-r from-indigo-900 to-indigo-700 hover:from-indigo-950 hover:to-indigo-800 text-white font-black rounded-xl shadow-lg shadow-indigo-900/20 transition uppercase tracking-wider text-xs cursor-pointer"
                                >
                                    {isEditMode ? 'Simpan Perubahan BBM' : 'Simpan Pengisian BBM'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL PRINT BUKTI & VOUCHER PENGISIAN BBM */}
            {printItem && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[999999] bg-slate-900/75 overflow-y-auto p-6 print:p-0 print:bg-white">
                    {/* Toolbar Aksi (Sembunyi saat print) */}
                    <div className="max-w-2xl mx-auto bg-white rounded-xl p-3 mb-4 flex items-center justify-between shadow-lg print:hidden">
                        <button
                            type="button"
                            onClick={() => setPrintItem(null)}
                            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg text-xs cursor-pointer"
                        >
                            ← Tutup
                        </button>
                        <span className="font-mono font-black text-xs text-indigo-700">
                            BUKTI PENGISIAN BBM : {printItem.bbm_id}
                        </span>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="px-5 py-1.5 bg-indigo-900 hover:bg-indigo-800 text-white font-bold rounded-lg text-xs flex items-center gap-1.5 shadow cursor-pointer"
                        >
                            <Printer size={14} /> Print Bukti BBM
                        </button>
                    </div>

                    {/* Dokumen Cetak */}
                    <div className="max-w-2xl mx-auto bg-white text-black border border-slate-400 p-7 rounded-xl shadow-xl print:border-none print:shadow-none print:p-0 font-sans text-xs">
                        {/* Kop Perusahaan */}
                        <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-4">
                            <div>
                                <h2 className="font-black text-sm tracking-wider">DAKOTA LOGISTIK INDONESIA</h2>
                                <p>Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi</p>
                                <p>BEKASI KOTA</p>
                                <p>(021) 8603278 / (021) 86608589</p>
                            </div>
                            <img src={logoDakota} alt="Dakota Cargo" className="h-10 w-auto object-contain" />
                        </div>

                        {/* Judul */}
                        <div className="text-center my-4">
                            <h3 className="font-black text-base uppercase underline tracking-wider">
                                BUKTI PENGISIAN BBM ARMADA
                            </h3>
                            <p className="font-mono font-bold text-xs mt-1">
                                NO. TRANSAKSI : {printItem.bbm_id || '-'}
                            </p>
                        </div>

                        {/* Informasi Kendaraan & Pengisian */}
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

                        {/* Tabel Rincian BBM */}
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
                                            <td className="border border-slate-400 p-2.5 font-bold uppercase">
                                                {jenisMap[printItem.bbm_jenis] || printItem.bbm_jenis || 'SOLAR'}
                                            </td>
                                            <td className="border border-slate-400 p-2.5 text-right font-mono font-bold">
                                                {liter.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L
                                            </td>
                                            <td className="border border-slate-400 p-2.5 text-right font-mono">
                                                Rp {satuan.toLocaleString('en-US')}
                                            </td>
                                            <td className="border border-slate-400 p-2.5 text-right font-mono font-black">
                                                Rp {harga.toLocaleString('en-US')}
                                            </td>
                                        </tr>
                                    );
                                })()}
                            </tbody>
                            <tfoot>
                                <tr className="bg-slate-50 font-black">
                                    <td colSpan={3} className="border border-slate-400 p-2 text-right uppercase">TOTAL PENGISIAN BBM</td>
                                    <td className="border border-slate-400 p-2 text-right font-mono">
                                        Rp {Number(printItem.bbm_harga || 0).toLocaleString('en-US')}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>

                        {/* Kolom Tanda Tangan */}
                        <div className="grid grid-cols-3 gap-6 text-center pt-6 font-bold">
                            <div>
                                <p className="mb-14">Pengemudi / Sopir,</p>
                                <p className="underline">( ........................ )</p>
                            </div>
                            <div>
                                <p className="mb-14">Operasional / Admin,</p>
                                <p className="underline">( {(localStorage.getItem('realname') || localStorage.getItem('username') || 'ADMIN').toUpperCase()} )</p>
                            </div>
                            <div>
                                <p className="mb-14">Kasir / Keuangan,</p>
                                <p className="underline">( ........................ )</p>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default PengisianBBM;