import React, { useState, useEffect, useMemo, useRef } from 'react';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import { Filter, RefreshCw, Printer, FileSpreadsheet, X } from 'lucide-react';

const formatLocalYMD = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const LaporanPenjualan = () => {
    const { isDarkMode } = useDarkMode();
    const now = new Date();
    const firstDay = formatLocalYMD(new Date(now.getFullYear(), now.getMonth(), 1));
    const lastDay = formatLocalYMD(new Date(now.getFullYear(), now.getMonth() + 1, 0));

    // Filter Form State (Menyamai seluruh parameter laporan lawas)
    const [penjualanVal, setPenjualanVal] = useState('0'); // 0: Semua, 1: Tunai, 2: Kredit, 3: Tagih Tujuan
    const [useTanggal, setUseTanggal] = useState(true);
    const [startDate, setStartDate] = useState(firstDay);
    const [endDate, setEndDate] = useState(lastDay);
    const [tipeLaporan, setTipeLaporan] = useState('1'); // 1: Detail, 2: Rekap Omset, 3: Omset Admin, 4: BTT Nonaktif/Batal
    const [selectedCabang, setSelectedCabang] = useState('');
    const [cabangOptions, setCabangOptions] = useState([]);

    // Customer & Cust ID Autocomplete (Seperti showcustomer di ASP lawas)
    const [custName, setCustName] = useState('');
    const [custId, setCustId] = useState('');
    const [custSuggestions, setCustSuggestions] = useState([]);
    const [showCustDropdown, setShowCustDropdown] = useState(false);
    const custBoxRef = useRef(null);

    const [tujuanKota, setTujuanKota] = useState('');
    const [kotaOptions, setKotaOptions] = useState([]);
    const [urutVal, setUrutVal] = useState('1'); // 1: Nama Customer, 2: Biaya Kirim

    // State View
    const [showFilter, setShowFilter] = useState(true);
    const [loading, setLoading] = useState(false);
    const [dataList, setDataList] = useState([]);

    const userRole = (localStorage.getItem('role_akses') || '').toUpperCase();
    const isAdminPusat = ['S', 'SUPERADMIN', 'A', 'ADMIN'].includes(userRole) || (localStorage.getItem('active_agen_id') || '1') === '1';
    const currentUsername = localStorage.getItem('username') || localStorage.getItem('user_nama') || 'ADMIN';
    const activePtNama = localStorage.getItem('active_pt_nama') || 'DAKOTA LOGISTIK INDONESIA (DLI)';

    // Load Dropdown Cabang & Kota Tujuan
    useEffect(() => {
        const loadInitData = async () => {
            try {
                const token = localStorage.getItem('token');
                const [resCabang, resKota] = await Promise.all([
                    api.get('/laporan/btt-counter/combo-cabang', { headers: { Authorization: `Bearer ${token}` } }),
                    api.get('/laporan/penjualan/combo-kota', { headers: { Authorization: `Bearer ${token}` } })
                ]);
                const cList = resCabang.data?.data || [];
                setCabangOptions(cList);
                setKotaOptions(resKota.data?.data || []);
            } catch (err) {
                console.error("Gagal load opsi filter:", err);
            }
        };
        loadInitData();
    }, []);

    // Live Search Customer -> Auto-fill Cust ID
    useEffect(() => {
        const q = custName.trim();
        if (q.length < 2 || custId !== '') {
            setCustSuggestions([]);
            setShowCustDropdown(false);
            return;
        }
        const timer = setTimeout(async () => {
            try {
                const token = localStorage.getItem('token');
                const suggestParams = new URLSearchParams({ q });
                if (selectedCabang) suggestParams.append('cabang', selectedCabang);
                const res = await api.get(`/marketing/transport-planning/suggest-customer?${suggestParams.toString()}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setCustSuggestions(res.data?.data || []);
                setShowCustDropdown(true);
            } catch (err) {
                console.warn("Gagal memuat suggestion customer:", err);
            }
        }, 250);
        return () => clearTimeout(timer);
    }, [custName, custId]);

    // Tutup dropdown saat klik luar
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (custBoxRef.current && !custBoxRef.current.contains(e.target)) {
                setShowCustDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const params = new URLSearchParams({
                tipe: tipeLaporan,
                use_tanggal: useTanggal ? 'true' : 'false',
                start_date: startDate,
                end_date: endDate,
                cabang: selectedCabang,
                penjualan: penjualanVal,
                cust_id: custId,
                cust_name: custName,
                tujuan_kota: tujuanKota,
                urut: urutVal
            });

            const res = await api.get(`/laporan/penjualan/data?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setDataList(res.data?.data || []);
        } catch (err) {
            console.error("Gagal load data penjualan:", err);
            setDataList([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [tipeLaporan]);

    // Kalkulasi Summary & Subtotal (Tunai, Kredit, Tagih Tujuan, Total Keseluruhan)
    const summary = useMemo(() => {
        if (tipeLaporan === '2' || tipeLaporan === '3') {
            return dataList.reduce(
                (acc, i) => ({
                    totalBaris: acc.totalBaris + 1,
                    totalColly: acc.totalColly + (i.jumlah_btt || 0),
                    totalBerat: acc.totalBerat + (i.berat || 0),
                    totalVolume: 0,
                    totalHarga: acc.totalHarga + (i.harga_tunai || 0) + (i.harga_kredit || 0) + (i.harga_tagih || 0),
                    totalPenerus: acc.totalPenerus + (i.penerus_tunai || 0) + (i.penerus_kredit || 0) + (i.penerus_tagih || 0),
                    totalPacking: acc.totalPacking + (i.packing || 0),
                    totalOmset: acc.totalOmset + (i.total_omset || 0),
                    subTunai: acc.subTunai + (i.harga_tunai || 0),
                    subKredit: acc.subKredit + (i.harga_kredit || 0),
                    subTagih: acc.subTagih + (i.harga_tagih || 0),
                }),
                { totalBaris: 0, totalColly: 0, totalBerat: 0, totalVolume: 0, totalHarga: 0, totalPenerus: 0, totalPacking: 0, totalOmset: 0, subTunai: 0, subKredit: 0, subTagih: 0 }
            );
        }

        return dataList.reduce(
            (acc, i) => {
                const bayar = (i.jnbayar || '').toLowerCase();
                const harga = Number(i.biaya_kirim) || 0;
                return {
                    totalBaris: acc.totalBaris + 1,
                    totalColly: acc.totalColly + (Number(i.colly) || 0),
                    totalBerat: acc.totalBerat + (Number(i.berat) || 0),
                    totalVolume: acc.totalVolume + (Number(i.volume) || 0),
                    totalHarga: acc.totalHarga + harga,
                    totalPenerus: acc.totalPenerus + (Number(i.biaya_penerus) || 0),
                    totalPacking: acc.totalPacking + (Number(i.packing) || 0),
                    totalOmset: acc.totalOmset + (Number(i.total) || 0),
                    subTunai: acc.subTunai + (bayar.includes('tunai') ? harga : 0),
                    subKredit: acc.subKredit + (bayar.includes('kredit') ? harga : 0),
                    subTagih: acc.subTagih + (!bayar.includes('tunai') && !bayar.includes('kredit') ? harga : 0),
                };
            },
            { totalBaris: 0, totalColly: 0, totalBerat: 0, totalVolume: 0, totalHarga: 0, totalPenerus: 0, totalPacking: 0, totalOmset: 0, subTunai: 0, subKredit: 0, subTagih: 0 }
        );
    }, [dataList, tipeLaporan]);

    // Export Excel (Menyamai ExportXLS-laporanpenjualan_print1.asp)
    const handleResetFilter = () => {
        setPenjualanVal('0');
        setUseTanggal(true);
        setStartDate(firstDay);
        setEndDate(lastDay);
        setTipeLaporan('1');
        setSelectedCabang('');
        setCustName('');
        setCustId('');
        setCustSuggestions([]);
        setShowCustDropdown(false);
        setTujuanKota('');
        setUrutVal('1');
    };

    // Export Excel (Menyamai ExportXLS-laporanpenjualan_print1.asp)
    const handleExportExcel = () => {
        if (!dataList || dataList.length === 0) return;

        const labelJenis = penjualanVal === '1' ? 'Tunai' : penjualanVal === '2' ? 'Kredit' : penjualanVal === '3' ? 'Tagih Tujuan' : 'Semua';
        const labelCabang = selectedCabang || 'SEMUA CABANG / AGEN';
        const labelTujuan = tujuanKota || 'Semua Kota Tujuan';

        let tableRows = '';
        if (tipeLaporan === '2' || tipeLaporan === '3') {
            tableRows = `
                <tr style="background:#334155;color:#fff;font-weight:bold;">
                    <th>No</th><th>Cabang / Agen</th><th>Tunai (Kirim)</th><th>Tunai (Penerus)</th>
                    <th>Kredit (Kirim)</th><th>Tagih (Kirim)</th><th>Packing</th><th>Total Omset</th><th>Berat (Kg)</th><th>Jml BTT</th>
                </tr>
                ${dataList.map((row, idx) => `
                    <tr>
                        <td>${idx + 1}</td>
                        <td>${row.agen_nama}</td>
                        <td>${Math.round(row.harga_tunai)}</td>
                        <td>${Math.round(row.penerus_tunai)}</td>
                        <td>${Math.round(row.harga_kredit)}</td>
                        <td>${Math.round(row.harga_tagih)}</td>
                        <td>${Math.round(row.packing)}</td>
                        <td><b>${Math.round(row.total_omset)}</b></td>
                        <td>${Number(row.berat || 0).toFixed(2)}</td>
                        <td>${row.jumlah_btt}</td>
                    </tr>
                `).join('')}
            `;
        } else {
            tableRows = `
                <tr style="background:#334155;color:#fff;font-weight:bold;">
                    <th>No</th><th>Kode Customer</th><th>Customer</th><th>Penerima</th><th>No. BTT / Resi</th>
                    <th>Pembayaran</th><th>Tanggal</th><th>Tujuan</th><th>Pembuat BTT</th>
                    <th>Berat</th><th>Volume</th><th>Colly</th><th>Biaya Kirim</th><th>Tambahan</th><th>Packing</th><th>Total</th>
                </tr>
                ${dataList.map((row, idx) => `
                    <tr>
                        <td>${idx + 1}</td>
                        <td style="mso-number-format:'\\@'">${row.bttt_asalcustid}</td>
                        <td>${row.cust_name}</td>
                        <td>${row.bttt_tujuannama}</td>
                        <td style="mso-number-format:'\\@'">${row.bttt_id}</td>
                        <td>${row.jnbayar}</td>
                        <td>${row.bttt_tanggal}</td>
                        <td>${row.bttt_tujuankota}</td>
                        <td>${row.bttt_updateid}</td>
                        <td>${Number(row.berat || 0).toFixed(2)}</td>
                        <td>${Number(row.volume || 0).toFixed(2)}</td>
                        <td>${row.colly}</td>
                        <td>${Math.round(row.biaya_kirim)}</td>
                        <td>${Math.round(row.biaya_penerus)}</td>
                        <td>${Math.round(row.packing)}</td>
                        <td><b>${Math.round(row.total)}</b></td>
                    </tr>
                `).join('')}
                <tr style="background:#e2e8f0;font-weight:bold;">
                    <td colspan="12">SUBTOTAL TUNAI</td>
                    <td>${Math.round(summary.subTunai)}</td><td colspan="3"></td>
                </tr>
                <tr style="background:#e2e8f0;font-weight:bold;">
                    <td colspan="12">SUBTOTAL KREDIT</td>
                    <td>${Math.round(summary.subKredit)}</td><td colspan="3"></td>
                </tr>
                <tr style="background:#e2e8f0;font-weight:bold;">
                    <td colspan="12">SUBTOTAL TAGIH TUJUAN</td>
                    <td>${Math.round(summary.subTagih)}</td><td colspan="3"></td>
                </tr>
                <tr style="background:#cbd5e1;font-weight:bold;">
                    <td colspan="9">TOTAL KESELURUHAN</td>
                    <td>${summary.totalBerat.toFixed(2)}</td>
                    <td>${summary.totalVolume.toFixed(2)}</td>
                    <td>${summary.totalColly}</td>
                    <td>${Math.round(summary.totalHarga)}</td>
                    <td>${Math.round(summary.totalPenerus)}</td>
                    <td>${Math.round(summary.totalPacking)}</td>
                    <td>${Math.round(summary.totalOmset)}</td>
                </tr>
            `;
        }

        const htmlContent = `
            <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
            <head><meta charset="UTF-8" /></head>
            <body>
                <h3>LAPORAN PENJUALAN - ${labelCabang}</h3>
                <p>Periode: ${useTanggal ? `${startDate} s/d ${endDate}` : 'Semua Tanggal'} | Tujuan: ${labelTujuan} | Jenis Penjualan: ${labelJenis}</p>
                <table border="1" cellspacing="0" cellpadding="4">${tableRows}</table>
            </body>
            </html>
        `;

        const blob = new Blob([htmlContent], { type: 'application/vnd.ms-excel' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Laporan_Penjualan_${startDate}_${endDate}.xls`;
        link.click();
        URL.revokeObjectURL(url);
    };

    // Definisi Kolom Tabel Utama (100% Lengkap Sesuai Aplikasi Lawas dengan Tampilan Modern)
    const columns = useMemo(() => {
        if (tipeLaporan === '2' || tipeLaporan === '3') {
            return [
                {
                    header: 'NO',
                    accessor: 'no',
                    render: (_, idx) => <span className="font-mono font-bold text-slate-500">{idx + 1}</span>
                },
                {
                    header: 'CABANG / AGEN / COUNTER',
                    accessor: 'agen_nama',
                    render: (item) => <span className="font-black text-slate-900">{item.agen_nama}</span>
                },
                {
                    header: 'TUNAI (KIRIM)',
                    accessor: 'harga_tunai',
                    render: (item) => <span className="font-mono font-bold text-right block">Rp {Math.round(item.harga_tunai).toLocaleString('id-ID')}</span>
                },
                {
                    header: 'TUNAI (PENERUS)',
                    accessor: 'penerus_tunai',
                    render: (item) => <span className="font-mono font-bold text-right block">Rp {Math.round(item.penerus_tunai).toLocaleString('id-ID')}</span>
                },
                {
                    header: 'KREDIT (KIRIM)',
                    accessor: 'harga_kredit',
                    render: (item) => <span className="font-mono font-bold text-right block">Rp {Math.round(item.harga_kredit).toLocaleString('id-ID')}</span>
                },
                {
                    header: 'TAGIH (KIRIM)',
                    accessor: 'harga_tagih',
                    render: (item) => <span className="font-mono font-bold text-right block">Rp {Math.round(item.harga_tagih).toLocaleString('id-ID')}</span>
                },
                {
                    header: 'PACKING',
                    accessor: 'packing',
                    render: (item) => <span className="font-mono font-bold text-right block">Rp {Math.round(item.packing).toLocaleString('id-ID')}</span>
                },
                {
                    header: 'TOTAL OMSET',
                    accessor: 'total_omset',
                    render: (item) => <span className="font-mono font-black text-emerald-700 text-right block">Rp {Math.round(item.total_omset).toLocaleString('id-ID')}</span>
                },
                {
                    header: 'BERAT (KG)',
                    accessor: 'berat',
                    render: (item) => <span className="font-mono font-bold text-right block">{Number(item.berat || 0).toFixed(2)}</span>
                },
                {
                    header: 'JML. BTT',
                    accessor: 'jumlah_btt',
                    render: (item) => <span className="font-mono font-black text-blue-700 text-right block">{item.jumlah_btt}</span>
                }
            ];
        }

        if (tipeLaporan === '4') {
            return [
                {
                    header: 'NO',
                    accessor: 'no',
                    render: (_, idx) => <span className="font-mono font-bold text-slate-500">{idx + 1}</span>
                },
                {
                    header: 'NO. BTT / RESI',
                    accessor: 'bttt_id',
                    render: (item) => <span className="font-mono font-black text-rose-700">{item.bttt_id}</span>
                },
                {
                    header: 'CUSTOMER',
                    accessor: 'cust_name',
                    render: (item) => (
                        <div className="flex flex-col">
                            <span className="font-black text-slate-900">{item.cust_name}</span>
                            <span className="font-mono text-[10px] text-slate-400">{item.bttt_asalcustid}</span>
                        </div>
                    )
                },
                {
                    header: 'PENERIMA',
                    accessor: 'bttt_tujuannama',
                    render: (item) => <span className="font-bold text-slate-800">{item.bttt_tujuannama}</span>
                },
                {
                    header: 'PEMBAYARAN',
                    accessor: 'jnbayar',
                    render: (item) => <span className="inline-block px-2 py-0.5 rounded font-black text-xs bg-slate-200 text-slate-800">{item.jnbayar}</span>
                },
                {
                    header: 'TANGGAL',
                    accessor: 'bttt_tanggal',
                    render: (item) => <span className="font-mono font-bold text-slate-900 whitespace-nowrap">{item.bttt_tanggal}</span>
                },
                {
                    header: 'DINONAKTIFKAN OLEH',
                    accessor: 'bttt_updateid',
                    render: (item) => (
                        <div className="flex flex-col">
                            <span className="font-black text-rose-900">{item.bttt_updateid}</span>
                            <span className="font-mono text-[10px] text-slate-500">{item.bttt_updatetime}</span>
                        </div>
                    )
                },
                {
                    header: 'BERAT',
                    accessor: 'berat',
                    render: (item) => <span className="font-mono font-bold text-right block">{Number(item.berat || 0).toFixed(2)}</span>
                },
                {
                    header: 'COLLY',
                    accessor: 'colly',
                    render: (item) => <span className="font-mono font-bold text-right block">{item.colly}</span>
                },
                {
                    header: 'TOTAL NOMINAL',
                    accessor: 'total',
                    render: (item) => <span className="font-mono font-black text-right block text-rose-800 line-through">Rp {Math.round(item.total).toLocaleString('id-ID')}</span>
                }
            ];
        }

        // TIPE 1: DETAIL RESI PENJUALAN (15 KOLOM LENGKAP SESUAI APLIKASI LAWAS)
        return [
            {
                header: 'NO',
                accessor: 'no',
                render: (_, idx) => <span className="font-mono font-bold text-slate-500">{idx + 1}</span>
            },
            {
                header: 'CUSTOMER',
                accessor: 'cust_name',
                render: (item) => (
                    <div className="flex flex-col min-w-[160px]">
                        <span className="font-mono text-[10px] font-bold text-sky-700">{item.bttt_asalcustid}</span>
                        <span className="font-black text-slate-900 leading-tight">{item.cust_name}</span>
                    </div>
                )
            },
            {
                header: 'PENERIMA',
                accessor: 'bttt_tujuannama',
                render: (item) => <span className="font-bold text-slate-800 block min-w-[140px]">{item.bttt_tujuannama || '-'}</span>
            },
            {
                header: 'NO. BTT / RESI',
                accessor: 'bttt_id',
                render: (item) => <span className="font-mono font-black text-blue-700 whitespace-nowrap">{item.bttt_id}</span>
            },
            {
                header: 'PEMBAYARAN',
                accessor: 'jnbayar',
                render: (item) => {
                    const bayar = item.jnbayar || 'Tunai';
                    return (
                        <span className={`inline-block px-2.5 py-0.5 rounded-full font-black text-[11px] whitespace-nowrap ${bayar === 'Tunai'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : bayar === 'Kredit'
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}>
                            {bayar}
                        </span>
                    );
                }
            },
            {
                header: 'TANGGAL',
                accessor: 'bttt_tanggal',
                render: (item) => <span className="font-mono font-bold text-slate-800 whitespace-nowrap">{item.bttt_tanggal}</span>
            },
            {
                header: 'TUJUAN',
                accessor: 'bttt_tujuankota',
                render: (item) => <span className="font-bold text-slate-800 block min-w-[110px]">{item.bttt_tujuankota || '-'}</span>
            },
            {
                header: 'PEMBUAT BTT',
                accessor: 'bttt_updateid',
                render: (item) => (
                    <span className="font-mono font-bold text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded uppercase whitespace-nowrap">
                        {item.bttt_updateid || '-'}
                    </span>
                )
            },
            {
                header: 'BERAT',
                accessor: 'berat',
                render: (item) => <span className="font-mono font-bold text-right block whitespace-nowrap">{Number(item.berat || 0).toFixed(2)}</span>
            },
            {
                header: 'VOLUME',
                accessor: 'volume',
                render: (item) => <span className="font-mono font-bold text-right block whitespace-nowrap">{Number(item.volume || 0).toFixed(2)}</span>
            },
            {
                header: 'COLLY',
                accessor: 'colly',
                render: (item) => <span className="font-mono font-black text-right block">{Number(item.colly || 0).toLocaleString('id-ID')}</span>
            },
            {
                header: 'BIAYA KIRIM',
                accessor: 'biaya_kirim',
                render: (item) => <span className="font-mono font-bold text-right block whitespace-nowrap">{Math.round(item.biaya_kirim || 0).toLocaleString('id-ID')}</span>
            },
            {
                header: 'TAMBAHAN',
                accessor: 'biaya_penerus',
                render: (item) => <span className="font-mono font-bold text-right block whitespace-nowrap">{Math.round(item.biaya_penerus || 0).toLocaleString('id-ID')}</span>
            },
            {
                header: 'PACKING',
                accessor: 'packing',
                render: (item) => <span className="font-mono font-bold text-right block whitespace-nowrap">{Math.round(item.packing || 0).toLocaleString('id-ID')}</span>
            },
            {
                header: 'TOTAL',
                accessor: 'total',
                render: (item) => <span className="font-mono font-black text-slate-950 text-right block whitespace-nowrap">{Math.round(item.total || 0).toLocaleString('id-ID')}</span>
            }
        ];
    }, [tipeLaporan]);

    const labelJenisPenjualan = penjualanVal === '1' ? 'Tunai' : penjualanVal === '2' ? 'Kredit' : penjualanVal === '3' ? 'Tagih Tujuan' : 'Semua';
    const labelCabangJudul = selectedCabang || 'DLI PUSAT (SEMUA CABANG)';

    const handlePrintLaporan = () => {
        if (!dataList || dataList.length === 0) return;

        const escapeHtml = (str) =>
            String(str ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
        const fmtRp = (v) => Math.round(Number(v || 0)).toLocaleString('id-ID');

        let tableHtml = '';

        if (tipeLaporan === '2' || tipeLaporan === '3') {
            const rows = dataList
                .map(
                    (row, idx) => `
                    <tr>
                        <td class="right">${idx + 1}</td>
                        <td class="bold">${escapeHtml(row.agen_nama)}</td>
                        <td class="right mono">${fmtRp(row.harga_tunai)}</td>
                        <td class="right mono">${fmtRp(row.penerus_tunai)}</td>
                        <td class="right mono">${fmtRp(row.harga_kredit)}</td>
                        <td class="right mono">${fmtRp(row.harga_tagih)}</td>
                        <td class="right mono">${fmtRp(row.packing)}</td>
                        <td class="right mono bold">${fmtRp(row.total_omset)}</td>
                        <td class="right mono">${Number(row.berat || 0).toFixed(2)}</td>
                        <td class="right mono">${row.jumlah_btt || 0}</td>
                    </tr>`
                )
                .join('');

            tableHtml = `
                <table>
                    <thead>
                        <tr>
                            <th>No</th>
                            <th class="left">Cabang / Agen</th>
                            <th class="right">Tunai (Kirim)</th>
                            <th class="right">Tunai (Penerus)</th>
                            <th class="right">Kredit (Kirim)</th>
                            <th class="right">Tagih (Kirim)</th>
                            <th class="right">Packing</th>
                            <th class="right">Total Omset</th>
                            <th class="right">Berat (Kg)</th>
                            <th class="right">Jml BTT</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                    <tfoot>
                        <tr>
                            <td colspan="2" class="center">TOTAL KESELURUHAN</td>
                            <td class="right mono">${fmtRp(summary.subTunai)}</td>
                            <td class="right mono">-</td>
                            <td class="right mono">${fmtRp(summary.subKredit)}</td>
                            <td class="right mono">${fmtRp(summary.subTagih)}</td>
                            <td class="right mono">${fmtRp(summary.totalPacking)}</td>
                            <td class="right mono">${fmtRp(summary.totalOmset)}</td>
                            <td class="right mono">${summary.totalBerat.toFixed(2)}</td>
                            <td class="right mono">${summary.totalColly.toLocaleString('id-ID')}</td>
                        </tr>
                    </tfoot>
                </table>
            `;
        } else {
            const rows = dataList
                .map(
                    (row, idx) => `
                    <tr>
                        <td class="right">${idx + 1}</td>
                        <td class="mono">${escapeHtml(row.bttt_asalcustid)}</td>
                        <td class="bold">${escapeHtml(row.cust_name)}</td>
                        <td>${escapeHtml(row.bttt_tujuannama)}</td>
                        <td class="mono">${escapeHtml(row.bttt_id)}</td>
                        <td>${escapeHtml(row.jnbayar)}</td>
                        <td class="center mono">${escapeHtml(row.bttt_tanggal)}</td>
                        <td>${escapeHtml(row.bttt_tujuankota)}</td>
                        <td>${escapeHtml(tipeLaporan === '4' ? `${row.bttt_updateid} (${row.bttt_updatetime})` : row.bttt_updateid)}</td>
                        <td class="right mono">${Number(row.berat || 0).toFixed(2)}</td>
                        <td class="right mono">${Number(row.volume || 0).toFixed(2)}</td>
                        <td class="right mono">${row.colly || 0}</td>
                        <td class="right mono">${fmtRp(row.biaya_kirim)}</td>
                        <td class="right mono">${fmtRp(row.biaya_penerus)}</td>
                        <td class="right mono">${fmtRp(row.packing)}</td>
                        <td class="right mono bold">${fmtRp(row.total)}</td>
                    </tr>`
                )
                .join('');

            tableHtml = `
                <table>
                    <thead>
                        <tr>
                            <th>No</th>
                            <th colspan="2">Customer</th>
                            <th>Penerima</th>
                            <th>No. BTT / Resi</th>
                            <th>Pembayaran</th>
                            <th>Tanggal</th>
                            <th>Tujuan</th>
                            <th>${tipeLaporan === '4' ? 'Dinonaktifkan Oleh' : 'Pembuat BTT'}</th>
                            <th class="right">Berat</th>
                            <th class="right">Volume</th>
                            <th class="right">Colly</th>
                            <th class="right">Biaya Kirim</th>
                            <th class="right">Tambahan</th>
                            <th class="right">Packing</th>
                            <th class="right">Total</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                    <tfoot>
                        <tr class="subtotal">
                            <td colspan="9" class="center">SUBTOTAL TUNAI</td>
                            <td colspan="3"></td>
                            <td class="right mono">${fmtRp(summary.subTunai)}</td>
                            <td colspan="3"></td>
                        </tr>
                        <tr class="subtotal">
                            <td colspan="9" class="center">SUBTOTAL KREDIT</td>
                            <td colspan="3"></td>
                            <td class="right mono">${fmtRp(summary.subKredit)}</td>
                            <td colspan="3"></td>
                        </tr>
                        <tr class="subtotal">
                            <td colspan="9" class="center">SUBTOTAL TAGIH</td>
                            <td colspan="3"></td>
                            <td class="right mono">${fmtRp(summary.subTagih)}</td>
                            <td colspan="3"></td>
                        </tr>
                        <tr class="grandtotal">
                            <td colspan="9" class="center">TOTAL KESELURUHAN</td>
                            <td class="right mono">${summary.totalBerat.toFixed(2)}</td>
                            <td class="right mono">${summary.totalVolume.toFixed(2)}</td>
                            <td class="right mono">${summary.totalColly.toLocaleString('id-ID')}</td>
                            <td class="right mono">${fmtRp(summary.totalHarga)}</td>
                            <td class="right mono">${fmtRp(summary.totalPenerus)}</td>
                            <td class="right mono">${fmtRp(summary.totalPacking)}</td>
                            <td class="right mono">${fmtRp(summary.totalOmset)}</td>
                        </tr>
                    </tfoot>
                </table>
            `;
        }

        const htmlContent = `
            <!DOCTYPE html>
            <html lang="id">
            <head>
                <meta charset="UTF-8" />
                <title>Laporan Penjualan - ${escapeHtml(labelCabangJudul)}</title>
                <style>
                    @page {
                        size: A4 landscape;
                        margin: 8mm;
                    }
                    * {
                        box-sizing: border-box;
                        font-family: Arial, 'Segoe UI', sans-serif;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    body {
                        margin: 0;
                        padding: 0;
                        color: #000;
                        font-size: 8px;
                    }
                    .kop {
                        display: flex;
                        justify-content: space-between;
                        align-items: flex-start;
                        border-bottom: 2px solid #1e293b;
                        padding-bottom: 6px;
                        margin-bottom: 8px;
                    }
                    .kop-left { font-size: 8px; line-height: 1.3; }
                    .kop-left .pt { font-size: 10px; font-weight: 800; }
                    .kop-center { text-align: center; }
                    .kop-center .title { font-size: 12px; font-weight: 800; text-transform: uppercase; }
                    .kop-center .periode { font-size: 9px; font-weight: 700; margin-top: 2px; }
                    .kop-right { text-align: right; font-size: 8px; line-height: 1.35; }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        table-layout: auto;
                    }
                    thead { display: table-header-group; }
                    tr { page-break-inside: avoid; }
                    th, td {
                        border: 1px solid #94a3b8;
                        padding: 3px 4px;
                        font-size: 7.2px;
                        vertical-align: top;
                        word-wrap: break-word;
                    }
                    th {
                        background: #334155;
                        color: #fff;
                        font-weight: 700;
                        text-align: center;
                    }
                    tr.subtotal td { background: #e2e8f0; font-weight: 700; }
                    tr.grandtotal td, tfoot td { background: #cbd5e1; font-weight: 800; }
                    .left { text-align: left; }
                    .right { text-align: right; }
                    .center { text-align: center; }
                    .bold { font-weight: 700; }
                    .mono { font-family: Consolas, monospace; white-space: nowrap; }
                    .sign {
                        display: grid;
                        grid-template-columns: 1fr 1fr;
                        margin-top: 24px;
                        text-align: center;
                        font-size: 9px;
                        font-weight: 700;
                        page-break-inside: avoid;
                    }
                    .sign-space { height: 48px; }
                </style>
            </head>
            <body>
                <div class="kop">
                    <div class="kop-left">
                        <div class="pt">${escapeHtml(activePtNama)}</div>
                        <div>Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi</div>
                        <div>BEKASI KOTA - Telp: (021) 8603278 / (021) 86608589</div>
                    </div>
                    <div class="kop-center">
                        <div class="title">LAPORAN PENJUALAN ${escapeHtml(labelCabangJudul)}</div>
                        <div class="periode">Periode : ${useTanggal ? `${escapeHtml(startDate)} s/d ${escapeHtml(endDate)}` : 'Semua Periode'}</div>
                    </div>
                    <div class="kop-right">
                        <div>Tanggal Cetak : <b>${new Date().toLocaleDateString('id-ID')}</b></div>
                        <div>Tujuan Pengiriman : <b>${escapeHtml(tujuanKota || 'Semua Kota Tujuan')}</b></div>
                        <div>Jenis Penjualan : <b>${escapeHtml(labelJenisPenjualan)}</b></div>
                    </div>
                </div>
                ${tableHtml}
                <div class="sign">
                    <div>
                        <div>PEMBUAT LAPORAN</div>
                        <div class="sign-space"></div>
                        <div>( ${escapeHtml(currentUsername)} )</div>
                    </div>
                    <div>
                        <div>MENGETAHUI</div>
                        <div class="sign-space"></div>
                        <div>( _______________________ )</div>
                    </div>
                </div>
            </body>
            </html>
        `;

        const oldFrame = document.getElementById('print-penjualan-frame');
        if (oldFrame) oldFrame.remove();

        const iframe = document.createElement('iframe');
        iframe.id = 'print-penjualan-frame';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow.document;
        iframeDoc.open();
        iframeDoc.write(htmlContent);
        iframeDoc.close();

        iframe.onload = () => {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
            setTimeout(() => iframe.remove(), 1000);
        };
    };

    return (
        <div className="space-y-5">
            {/* CSS KHUSUS MODE PRINT AGAR BERSIH TANPA TOMBOL BROWSER & TAMPIL KOP RESMI */}
            <style>{`
                @media print {
                    @page {
                        size: A4 landscape;
                        margin: 8mm;
                    }
                    body {
                        background: #ffffff !important;
                        color: #000000 !important;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    .no-print { display: none !important; }
                    .print-only { display: block !important; }
                }
            `}</style>

            {/* FORM FILTER PARAMETER (MODERN UI DENGAN FUNGSI LENGKAP APLIKASI LAWAS) */}
            {showFilter && (
                <form onSubmit={(e) => { e.preventDefault(); fetchData(); }} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 text-xs transition-all no-print">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2 font-black uppercase text-slate-900 tracking-wider text-sm">
                            <Filter size={16} className="text-blue-600" />
                            <span>FILTER LAPORAN PENJUALAN</span>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-400">Sesuaikan parameter laporan seperti sistem operasional</span>
                    </div>

                    {/* BARIS 1: JENIS PENJUALAN, PERIODE TANGGAL, AGEN/CABANG */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className="font-bold text-slate-700 uppercase mb-1 block">JENIS PENJUALAN :</label>
                            <select
                                value={penjualanVal}
                                onChange={(e) => setPenjualanVal(e.target.value)}
                                className="w-full p-2.5 border border-slate-300 rounded-xl font-bold bg-white text-slate-900 focus:border-blue-600 outline-none cursor-pointer"
                            >
                                <option value="0">Semua</option>
                                <option value="1">Tunai</option>
                                <option value="2">Kredit</option>
                                <option value="3">Tagih Tujuan</option>
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="flex items-center gap-2 font-bold text-slate-700 uppercase mb-1 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={useTanggal}
                                    onChange={(e) => setUseTanggal(e.target.checked)}
                                    className="w-4 h-4 text-blue-600 rounded"
                                />
                                <span>PERIODE TANGGAL :</span>
                            </label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="date"
                                    disabled={!useTanggal}
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className={`w-full p-2.5 border rounded-xl font-bold text-xs outline-none ${!useTanggal ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-white text-slate-900 border-slate-300 focus:border-blue-600'}`}
                                />
                                <span className="font-bold text-slate-500 whitespace-nowrap">SAMPAI</span>
                                <input
                                    type="date"
                                    disabled={!useTanggal}
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className={`w-full p-2.5 border rounded-xl font-bold text-xs outline-none ${!useTanggal ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-white text-slate-900 border-slate-300 focus:border-blue-600'}`}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="font-bold text-slate-700 uppercase mb-1 block">AGEN / CABANG :</label>
                            <select
                                value={selectedCabang}
                                onChange={(e) => {
                                    setSelectedCabang(e.target.value);
                                    setCustName('');
                                    setCustId('');
                                }}
                                className="w-full p-2.5 border border-slate-300 rounded-xl font-bold bg-white text-slate-900 focus:border-blue-600 outline-none cursor-pointer"
                            >
                                <option value="">-- SEMUA CABANG / AGEN --</option>
                                {cabangOptions.map((cb, idx) => (
                                    <option key={idx} value={cb}>{cb}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* BARIS 2: TIPE LAPORAN (RADIO MODERN) & CUSTOMER + CUST ID */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                        <div className="md:col-span-6">
                            <label className="font-bold text-slate-700 uppercase mb-1.5 block">TIPE LAPORAN :</label>
                            <div className="flex flex-wrap items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                                <label className="flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                                    <input type="radio" name="tipe_lap" value="1" checked={tipeLaporan === '1'} onChange={(e) => setTipeLaporan(e.target.value)} className="w-4 h-4 text-blue-600" />
                                    <span>Tipe 1 (Detail)</span>
                                </label>
                                <label className="flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                                    <input type="radio" name="tipe_lap" value="2" checked={tipeLaporan === '2'} onChange={(e) => setTipeLaporan(e.target.value)} className="w-4 h-4 text-blue-600" />
                                    <span>Tipe 2 (Rekap)</span>
                                </label>
                                {isAdminPusat && (
                                    <label className="flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                                        <input type="radio" name="tipe_lap" value="3" checked={tipeLaporan === '3'} onChange={(e) => setTipeLaporan(e.target.value)} className="w-4 h-4 text-blue-600" />
                                        <span>Tipe 3</span>
                                    </label>
                                )}
                                <label className="flex items-center gap-1.5 font-bold text-rose-700 cursor-pointer">
                                    <input type="radio" name="tipe_lap" value="4" checked={tipeLaporan === '4'} onChange={(e) => setTipeLaporan(e.target.value)} className="w-4 h-4 text-rose-600" />
                                    <span>Tipe 4 (BTT Nonaktif/Batal)</span>
                                </label>
                            </div>
                        </div>

                        {/* CUSTOMER + CUST ID */}
                        <div className="md:col-span-4 relative" ref={custBoxRef}>
                            <label className="font-bold text-slate-700 uppercase mb-1 block">CUSTOMER :</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Masukan Nama Customer..."
                                    value={custName}
                                    onChange={(e) => {
                                        setCustName(e.target.value);
                                        if (custId) setCustId('');
                                    }}
                                    onFocus={() => {
                                        if (custSuggestions.length > 0) setShowCustDropdown(true);
                                    }}
                                    className="w-full p-2.5 pr-8 border border-slate-300 rounded-xl font-bold bg-white text-slate-900 focus:border-blue-600 outline-none"
                                />
                                {custName && (
                                    <button
                                        type="button"
                                        onClick={() => { setCustName(''); setCustId(''); setCustSuggestions([]); }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-600 cursor-pointer"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                            {showCustDropdown && custSuggestions.length > 0 && (
                                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-52 overflow-y-auto z-50 divide-y divide-slate-100">
                                    {custSuggestions.map((c, idx) => (
                                        <div
                                            key={idx}
                                            onClick={() => {
                                                setCustName(c.cust_name);
                                                setCustId(c.cust_id);
                                                setShowCustDropdown(false);
                                            }}
                                            className="px-3 py-2 hover:bg-blue-50 cursor-pointer font-semibold text-slate-800"
                                        >
                                            <span className="font-mono font-bold text-blue-700">[{c.cust_id}]</span> {c.cust_name}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="md:col-span-2">
                            <label className="font-bold text-slate-700 uppercase mb-1 block">CUST ID :</label>
                            <input
                                type="text"
                                readOnly
                                value={custId}
                                placeholder="Otomatis..."
                                className="w-full p-2.5 border border-slate-200 bg-slate-50 rounded-xl font-mono font-bold text-slate-700 outline-none"
                            />
                        </div>
                    </div>

                    {/* BARIS 3: KOTA TUJUAN, URUTKAN BERDASARKAN & TOMBOL AKSI */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-1">
                        <div className="md:col-span-4">
                            <label className="font-bold text-slate-700 uppercase mb-1 block">KOTA TUJUAN :</label>
                            <select
                                value={tujuanKota}
                                onChange={(e) => setTujuanKota(e.target.value)}
                                className="w-full p-2.5 border border-slate-300 rounded-xl font-bold bg-white text-slate-900 focus:border-blue-600 outline-none cursor-pointer"
                            >
                                <option value="">Semua Kota Tujuan</option>
                                {kotaOptions.map((k, idx) => (
                                    <option key={idx} value={k}>{k}</option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-4">
                            <label className="font-bold text-slate-700 uppercase mb-1.5 block">URUTKAN BERDASARKAN :</label>
                            <div className="flex items-center gap-5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                                <label className="flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                                    <input type="radio" name="urut_lap" value="1" checked={urutVal === '1'} onChange={(e) => setUrutVal(e.target.value)} className="w-4 h-4 text-blue-600" />
                                    <span>Nama Customer</span>
                                </label>
                                <label className="flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                                    <input type="radio" name="urut_lap" value="2" checked={urutVal === '2'} onChange={(e) => setUrutVal(e.target.value)} className="w-4 h-4 text-blue-600" />
                                    <span>Biaya Kirim</span>
                                </label>
                            </div>
                        </div>

                        <div className="md:col-span-4 flex flex-wrap items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={handleResetFilter}
                                className="px-4 py-2.5 border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 font-black rounded-xl transition uppercase cursor-pointer"
                            >
                                Reset
                            </button>
                            <button
                                type="button"
                                onClick={handleExportExcel}
                                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl transition flex items-center gap-1.5 uppercase cursor-pointer shadow-xs"
                            >
                                <FileSpreadsheet size={15} /> Export Excel
                            </button>
                            <button
                                type="button"
                                onClick={handlePrintLaporan}
                                className="px-4 py-2.5 border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 font-black rounded-xl transition flex items-center gap-1.5 uppercase cursor-pointer"
                            >
                                <Printer size={15} /> Cetak
                            </button>
                            <button
                                type="submit"
                                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl uppercase transition shadow-md cursor-pointer flex items-center gap-1.5"
                            >
                                <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> TAMPILKAN LAPORAN
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {/* 4 KARTU SUMMARY (TETAP DIPERTAHANKAN DENGAN DESIGN MODERN) */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 no-print">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                    <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1">TOTAL BARIS DATA</span>
                    <span className="text-2xl font-black font-mono text-slate-900">{summary.totalBaris.toLocaleString('id-ID')} Baris</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                    <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1">
                        {tipeLaporan === '2' || tipeLaporan === '3' ? 'TOTAL RESI' : 'TOTAL COLLY'}
                    </span>
                    <span className="text-2xl font-black font-mono text-blue-600">
                        {summary.totalColly.toLocaleString('id-ID')} {tipeLaporan === '2' || tipeLaporan === '3' ? 'BTT' : 'Koli'}
                    </span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                    <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1">TOTAL BERAT</span>
                    <span className="text-2xl font-black font-mono text-slate-900">{summary.totalBerat.toFixed(2)} Kg</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                    <span className="text-xs font-black text-slate-500 uppercase tracking-wider block mb-1">TOTAL OMSET / PENJUALAN</span>
                    <span className={`text-2xl font-black font-mono ${tipeLaporan === '4' ? 'text-rose-700 line-through' : 'text-emerald-600'}`}>
                        Rp {Math.round(summary.totalOmset).toLocaleString('id-ID')}
                    </span>
                </div>
            </div>

            {/* TABEL DATA UTAMA (TAMPILAN LAYAR MODERN) */}
            <div className="no-print space-y-3">
                <DataTableTemplate
                    title={
                        tipeLaporan === '2' || tipeLaporan === '3' ? 'REKAPITULASI OMSET PENJUALAN CABANG' :
                            tipeLaporan === '4' ? 'LAPORAN RESI PENJUALAN DIBATALKAN / NONAKTIF' :
                                'LAPORAN PENJUALAN HARIAN (DETAIL RESI)'
                    }
                    columns={columns}
                    data={dataList}
                    loading={loading}
                    isDarkMode={isDarkMode}
                    isAddDisabled={true}
                    hideAddButton={true}
                    onFilter={() => setShowFilter(prev => !prev)}
                />

                {/* RINGKASAN SUBTOTAL TUNAI / KREDIT / TAGIH & TOTAL KESELURUHAN */}
                {tipeLaporan === '1' && dataList.length > 0 && (
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                        <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                            <span className="font-bold text-emerald-800 block">SUBTOTAL TUNAI</span>
                            <span className="font-mono font-black text-base text-emerald-900">Rp {Math.round(summary.subTunai).toLocaleString('id-ID')}</span>
                        </div>
                        <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                            <span className="font-bold text-amber-800 block">SUBTOTAL KREDIT</span>
                            <span className="font-mono font-black text-base text-amber-900">Rp {Math.round(summary.subKredit).toLocaleString('id-ID')}</span>
                        </div>
                        <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl">
                            <span className="font-bold text-rose-800 block">SUBTOTAL TAGIH TUJUAN</span>
                            <span className="font-mono font-black text-base text-rose-900">Rp {Math.round(summary.subTagih).toLocaleString('id-ID')}</span>
                        </div>
                        <div className="p-3 bg-slate-100 border border-slate-300 rounded-xl">
                            <span className="font-bold text-slate-700 block">TOTAL KESELURUHAN</span>
                            <span className="font-mono font-black text-base text-slate-950">Rp {Math.round(summary.totalOmset).toLocaleString('id-ID')}</span>
                        </div>
                    </div>
                )}
            </div>

            {/* ===================================================================== */}
            {/* LAYOUT KHUSUS PRINT (MENYAMAI STRUKTUR LAPORAN LAWAS YANG BERSIH)       */}
            {/* ===================================================================== */}
            <div className="hidden print-only text-[10px] text-black font-sans">
                {/* Header Perusahaan & Judul Laporan */}
                <div className="flex justify-between items-start border-b-2 border-slate-800 pb-2 mb-3">
                    <div>
                        <div className="font-black text-xs uppercase">{activePtNama}</div>
                        <div className="text-[9px] text-slate-700">Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi</div>
                        <div className="text-[9px] text-slate-700">BEKASI KOTA - Telp: (021) 8603278 / (021) 86608589</div>
                    </div>
                    <div className="text-center">
                        <div className="font-black text-sm uppercase">LAPORAN PENJUALAN {labelCabangJudul}</div>
                        <div className="font-bold text-xs">Periode : {useTanggal ? `${startDate} s/d ${endDate}` : 'Semua Periode'}</div>
                    </div>
                    <div className="text-right text-[9px]">
                        <div>Tanggal Cetak : <b>{new Date().toLocaleDateString('id-ID')}</b></div>
                        <div>Tujuan Pengiriman : <b>{tujuanKota || 'Semua Kota Tujuan'}</b></div>
                        <div>Jenis Penjualan : <b>{labelJenisPenjualan}</b></div>
                    </div>
                </div>

                {/* Tabel Cetak Sesuai Tipe Laporan (1: Detail, 2/3: Rekap, 4: Nonaktif/Batal) */}
                {tipeLaporan === '2' || tipeLaporan === '3' ? (
                    <table className="w-full border-collapse border border-slate-400 text-[9px]">
                        <thead>
                            <tr className="bg-slate-700 text-white font-bold">
                                <th className="border border-slate-400 p-1">No</th>
                                <th className="border border-slate-400 p-1 text-left">Cabang / Agen</th>
                                <th className="border border-slate-400 p-1 text-right">Tunai (Kirim)</th>
                                <th className="border border-slate-400 p-1 text-right">Tunai (Penerus)</th>
                                <th className="border border-slate-400 p-1 text-right">Kredit (Kirim)</th>
                                <th className="border border-slate-400 p-1 text-right">Tagih (Kirim)</th>
                                <th className="border border-slate-400 p-1 text-right">Packing</th>
                                <th className="border border-slate-400 p-1 text-right">Total Omset</th>
                                <th className="border border-slate-400 p-1 text-right">Berat (Kg)</th>
                                <th className="border border-slate-400 p-1 text-right">Jml BTT</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dataList.map((row, idx) => (
                                <tr key={idx}>
                                    <td className="border border-slate-300 p-1 text-right">{idx + 1}</td>
                                    <td className="border border-slate-300 p-1 font-bold">{row.agen_nama}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Math.round(row.harga_tunai || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Math.round(row.penerus_tunai || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Math.round(row.harga_kredit || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Math.round(row.harga_tagih || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Math.round(row.packing || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono font-bold">{Math.round(row.total_omset || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Number(row.berat || 0).toFixed(2)}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{row.jumlah_btt || 0}</td>
                                </tr>
                            ))}
                            <tr className="bg-slate-300 font-black">
                                <td colSpan={2} className="border border-slate-400 p-1 text-center">TOTAL KESELURUHAN</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.subTunai).toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">-</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.subKredit).toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.subTagih).toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.totalPacking).toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.totalOmset).toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{summary.totalBerat.toFixed(2)}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{summary.totalColly.toLocaleString('id-ID')}</td>
                            </tr>
                        </tbody>
                    </table>
                ) : (
                    <table className="w-full border-collapse border border-slate-400 text-[9px]">
                        <thead>
                            <tr className="bg-slate-700 text-white font-bold">
                                <th className="border border-slate-400 p-1">No</th>
                                <th className="border border-slate-400 p-1" colSpan={2}>Customer</th>
                                <th className="border border-slate-400 p-1">Penerima</th>
                                <th className="border border-slate-400 p-1">No. BTT / Resi</th>
                                <th className="border border-slate-400 p-1">Pembayaran</th>
                                <th className="border border-slate-400 p-1">Tanggal</th>
                                <th className="border border-slate-400 p-1">Tujuan</th>
                                <th className="border border-slate-400 p-1">{tipeLaporan === '4' ? 'Dinonaktifkan Oleh' : 'Pembuat BTT'}</th>
                                <th className="border border-slate-400 p-1 text-right">Berat</th>
                                <th className="border border-slate-400 p-1 text-right">Volume</th>
                                <th className="border border-slate-400 p-1 text-right">Colly</th>
                                <th className="border border-slate-400 p-1 text-right">Biaya Kirim</th>
                                <th className="border border-slate-400 p-1 text-right">Tambahan</th>
                                <th className="border border-slate-400 p-1 text-right">Packing</th>
                                <th className="border border-slate-400 p-1 text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dataList.map((row, idx) => (
                                <tr key={idx}>
                                    <td className="border border-slate-300 p-1 text-right">{idx + 1}</td>
                                    <td className="border border-slate-300 p-1 font-mono">{row.bttt_asalcustid}</td>
                                    <td className="border border-slate-300 p-1 font-bold">{row.cust_name}</td>
                                    <td className="border border-slate-300 p-1">{row.bttt_tujuannama}</td>
                                    <td className="border border-slate-300 p-1 font-mono">{row.bttt_id}</td>
                                    <td className="border border-slate-300 p-1">{row.jnbayar}</td>
                                    <td className="border border-slate-300 p-1">{row.bttt_tanggal}</td>
                                    <td className="border border-slate-300 p-1">{row.bttt_tujuankota}</td>
                                    <td className="border border-slate-300 p-1">{tipeLaporan === '4' ? `${row.bttt_updateid} (${row.bttt_updatetime})` : row.bttt_updateid}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Number(row.berat || 0).toFixed(2)}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Number(row.volume || 0).toFixed(2)}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{row.colly}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Math.round(row.biaya_kirim || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Math.round(row.biaya_penerus || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono">{Math.round(row.packing || 0).toLocaleString('id-ID')}</td>
                                    <td className="border border-slate-300 p-1 text-right font-mono font-bold">{Math.round(row.total || 0).toLocaleString('id-ID')}</td>
                                </tr>
                            ))}

                            {/* Baris Subtotal & Total Keseluruhan Sesuai Laporan Lawas */}
                            <tr className="bg-slate-200 font-bold">
                                <td colSpan={9} className="border border-slate-400 p-1 text-center">SUBTOTAL TUNAI</td>
                                <td colSpan={3} className="border border-slate-400 p-1"></td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.subTunai).toLocaleString('id-ID')}</td>
                                <td colSpan={3} className="border border-slate-400 p-1"></td>
                            </tr>
                            <tr className="bg-slate-200 font-bold">
                                <td colSpan={9} className="border border-slate-400 p-1 text-center">SUBTOTAL KREDIT</td>
                                <td colSpan={3} className="border border-slate-400 p-1"></td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.subKredit).toLocaleString('id-ID')}</td>
                                <td colSpan={3} className="border border-slate-400 p-1"></td>
                            </tr>
                            <tr className="bg-slate-200 font-bold">
                                <td colSpan={9} className="border border-slate-400 p-1 text-center">SUBTOTAL TAGIH</td>
                                <td colSpan={3} className="border border-slate-400 p-1"></td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.subTagih).toLocaleString('id-ID')}</td>
                                <td colSpan={3} className="border border-slate-400 p-1"></td>
                            </tr>
                            <tr className="bg-slate-300 font-black">
                                <td colSpan={9} className="border border-slate-400 p-1 text-center">TOTAL KESELURUHAN</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{summary.totalBerat.toFixed(2)}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{summary.totalVolume.toFixed(2)}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{summary.totalColly.toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.totalHarga).toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.totalPenerus).toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.totalPacking).toLocaleString('id-ID')}</td>
                                <td className="border border-slate-400 p-1 text-right font-mono">{Math.round(summary.totalOmset).toLocaleString('id-ID')}</td>
                            </tr>
                        </tbody>
                    </table>
                )}

                {/* Tanda Tangan Pembuat Laporan & Mengetahui */}
                <div className="grid grid-cols-2 mt-8 text-center font-bold text-xs">
                    <div>
                        <div>PEMBUAT LAPORAN</div>
                        <div className="h-14"></div>
                        <div>( {currentUsername} )</div>
                    </div>
                    <div>
                        <div>MENGETAHUI</div>
                        <div className="h-14"></div>
                        <div>( _______________________ )</div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LaporanPenjualan;