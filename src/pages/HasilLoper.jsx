import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import {
    Truck, RefreshCw, X as XIcon, MapPin, Calendar, FileText,
    User, CheckCircle2, Upload, Printer, Search, Package, Clock
} from 'lucide-react';
import Swal from 'sweetalert2';

const HasilLoper = () => {
    const { isDarkMode } = useDarkMode();
    const [loperList, setLoperList] = useState([]);
    const [reasonList, setReasonList] = useState([]);
    const [kotaList, setKotaList] = useState([]);
    const [loading, setLoading] = useState(false);

    const [showFilter, setShowFilter] = useState(true);

    // Filter States (Sesuai opr_t_bbl.asp)
    const today = new Date().toISOString().split('T')[0];
    const [filterTgla, setFilterTgla] = useState('2017-01-01');
    const [filterTgle, setFilterTgle] = useState(today);
    const [filterNoBtt, setFilterNoBtt] = useState('');
    const [filterNoLoper, setFilterNoLoper] = useState('');
    const [filterKota, setFilterKota] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterPengirim, setFilterPengirim] = useState('');
    const [chkTgl, setChkTgl] = useState(false);
    const [globalSearch, setGlobalSearch] = useState('');

    // Modal Input / Edit States
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    // Mode input baru: 'btt' (BTT DLI) | 'sp_pad' (BTT SP-PAD DLB/DBS) | 'loper' (No Loper)
    const [inputTab, setInputTab] = useState('btt');

    // State Lookup BTT & Manifest Loper
    const [bttPreview, setBttPreview] = useState(null);
    const [lookingUpBtt, setLookingUpBtt] = useState(false);

    const [loperInputScan, setLoperInputScan] = useState('');
    const [loperManifestHeader, setLoperManifestHeader] = useState(null);
    const [loperManifestItems, setLoperManifestItems] = useState([]);
    const [loadingLoperManifest, setLoadingLoperManifest] = useState(false);

    // Modal Upload CSV Supir
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [csvFile, setCsvFile] = useState(null);
    const [uploadingCsv, setUploadingCsv] = useState(false);

    const nowObj = new Date();
    const nowDateTime = nowObj.toISOString().slice(0, 16);
    const defaultJam = String(nowObj.getHours()).padStart(2, '0');
    const defaultMenit = String(nowObj.getMinutes()).padStart(2, '0');

    const defaultForm = {
        bbl_eid: '',
        bbl_noloper: '',
        bbl_bttid: '',
        bbl_penerima: '',
        bbl_terimayn: 'Y',
        bbl_reasonid: 0,
        bbl_keterangan: '',
        bbl_tanggal: nowDateTime,
        bbl_jamditerima: defaultJam,
        bbl_menitditerima: defaultMenit,
        bbl_latitude: '',
        bbl_longitude: ''
    };
    const [formData, setFormData] = useState(defaultForm);

    useEffect(() => {
        fetchLoperData();
        fetchReasonData();
        fetchKotaList();
    }, []);

    const fetchReasonData = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/reason-list', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setReasonList(res.data?.data || []);
        } catch (err) {
            console.error("Gagal load master reason:", err);
        }
    };

    const fetchKotaList = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/kotas', {
                headers: { Authorization: `Bearer ${token}` }
            }).catch(() => ({ data: { data: [] } }));
            setKotaList(res.data?.data || res.data || []);
        } catch {
            setKotaList([]);
        }
    };

    const fetchLoperData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/hasil-loper-list', {
                params: {
                    tgla: filterTgla,
                    tgle: filterTgle,
                    no_btt: filterNoBtt,
                    no_loper: filterNoLoper,
                    kota: filterKota,
                    status: filterStatus,
                    pengirim: filterPengirim,
                    chktgl: chkTgl
                },
                headers: { Authorization: `Bearer ${token}` }
            });

            const data = res.data?.data || [];
            setLoperList(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Gagal memuat data Hasil Loper:", err);
            setLoperList([]);
            Swal.fire('Gagal', err.response?.data?.message || 'Terjadi kesalahan sistem', 'error');
        } finally {
            setLoading(false);
        }
    };

    // =========================================================================
    // 🔍 LOOKUP NO. BTT / SP-PAD (SESUAI get-BBL.asp & get-BBL-sp-Pad.asp)
    // =========================================================================
    const handleLookupBTT = async (kodeBttRaw, isSpPad = false) => {
        const cleanBtt = (kodeBttRaw || '').trim().toUpperCase();
        if (!cleanBtt || lookingUpBtt) return;

        setLookingUpBtt(true);
        setBttPreview(null);
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/hasil-loper/lookup-btt', {
                params: { no_btt: cleanBtt, is_sp_pad: isSpPad ? 'Y' : 'N' },
                headers: { Authorization: `Bearer ${token}` }
            });

            const detail = res.data?.data;
            setBttPreview(detail);
            setFormData(prev => ({
                ...prev,
                bbl_bttid: detail.bttt_id || cleanBtt,
                bbl_noloper: detail.suggested_noloper || prev.bbl_noloper
            }));
        } catch (err) {
            Swal.fire(
                'BTT Tidak Valid',
                err.response?.data?.message || `Nomor BTT ${cleanBtt} tidak ditemukan atau sudah diterima.`,
                'warning'
            );
        } finally {
            setLookingUpBtt(false);
        }
    };

    // =========================================================================
    // 🚚 LOOKUP NO. LOPER (SESUAI opr_t_bbl_get-loper.asp)
    // =========================================================================
    const handleLookupLoperManifest = async (noLoperRaw) => {
        const cleanLid = (noLoperRaw || '').trim().toUpperCase();
        if (!cleanLid || loadingLoperManifest) return;

        setLoadingLoperManifest(true);
        setLoperManifestHeader(null);
        setLoperManifestItems([]);
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/hasil-loper/by-loper', {
                params: { lid: cleanLid },
                headers: { Authorization: `Bearer ${token}` }
            });

            setLoperManifestHeader(res.data?.header || null);
            setLoperManifestItems(res.data?.items || []);
        } catch (err) {
            Swal.fire(
                'No. Loper Tidak Valid',
                err.response?.data?.message || `No. Loper ${cleanLid} tidak ditemukan atau tidak aktif.`,
                'warning'
            );
        } finally {
            setLoadingLoperManifest(false);
        }
    };

    const handleGetLocation = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setFormData(prev => ({
                        ...prev,
                        bbl_latitude: position.coords.latitude.toString(),
                        bbl_longitude: position.coords.longitude.toString()
                    }));
                    Swal.fire('GPS Terdeteksi!', 'Koordinat lokasi berhasil dikunci.', 'success');
                },
                () => {
                    Swal.fire('GPS Gagal', 'Gagal mendeteksi lokasi otomatis.', 'warning');
                }
            );
        }
    };

    const handleAdd = () => {
        const now = new Date();
        setIsEditMode(false);
        setInputTab('btt');
        setBttPreview(null);
        setLoperInputScan('');
        setLoperManifestHeader(null);
        setLoperManifestItems([]);
        setFormData({
            ...defaultForm,
            bbl_tanggal: now.toISOString().slice(0, 16),
            bbl_jamditerima: String(now.getHours()).padStart(2, '0'),
            bbl_menitditerima: String(now.getMinutes()).padStart(2, '0')
        });
        setIsModalOpen(true);
    };

    const handleEdit = (item) => {
        setIsEditMode(true);
        setBttPreview({
            bttt_id: item.bbl_bttid,
            asal_name: item.bttt_asalname,
            asal_kota: item.bttt_asalkota,
            tujuan_alamat: item.bttt_tujuanalamat,
            tujuan_kota: item.bttt_tujuankota
        });
        setFormData({
            bbl_eid: item.bbl_eid || '',
            bbl_noloper: item.bbl_noloper !== '-' ? item.bbl_noloper : '',
            bbl_bttid: item.bbl_bttid || '',
            bbl_penerima: item.bbl_penerima !== '-' ? item.bbl_penerima : '',
            bbl_terimayn: item.bbl_terimayn || 'Y',
            bbl_reasonid: item.bbl_reasonid || 0,
            bbl_keterangan: item.bbl_keterangan || (item.reason_lokal !== '-' ? item.reason_lokal : ''),
            bbl_tanggal: item.bbl_tanggal ? item.bbl_tanggal.replace(' ', 'T').slice(0, 16) : nowDateTime,
            bbl_jamditerima: item.bbl_jamditerima || defaultJam,
            bbl_menitditerima: item.bbl_menitditerima || defaultMenit,
            bbl_latitude: item.bbl_latitude || '',
            bbl_longitude: item.bbl_longitude || ''
        });
        setIsModalOpen(true);
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: 'Non-Aktifkan / Hapus Hasil Loper?',
            text: `Apakah Anda yakin ingin menghapus transaksi ${item.bbl_eid}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#EF4444',
            cancelButtonColor: '#6B7280',
            confirmButtonText: 'Ya, Hapus!'
        }).then(async (res) => {
            if (res.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    await api.delete('/operasional/hasil-loper-delete', {
                        params: { bbl_eid: item.bbl_eid },
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    Swal.fire('Terhapus!', 'Data Hasil Loper berhasil dinonaktifkan.', 'success');
                    fetchLoperData();
                } catch (err) {
                    Swal.fire('Gagal', err.response?.data?.message || 'Gagal menghapus record', 'error');
                }
            }
        });
    };

    const handleSubmitForm = async (e) => {
        e.preventDefault();
        if (!formData.bbl_bttid) {
            Swal.fire('Peringatan', 'Nomor BTT / Resi Wajib Diisi!', 'warning');
            return;
        }
        if (formData.bbl_terimayn === 'Y' && !formData.bbl_penerima.trim()) {
            Swal.fire('Peringatan', 'Nama Penerima wajib diisi untuk status Diterima!', 'warning');
            return;
        }
        if (formData.bbl_terimayn === 'N' && (!formData.bbl_reasonid || Number(formData.bbl_reasonid) === 0)) {
            Swal.fire('Peringatan', 'Alasan Gagal Loper wajib dipilih!', 'warning');
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const endpoint = isEditMode ? '/operasional/hasil-loper-update' : '/operasional/hasil-loper-create';
            const method = isEditMode ? api.put : api.post;

            const selectedReasonObj = reasonList.find(r => Number(r.reason_id) === Number(formData.bbl_reasonid));
            const ketFinal = formData.bbl_terimayn === 'N' && !formData.bbl_keterangan
                ? (selectedReasonObj?.reason_lokal || '')
                : formData.bbl_keterangan;

            await method(endpoint, {
                ...formData,
                bbl_reasonid: parseInt(formData.bbl_reasonid, 10) || 0,
                bbl_keterangan: ketFinal,
                agen_id: localStorage.getItem('active_agen_id') || '001'
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            Swal.fire('Sukses!', isEditMode ? 'Hasil Loper berhasil diperbarui.' : 'Hasil Loper berhasil disimpan.', 'success');

            // Jika sedang input via No. Loper, tetap buka modal & refresh daftar resi loper yang tersisa
            if (!isEditMode && inputTab === 'loper' && loperManifestHeader) {
                setBttPreview(null);
                setFormData(prev => ({
                    ...prev,
                    bbl_bttid: '',
                    bbl_penerima: '',
                    bbl_keterangan: ''
                }));
                handleLookupLoperManifest(loperManifestHeader.loper_eid);
                fetchLoperData();
                return;
            }

            setIsModalOpen(false);
            fetchLoperData();
        } catch (err) {
            Swal.fire('Gagal', err.response?.data?.message || 'Gagal menyimpan data', 'error');
        }
    };

    // =========================================================================
    // 📤 UPLOAD CSV LOPERAN SUPIR (SESUAI OPR_T_BBL_uploadCSV.asp)
    // =========================================================================
    const handleUploadCSVSubmit = async (e) => {
        e.preventDefault();
        if (!csvFile) {
            Swal.fire('Peringatan', 'Pilih file CSV terlebih dahulu!', 'warning');
            return;
        }

        setUploadingCsv(true);
        try {
            const token = localStorage.getItem('token');
            const fd = new FormData();
            fd.append('file', csvFile);

            const res = await api.post('/operasional/hasil-loper/upload-csv', fd, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            Swal.fire('Berhasil!', res.data?.message || 'File CSV berhasil diunggah.', 'success');
            setIsUploadModalOpen(false);
            setCsvFile(null);
            fetchLoperData();
        } catch (err) {
            Swal.fire('Gagal', err.response?.data?.message || 'Gagal memproses file CSV', 'error');
        } finally {
            setUploadingCsv(false);
        }
    };

    // =========================================================================
    // 🖨️ CETAK LAPORAN HASIL LOPER (SESUAI opr_t_bbl_print.asp)
    // =========================================================================
    const handlePrintReport = () => {
        if (filteredList.length === 0) {
            Swal.fire('Info', 'Tidak ada data untuk dicetak.', 'info');
            return;
        }
        window.print();
    };

    // =========================================================================
    // 🧩 HELPER FORMAT KOLOM SURAT JALAN AGAR TIDAK MENUMPUK (FIX IMAGE 1)
    // =========================================================================
    const renderSuratJalanCell = (rawSJ) => {
        if (!rawSJ || rawSJ === '-') return <span className="text-slate-400">-</span>;
        const list = String(rawSJ).split(',').map(s => s.trim()).filter(Boolean);
        if (list.length <= 1) {
            return <span className="font-mono text-xs text-slate-700">{list[0]}</span>;
        }
        return (
            <button
                type="button"
                onClick={() => {
                    Swal.fire({
                        title: `Daftar Surat Jalan (${list.length} SJ)`,
                        html: `<div style="max-height:260px;overflow-y:auto;text-align:left;font-family:monospace;font-size:12px;line-height:1.7;padding:8px;background:#f8fafc;border-radius:8px;">${list.join('<br/>')}</div>`,
                        confirmButtonColor: '#2563eb'
                    });
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 rounded-lg font-mono text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                title="Klik untuk melihat semua nomor surat jalan"
            >
                <span>{list[0]}</span>
                <span className="px-1.5 py-0.2 bg-indigo-600 text-white rounded text-[10px]">
                    +{list.length - 1} SJ
                </span>
            </button>
        );
    };

    const columns = [
        {
            header: 'NO. TRANSAKSI',
            accessor: 'bbl_eid',
            render: (i) => <span className="font-mono font-bold text-indigo-600 whitespace-nowrap">📋 {i.bbl_eid || '-'}</span>
        },
        {
            header: 'NO. LOPER',
            accessor: 'bbl_noloper',
            render: (i) => <span className="font-mono text-slate-700 font-semibold whitespace-nowrap">{i.bbl_noloper || '-'}</span>
        },
        {
            header: 'TANGGAL',
            accessor: 'bbl_tanggal',
            render: (i) => <span className="font-mono text-slate-600 whitespace-nowrap">{i.bbl_tanggal || '-'}</span>
        },
        {
            header: 'NO. BTT',
            accessor: 'bbl_bttid',
            render: (i) => <span className="font-mono font-bold text-blue-700 whitespace-nowrap">{i.bbl_bttid || '-'}</span>
        },
        {
            header: 'SURAT JALAN',
            accessor: 'bttt_nosuratjalan',
            render: (i) => renderSuratJalanCell(i.bttt_nosuratjalan)
        },
        {
            header: 'ASAL KOTA',
            accessor: 'bttt_asalkota',
            render: (i) => <span className="font-semibold text-slate-800 uppercase whitespace-nowrap">{i.bttt_asalkota || '-'}</span>
        },
        {
            header: 'PENGIRIM',
            accessor: 'bttt_asalname',
            render: (i) => <span className="font-semibold text-slate-700 uppercase">{i.bttt_asalname || '-'}</span>
        },
        {
            header: 'ALAMAT TUJUAN',
            accessor: 'bttt_tujuanalamat',
            render: (i) => <span className="text-slate-600 uppercase text-xs line-clamp-2 max-w-[220px]" title={i.bttt_tujuanalamat}>{i.bttt_tujuanalamat || '-'}</span>
        },
        {
            header: 'KOTA TUJUAN',
            accessor: 'bttt_tujuankota',
            render: (i) => <span className="font-semibold text-slate-800 uppercase whitespace-nowrap">{i.bttt_tujuankota || '-'}</span>
        },
        {
            header: 'COD (RP)',
            accessor: 'bttt_tagihtujuan',
            render: (i) => <span className="font-bold text-emerald-700 whitespace-nowrap">Rp {Number(i.bttt_tagihtujuan || 0).toLocaleString('id-ID')}</span>
        },
        {
            header: 'STATUS',
            accessor: 'bbl_terimayn',
            render: (i) => (
                <span className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap ${i.bbl_terimayn === 'Y' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {i.statusterima} {i.bbl_terimayn !== 'Y' && i.reason_lokal !== '-' ? `(${i.reason_lokal})` : ''}
                </span>
            )
        },
        {
            header: 'PENERIMA',
            accessor: 'bbl_penerima',
            render: (i) => <span className="font-bold text-slate-900 uppercase whitespace-nowrap">{i.bbl_penerima || '-'}</span>
        },
        {
            header: 'PETUGAS INPUT',
            accessor: 'bbl_updateid',
            render: (i) => (
                <div className="flex flex-col whitespace-nowrap">
                    <span className="font-semibold text-slate-700 uppercase">{i.bbl_updateid}</span>
                    <span className="text-[10px] text-slate-400 font-mono">[{i.bbl_updatetime}]</span>
                </div>
            )
        }
    ];

    const filteredList = loperList.filter(item => {
        if (!globalSearch.trim()) return true;
        const q = globalSearch.toLowerCase();
        return (
            (item.bbl_eid && item.bbl_eid.toLowerCase().includes(q)) ||
            (item.bbl_bttid && item.bbl_bttid.toLowerCase().includes(q)) ||
            (item.bbl_noloper && item.bbl_noloper.toLowerCase().includes(q)) ||
            (item.bbl_penerima && item.bbl_penerima.toLowerCase().includes(q)) ||
            (item.bttt_asalname && item.bttt_asalname.toLowerCase().includes(q))
        );
    });

    return (
        <div className="space-y-4 font-sans">
            {/* PANEL FILTER ATAS */}
            {showFilter && (
                <div className="p-5 bg-white rounded-2xl shadow-xs border border-slate-200 space-y-4 text-xs font-bold text-slate-600">
                    <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
                        <div className="md:col-span-2">
                            <div className="flex items-center gap-1.5 mb-1">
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

                        <div>
                            <label className="block mb-1 text-slate-500 uppercase">NO. BTT / RESI</label>
                            <input
                                type="text"
                                placeholder="MASUKAN NO BTT..."
                                className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium uppercase bg-white"
                                value={filterNoBtt}
                                onChange={e => setFilterNoBtt(e.target.value)}
                            />
                        </div>

                        <div>
                            <label className="block mb-1 text-slate-500 uppercase">PENGIRIM</label>
                            <input
                                type="text"
                                placeholder="MASUKAN PENGIRIM..."
                                className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium uppercase bg-white"
                                value={filterPengirim}
                                onChange={e => setFilterPengirim(e.target.value)}
                            />
                        </div>

                        <div>
                            <label className="block mb-1 text-slate-500 uppercase">KOTA ASAL</label>
                            <select
                                className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium bg-white"
                                value={filterKota}
                                onChange={e => setFilterKota(e.target.value)}
                            >
                                <option value="">-- SEMUA KOTA --</option>
                                {[...new Set(loperList.map(item => item.bttt_asalkota).filter(k => k && k !== '-'))]
                                    .sort()
                                    .map((kota, i) => (
                                        <option key={i} value={kota}>{kota}</option>
                                    ))}
                            </select>
                        </div>

                        <div>
                            <label className="block mb-1 text-slate-500 uppercase">STATUS & NO. LOPER</label>
                            <div className="grid grid-cols-2 gap-1.5">
                                <select
                                    className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium bg-white"
                                    value={filterStatus}
                                    onChange={e => setFilterStatus(e.target.value)}
                                >
                                    <option value="">SEMUA</option>
                                    <option value="Y">DITERIMA</option>
                                    <option value="N">GAGAL</option>
                                </select>
                                <input
                                    type="text"
                                    placeholder="NO LOPER..."
                                    className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium uppercase bg-white"
                                    value={filterNoLoper}
                                    onChange={e => setFilterNoLoper(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={fetchLoperData}
                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl flex items-center gap-2 font-black transition cursor-pointer text-xs uppercase shadow-sm"
                        >
                            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> REFRESH HASIL LOPER
                        </button>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setIsUploadModalOpen(true)}
                                className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl flex items-center gap-1.5 font-black transition cursor-pointer text-xs uppercase shadow-sm"
                            >
                                <Upload size={15} /> UPLOAD CSV SUPIR
                            </button>
                            <button
                                type="button"
                                onClick={handlePrintReport}
                                className="px-4 py-2.5 bg-slate-700 hover:bg-slate-800 text-white rounded-xl flex items-center gap-1.5 font-black transition cursor-pointer text-xs uppercase shadow-sm"
                            >
                                <Printer size={15} /> CETAK LAPORAN
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <DataTableTemplate
                title="HASIL LOPER (OPR_T_eBBL)"
                columns={columns}
                data={filteredList}
                loading={loading}
                isDarkMode={isDarkMode}
                searchValue={globalSearch}
                onSearchChange={(e) => setGlobalSearch(e.target.value)}
                onAdd={handleAdd}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onFilter={() => setShowFilter(prev => !prev)}
                onToggleFilter={() => setShowFilter(prev => !prev)}
                isFilterOpen={showFilter}
            />

            {/* MODAL INPUT / EDIT HASIL LOPER (3 JALUR INPUT SEPERTI APLIKASI LAWAS) */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
                    <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 my-auto">
                        <div className="px-7 pt-5 pb-4 flex justify-between items-center border-b border-slate-100 bg-slate-50">
                            <h2 className="text-base font-black text-slate-900 tracking-wide uppercase flex items-center gap-2">
                                <Truck size={20} className="text-blue-600" />
                                {isEditMode ? `EDIT HASIL LOPER: ${formData.bbl_eid}` : 'INPUT DATA BERHASIL / GAGAL TERLOPER'}
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="w-8 h-8 rounded-full bg-slate-200/70 flex items-center justify-center hover:bg-slate-300 text-slate-600 cursor-pointer">
                                <XIcon size={16} strokeWidth={2.5} />
                            </button>
                        </div>

                        {/* TAB 3 JALUR INPUT (HANYA SAAT TAMBAH BARU - SESUAI opr_t_bbl_a.asp) */}
                        {!isEditMode && (
                            <div className="px-7 pt-4 bg-white border-b border-slate-100 flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => { setInputTab('btt'); setBttPreview(null); setFormData(prev => ({ ...prev, bbl_bttid: '' })); }}
                                    className={`px-4 py-2 rounded-t-xl text-xs font-black uppercase transition cursor-pointer ${inputTab === 'btt' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                                >
                                    1. Scan No. BTT (DLI)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setInputTab('sp_pad'); setBttPreview(null); setFormData(prev => ({ ...prev, bbl_bttid: '' })); }}
                                    className={`px-4 py-2 rounded-t-xl text-xs font-black uppercase transition cursor-pointer ${inputTab === 'sp_pad' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                                >
                                    2. No. BTT Via SP-PAD (DLB/DBS)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setInputTab('loper'); setBttPreview(null); setFormData(prev => ({ ...prev, bbl_bttid: '' })); }}
                                    className={`px-4 py-2 rounded-t-xl text-xs font-black uppercase transition cursor-pointer ${inputTab === 'loper' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                                >
                                    3. Scan No. Loper (Batch)
                                </button>
                            </div>
                        )}

                        <div className="p-7 space-y-5 text-xs font-semibold text-slate-700 max-h-[82vh] overflow-y-auto">
                            {/* KHUSUS TAB 3: CARI MANIFEST NO. LOPER (opr_t_bbl_get-loper.asp) */}
                            {!isEditMode && inputTab === 'loper' && (
                                <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-3">
                                    <label className="block font-black text-emerald-900 uppercase">
                                        MASUKKAN / SCAN NOMOR LOPER :
                                    </label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            placeholder="Ketik / Scan No. Loper (20 digit) lalu tekan ENTER..."
                                            value={loperInputScan}
                                            onChange={e => setLoperInputScan(e.target.value.toUpperCase())}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleLookupLoperManifest(loperInputScan);
                                                }
                                            }}
                                            className="flex-1 p-2.5 bg-white border border-emerald-300 rounded-xl font-mono font-black uppercase outline-none focus:border-emerald-600"
                                        />
                                        <button
                                            type="button"
                                            disabled={loadingLoperManifest}
                                            onClick={() => handleLookupLoperManifest(loperInputScan)}
                                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl uppercase cursor-pointer flex items-center gap-1.5"
                                        >
                                            <Search size={14} /> {loadingLoperManifest ? 'Mencari...' : 'Cari Loper'}
                                        </button>
                                    </div>

                                    {loperManifestHeader && (
                                        <div className="space-y-3 pt-2">
                                            <div className="grid grid-cols-2 md:grid-cols-5 gap-2 p-3 bg-white rounded-xl border border-emerald-200 text-[11px]">
                                                <div><span className="text-slate-400 block">NO. LOPER</span><b className="font-mono">{loperManifestHeader.loper_eid}</b></div>
                                                <div><span className="text-slate-400 block">TGL LOPER</span><b>{loperManifestHeader.loper_tanggal}</b></div>
                                                <div><span className="text-slate-400 block">NO. MOBIL</span><b className="font-mono">{loperManifestHeader.no_mobil}</b></div>
                                                <div><span className="text-slate-400 block">SOPIR</span><b>{loperManifestHeader.nama_sopir}</b></div>
                                                <div><span className="text-slate-400 block">KERANI</span><b>{loperManifestHeader.loper_keraniyn === 'Y' ? loperManifestHeader.nama_kerani : 'Tidak'}</b></div>
                                            </div>

                                            <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                                                <table className="w-full text-left text-[11px]">
                                                    <thead className="bg-[#004b84] text-white uppercase">
                                                        <tr>
                                                            <th className="py-2 px-2.5">NO</th>
                                                            <th className="py-2 px-2.5">NO. BTT (KLIK PILIH)</th>
                                                            <th className="py-2 px-2.5">PENGIRIM</th>
                                                            <th className="py-2 px-2.5">PENERIMA</th>
                                                            <th className="py-2 px-2.5">ALAMAT</th>
                                                            <th className="py-2 px-2.5 text-right">COD</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {loperManifestItems.length === 0 ? (
                                                            <tr><td colSpan={6} className="text-center py-4 text-slate-400 italic">Semua BTT pada No. Loper ini sudah selesai diproses.</td></tr>
                                                        ) : (
                                                            loperManifestItems.map((row, idx) => (
                                                                <tr
                                                                    key={idx}
                                                                    onClick={() => {
                                                                        setFormData(prev => ({
                                                                            ...prev,
                                                                            bbl_bttid: row.no_btt,
                                                                            bbl_noloper: loperManifestHeader.loper_eid
                                                                        }));
                                                                        setBttPreview({
                                                                            bttt_id: row.no_btt,
                                                                            asal_name: row.pengirim,
                                                                            tujuan_nama: row.penerima,
                                                                            tujuan_alamat: row.alamat,
                                                                            cod_nominal: row.cod
                                                                        });
                                                                    }}
                                                                    className={`cursor-pointer hover:bg-sky-50 ${formData.bbl_bttid === row.no_btt ? 'bg-sky-100 font-bold' : ''}`}
                                                                >
                                                                    <td className="py-2 px-2.5">{idx + 1}</td>
                                                                    <td className="py-2 px-2.5 font-mono font-bold text-blue-700 underline">{row.no_btt}</td>
                                                                    <td className="py-2 px-2.5 uppercase">{row.pengirim}</td>
                                                                    <td className="py-2 px-2.5 uppercase">{row.penerima}</td>
                                                                    <td className="py-2 px-2.5 uppercase truncate max-w-[180px]">{row.alamat}</td>
                                                                    <td className="py-2 px-2.5 text-right font-bold">Rp {Number(row.cod || 0).toLocaleString('id-ID')}</td>
                                                                </tr>
                                                            ))
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <form onSubmit={handleSubmitForm} className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* NO. BTT */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-rose-600 font-black uppercase flex items-center gap-1">
                                            <FileText size={14} />
                                            {inputTab === 'sp_pad' && !isEditMode ? '* MASUKKAN NO. BTT VIA SP-PAD (DLB/DBS)' : '* MASUKKAN NO. BTT / RESI KARGO'}
                                        </label>
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                readOnly={isEditMode}
                                                className={`flex-1 p-2.5 border rounded-xl outline-none font-mono font-black uppercase ${isEditMode ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-pink-50/50 border-pink-300 text-blue-800 focus:border-blue-600'}`}
                                                placeholder="Ketik / Scan No. BTT lalu tekan ENTER..."
                                                value={formData.bbl_bttid}
                                                onChange={e => setFormData({ ...formData, bbl_bttid: e.target.value.toUpperCase() })}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter' && !isEditMode) {
                                                        e.preventDefault();
                                                        handleLookupBTT(formData.bbl_bttid, inputTab === 'sp_pad');
                                                    }
                                                }}
                                                required
                                            />
                                            {!isEditMode && (
                                                <button
                                                    type="button"
                                                    disabled={lookingUpBtt || !formData.bbl_bttid}
                                                    onClick={() => handleLookupBTT(formData.bbl_bttid, inputTab === 'sp_pad')}
                                                    className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl uppercase cursor-pointer"
                                                >
                                                    {lookingUpBtt ? '...' : 'Cek BTT'}
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* NO. LOPER */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-slate-600 font-bold uppercase flex items-center gap-1">
                                            <Truck size={14} className="text-indigo-600" /> NO. SURAT TUGAS / LEMBAR LOPER
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full p-2.5 border border-slate-200 rounded-xl outline-none focus:border-blue-600 font-mono font-bold uppercase bg-white"
                                            placeholder="Otomatis terisi jika ada / isi manual..."
                                            value={formData.bbl_noloper}
                                            onChange={e => setFormData({ ...formData, bbl_noloper: e.target.value.toUpperCase() })}
                                        />
                                    </div>
                                </div>

                                {/* KARTU PREVIEW DETAIL BTT (SEPERTI get-BBL.asp & opr_t_bbl_e.asp) */}
                                {bttPreview && (
                                    <div className="p-3.5 bg-sky-50 border border-sky-200 rounded-2xl grid grid-cols-2 md:grid-cols-4 gap-3 text-[11px]">
                                        <div>
                                            <span className="text-sky-600/80 block font-bold">PENGIRIM :</span>
                                            <span className="font-black text-slate-800 uppercase">{bttPreview.asal_name || '-'}</span>
                                        </div>
                                        <div>
                                            <span className="text-sky-600/80 block font-bold">ASAL KOTA :</span>
                                            <span className="font-black text-slate-800 uppercase">{bttPreview.asal_kota || '-'}</span>
                                        </div>
                                        <div>
                                            <span className="text-sky-600/80 block font-bold">PENERIMA TUJUAN :</span>
                                            <span className="font-black text-slate-800 uppercase">{bttPreview.tujuan_nama || '-'}</span>
                                        </div>
                                        <div>
                                            <span className="text-sky-600/80 block font-bold">ISI BARANG / COD :</span>
                                            <span className="font-black text-emerald-700 uppercase">
                                                {bttPreview.nama_barang || '-'} {bttPreview.cod_nominal > 0 ? `(COD Rp ${Number(bttPreview.cod_nominal).toLocaleString('id-ID')})` : ''}
                                            </span>
                                        </div>
                                        <div className="col-span-2 md:col-span-4 border-t border-sky-200/60 pt-1.5">
                                            <span className="text-sky-600/80 font-bold">ALAMAT TUJUAN : </span>
                                            <span className="font-bold text-slate-700 uppercase">{bttPreview.tujuan_alamat || '-'}</span>
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* TANGGAL */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-slate-600 font-bold uppercase flex items-center gap-1">
                                            <Calendar size={14} className="text-amber-600" /> TANGGAL LOPER *
                                        </label>
                                        <input
                                            type="datetime-local"
                                            className="w-full p-2.5 border border-slate-200 rounded-xl outline-none focus:border-blue-600 bg-white font-mono font-bold"
                                            value={formData.bbl_tanggal}
                                            onChange={e => setFormData({ ...formData, bbl_tanggal: e.target.value })}
                                            required
                                        />
                                    </div>

                                    {/* STATUS LOPER (Readonly saat Edit seperti opr_t_bbl_e.asp) */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-slate-600 font-bold uppercase flex items-center gap-1">
                                            <CheckCircle2 size={14} className="text-emerald-600" /> STATUS HASIL PENGANTARAN *
                                        </label>
                                        <select
                                            disabled={isEditMode}
                                            className={`w-full p-2.5 border rounded-xl outline-none font-bold ${isEditMode ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-white border-slate-200 focus:border-blue-600'}`}
                                            value={formData.bbl_terimayn}
                                            onChange={e => setFormData({ ...formData, bbl_terimayn: e.target.value })}
                                        >
                                            <option value="Y">DITERIMA (BERHASIL TERANTAR)</option>
                                            <option value="N">GAGAL SERAH (UNDELIVERED)</option>
                                        </select>
                                    </div>

                                    {/* JIKA DITERIMA: PENERIMA + JAM & MENIT (opr_t_bbl_get-loper.asp) */}
                                    {formData.bbl_terimayn === 'Y' ? (
                                        <>
                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-slate-600 font-bold uppercase flex items-center gap-1">
                                                    <User size={14} className="text-emerald-600" /> NAMA PENERIMA BARANG *
                                                </label>
                                                <input
                                                    type="text"
                                                    className="w-full p-2.5 border border-slate-200 rounded-xl outline-none focus:border-blue-600 uppercase bg-white font-bold text-slate-800"
                                                    placeholder="Masukan nama penerima..."
                                                    value={formData.bbl_penerima}
                                                    onChange={e => setFormData({ ...formData, bbl_penerima: e.target.value.toUpperCase() })}
                                                    required
                                                />
                                            </div>

                                            <div className="flex flex-col gap-1.5">
                                                <label className="text-slate-600 font-bold uppercase flex items-center gap-1">
                                                    <Clock size={14} className="text-blue-600" /> JAM & MENIT DITERIMA
                                                </label>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <select
                                                        value={formData.bbl_jamditerima}
                                                        onChange={e => setFormData({ ...formData, bbl_jamditerima: e.target.value })}
                                                        className="w-full p-2.5 border border-slate-200 rounded-xl font-mono font-bold bg-white"
                                                    >
                                                        {Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')).map(h => (
                                                            <option key={h} value={h}>{h} WIB</option>
                                                        ))}
                                                    </select>
                                                    <select
                                                        value={formData.bbl_menitditerima}
                                                        onChange={e => setFormData({ ...formData, bbl_menitditerima: e.target.value })}
                                                        className="w-full p-2.5 border border-slate-200 rounded-xl font-mono font-bold bg-white"
                                                    >
                                                        {Array.from({ length: 60 }, (_, m) => String(m).padStart(2, '0')).map(m => (
                                                            <option key={m} value={m}>Menit {m}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex flex-col gap-1.5 md:col-span-2">
                                            <label className="text-rose-600 font-bold uppercase flex items-center gap-1">
                                                <FileText size={14} /> ALASAN KEGAGALAN (MASTER REASON) *
                                            </label>
                                            <select
                                                className="w-full p-2.5 border border-rose-300 rounded-xl outline-none focus:border-rose-600 bg-rose-50/30 font-bold text-rose-800"
                                                value={formData.bbl_reasonid}
                                                onChange={e => setFormData({ ...formData, bbl_reasonid: e.target.value })}
                                                required
                                            >
                                                <option value={0}>-- PILIH ALASAN GAGAL SERAH --</option>
                                                {reasonList.map((r) => (
                                                    <option key={r.reason_id} value={r.reason_id}>{r.reason_lokal}</option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    <div className="flex flex-col gap-1.5 md:col-span-2">
                                        <label className="text-slate-600 font-bold uppercase">CATATAN / KETERANGAN TAMBAHAN</label>
                                        <input
                                            type="text"
                                            className="w-full p-2.5 border border-slate-200 rounded-xl outline-none focus:border-blue-600 uppercase bg-white"
                                            placeholder="Catatan tambahan lokasi, hubungan penerima, dll..."
                                            value={formData.bbl_keterangan}
                                            onChange={e => setFormData({ ...formData, bbl_keterangan: e.target.value.toUpperCase() })}
                                        />
                                    </div>

                                    <div className="md:col-span-2 p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <MapPin size={16} className="text-indigo-600" />
                                            <span className="text-[11px] font-bold text-slate-600">
                                                {formData.bbl_latitude && formData.bbl_longitude
                                                    ? `GPS: ${formData.bbl_latitude}, ${formData.bbl_longitude}`
                                                    : 'KOORDINAT LOKASI GPS BELUM DILOCK'}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleGetLocation}
                                            className="px-3 py-1.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 rounded-lg text-[10px] font-bold uppercase cursor-pointer"
                                        >
                                            📍 Lock Lokasi GPS
                                        </button>
                                    </div>
                                </div>

                                <div className="flex justify-end items-center gap-3 pt-4 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="px-6 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl uppercase text-xs cursor-pointer"
                                    >
                                        {inputTab === 'loper' && !isEditMode ? 'BACK / TUTUP' : 'BATAL'}
                                    </button>
                                    <button
                                        type="submit"
                                        className="px-7 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl uppercase text-xs shadow-md cursor-pointer"
                                    >
                                        {isEditMode ? 'SIMPAN PERUBAHAN' : 'SIMPAN'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL UPLOAD CSV DATA LOPERAN SUPIR (OPR_T_BBL_uploadCSV.asp) */}
            {isUploadModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                            <h3 className="text-sm font-black uppercase text-slate-800 flex items-center gap-2">
                                <Upload size={18} className="text-amber-600" /> Upload CSV Data Loperan Supir
                            </h3>
                            <button onClick={() => setIsUploadModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                                <XIcon size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleUploadCSVSubmit} className="p-6 space-y-4 text-xs">
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-1">
                                <div className="font-black">Format Kolom File CSV:</div>
                                <div className="font-mono text-[11px]">NO_LOPER;NO_BTT;STATUS(Y/N);PENERIMA;REASON_ID;KETERANGAN</div>
                            </div>
                            <input
                                type="file"
                                accept=".csv"
                                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                                className="w-full p-2.5 border border-slate-300 rounded-xl font-bold"
                                required
                            />
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setIsUploadModalOpen(false)} className="px-4 py-2 border border-slate-300 rounded-xl font-bold uppercase cursor-pointer">
                                    Batal
                                </button>
                                <button type="submit" disabled={uploadingCsv} className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white font-black rounded-xl uppercase cursor-pointer">
                                    {uploadingCsv ? 'Mengunggah...' : 'Upload CSV'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HasilLoper;