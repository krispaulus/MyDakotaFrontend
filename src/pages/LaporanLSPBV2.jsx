import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import {
    X, RefreshCw, Plus, Printer,
    FileSpreadsheet, Download, PackagePlus, LogOut
} from 'lucide-react';
import Swal from 'sweetalert2';
import { exportDataToExcel, exportDataToCSV } from '../utils/exportTableHelper';

const formatNum = (val) => {
    const num = Number(val);
    if (isNaN(num)) return '0';
    return Number.isInteger(num)
        ? num.toLocaleString('en-US')
        : num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const normalizeDateForInput = (rawDate) => {
    if (!rawDate) return '';
    const str = String(rawDate).trim().split(' ')[0];
    if (!str || str === '-' || str === 'null') return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length === 3) {
            const [m, d, y] = parts;
            if (y.length === 4) {
                return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
            }
        }
    }
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
        return parsed.toISOString().split('T')[0];
    }
    return '';
};

const openDatePicker = (e) => {
    try {
        if (e?.target && typeof e.target.showPicker === 'function') {
            e.target.showPicker();
        }
    } catch {
        // Abaikan jika browser memblokir pemanggilan berulang
    }
};

const LaporanLSBPV2 = () => {
    const { isDarkMode } = useDarkMode();
    const [dataList, setDataList] = useState([]);
    const [customerList, setCustomerList] = useState([]);
    const [penerimaHistory, setPenerimaHistory] = useState([]);
    const [showPenerimaDropdown, setShowPenerimaDropdown] = useState(false);
    const [loading, setLoading] = useState(false);
    const [previewPhoto, setPreviewPhoto] = useState(null);

    const currentUsername = (
        localStorage.getItem('user_nama') ||
        localStorage.getItem('username') ||
        'ADMIN'
    ).toUpperCase();

    // Filter States V2
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().split('T')[0];

    const [filterTgla, setFilterTgla] = useState(firstDay);
    const [filterTgle, setFilterTgle] = useState(lastDay);
    const [filterCustomer, setFilterCustomer] = useState('');
    const [filterNobtt, setFilterNobtt] = useState('');
    const [filterNosj, setFilterNosj] = useState('');
    const [filterNosmu, setFilterNosmu] = useState('');
    const [filterService, setFilterService] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [globalSearch, setGlobalSearch] = useState('');

    // State Pencarian Customer di Modal Input/Edit LSPB
    const [modalCustQuery, setModalCustQuery] = useState('');
    const [showModalCustDropdown, setShowModalCustDropdown] = useState(false);

    // Modal Input / Edit Header LSPB (Identik dengan Laporan LSPB)
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState({
        is_edit: false,
        original_nodo: '',
        original_nobtt: '',
        customer_id: '',
        cust_name: '',
        nodo: '',
        tanggal_handover: today.toISOString().split('T')[0],
        noskb: '',
        pickup_from: '',
        keterangan: '',
        tanggal_berangkat: '',
        tanggal_kendaraan_tiba: '',
        tanggal_pi_disetujui: '',
        hari_libur: 0,
        tanggal_diterima: '',
        nama_penerima: '',
        inv: false,
        grn: false,
        faktur_pajak: false,
        dokumen_lain: false
    });

    // Modal Edit Detail Cargo (Koli, Berat Vol, Volume, Berat per DN)
    const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
    const [savingDetail, setSavingDetail] = useState(false);
    const [detailForm, setDetailForm] = useState({
        dn_od_sj: '',
        nomorbtt: '',
        cust_name: '',
        jumlah_koli: 0,
        berat_volume: 0,
        volume: 0,
        berat: 0
    });

    const fetchReport = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/laporan-lspb-v2/list', {
                params: {
                    tgla: filterTgla,
                    tgle: filterTgle,
                    customer: filterCustomer,
                    nobtt: filterNobtt,
                    nosj: filterNosj,
                    nosmu: filterNosmu,
                    service: filterService,
                    status: filterStatus,
                },
                headers: { Authorization: `Bearer ${token}` }
            });
            setDataList(Array.isArray(res.data?.data) ? res.data.data : []);
        } catch (err) {
            console.error("Gagal memuat Laporan LSPB V2:", err);
            setDataList([]);
            Swal.fire('Gagal', err.response?.data?.message || 'Terjadi kesalahan sistem saat memuat V2', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchCustomers = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/laporan-lspb/customers', {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (Array.isArray(res.data?.data)) {
                setCustomerList(res.data.data);
            }
        } catch (err) {
            console.warn("Gagal memuat daftar customer:", err);
        }
    };

    const fetchPenerimaHistory = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/laporan-lspb/penerima-history', {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (Array.isArray(res.data?.data)) {
                setPenerimaHistory(res.data.data);
            }
        } catch (err) {
            console.warn("Gagal memuat history nama penerima LSPB:", err);
        }
    };

    useEffect(() => {
        fetchReport();
        fetchCustomers();
        fetchPenerimaHistory();
    }, []);

    // Tambah Form Handler
    const handleAdd = () => {
        setIsEditMode(false);
        setModalCustQuery('');
        setShowModalCustDropdown(false);
        setFormData({
            is_edit: false,
            original_nodo: '',
            original_nobtt: '',
            customer_id: '',
            cust_name: '',
            nodo: '',
            tanggal_handover: new Date().toISOString().split('T')[0],
            noskb: '',
            pickup_from: '',
            keterangan: '',
            tanggal_berangkat: new Date().toISOString().split('T')[0],
            tanggal_kendaraan_tiba: '',
            tanggal_pi_disetujui: '',
            hari_libur: 0,
            tanggal_diterima: '',
            nama_penerima: '',
            inv: false,
            grn: false,
            faktur_pajak: false,
            dokumen_lain: false
        });
        setIsModalOpen(true);
    };

    // Edit Form Handler (Sama persis dengan Laporan LSPB)
    const handleEdit = (item) => {
        setIsEditMode(true);
        const nodoVal = (item.dn_od_sj || item.nodo || '').trim();
        const bttVal = (item.nomorbtt || item.noskb || '').trim();
        setModalCustQuery((item.cust_name || '').trim());
        setShowModalCustDropdown(false);

        setFormData({
            is_edit: true,
            original_nodo: nodoVal,
            original_nobtt: bttVal,
            customer_id: item.customer_id || '',
            cust_name: (item.cust_name || '').trim(),
            nodo: nodoVal,
            tanggal_handover: normalizeDateForInput(item.tanggal_handover),
            noskb: bttVal,
            pickup_from: (item.pickup_from || '').trim(),
            keterangan: item.keterangan && item.keterangan !== '-' ? item.keterangan : '',
            tanggal_berangkat: normalizeDateForInput(item.tanggal_berangkat),
            tanggal_kendaraan_tiba: normalizeDateForInput(item.tanggal_kendaraan_tiba),
            tanggal_pi_disetujui: normalizeDateForInput(item.artih_tgl_acc),
            hari_libur: parseInt(item.hari_libur, 10) || 0,
            tanggal_diterima: normalizeDateForInput(item.tanggal_diterima),
            nama_penerima: item.nama_penerima && item.nama_penerima !== '-' ? item.nama_penerima : '',
            inv: item.inv === 'Y' || item.inv === true,
            grn: item.grn === 'Y' || item.grn === true,
            faktur_pajak: item.fp === 'Y' || item.faktur_pajak === true,
            dokumen_lain: item.dll === 'Y' || item.dokumen_lain === true
        });
        setIsModalOpen(true);
    };

    // Modal Edit Detail Koli/Berat/Volume per DN
    const handleOpenDetailCargo = (item) => {
        setDetailForm({
            dn_od_sj: item.dn_od_sj || '',
            nomorbtt: item.nomorbtt || '',
            cust_name: item.cust_name || '',
            jumlah_koli: Number(item.bttt_jml_unit) || 0,
            berat_volume: Number(item.bttt_berat_vol) || 0,
            volume: Number(item.bttt_ukuran) || 0,
            berat: Number(item.bttt_berat) || 0
        });
        setIsDetailModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.cust_name.trim()) {
            return Swal.fire({
                icon: 'warning',
                title: 'Peringatan',
                text: 'Nama Customer wajib dipilih!',
                customClass: { container: 'z-[999999]' }
            });
        }

        if (!formData.nodo.trim()) {
            return Swal.fire({
                icon: 'warning',
                title: 'Peringatan',
                text: 'DN / OD / SJ Number wajib diisi!',
                customClass: { container: 'z-[999999]' }
            });
        }

        const hasTglDiterima = Boolean(formData.tanggal_diterima && formData.tanggal_diterima.trim() !== '');
        const hasNamaPenerima = Boolean(formData.nama_penerima && formData.nama_penerima.trim() !== '');

        if (hasTglDiterima && !hasNamaPenerima) {
            return Swal.fire({
                icon: 'warning',
                title: 'Peringatan',
                text: 'Nama penerima harus terisi',
                customClass: { container: 'z-[999999]' }
            });
        }

        if (hasNamaPenerima && !hasTglDiterima) {
            return Swal.fire({
                icon: 'warning',
                title: 'Peringatan',
                text: 'Tanggal diterima harus terisi',
                customClass: { container: 'z-[999999]' }
            });
        }

        setSaving(true);
        try {
            const token = localStorage.getItem('token');
            await api.post('/operasional/laporan-lspb/save', formData, {
                headers: { Authorization: `Bearer ${token}` }
            });

            setIsModalOpen(false);
            Swal.fire({
                icon: 'success',
                title: 'Berhasil Disimpan!',
                text: `Data LSPB Nomor ${formData.nodo} berhasil diperbarui.`,
                confirmButtonColor: '#1e1b4b',
                customClass: { container: 'z-[999999]' }
            });
            fetchReport();
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Gagal Menyimpan',
                text: err.response?.data?.message || 'Gagal menyimpan LSPB',
                customClass: { container: 'z-[999999]' }
            });
        } finally {
            setSaving(false);
        }
    };

    const handleSubmitDetailCargo = async (e) => {
        e.preventDefault();
        if (!detailForm.dn_od_sj.trim()) return;
        setSavingDetail(true);
        try {
            const token = localStorage.getItem('token');
            await api.post('/operasional/laporan-lspb-v2/detail-save', {
                dn_od_sj: detailForm.dn_od_sj,
                nomorbtt: detailForm.nomorbtt,
                jumlah_koli: Number(detailForm.jumlah_koli) || 0,
                berat_volume: Number(detailForm.berat_volume) || 0,
                volume: Number(detailForm.volume) || 0,
                berat: Number(detailForm.berat) || 0
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            Swal.fire('Sukses', `Detail cargo DN ${detailForm.dn_od_sj} berhasil diperbarui!`, 'success');
            setIsDetailModalOpen(false);
            fetchReport();
        } catch (err) {
            Swal.fire('Gagal', err.response?.data?.message || 'Gagal menyimpan detail cargo', 'error');
        } finally {
            setSavingDetail(false);
        }
    };

    const handleDelete = (item) => {
        const nodo = item.dn_od_sj;
        Swal.fire({
            title: 'Hapus Data LSPB V2?',
            text: `Apakah Anda yakin ingin menghapus data No. DN/OD/SJ: ${nodo}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            confirmButtonText: 'Ya, Hapus!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    await api.delete(`/operasional/laporan-lspb/delete/${encodeURIComponent(nodo)}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    Swal.fire('Sukses', 'Data LSPB V2 berhasil dihapus', 'success');
                    fetchReport();
                } catch (err) {
                    Swal.fire('Gagal', err.response?.data?.message || 'Gagal menghapus data', 'error');
                }
            }
        });
    };

    // 37+ KOLOM LENGKAP V2 — Klik DN OD SJ sekarang langsung membuka modal EDIT LSPB
    const columns = [
        {
            header: 'DN OD SJ',
            accessor: 'dn_od_sj',
            render: (r) => (
                <span
                    onClick={() => handleEdit(r)}
                    title="Klik untuk edit detail LSPB"
                    className="font-mono font-bold text-white bg-sky-600 hover:bg-sky-700 px-2.5 py-1 rounded-md shadow-2xs cursor-pointer inline-block transition"
                >
                    {r.dn_od_sj || '-'}
                </span>
            )
        },
        { header: 'CUSTOMER NAME', accessor: 'cust_name', render: (r) => <span className="font-bold uppercase">{r.cust_name || '-'}</span> },
        { header: 'TANGGAL HANDOVER', accessor: 'tanggal_handover' },
        { header: 'NO. BTT', accessor: 'nomorbtt', render: (r) => <span className="font-mono font-bold">{r.nomorbtt || '-'}</span> },
        { header: 'PICKUP FROM', accessor: 'pickup_from' },
        { header: 'TUJUAN KEPADA', accessor: 'bttt_tujuan_nama', render: (r) => <span className="font-bold">{r.bttt_tujuan_nama || '-'}</span> },
        { header: 'TUJUAN KOTA', accessor: 'bttt_tujuan_kota', render: (r) => <span className="font-bold uppercase">{r.bttt_tujuan_kota || '-'}</span> },
        { header: 'SERV', accessor: 'serv_name', render: (r) => <span className="font-bold text-indigo-900">{r.serv_name || '-'}</span> },
        { header: 'TANGGAL BERANGKAT', accessor: 'tanggal_berangkat' },
        { header: 'DARAT', accessor: 'darat', align: 'center' },
        { header: 'LAUT', accessor: 'laut', align: 'center' },
        { header: 'UDARA', accessor: 'udara', align: 'center' },
        { header: 'HARI LIBUR', accessor: 'hari_libur', align: 'center' },
        { header: 'TANGGAL DITERIMA', accessor: 'tanggal_diterima' },
        { header: 'ESTIMASI TIBA', accessor: 'tanggal_sampai_harusnya' },
        {
            header: 'REALISASI TIBA',
            accessor: 'realisasi_hari',
            align: 'center',
            render: (r) => (r.realisasi_hari !== null && r.realisasi_hari !== undefined && r.tanggal_diterima) ? r.realisasi_hari : ''
        },
        {
            header: 'ONTIME',
            accessor: 'on_time',
            align: 'center',
            render: (r) => Number(r.on_time) === 1 ? <span className="text-emerald-700 font-black">1</span> : '0'
        },
        {
            header: 'MISS',
            accessor: 'miss_lead_time',
            align: 'center',
            render: (r) => Number(r.miss_lead_time) === 1 ? <span className="text-rose-600 font-black">1</span> : '0'
        },
        {
            header: 'GAGAL',
            accessor: 'gagal',
            align: 'center',
            render: (r) => Number(r.gagal) === 1 ? <span className="text-rose-700 font-black">1</span> : '0'
        },
        {
            header: 'DALAM PENGIRIMAN',
            accessor: 'dalam_pengiriman',
            align: 'center',
            render: (r) => Number(r.dalam_pengiriman) === 1 ? <span className="text-amber-600 font-black">1</span> : '0'
        },
        { header: 'NAMA PENERIMA', accessor: 'nama_penerima' },
        { header: 'KETERANGAN', accessor: 'keterangan' },
        { header: 'TANGGAL DOKUMEN WAJIB KEMBALI', accessor: 'tgl_dokumen_wajib_kembali' },
        { header: 'TANGGAL DOKUMEN KEMBALI', accessor: 'tgl_dokumen_kembali' },
        { header: 'HARI LIBUR PENGEMBALIAN DO', accessor: 'hari_libur_do', align: 'center' },
        { header: 'NOMOR SPB', accessor: 'spb_id' },
        {
            header: 'NO. KWITANSI',
            accessor: 'artih_nokw',
            render: (r) => r.artih_nokw ? (
                <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px] whitespace-nowrap">
                    {r.artih_nokw}
                </span>
            ) : '-'
        },
        { header: 'NO MOBIL', accessor: 'no_mobil', render: (r) => <span className="font-mono font-bold">{r.no_mobil || '-'}</span> },
        { header: 'JAM MOBIL MASUK', accessor: 'jam_mobil_masuk', align: 'center' },
        { header: 'JAM MOBIL KELUAR', accessor: 'jam_mobil_keluar', align: 'center' },
        { header: 'JAM MOBIL TIBA', accessor: 'jam_mobil_tiba', align: 'center' },
        { header: 'TANGGAL INV DISETUJUI', accessor: 'artih_tgl_acc', align: 'center' },
        { header: 'JUMLAH KOLI', accessor: 'bttt_jml_unit', align: 'right', render: (r) => formatNum(r.bttt_jml_unit) },
        { header: 'BERAT VOLUME', accessor: 'bttt_berat_vol', align: 'right', render: (r) => formatNum(r.bttt_berat_vol) },
        { header: 'VOLUME', accessor: 'bttt_ukuran', align: 'right', render: (r) => formatNum(r.bttt_ukuran) },
        { header: 'BERAT', accessor: 'bttt_berat', align: 'right', render: (r) => formatNum(r.bttt_berat) },
        { header: 'NO SKB', accessor: 'no_skb', render: (r) => <span className="font-mono">{r.no_skb || '-'}</span> },
        {
            header: 'FOTO POD',
            accessor: 'foto_pod',
            align: 'center',
            render: (r) => r.foto_pod ? (
                <img
                    src={r.foto_pod}
                    alt={`POD ${r.nomorbtt || r.dn_od_sj}`}
                    onClick={() => setPreviewPhoto({
                        url: r.foto_pod,
                        title: `Bukti POD — ${r.nomorbtt || r.dn_od_sj} (${r.nama_penerima || '-'})`
                    })}
                    className="w-12 h-12 object-cover rounded-lg border border-slate-300 shadow-2xs cursor-zoom-in hover:scale-105 transition mx-auto"
                    title="Klik untuk memperbesar foto"
                />
            ) : (
                <span className="text-slate-400 text-[11px]">-</span>
            )
        }
    ];

    const filteredData = dataList.filter(item => {
        if (!globalSearch.trim()) return true;
        const q = globalSearch.toLowerCase();
        return (
            (item.dn_od_sj && item.dn_od_sj.toLowerCase().includes(q)) ||
            (item.cust_name && item.cust_name.toLowerCase().includes(q)) ||
            (item.nomorbtt && item.nomorbtt.toLowerCase().includes(q)) ||
            (item.bttt_tujuan_kota && item.bttt_tujuan_kota.toLowerCase().includes(q)) ||
            (item.nama_penerima && item.nama_penerima.toLowerCase().includes(q)) ||
            (item.no_mobil && item.no_mobil.toLowerCase().includes(q))
        );
    });

    const handlePrintV2 = () => {
        const printWin = window.open('', '_blank', 'width=1360,height=800');
        if (!printWin) return;

        const rowsHtml = filteredData.map(r => `
            <tr>
                <td>${r.dn_od_sj || ''}</td>
                <td>${r.cust_name || ''}</td>
                <td>${r.tanggal_handover || ''}</td>
                <td>${r.nomorbtt || ''}</td>
                <td>${r.pickup_from || ''}</td>
                <td>${r.bttt_tujuan_nama || ''}</td>
                <td>${r.bttt_tujuan_kota || ''}</td>
                <td>${r.serv_name || ''}</td>
                <td>${r.tanggal_berangkat || ''}</td>
                <td style="text-align:center;">${r.darat ?? 0}</td>
                <td style="text-align:center;">${r.laut ?? 0}</td>
                <td style="text-align:center;">${r.udara ?? 0}</td>
                <td style="text-align:center;">${r.hari_libur ?? 0}</td>
                <td>${r.tanggal_diterima || ''}</td>
                <td>${r.tanggal_sampai_harusnya || ''}</td>
                <td style="text-align:center;">${r.tanggal_diterima && r.realisasi_hari !== null ? r.realisasi_hari : ''}</td>
                <td style="text-align:center;">${r.on_time ?? 0}</td>
                <td style="text-align:center;">${r.miss_lead_time ?? 0}</td>
                <td style="text-align:center;">${r.gagal ?? 0}</td>
                <td style="text-align:center;">${r.dalam_pengiriman ?? 0}</td>
                <td>${r.nama_penerima || ''}</td>
                <td>${r.keterangan || ''}</td>
                <td>${r.tgl_dokumen_wajib_kembali || ''}</td>
                <td>${r.tgl_dokumen_kembali || ''}</td>
                <td style="text-align:center;">${r.hari_libur_do ?? 0}</td>
                <td>${r.spb_id || ''}</td>
                <td>${r.artih_nokw || ''}</td>
                <td>${r.no_mobil || ''}</td>
                <td>${r.jam_mobil_masuk || ''}</td>
                <td>${r.jam_mobil_keluar || ''}</td>
                <td>${r.jam_mobil_tiba || ''}</td>
                <td>${r.artih_tgl_acc || ''}</td>
                <td style="text-align:right;">${formatNum(r.bttt_jml_unit)}</td>
                <td style="text-align:right;">${formatNum(r.bttt_berat_vol)}</td>
                <td style="text-align:right;">${formatNum(r.bttt_ukuran)}</td>
                <td style="text-align:right;">${formatNum(r.bttt_berat)}</td>
                <td>${r.no_skb || ''}</td>
            </tr>
        `).join('');

        printWin.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>CETAK INFORMASI LSPB V2</title>
                <style>
                    @page { size: A4 landscape; margin: 8mm; }
                    body { font-family: Arial, sans-serif; font-size: 7.5pt; margin: 0; padding: 8px; }
                    .print-header { text-align: center; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 2px solid #333; }
                    .print-header h1 { margin: 4px 0; font-size: 15pt; }
                    .print-info { font-size: 8.5pt; }
                    table { width: 100%; border-collapse: collapse; font-size: 6.5pt; }
                    th { background: #1e1b4b; color: #fff; padding: 5px 4px; text-align: left; border: 1px solid #cbd5e1; white-space: nowrap; }
                    td { padding: 4px; border: 1px solid #e2e8f0; white-space: nowrap; }
                </style>
            </head>
            <body onload="window.print()">
                <div class="print-header">
                    <h1>INFORMASI LSPB V2</h1>
                    <div class="print-info">
                        <strong>Periode:</strong> ${filterTgla} s/d ${filterTgle}
                        ${filterCustomer ? ` | <strong>Customer:</strong> ${filterCustomer.toUpperCase()}` : ''}
                        | <strong>Dicetak:</strong> ${new Date().toLocaleString('id-ID')} oleh ${currentUsername}
                    </div>
                </div>
                <table>
                    <thead>
                        <tr>${columns.map(c => `<th>${c.header}</th>`).join('')}</tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </body>
            </html>
        `);
        printWin.document.close();
    };

    const handleExportExcelV2 = () => {
        exportDataToExcel({
            filename: `INFORMASI_LSPB_V2_${filterTgla}_sd_${filterTgle}.xls`,
            sheetName: 'Informasi LSPB V2',
            title: 'INFORMASI LSPB V2',
            customerName: filterCustomer ? filterCustomer.toUpperCase() : '',
            columns: columns.map(c => ({ header: c.header, key: c.accessor, align: c.align || 'left' })),
            data: filteredData
        });
    };

    return (
        <div className="space-y-4 font-sans">
            {/* PANEL FILTER ATAS V2 */}
            <div className="p-4 bg-white rounded-2xl shadow-xs border border-slate-200 space-y-3 text-xs font-bold text-slate-600">
                <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">TGL HANDOVER AWAL</label>
                        <input
                            type="date"
                            onClick={openDatePicker}
                            className="w-full p-2.5 border border-slate-200 rounded-lg bg-white outline-none focus:border-indigo-500 font-medium cursor-pointer"
                            value={filterTgla}
                            onChange={e => setFilterTgla(e.target.value)}
                        />
                    </div>
                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">TGL HANDOVER AKHIR</label>
                        <input
                            type="date"
                            onClick={openDatePicker}
                            className="w-full p-2.5 border border-slate-200 rounded-lg bg-white outline-none focus:border-indigo-500 font-medium cursor-pointer"
                            value={filterTgle}
                            onChange={e => setFilterTgle(e.target.value)}
                        />
                    </div>
                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">NAMA CUSTOMER</label>
                        <input
                            type="text"
                            placeholder="CARI CUSTOMER..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg bg-white outline-none uppercase font-medium"
                            value={filterCustomer}
                            onChange={e => setFilterCustomer(e.target.value)}
                        />
                    </div>
                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">NO. DN / OD / SJ</label>
                        <input
                            type="text"
                            placeholder="NO. SURAT JALAN..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg bg-white outline-none uppercase font-medium"
                            value={filterNosj}
                            onChange={e => setFilterNosj(e.target.value)}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">NO. BTT</label>
                        <input
                            type="text"
                            placeholder="NOMOR BTT..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg bg-white outline-none uppercase font-medium"
                            value={filterNobtt}
                            onChange={e => setFilterNobtt(e.target.value)}
                        />
                    </div>
                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">NO. SMU (UDARA)</label>
                        <input
                            type="text"
                            placeholder="NO. SMU..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg bg-white outline-none uppercase font-medium"
                            value={filterNosmu}
                            onChange={e => setFilterNosmu(e.target.value)}
                        />
                    </div>
                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">SERVICE</label>
                        <select
                            className="w-full p-2.5 border border-slate-200 rounded-lg bg-white outline-none font-medium cursor-pointer"
                            value={filterService}
                            onChange={e => setFilterService(e.target.value)}
                        >
                            <option value="">SEMUA SERVICE</option>
                            <option value="1">DARAT</option>
                            <option value="2">LAUT</option>
                            <option value="3">UDARA</option>
                        </select>
                    </div>
                    <div className="col-span-3">
                        <label className="block mb-1 text-slate-500 uppercase">STATUS KIRIMAN</label>
                        <select
                            className="w-full p-2.5 border border-slate-200 rounded-lg bg-white outline-none font-medium cursor-pointer"
                            value={filterStatus}
                            onChange={e => setFilterStatus(e.target.value)}
                        >
                            <option value="">SEMUA STATUS</option>
                            <option value="SHIPPED">DALAM PENGIRIMAN</option>
                            <option value="DELIVERED">DELIVERED</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* BARIS TOMBOL AKSI V2 */}
            <div className="flex flex-wrap items-center gap-2 p-3 bg-white rounded-2xl border border-slate-200 shadow-xs">
                <button
                    type="button"
                    onClick={fetchReport}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition cursor-pointer"
                >
                    <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> REFRESH
                </button>

                <button
                    type="button"
                    onClick={handleAdd}
                    className="px-4 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition cursor-pointer"
                >
                    <Plus size={13} /> TAMBAH
                </button>

                <button
                    type="button"
                    onClick={() => handleOpenDetailCargo({})}
                    className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition cursor-pointer"
                >
                    <PackagePlus size={13} /> TAMBAH DETAIL
                </button>

                <button
                    type="button"
                    onClick={handlePrintV2}
                    className="px-4 py-2 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition cursor-pointer"
                >
                    <Printer size={13} /> PRINT V2
                </button>

                <button
                    type="button"
                    onClick={handleExportExcelV2}
                    className="px-4 py-2 bg-[#217346] hover:bg-[#1a5c37] text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition cursor-pointer"
                >
                    <FileSpreadsheet size={13} /> EXPORT EXCEL
                </button>

                <button
                    type="button"
                    onClick={() => exportDataToCSV({
                        filename: `LSPB_V2_Report_${filterTgla}.csv`,
                        columns,
                        data: filteredData,
                        delimiter: ','
                    })}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition cursor-pointer"
                >
                    <Download size={13} /> EXPORT CSV
                </button>

                <button
                    type="button"
                    onClick={() => window.history.back()}
                    className="ml-auto px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition cursor-pointer"
                >
                    <LogOut size={13} /> KELUAR
                </button>
            </div>

            {/* TABLE TEMPLATE V2 */}
            <DataTableTemplate
                title="INFORMASI & LAPORAN LSPB V2"
                columns={columns}
                data={filteredData}
                loading={loading}
                isDarkMode={isDarkMode}
                searchValue={globalSearch}
                onSearchChange={(e) => setGlobalSearch(e.target.value)}
                onAdd={handleAdd}
                onEdit={(item) => handleEdit(item)}
                onDelete={(item) => handleDelete(item)}
                onExport={handleExportExcelV2}
            />

            {/* MODAL INPUT / EDIT LSPB (Identik dengan Laporan LSPB) */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
                    <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border flex flex-col overflow-hidden my-6 max-h-[92vh]">
                        <div className="p-4 bg-indigo-900 text-white flex items-center justify-between shrink-0">
                            <h4 className="font-black text-sm uppercase tracking-wide">
                                {isEditMode ? `EDIT LSPB: ${formData.original_nodo}` : 'INPUT LSPB'}
                            </h4>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="text-white hover:text-slate-300 cursor-pointer"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs font-bold text-slate-700">
                            {/* 1. IDENTITAS CUSTOMER, DN/OD/SJ & TANGGAL HANDOVER */}
                            <div className="space-y-3 pb-3 border-b border-slate-200">
                                <div className="relative">
                                    <label className="block mb-1 text-slate-600 uppercase">NAMA CUSTOMER *</label>
                                    <div className="relative">
                                        <input
                                            type="text"
                                            required
                                            autoComplete="off"
                                            placeholder="Ketik nama customer (contoh: MERCK)..."
                                            className="w-full p-2.5 pr-8 border border-slate-300 rounded-lg text-xs font-bold uppercase text-slate-800 bg-white outline-none focus:border-indigo-600"
                                            value={modalCustQuery}
                                            onFocus={() => setShowModalCustDropdown(true)}
                                            onBlur={() => setTimeout(() => setShowModalCustDropdown(false), 180)}
                                            onChange={e => {
                                                const val = e.target.value;
                                                setModalCustQuery(val);
                                                setShowModalCustDropdown(true);
                                                const exact = customerList.find(
                                                    c => (c.cust_name || '').trim().toUpperCase() === val.trim().toUpperCase()
                                                );
                                                setFormData(prev => ({
                                                    ...prev,
                                                    cust_name: exact ? exact.cust_name : val.toUpperCase(),
                                                    customer_id: exact ? exact.cust_id : ''
                                                }));
                                            }}
                                        />
                                        {modalCustQuery && (
                                            <button
                                                type="button"
                                                onMouseDown={() => {
                                                    setModalCustQuery('');
                                                    setFormData(prev => ({ ...prev, cust_name: '', customer_id: '' }));
                                                    setShowModalCustDropdown(true);
                                                }}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                                title="Hapus pilihan"
                                            >
                                                <X size={14} />
                                            </button>
                                        )}
                                    </div>

                                    {showModalCustDropdown && (() => {
                                        const kw = modalCustQuery.trim().toUpperCase();
                                        const filteredCust = customerList.filter(c => {
                                            const nama = (c.cust_name || '').toUpperCase();
                                            const id = (c.cust_id || '').toUpperCase();
                                            return !kw || nama.includes(kw) || id.includes(kw);
                                        });

                                        return (
                                            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-indigo-300 rounded-xl shadow-2xl max-h-52 overflow-y-auto z-50 divide-y divide-slate-100 text-xs">
                                                {filteredCust.length > 0 ? (
                                                    filteredCust.slice(0, 30).map((cust, idx) => (
                                                        <div
                                                            key={idx}
                                                            onMouseDown={() => {
                                                                setModalCustQuery(cust.cust_name);
                                                                setFormData(prev => ({
                                                                    ...prev,
                                                                    cust_name: cust.cust_name,
                                                                    customer_id: cust.cust_id
                                                                }));
                                                                setShowModalCustDropdown(false);
                                                            }}
                                                            className="px-3 py-2 hover:bg-indigo-50 cursor-pointer flex items-center justify-between transition"
                                                        >
                                                            <span className="font-bold text-slate-800 uppercase">{cust.cust_name}</span>
                                                            <span className="text-[10px] font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100 shrink-0 ml-2">
                                                                {cust.cust_id}
                                                            </span>
                                                        </div>
                                                    ))
                                                ) : (
                                                    <div className="px-3 py-2.5 text-center text-slate-400 italic">
                                                        Customer tidak ditemukan
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block mb-1 text-slate-600 uppercase">DN / OD / SJ NUMBER *</label>
                                        <input
                                            type="text"
                                            required
                                            maxLength={50}
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono font-black text-indigo-950 bg-white outline-none focus:border-indigo-600"
                                            placeholder="50 CHARACTERS MAX..."
                                            value={formData.nodo}
                                            onChange={e => setFormData({ ...formData, nodo: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block mb-1 text-slate-600 uppercase">TANGGAL HANDOVER</label>
                                        <input
                                            type="date"
                                            onClick={openDatePicker}
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono bg-white outline-none focus:border-indigo-600 cursor-pointer"
                                            value={formData.tanggal_handover}
                                            onChange={e => setFormData({ ...formData, tanggal_handover: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* 2. CONSIGNMENT NOTE */}
                            <div className="space-y-3 pb-3 border-b border-slate-200">
                                <h5 className="font-black text-xs text-indigo-900 uppercase">CONSIGNMENT NOTE</h5>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block mb-1 text-slate-600 uppercase">NOMOR BTT</label>
                                        <input
                                            type="text"
                                            maxLength={20}
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono uppercase bg-white outline-none focus:border-indigo-600"
                                            placeholder="NOMOR BTT..."
                                            value={formData.noskb}
                                            onChange={e => setFormData({ ...formData, noskb: e.target.value.toUpperCase() })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block mb-1 text-slate-600 uppercase">PICKUP FROM</label>
                                        <input
                                            type="text"
                                            maxLength={150}
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs uppercase bg-white outline-none focus:border-indigo-600"
                                            placeholder="LOKASI PICKUP..."
                                            value={formData.pickup_from}
                                            onChange={e => setFormData({ ...formData, pickup_from: e.target.value.toUpperCase() })}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block mb-1 text-slate-600 uppercase">KETERANGAN</label>
                                    <input
                                        type="text"
                                        maxLength={150}
                                        className="w-full p-2.5 border border-slate-300 rounded-lg text-xs uppercase bg-white outline-none focus:border-indigo-600"
                                        placeholder="KETERANGAN TAMBAHAN..."
                                        value={formData.keterangan}
                                        onChange={e => setFormData({ ...formData, keterangan: e.target.value.toUpperCase() })}
                                    />
                                </div>
                            </div>

                            {/* 3. DELIVERY INFO */}
                            <div className="space-y-3 pb-3 border-b border-slate-200">
                                <h5 className="font-black text-xs text-indigo-900 uppercase">DELIVERY INFO</h5>
                                <div className="grid grid-cols-3 gap-3">
                                    <div>
                                        <label className="block mb-1 text-slate-600 uppercase">TANGGAL BERANGKAT</label>
                                        <input
                                            type="date"
                                            onClick={openDatePicker}
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono bg-white outline-none focus:border-indigo-600 cursor-pointer"
                                            value={formData.tanggal_berangkat}
                                            onChange={e => setFormData({ ...formData, tanggal_berangkat: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block mb-1 text-slate-600 uppercase">TANGGAL KENDARAAN TIBA</label>
                                        <input
                                            type="date"
                                            onClick={openDatePicker}
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono bg-white outline-none focus:border-indigo-600 cursor-pointer"
                                            value={formData.tanggal_kendaraan_tiba}
                                            onChange={e => setFormData({ ...formData, tanggal_kendaraan_tiba: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block mb-1 text-slate-600 uppercase">TANGGAL PI DISETUJUI</label>
                                        <input
                                            type="date"
                                            onClick={openDatePicker}
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono bg-white outline-none focus:border-indigo-600 cursor-pointer"
                                            value={formData.tanggal_pi_disetujui}
                                            onChange={e => setFormData({ ...formData, tanggal_pi_disetujui: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* 4. RECEIVE INFO */}
                            <div className="space-y-3 pb-3 border-b border-slate-200">
                                <h5 className="font-black text-xs text-indigo-900 uppercase">RECEIVE INFO</h5>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block mb-1 text-slate-600 uppercase">
                                            TANGGAL DITERIMA {formData.nama_penerima?.trim() ? '*' : ''}
                                        </label>
                                        <input
                                            type="date"
                                            required={Boolean(formData.nama_penerima?.trim())}
                                            onClick={openDatePicker}
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs font-mono bg-white outline-none focus:border-indigo-600 cursor-pointer"
                                            value={formData.tanggal_diterima}
                                            onChange={e => setFormData({ ...formData, tanggal_diterima: e.target.value })}
                                        />
                                    </div>
                                    <div className="relative">
                                        <label className="block mb-1 text-slate-600 uppercase">
                                            NAMA PENERIMA {formData.tanggal_diterima ? '*' : ''}
                                        </label>
                                        <input
                                            type="text"
                                            required={Boolean(formData.tanggal_diterima)}
                                            maxLength={50}
                                            autoComplete="off"
                                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs uppercase bg-white outline-none focus:border-indigo-600"
                                            placeholder="Ketik atau pilih riwayat penerima..."
                                            value={formData.nama_penerima}
                                            onFocus={() => setShowPenerimaDropdown(true)}
                                            onBlur={() => setTimeout(() => setShowPenerimaDropdown(false), 180)}
                                            onChange={e => {
                                                setFormData({ ...formData, nama_penerima: e.target.value.toUpperCase() });
                                                setShowPenerimaDropdown(true);
                                            }}
                                        />

                                        {showPenerimaDropdown && (() => {
                                            const kw = (formData.nama_penerima || '').trim().toUpperCase();
                                            const filteredHistory = penerimaHistory.filter(
                                                (h) => !kw || (h.nama_penerima || '').includes(kw)
                                            );
                                            if (filteredHistory.length === 0) return null;

                                            return (
                                                <div className="absolute left-0 right-0 bottom-full mb-1 bg-white border border-indigo-300 rounded-xl shadow-2xl max-h-44 overflow-y-auto z-50 divide-y divide-slate-100 text-xs">
                                                    <div className="px-3 py-1.5 bg-indigo-50 text-[10px] font-black text-indigo-800 uppercase tracking-wider sticky top-0">
                                                        Riwayat Nama Penerima Sebelumnya
                                                    </div>
                                                    {filteredHistory.map((item, idx) => (
                                                        <div
                                                            key={idx}
                                                            onMouseDown={() => {
                                                                setFormData({ ...formData, nama_penerima: item.nama_penerima });
                                                                setShowPenerimaDropdown(false);
                                                            }}
                                                            className="px-3 py-2 hover:bg-indigo-50 cursor-pointer flex items-center justify-between transition"
                                                        >
                                                            <span className="font-bold text-slate-800">{item.nama_penerima}</span>
                                                            <span className="text-[10px] font-mono text-slate-400">
                                                                {item.total_dipakai}x
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </div>

                            {/* 5. INV & DO ORIGINAL/COPY INFO */}
                            <div className="space-y-2.5 pb-2">
                                <div className="flex items-center justify-between">
                                    <h5 className="font-black text-xs text-indigo-900 uppercase">
                                        INV &amp; DO ORIGINAL/COPY INFO
                                    </h5>
                                    <span className="px-3 py-1 bg-[#04AA6D] text-white text-[10px] font-black rounded-md uppercase tracking-wide">
                                        UBAH MARK Invoice &amp; DO Copy/Original
                                    </span>
                                </div>
                                <div className="grid grid-cols-4 gap-2.5 pt-1">
                                    {[
                                        { key: 'inv', label: 'INVOICE (INV)' },
                                        { key: 'grn', label: 'GRN' },
                                        { key: 'faktur_pajak', label: 'FAKTUR PAJAK' },
                                        { key: 'dokumen_lain', label: 'DO COPY / ORIG' }
                                    ].map(doc => {
                                        const active = Boolean(formData[doc.key]);
                                        return (
                                            <label
                                                key={doc.key}
                                                className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition ${active
                                                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                                                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                                                    }`}
                                            >
                                                <span className="text-[11px] font-bold">{doc.label}</span>
                                                <input
                                                    type="checkbox"
                                                    checked={active}
                                                    onChange={e => setFormData(prev => ({ ...prev, [doc.key]: e.target.checked }))}
                                                    className="w-4 h-4 accent-[#04AA6D] cursor-pointer"
                                                />
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* FOOTER TOMBOL + USER INPUT INFORMATION */}
                            <div className="flex items-center justify-between pt-3 border-t border-slate-200 mt-4">
                                <span className="text-[11px] font-semibold text-slate-500">
                                    User Input Information : <b className="text-indigo-900 font-mono">{currentUsername}</b>
                                </span>

                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="px-5 py-2.5 border border-slate-300 text-slate-600 font-bold rounded-lg uppercase cursor-pointer hover:bg-slate-100"
                                    >
                                        RESET / BATAL
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="px-6 py-2.5 bg-indigo-900 hover:bg-indigo-950 text-white font-bold rounded-lg uppercase shadow-md cursor-pointer disabled:opacity-60"
                                    >
                                        {saving ? 'MENYIMPAN...' : 'SIMPAN'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL EDIT DETAIL CARGO PER DN */}
            {isDetailModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border flex flex-col overflow-hidden">
                        <div className="p-4 bg-sky-700 text-white flex items-center justify-between">
                            <h4 className="font-black text-sm uppercase tracking-wide">
                                DETAIL CARGO LSPB V2 (PER DN / OD / SJ)
                            </h4>
                            <button onClick={() => setIsDetailModalOpen(false)} className="text-white hover:text-slate-200 cursor-pointer">
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitDetailCargo} className="p-6 space-y-4 text-xs font-bold text-slate-700">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block mb-1 text-slate-600 uppercase">NO. DN / OD / SJ *</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-black uppercase bg-sky-50 text-sky-900"
                                        value={detailForm.dn_od_sj}
                                        onChange={e => setDetailForm({ ...detailForm, dn_od_sj: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1 text-slate-600 uppercase">NO. BTT</label>
                                    <input
                                        type="text"
                                        className="w-full p-2.5 border border-slate-300 rounded-lg font-mono uppercase"
                                        value={detailForm.nomorbtt}
                                        onChange={e => setDetailForm({ ...detailForm, nomorbtt: e.target.value.toUpperCase() })}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block mb-1 text-slate-600 uppercase">JUMLAH KOLI</label>
                                    <input
                                        type="number"
                                        step="any"
                                        className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-right"
                                        value={detailForm.jumlah_koli}
                                        onChange={e => setDetailForm({ ...detailForm, jumlah_koli: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1 text-slate-600 uppercase">BERAT VOLUME</label>
                                    <input
                                        type="number"
                                        step="any"
                                        className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-right"
                                        value={detailForm.berat_volume}
                                        onChange={e => setDetailForm({ ...detailForm, berat_volume: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1 text-slate-600 uppercase">VOLUME</label>
                                    <input
                                        type="number"
                                        step="any"
                                        className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-right"
                                        value={detailForm.volume}
                                        onChange={e => setDetailForm({ ...detailForm, volume: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1 text-slate-600 uppercase">BERAT (KG)</label>
                                    <input
                                        type="number"
                                        step="any"
                                        className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-right"
                                        value={detailForm.berat}
                                        onChange={e => setDetailForm({ ...detailForm, berat: e.target.value })}
                                    />
                                </div>
                            </div>

                            {String(detailForm.cust_name).toUpperCase().includes('MERCK') && (
                                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800">
                                    * Sesuai aturan LSPB V2, berat untuk customer <b>MERCK / MCLS</b> otomatis ditampilkan sebagai <b>1</b> pada laporan &amp; cetakan.
                                </div>
                            )}

                            <div className="flex justify-end gap-2 pt-3 border-t">
                                <button
                                    type="button"
                                    onClick={() => setIsDetailModalOpen(false)}
                                    className="px-5 py-2.5 border text-slate-600 font-bold rounded-lg uppercase cursor-pointer hover:bg-slate-100"
                                >
                                    BATAL
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingDetail}
                                    className="px-6 py-2.5 bg-sky-700 hover:bg-sky-800 text-white font-bold rounded-lg uppercase shadow-md cursor-pointer disabled:opacity-60"
                                >
                                    {savingDetail ? 'MENYIMPAN...' : 'SIMPAN DETAIL'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL LIGHTBOX PREVIEW FOTO POD */}
            {previewPhoto && (
                <div
                    className="fixed inset-0 z-[999999] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setPreviewPhoto(null)}
                >
                    <div
                        className="relative max-w-4xl w-full bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-white/15"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 py-3 bg-indigo-950 text-white flex items-center justify-between">
                            <span className="font-bold text-xs uppercase truncate pr-4">
                                {previewPhoto.title}
                            </span>
                            <div className="flex items-center gap-3 shrink-0">
                                <a
                                    href={previewPhoto.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] font-bold px-2.5 py-1 bg-sky-600 hover:bg-sky-700 rounded-md"
                                >
                                    Buka Tab Baru
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setPreviewPhoto(null)}
                                    className="text-white hover:text-rose-400 cursor-pointer"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>
                        <div className="p-3 bg-black flex items-center justify-center">
                            <img
                                src={previewPhoto.url}
                                alt={previewPhoto.title}
                                className="max-h-[80vh] w-auto object-contain rounded-lg"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LaporanLSBPV2;