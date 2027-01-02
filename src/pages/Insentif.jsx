import React, { useState, useEffect, useRef } from 'react';
import Swal from 'sweetalert2';
import { Eye, FileSpreadsheet } from 'lucide-react';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import { exportDataToExcel } from '../utils/exportTableHelper';

const InsentifSuperadmin = () => {
    const { isDarkMode } = useDarkMode();
    const rawRole = (localStorage.getItem('role_akses') || '').toString().trim().toUpperCase();
    const rawName = (localStorage.getItem('user_name') || '').toString().trim().toLowerCase();
    const rawUsername = (localStorage.getItem('username') || '').toString().trim().toLowerCase();
    const allowedUsers = ['kholid'];
    const isSuperAdmin =
        rawRole === 'S' ||
        rawRole === 'SUPERADMIN' ||
        rawName.startsWith('super') ||
        allowedUsers.includes(rawName) ||
        allowedUsers.includes(rawUsername);

    // State Autocomplete Filter PIC (Bar Atas)
    const [filterPicDisplay, setFilterPicDisplay] = useState('');
    const [filterPicSuggestions, setFilterPicSuggestions] = useState([]);
    const [showFilterPicDropdown, setShowFilterPicDropdown] = useState(false);
    const [searchingFilterPic, setSearchingFilterPic] = useState(false);
    const filterPicTimeout = useRef(null);

    const handleFilterPicSearch = (val) => {
        setFilterPicDisplay(val);
        const updatedFilter = { ...filter, picnama: val };
        setFilter(updatedFilter);

        if (filterPicTimeout.current) clearTimeout(filterPicTimeout.current);

        if (val.trim().length < 2) {
            setFilterPicSuggestions([]);
            setShowFilterPicDropdown(false);
            setSearchingFilterPic(false);
            return;
        }

        setSearchingFilterPic(true);
        setShowFilterPicDropdown(true);

        filterPicTimeout.current = setTimeout(async () => {
            try {
                const ptId = localStorage.getItem('selected_pt') || 'C';
                const res = await api.get(
                    `/marketing/insentif-pic/options?pt_id=${ptId}&q=${encodeURIComponent(val.trim())}`,
                    getAuthHeaders()
                );
                setFilterPicSuggestions(res.data?.data || []);
            } catch (err) {
                console.error('Gagal cari filter PIC:', err);
                setFilterPicSuggestions([]);
            } finally {
                setSearchingFilterPic(false);
            }
        }, 200);
    };

    const handleSelectFilterPic = (pic) => {
        setFilterPicDisplay(`${pic.nama} (${pic.nip})`);
        const updatedFilter = { ...filter, picnama: pic.nip };
        setFilter(updatedFilter);
        setShowFilterPicDropdown(false);
        fetchList(updatedFilter); // Langsung filter tabel otomatis saat dipilih
    };

    // State List & Filter
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [cabangs, setCabangs] = useState([]);
    const [persenParam, setPersenParam] = useState('');
    // 1. State List & Filter (tanpa chktgl)
    const [filter, setFilter] = useState({
        tgl1: '',
        tgl2: '',
        agenid: '',
        picnama: '',
        status: ''
    });

    // 2. Fetch List (otomatis kirim tgl1 / tgl2 jika diisi)
    const fetchList = async (customFilter = filter) => {
        setLoading(true);
        try {
            const ptId = localStorage.getItem('selected_pt') || 'C';
            const params = new URLSearchParams();
            params.append('pt_id', ptId);
            if (customFilter.tgl1) params.append('tgl1', customFilter.tgl1);
            if (customFilter.tgl2) params.append('tgl2', customFilter.tgl2);
            if (customFilter.agenid) params.append('agenid', customFilter.agenid);
            if (customFilter.picnama) params.append('picnama', customFilter.picnama);
            if (customFilter.status) params.append('status', customFilter.status);

            const res = await api.get(`/marketing/insentif-pic?${params.toString()}`, getAuthHeaders());
            setData(res.data?.data || []);
        } catch (err) {
            console.error('Gagal tarik data insentif:', err);
        } finally {
            setLoading(false);
        }
    };

    // 3. Pembulatan Rupiah bersih
    const formatRp = (val) => `Rp ${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;

    const handleExportListExcel = () => {
        const columnsExcel = [
            { header: 'No', key: 'no', align: 'center' },
            { header: 'No. Dokumen', key: 'ipich_no', align: 'left' },
            { header: 'Tgl Generate', key: 'ipich_tanggal', align: 'center' },
            { header: 'NIP PIC', key: 'ipich_picnama', align: 'left' },
            { header: 'Nama PIC / Marketing', key: 'pic_kry_nama', align: 'left' },
            {
                header: 'Periode Pelunasan',
                accessor: (row) => `${row.ipich_periodeawal || ''} s/d ${row.ipich_periodeakhir || ''}`,
                align: 'center'
            },
            { header: 'Cabang', key: 'ipich_agenid', align: 'center' },
            {
                header: 'Insentif Kotor',
                accessor: (row) => Math.round(Number(row.ipich_totalinsentifkotor || 0)),
                align: 'right'
            },
            {
                header: 'Potongan Klaim',
                accessor: (row) => Math.round(Number(row.ipich_totalpenguranganklaim || 0)),
                align: 'right'
            },
            {
                header: 'Insentif Bersih',
                accessor: (row) => Math.round(Number(row.ipich_totalinsentifbersih || 0)),
                align: 'right'
            },
            { header: 'Status', key: 'ipich_status', align: 'center' }
        ];

        const tglSuffix = new Date().toISOString().split('T')[0];
        exportDataToExcel({
            filename: `LIST_INSENTIF_PIC_${tglSuffix}.xls`,
            sheetName: 'List Insentif PIC',
            title: 'DAFTAR DOKUMEN INSENTIF PIC / MARKETING',
            columns: columnsExcel,
            data
        });
    };

    const handleExportDetailExcel = () => {
        if (!detailData || !detailData.header) return;

        const header = detailData.header;
        const picInfo = `${header.ipich_picnama} - ${header.pic_kry_nama || '-'} | Periode: ${header.ipich_periodeawal} s/d ${header.ipich_periodeakhir} | Status: ${header.ipich_status}`;

        if (detailTab === 'rekap') {
            const rekapColumns = [
                { header: 'No', key: 'no', align: 'center' },
                { header: 'Customer', key: 'cust_name', align: 'left' },
                { header: 'Jml BTT', key: 'jml_btt', align: 'right' },
                {
                    header: 'Biaya Kirim',
                    accessor: (r) => Math.round(Number(r.total_biaya_kirim || 0)),
                    align: 'right'
                },
                {
                    header: 'Insentif Kotor',
                    accessor: (r) => Math.round(Number(r.total_insentif_kotor || 0)),
                    align: 'right'
                },
                { header: 'Jml Klaim', key: 'jml_klaim', align: 'right' },
                {
                    header: 'Potongan Klaim',
                    accessor: (r) => Math.round(Number(r.total_nilai_potong || 0)),
                    align: 'right'
                },
                {
                    header: 'Pengurang Insentif',
                    accessor: (r) => Math.round(Number(r.total_pengurang_insentif || 0)),
                    align: 'right'
                },
                {
                    header: 'Insentif Bersih',
                    accessor: (r) => Math.round(Number(r.insentif_bersih || 0)),
                    align: 'right'
                },
                { header: 'BTT Lewat Dok', key: 'jml_btt_lewat', align: 'right' }
            ];

            exportDataToExcel({
                filename: `REKAP_INSENTIF_${header.ipich_no}.xls`,
                sheetName: 'Rekap Per Customer',
                title: `REKAPITULASI INSENTIF PER CUSTOMER - ${header.ipich_no}`,
                customerName: picInfo,
                columns: rekapColumns,
                data: detailData.rekaps || []
            });
            return;
        }

        const detailColumns = [
            { header: 'No', key: 'no', align: 'center' },
            { header: 'No. BTT', key: 'ipicd_bttid', align: 'left' },
            { header: 'Invoice', accessor: (d) => d.ipicd_artihid || '-', align: 'left' },
            { header: 'Customer', key: 'ipicd_custname', align: 'left' },
            { header: 'Tujuan', accessor: (d) => d.kota_tujuan || '-', align: 'left' },
            { header: 'Nama Penerima', accessor: (d) => d.nama_penerima || '-', align: 'left' },
            {
                header: 'Layanan',
                accessor: (d) => `${d.layanan || ''} ${d.jenis_kiriman ? `(${d.jenis_kiriman})` : ''}`.trim() || '-',
                align: 'left'
            },
            { header: 'Tgl Lunas', accessor: (d) => d.ipicd_tgllunas || '-', align: 'center' },
            {
                header: 'Biaya Kirim',
                accessor: (d) => Math.round(Number(d.ipicd_biayakirim || 0)),
                align: 'right'
            },
            {
                header: 'Biaya Penerus',
                accessor: (d) => Math.round(Number(d.biaya_penerus || 0)),
                align: 'right'
            },
            {
                header: 'Biaya Packing',
                accessor: (d) => Math.round(Number(d.biaya_packing || 0)),
                align: 'right'
            },
            {
                header: 'Total Tagihan',
                accessor: (d) => Math.round(Number(d.total_tagihan || 0)),
                align: 'right'
            },
            {
                header: '% Insentif',
                accessor: (d) => `${Number(d.ipicd_perseninsentif || 0).toFixed(2)}%`,
                align: 'right'
            },
            {
                header: 'Nilai Insentif',
                accessor: (d) => Math.round(Number(d.ipicd_nilaiinsentif || 0)),
                align: 'right'
            },
            { header: 'Wajib Kembali', accessor: (d) => d.ipicd_tglwajibkembali || '-', align: 'center' },
            { header: 'Tgl Kembali', accessor: (d) => d.ipicd_tglkembali || '-', align: 'center' },
            { header: 'Keterangan', accessor: (d) => d.ipicd_keterangan || 'OK', align: 'left' },
            { header: 'Saran Perbaikan', accessor: (d) => d.saran_perbaikan || '-', align: 'left' }
        ];

        exportDataToExcel({
            filename: `DETAIL_BTT_INSENTIF_${header.ipich_no}.xls`,
            sheetName: 'Detail BTT',
            title: `DETAIL BTT INSENTIF PIC - ${header.ipich_no}`,
            customerName: picInfo,
            columns: detailColumns,
            data: detailData.details || []
        });
    };

    const handlePrintDokumen = () => {
        if (!detailData || !detailData.header) return;

        const header = detailData.header;
        const details = detailData.details || [];
        const klaims = detailData.klaims || [];
        const rekaps = detailData.rekaps || [];

        const ptId = localStorage.getItem('selected_pt') || 'C';
        const ptName =
            ptId === 'A'
                ? 'PT. DAKOTA BUANA SARANA'
                : ptId === 'B'
                    ? 'PT. DAKOTA LINTAS BUANA'
                    : 'PT. DAKOTA LOGISTIK INDONESIA';

        const formatNumberPrint = (v) => Math.round(Number(v || 0)).toLocaleString('id-ID');
        const escapeHtml = (str) =>
            String(str ?? '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');

        // Hitung Total Summary Atas (BTT)
        const totalBiayaKirim = details.reduce((acc, d) => acc + Number(d.ipicd_biayakirim || 0), 0);
        const totalBiayaPenerus = details.reduce((acc, d) => acc + Number(d.biaya_penerus || 0), 0);
        const totalBiayaPacking = details.reduce((acc, d) => acc + Number(d.biaya_packing || 0), 0);
        const totalTagihan = details.reduce((acc, d) => acc + Number(d.total_tagihan || 0), 0);
        const totalInsentifDetail = details.reduce((acc, d) => acc + Number(d.ipicd_nilaiinsentif || 0), 0);

        // Hitung Total Summary Bawah (Klaim)
        const totalNilaiPotong = klaims.reduce((acc, k) => acc + Number(k.ipicdk_nilaipotong || 0), 0);
        const totalPengurangKlaim = klaims.reduce((acc, k) => acc + Number(k.pengurangan_insentif || 0), 0);

        // Hitung Total Rekap Per Customer
        const rekapTotal = rekaps.reduce(
            (acc, r) => ({
                jml_btt: acc.jml_btt + Number(r.jml_btt || 0),
                biaya_kirim: acc.biaya_kirim + Number(r.total_biaya_kirim || 0),
                insentif_kotor: acc.insentif_kotor + Number(r.total_insentif_kotor || 0),
                jml_klaim: acc.jml_klaim + Number(r.jml_klaim || 0),
                nilai_potong: acc.nilai_potong + Number(r.total_nilai_potong || 0),
                pengurang_insentif: acc.pengurang_insentif + Number(r.total_pengurang_insentif || 0),
                insentif_bersih: acc.insentif_bersih + Number(r.insentif_bersih || 0),
                jml_btt_lewat: acc.jml_btt_lewat + Number(r.jml_btt_lewat || 0),
            }),
            {
                jml_btt: 0,
                biaya_kirim: 0,
                insentif_kotor: 0,
                jml_klaim: 0,
                nilai_potong: 0,
                pengurang_insentif: 0,
                insentif_bersih: 0,
                jml_btt_lewat: 0,
            }
        );

        const detailRowsHtml = details
            .map(
                (d, idx) => `
                <tr class="${d.ipicd_keterangan ? 'row-hangus' : ''}">
                    <td class="center">${idx + 1}</td>
                    <td class="mono bold">${escapeHtml(d.ipicd_bttid)}</td>
                    <td class="mono">${escapeHtml(d.ipicd_artihid || '-')}</td>
                    <td>${escapeHtml(d.ipicd_custname)}</td>
                    <td>${escapeHtml(d.kota_tujuan || '-')}</td>
                    <td>${escapeHtml(d.nama_penerima || '-')}</td>
                    <td>${escapeHtml(d.layanan || '-')}</td>
                    <td class="center">${escapeHtml(d.ipicd_tgllunas || '-')}</td>
                    <td class="right">${formatNumberPrint(d.ipicd_biayakirim)}</td>
                    <td class="right">${formatNumberPrint(d.biaya_penerus)}</td>
                    <td class="right">${formatNumberPrint(d.biaya_packing)}</td>
                    <td class="right">${formatNumberPrint(d.total_tagihan)}</td>
                    <td class="right">${Number(d.ipicd_perseninsentif || 0).toFixed(2)}%</td>
                    <td class="right bold">${formatNumberPrint(d.ipicd_nilaiinsentif)}</td>
                    <td class="center">${escapeHtml(d.ipicd_tglwajibkembali || '-')}</td>
                    <td class="center">${escapeHtml(d.ipicd_tglkembali || '-')}</td>
                    <td class="small">${escapeHtml(d.ipicd_keterangan || 'OK')}</td>
                </tr>`
            )
            .join('');

        const klaimRowsHtml =
            klaims.length === 0
                ? `<tr><td colspan="7" class="center muted">Tidak ada klaim pengurang pada dokumen ini.</td></tr>`
                : klaims
                    .map(
                        (k, idx) => `
                        <tr>
                            <td class="center">${idx + 1}</td>
                            <td class="mono bold">${escapeHtml(k.ipicdk_klmhno)}</td>
                            <td class="mono">${escapeHtml(k.ipicdk_bttid)}</td>
                            <td>${escapeHtml(k.ipicdk_custname)}</td>
                            <td>${escapeHtml(k.ipicdk_keterangan)}</td>
                            <td class="right">${formatNumberPrint(k.ipicdk_nilaipotong)}</td>
                            <td class="right bold text-danger">${formatNumberPrint(k.pengurangan_insentif)}</td>
                        </tr>`
                    )
                    .join('');

        const rekapRowsHtml = rekaps
            .map(
                (r, idx) => `
                <tr>
                    <td class="center">${idx + 1}</td>
                    <td class="bold">${escapeHtml(r.cust_name)}</td>
                    <td class="right">${r.jml_btt}</td>
                    <td class="right">${formatNumberPrint(r.total_biaya_kirim)}</td>
                    <td class="right">${formatNumberPrint(r.total_insentif_kotor)}</td>
                    <td class="right">${r.jml_klaim}</td>
                    <td class="right">${formatNumberPrint(r.total_nilai_potong)}</td>
                    <td class="right text-danger">${formatNumberPrint(r.total_pengurang_insentif)}</td>
                    <td class="right bold">${formatNumberPrint(r.insentif_bersih)}</td>
                    <td class="right">${r.jml_btt_lewat}</td>
                </tr>`
            )
            .join('');

        const htmlContent = `
        <!DOCTYPE html>
        <html lang="id">
        <head>
            <meta charset="UTF-8" />
            <title>Cetak Insentif PIC - ${escapeHtml(header.ipich_no)}</title>
            <style>
                @page {
                    size: A4 landscape;
                    margin: 8mm 10mm;
                }
                * {
                    box-sizing: border-box;
                    font-family: 'Segoe UI', Arial, sans-serif;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }
                body {
                    margin: 0;
                    padding: 0;
                    color: #1e293b;
                    font-size: 9px;
                    line-height: 1.3;
                }
                .header-kop {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    border-bottom: 2px solid #1e293b;
                    padding-bottom: 8px;
                    margin-bottom: 10px;
                }
                .pt-name {
                    font-size: 14px;
                    font-weight: 800;
                    letter-spacing: 0.4px;
                    color: #0f172a;
                }
                .doc-title {
                    font-size: 11px;
                    font-weight: 700;
                    color: #334155;
                    margin-top: 2px;
                }
                .doc-badge {
                    text-align: right;
                }
                .doc-no {
                    font-size: 14px;
                    font-weight: 800;
                    font-family: Consolas, monospace;
                    color: #1d4ed8;
                }
                .status-pill {
                    display: inline-block;
                    margin-top: 3px;
                    padding: 2px 8px;
                    border-radius: 999px;
                    font-size: 9px;
                    font-weight: 700;
                    border: 1px solid #94a3b8;
                    background: #f1f5f9;
                }
                .meta-grid {
                    display: grid;
                    grid-template-columns: 1.3fr 1fr;
                    gap: 12px;
                    margin-bottom: 10px;
                }
                .box {
                    border: 1px solid #cbd5e1;
                    border-radius: 6px;
                    padding: 8px 10px;
                    background: #f8fafc;
                }
                .meta-table td {
                    padding: 2px 6px 2px 0;
                    font-size: 9.5px;
                }
                .meta-label {
                    color: #64748b;
                    width: 125px;
                }
                .summary-table {
                    width: 100%;
                    border-collapse: collapse;
                }
                .summary-table td {
                    padding: 2px 4px;
                    font-size: 9.5px;
                }
                .summary-total td {
                    border-top: 1.5px solid #334155;
                    padding-top: 4px;
                    font-size: 10.5px;
                    font-weight: 800;
                }
                .section-title {
                    font-size: 9.5px;
                    font-weight: 800;
                    text-transform: uppercase;
                    letter-spacing: 0.4px;
                    background: #e2e8f0;
                    color: #0f172a;
                    padding: 4px 8px;
                    border: 1px solid #cbd5e1;
                    border-bottom: none;
                    margin-top: 10px;
                }
                table.data-table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-bottom: 10px;
                }
                table.data-table th,
                table.data-table td {
                    border: 1px solid #cbd5e1;
                    padding: 3px 4px;
                    font-size: 7.5px;
                    vertical-align: top;
                }
                table.data-table th {
                    background: #f1f5f9;
                    font-weight: 700;
                    color: #334155;
                    text-transform: uppercase;
                }
                table.data-table tfoot td {
                    background: #e2e8f0;
                    font-weight: 800;
                    font-size: 8px;
                    border-top: 1.5px solid #334155;
                }
                table.data-table tr {
                    page-break-inside: avoid;
                }
                tr.row-hangus {
                    background: #fff1f2;
                }
                .left { text-align: left; }
                .right { text-align: right; }
                .center { text-align: center; }
                .bold { font-weight: 700; }
                .mono { font-family: Consolas, monospace; }
                .small { font-size: 7px; }
                .muted { color: #64748b; padding: 8px !important; }
                .text-danger { color: #be123c; }
                .sign-grid {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 24px;
                    margin-top: 20px;
                    page-break-inside: avoid;
                }
                .sign-box {
                    text-align: center;
                    font-size: 9.5px;
                }
                .sign-space {
                    height: 50px;
                }
                .sign-line {
                    border-top: 1px solid #334155;
                    width: 75%;
                    margin: 0 auto 3px auto;
                }
            </style>
        </head>
        <body>
            <div class="header-kop">
                <div>
                    <div class="pt-name">${ptName}</div>
                    <div class="doc-title">LAPORAN PERHITUNGAN INSENTIF PIC / MARKETING</div>
                </div>
                <div class="doc-badge">
                    <div class="doc-no">${escapeHtml(header.ipich_no)}</div>
                    <div class="status-pill">STATUS: ${escapeHtml(header.ipich_status)}</div>
                </div>
            </div>

            <div class="meta-grid">
                <div class="box">
                    <table class="meta-table">
                        <tr>
                            <td class="meta-label">PIC / Marketing</td>
                            <td class="bold">: ${escapeHtml(header.ipich_picnama)} - ${escapeHtml(header.pic_kry_nama || '-')}</td>
                        </tr>
                        <tr>
                            <td class="meta-label">Periode Pelunasan</td>
                            <td class="bold">: ${escapeHtml(header.ipich_periodeawal)} s/d ${escapeHtml(header.ipich_periodeakhir)}</td>
                        </tr>
                        <tr>
                            <td class="meta-label">Cabang Pemroses</td>
                            <td>: ${escapeHtml(header.ipich_agenid)}</td>
                        </tr>
                        <tr>
                            <td class="meta-label">Tanggal Generate</td>
                            <td>: ${escapeHtml(header.ipich_tanggal)}</td>
                        </tr>
                    </table>
                </div>
                <div class="box">
                    <table class="summary-table">
                        <tr>
                            <td>Total Biaya Kirim BTT</td>
                            <td class="right bold">Rp ${formatNumberPrint(header.ipich_totalbiayakirim)}</td>
                        </tr>
                        <tr>
                            <td>Insentif Kotor (${header.ipich_perseninsentif}%)</td>
                            <td class="right bold">Rp ${formatNumberPrint(header.ipich_totalinsentifkotor)}</td>
                        </tr>
                        <tr>
                            <td>Pengurang Insentif (Klaim)</td>
                            <td class="right bold text-danger">Rp ${formatNumberPrint(header.ipich_totalpenguranganinsentif)}</td>
                        </tr>
                        <tr class="summary-total">
                            <td>TOTAL INSENTIF BERSIH</td>
                            <td class="right">Rp ${formatNumberPrint(header.ipich_totalinsentifbersih)}</td>
                        </tr>
                    </table>
                </div>
            </div>

            ${detailTab === 'rekap'
                ? `
                    <div class="section-title">Rekapitulasi Insentif Per Customer</div>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:24px;">No</th>
                                <th>Customer</th>
                                <th class="right">Jml BTT</th>
                                <th class="right">Biaya Kirim</th>
                                <th class="right">Insentif Kotor</th>
                                <th class="right">Jml Klaim</th>
                                <th class="right">Potongan Klaim</th>
                                <th class="right">Pengurang Insentif</th>
                                <th class="right">Insentif Bersih</th>
                                <th class="right">BTT Lewat</th>
                            </tr>
                        </thead>
                        <tbody>${rekapRowsHtml}</tbody>
                        <tfoot>
                            <tr>
                                <td colspan="2" class="right">TOTAL</td>
                                <td class="right">${rekapTotal.jml_btt}</td>
                                <td class="right">${formatNumberPrint(rekapTotal.biaya_kirim)}</td>
                                <td class="right">${formatNumberPrint(rekapTotal.insentif_kotor)}</td>
                                <td class="right">${rekapTotal.jml_klaim}</td>
                                <td class="right">${formatNumberPrint(rekapTotal.nilai_potong)}</td>
                                <td class="right text-danger">${formatNumberPrint(rekapTotal.pengurang_insentif)}</td>
                                <td class="right">${formatNumberPrint(rekapTotal.insentif_bersih)}</td>
                                <td class="right">${rekapTotal.jml_btt_lewat}</td>
                            </tr>
                        </tfoot>
                    </table>
                    `
                : `
                    <div class="section-title">Summary Atas &mdash; Daftar BTT Dasar Hitung Insentif (${details.length} BTT)</div>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:22px;">No</th>
                                <th>No. BTT</th>
                                <th>Invoice</th>
                                <th>Customer</th>
                                <th>Tujuan</th>
                                <th>Nama Penerima</th>
                                <th>Layanan</th>
                                <th class="center">Tgl Lunas</th>
                                <th class="right">Biaya Kirim</th>
                                <th class="right">Biaya Penerus</th>
                                <th class="right">Biaya Packing</th>
                                <th class="right">Total Tagihan</th>
                                <th class="right">% Insentif</th>
                                <th class="right">Insentif</th>
                                <th class="center">Wajib Kembali</th>
                                <th class="center">Tgl Kembali</th>
                                <th>Keterangan</th>
                            </tr>
                        </thead>
                        <tbody>${detailRowsHtml}</tbody>
                        <tfoot>
                            <tr>
                                <td colspan="8" class="right">TOTAL</td>
                                <td class="right">${formatNumberPrint(totalBiayaKirim)}</td>
                                <td class="right">${formatNumberPrint(totalBiayaPenerus)}</td>
                                <td class="right">${formatNumberPrint(totalBiayaPacking)}</td>
                                <td class="right">${formatNumberPrint(totalTagihan)}</td>
                                <td></td>
                                <td class="right">${formatNumberPrint(totalInsentifDetail)}</td>
                                <td colspan="3"></td>
                            </tr>
                        </tfoot>
                    </table>

                    <div class="section-title">Summary Bawah &mdash; Klaim Pengurang (${klaims.length} Klaim)</div>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:22px;">No</th>
                                <th>No. Klaim</th>
                                <th>No. BTT</th>
                                <th>Customer</th>
                                <th>Keterangan</th>
                                <th class="right">Nilai Potong</th>
                                <th class="right">Pengurang Insentif</th>
                            </tr>
                        </thead>
                        <tbody>${klaimRowsHtml}</tbody>
                        ${klaims.length > 0
                    ? `<tfoot>
                                <tr>
                                    <td colspan="5" class="right">TOTAL</td>
                                    <td class="right">${formatNumberPrint(totalNilaiPotong)}</td>
                                    <td class="right text-danger">${formatNumberPrint(totalPengurangKlaim)}</td>
                                </tr>
                            </tfoot>`
                    : ''
                }
                    </table>
                    `
            }

            <div class="sign-grid">
                <div class="sign-box">
                    <div>Dibuat Oleh (Admin),</div>
                    <div class="sign-space"></div>
                    <div class="sign-line"></div>
                    <div class="small muted">Admin / Superadmin</div>
                </div>
                <div class="sign-box">
                    <div>Diterima / Diketahui PIC,</div>
                    <div class="sign-space"></div>
                    <div class="sign-line"></div>
                    <div class="bold small">${escapeHtml(header.pic_kry_nama || header.ipich_picnama)}</div>
                </div>
                <div class="sign-box">
                    <div>Disetujui Oleh,</div>
                    <div class="sign-space"></div>
                    <div class="sign-line"></div>
                    <div class="small muted">Manager Marketing / Keuangan</div>
                </div>
            </div>
        </body>
        </html>
        `;

        // Hapus iframe print lama jika masih ada
        const oldFrame = document.getElementById('print-insentif-frame');
        if (oldFrame) oldFrame.remove();

        const iframe = document.createElement('iframe');
        iframe.id = 'print-insentif-frame';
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

    // State Modal Generate
    const [showGenerate, setShowGenerate] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [genForm, setGenForm] = useState({
        picnama: '',
        picDisplay: '',
        agenid: '',
        periodeawal: '',
        periodeakhir: ''
    });
    const [picSuggestions, setPicSuggestions] = useState([]);
    const [showPicDropdown, setShowPicDropdown] = useState(false);
    const picTimeout = useRef(null);

    // State Detail Modal
    const [detailData, setDetailData] = useState(null);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [detailTab, setDetailTab] = useState('detail'); // 'detail' | 'rekap'
    const [processingAction, setProcessingAction] = useState(false);

    const getAuthHeaders = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });

    const fetchOptions = async () => {
        try {
            const ptId = localStorage.getItem('selected_pt') || 'C';
            const res = await api.get(`/marketing/insentif-pic/options?pt_id=${ptId}`, getAuthHeaders());
            if (res.data?.status === 'success') {
                setCabangs(res.data.cabangs || []);
                setPersenParam(res.data.persen_param || '');
                if (res.data.cabangs?.length > 0 && !genForm.agenid) {
                    setGenForm((prev) => ({ ...prev, agenid: res.data.cabangs[0].agen_id }));
                }
            }
        } catch (err) {
            console.error('Gagal tarik options:', err);
        }
    };

    useEffect(() => {
        fetchOptions();
        fetchList();
    }, []);

    const handleSelectPic = (pic) => {
        setGenForm({
            ...genForm,
            picnama: pic.nip,
            picDisplay: `${pic.nip} - ${pic.nama}`
        });
        setShowPicDropdown(false);
    };

    const swalTheme = {
        background: isDarkMode ? '#1e293b' : '#ffffff',
        color: isDarkMode ? '#f1f5f9' : '#1e293b',
        confirmButtonColor: '#4f46e5',
    };

    const showAlert = (icon, title, text) => {
        return Swal.fire({
            ...swalTheme,
            icon,
            title,
            text,
            confirmButtonText: 'Tutup',
            customClass: {
                popup: 'rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700',
                confirmButton: 'px-5 py-2.5 rounded-xl font-semibold text-xs',
            },
        });
    };

    const handleSubmitGenerate = async (e) => {
        e.preventDefault();
        if (!isSuperAdmin) return;
        if (!genForm.picnama) {
            showAlert('warning', 'PIC Belum Dipilih', 'Silakan pilih PIC / Marketing dari daftar dropdown yang muncul.');
            return;
        }
        setGenerating(true);
        try {
            const ptId = localStorage.getItem('selected_pt') || 'C';
            const res = await api.post(
                `/marketing/insentif-pic/generate?pt_id=${ptId}`,
                {
                    picnama: genForm.picnama,
                    agenid: genForm.agenid,
                    periodeawal: genForm.periodeawal,
                    periodeakhir: genForm.periodeakhir
                },
                {
                    ...getAuthHeaders(),
                    timeout: 300000 // 5 menit
                }
            );

            setShowGenerate(false);
            setGenForm({ ...genForm, picnama: '', picDisplay: '', periodeawal: '', periodeakhir: '' });
            fetchList();

            await showAlert('success', 'Generate Berhasil!', res.data?.message || 'Dokumen insentif berhasil digenerate.');

            if (res.data?.ipich_no) {
                handleOpenDetail(res.data.ipich_no);
            }
        } catch (err) {
            const isTimeout = err.code === 'ECONNABORTED' || err.message?.toLowerCase().includes('timeout');
            showAlert(
                isTimeout ? 'warning' : 'error',
                isTimeout ? 'Proses Masih Berjalan' : 'Gagal Generate Insentif',
                isTimeout
                    ? 'Waktu tunggu habis karena data cukup besar. Server kemungkinan tetap menyelesaikan generate — silakan refresh halaman daftar beberapa saat lagi.'
                    : (err.response?.data?.message || 'Terjadi kesalahan saat melakukan generate insentif.')
            );
        } finally {
            setGenerating(false);
        }
    };

    const handleOpenDetail = async (noDok) => {
        setLoadingDetail(true);
        setDetailTab('detail');
        try {
            const ptId = localStorage.getItem('selected_pt') || 'C';
            const res = await api.get(
                `/marketing/insentif-pic/detail/${encodeURIComponent(noDok)}?pt_id=${ptId}`,
                getAuthHeaders()
            );
            setDetailData(res.data);
        } catch (err) {
            showAlert('error', 'Gagal Memuat Detail', err.response?.data?.message || 'Gagal membuka detail dokumen.');
        } finally {
            setLoadingDetail(false);
        }
    };

    const handleFinalisasi = async (noDok) => {
        if (!isSuperAdmin) return;
        const confirm = await Swal.fire({
            ...swalTheme,
            icon: 'question',
            title: 'Finalisasi Dokumen?',
            text: `Dokumen ${noDok} akan dikunci menjadi FINAL dan tidak dapat diubah atau dihapus lagi.`,
            showCancelButton: true,
            confirmButtonColor: '#059669',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Finalisasi',
            cancelButtonText: 'Batal',
            customClass: {
                popup: 'rounded-2xl shadow-2xl',
                confirmButton: 'px-4 py-2 rounded-xl font-semibold text-xs',
                cancelButton: 'px-4 py-2 rounded-xl font-semibold text-xs',
            },
        });

        if (!confirm.isConfirmed) return;

        setProcessingAction(true);
        try {
            const ptId = localStorage.getItem('selected_pt') || 'C';
            const res = await api.post(
                `/marketing/insentif-pic/finalisasi/${encodeURIComponent(noDok)}?pt_id=${ptId}`,
                {},
                getAuthHeaders()
            );
            await showAlert('success', 'Berhasil Difinalisasi', res.data?.message);
            handleOpenDetail(noDok);
            fetchList();
        } catch (err) {
            showAlert('error', 'Gagal Finalisasi', err.response?.data?.message || 'Gagal finalisasi dokumen.');
        } finally {
            setProcessingAction(false);
        }
    };

    const handleDeleteDraft = async (noDok) => {
        if (!isSuperAdmin) return;
        const confirm = await Swal.fire({
            ...swalTheme,
            icon: 'warning',
            title: 'Hapus Dokumen Draft?',
            text: `Dokumen ${noDok} akan dihapus. BTT & Klaim yang terpakai akan dilepas agar bisa digenerate ulang.`,
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus Draft',
            cancelButtonText: 'Batal',
            customClass: {
                popup: 'rounded-2xl shadow-2xl',
                confirmButton: 'px-4 py-2 rounded-xl font-semibold text-xs',
                cancelButton: 'px-4 py-2 rounded-xl font-semibold text-xs',
            },
        });

        if (!confirm.isConfirmed) return;

        setProcessingAction(true);
        try {
            const ptId = localStorage.getItem('selected_pt') || 'C';
            const res = await api.delete(
                `/marketing/insentif-pic/${encodeURIComponent(noDok)}?pt_id=${ptId}`,
                getAuthHeaders()
            );
            await showAlert('success', 'Draft Dihapus', res.data?.message);
            setDetailData(null);
            fetchList();
        } catch (err) {
            showAlert('error', 'Gagal Menghapus', err.response?.data?.message || 'Gagal menghapus dokumen.');
        } finally {
            setProcessingAction(false);
        }
    };

    const [searchingPic, setSearchingPic] = useState(false);

    // Autocomplete PIC saat ketik minimal 2 karakter (misal "wi")
    const handlePicSearch = (val) => {
        setGenForm({ ...genForm, picDisplay: val, picnama: '' });
        if (picTimeout.current) clearTimeout(picTimeout.current);

        if (val.trim().length < 2) {
            setPicSuggestions([]);
            setShowPicDropdown(false);
            setSearchingPic(false);
            return;
        }

        setSearchingPic(true);
        setShowPicDropdown(true);

        picTimeout.current = setTimeout(async () => {
            try {
                const ptId = localStorage.getItem('selected_pt') || 'C';
                const res = await api.get(
                    `/marketing/insentif-pic/options?pt_id=${ptId}&q=${encodeURIComponent(val.trim())}`,
                    getAuthHeaders()
                );
                setPicSuggestions(res.data?.data || []);
            } catch (err) {
                console.error('Gagal cari PIC:', err);
                setPicSuggestions([]);
            } finally {
                setSearchingPic(false);
            }
        }, 200);
    };

    const columns = [
        {
            header: 'No. Dokumen',
            accessor: 'ipich_no',
            render: (item) => <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{item.ipich_no}</span>
        },
        { header: 'Tgl Generate', accessor: 'ipich_tanggal' },
        {
            header: 'PIC / Marketing',
            accessor: 'pic_kry_nama',
            render: (item) => (
                <div>
                    <div className="font-semibold">{item.pic_kry_nama || '-'}</div>
                    <div className="text-xs text-gray-500 font-mono">{item.ipich_picnama}</div>
                </div>
            )
        },
        {
            header: 'Periode Pelunasan',
            accessor: 'ipich_periodeawal',
            render: (item) => <span className="text-xs">{item.ipich_periodeawal} s/d {item.ipich_periodeakhir}</span>
        },
        { header: 'Cabang', accessor: 'ipich_agenid' },
        {
            header: 'Insentif Kotor',
            accessor: 'ipich_totalinsentifkotor',
            render: (item) => <div className="text-right font-medium">{formatRp(item.ipich_totalinsentifkotor)}</div>
        },
        {
            header: 'Potongan Klaim',
            accessor: 'ipich_totalpenguranganklaim',
            render: (item) => <div className="text-right text-rose-600">{formatRp(item.ipich_totalpenguranganklaim)}</div>
        },
        {
            header: 'Insentif Bersih',
            accessor: 'ipich_totalinsentifbersih',
            render: (item) => <div className="text-right font-bold text-emerald-600">{formatRp(item.ipich_totalinsentifbersih)}</div>
        },
        {
            header: 'Status',
            accessor: 'ipich_status',
            render: (item) => (
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${item.ipich_status === 'FINAL'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-700'
                    }`}>
                    {item.ipich_status}
                </span>
            )
        },
        {
            header: 'Action',
            accessor: 'aksi',
            render: (item) => (
                <div className="flex items-center justify-center">
                    <button
                        type="button"
                        onClick={() => handleOpenDetail(item.ipich_no)}
                        title={`Lihat Detail ${item.ipich_no}`}
                        className={`p-2 rounded-xl border transition-all duration-150 inline-flex items-center justify-center shadow-sm ${isDarkMode
                            ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300 hover:bg-indigo-600 hover:text-white'
                            : 'bg-indigo-50 border-indigo-200/80 text-indigo-600 hover:bg-indigo-600 hover:text-white hover:border-indigo-600'
                            }`}
                    >
                        <Eye size={16} strokeWidth={2.2} />
                    </button>
                </div>
            )
        }
    ];

    return (
        <div className={`p-4 space-y-4 ${isDarkMode ? 'text-gray-100' : 'text-gray-800'}`}>
            {/* Filter Bar Card */}
            {/* Filter Bar Card */}
            <div className={`p-4 rounded-xl border shadow-sm ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                    <div className="md:col-span-2">
                        <label className="block text-xs font-semibold mb-1">
                            Periode
                        </label>
                        <div className="flex items-center gap-2">
                            <input
                                type="date"
                                value={filter.tgl1}
                                onChange={(e) => setFilter({ ...filter, tgl1: e.target.value })}
                                className={`w-full px-3 py-1.5 rounded-lg border text-sm ${isDarkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'}`}
                            />
                            <span className="text-xs">s/d</span>
                            <input
                                type="date"
                                value={filter.tgl2}
                                onChange={(e) => setFilter({ ...filter, tgl2: e.target.value })}
                                className={`w-full px-3 py-1.5 rounded-lg border text-sm ${isDarkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'}`}
                            />
                        </div>
                    </div>

                    {/* Filter Cabang (Hanya Nama Cabang) */}
                    <div>
                        <label className="block text-xs font-semibold mb-1">Cabang</label>
                        <select
                            value={filter.agenid}
                            onChange={(e) => setFilter({ ...filter, agenid: e.target.value })}
                            className={`w-full px-3 py-1.5 rounded-lg border text-sm ${isDarkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'}`}
                        >
                            <option value="">-- Semua Cabang --</option>
                            {cabangs.map((c) => (
                                <option key={c.agen_id} value={c.agen_id}>
                                    {c.agen_nama}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="relative">
                        <label className="block text-xs font-semibold mb-1">PIC / Marketing</label>
                        <input
                            type="text"
                            autoComplete="off"
                            placeholder="Ketik nama / NIP PIC..."
                            value={filterPicDisplay}
                            onChange={(e) => handleFilterPicSearch(e.target.value)}
                            onFocus={() => {
                                if (filterPicDisplay.trim().length >= 2) setShowFilterPicDropdown(true);
                            }}
                            onBlur={() => setTimeout(() => setShowFilterPicDropdown(false), 180)}
                            className={`w-full px-3 py-1.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 ${isDarkMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-slate-800'
                                }`}
                        />

                        {showFilterPicDropdown && (
                            <div
                                className={`absolute left-0 right-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border shadow-xl ${isDarkMode
                                    ? 'bg-slate-800 border-slate-600 divide-y divide-slate-700'
                                    : 'bg-white border-slate-200 divide-y divide-slate-100'
                                    }`}
                            >
                                {searchingFilterPic ? (
                                    <div className="px-3 py-2.5 text-xs text-slate-400">Mencari PIC...</div>
                                ) : filterPicSuggestions.length === 0 ? (
                                    <div className="px-3 py-2.5 text-xs text-slate-400">
                                        PIC tidak ditemukan
                                    </div>
                                ) : (
                                    filterPicSuggestions.map((p) => (
                                        <div
                                            key={p.nip}
                                            onMouseDown={() => handleSelectFilterPic(p)}
                                            className={`px-3 py-2 text-xs cursor-pointer transition flex items-center justify-between gap-2 ${isDarkMode
                                                ? 'hover:bg-indigo-600 hover:text-white'
                                                : 'hover:bg-indigo-50 hover:text-indigo-700'
                                                }`}
                                        >
                                            <span className="font-semibold truncate">{p.nama}</span>
                                            <span className="font-mono text-[11px] opacity-75 flex-shrink-0">{p.nip}</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex gap-2">
                        <div className="flex-1">
                            <label className="block text-xs font-semibold mb-1">Status</label>
                            <select
                                value={filter.status}
                                onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                                className={`w-full px-3 py-1.5 rounded-lg border text-sm ${isDarkMode ? 'bg-gray-700 border-gray-600' : 'bg-white border-gray-300'}`}
                            >
                                <option value="">Semua</option>
                                <option value="DRAFT">DRAFT</option>
                                <option value="FINAL">FINAL</option>
                            </select>
                        </div>
                        <button
                            onClick={() => fetchList(filter)}
                            className="self-end px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold transition"
                        >
                            Cari
                        </button>
                        <button
                            type="button"
                            onClick={handleExportListExcel}
                            title="Export list ke Excel"
                            className="self-end px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-semibold transition inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                            <FileSpreadsheet size={15} />
                            Excel
                        </button>
                        {(filter.tgl1 || filter.tgl2 || filter.agenid || filter.picnama || filter.status) && (
                            <button
                                type="button"
                                onClick={() => {
                                    const empty = { tgl1: '', tgl2: '', agenid: '', picnama: '', status: '' };
                                    setFilter(empty);
                                    setFilterPicDisplay('');
                                    setShowFilterPicDropdown(false);
                                    fetchList(empty);
                                }}
                                className="self-end px-3 py-1.5 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 rounded-lg text-sm font-semibold transition"
                            >
                                Reset
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Tabel Utama menggunakan DataTableTemplate */}
            <DataTableTemplate
                title="INSENTIF PIC MARKETING"
                columns={columns}
                data={data}
                loading={loading}
                isDarkMode={isDarkMode}
                onAdd={isSuperAdmin ? () => {
                    const today = new Date();
                    const threeMonthsAgo = new Date();
                    threeMonthsAgo.setMonth(today.getMonth() - 3);
                    const toIso = (d) => d.toISOString().split('T')[0];

                    setGenForm((prev) => ({
                        ...prev,
                        periodeawal: prev.periodeawal || toIso(threeMonthsAgo),
                        periodeakhir: prev.periodeakhir || toIso(today),
                    }));
                    setShowGenerate(true);
                } : undefined}
            />

            {/* MODAL GENERATE INSENTIF BARU */}
            {isSuperAdmin && showGenerate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div
                        className={`w-full max-w-lg rounded-2xl shadow-2xl border overflow-visible ${isDarkMode
                            ? 'bg-slate-900 border-slate-700 text-slate-100'
                            : 'bg-white border-slate-200 text-slate-800'
                            }`}
                    >
                        {/* Header Modal */}
                        <div
                            className={`px-6 py-4 border-b rounded-t-2xl flex justify-between items-center ${isDarkMode
                                ? 'bg-slate-800/80 border-slate-700'
                                : 'bg-slate-50/80 border-slate-100'
                                }`}
                        >
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-base font-bold tracking-tight">
                                        Generate Insentif PIC
                                    </h3>
                                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-indigo-100 text-indigo-700">
                                        Superadmin
                                    </span>
                                </div>
                                <p className={`text-xs mt-0.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                    Kalkulasi otomatis insentif BTT kredit lunas &amp; potongan klaim
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowGenerate(false)}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
                            >
                                &times;
                            </button>
                        </div>

                        <form onSubmit={handleSubmitGenerate} className="p-6 space-y-4">
                            {/* Input PIC / Marketing dengan Suggestion Dropdown */}
                            <div className="relative">
                                <label className={`block text-xs font-semibold mb-1.5 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                                    Nama / NIP PIC / Marketing <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    autoComplete="off"
                                    placeholder="Ketik minimal 2 huruf nama atau NIP..."
                                    value={genForm.picDisplay}
                                    onChange={(e) => handlePicSearch(e.target.value)}
                                    onFocus={() => {
                                        if (genForm.picDisplay.trim().length >= 2) setShowPicDropdown(true);
                                    }}
                                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 ${isDarkMode
                                        ? 'bg-slate-800 border-slate-600 text-white placeholder-slate-400'
                                        : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                                        }`}
                                />
                                {genForm.picnama && (
                                    <span className="absolute right-3 top-[34px] text-[11px] font-semibold text-emerald-600">
                                        ✓ Terpilih
                                    </span>
                                )}

                                {showPicDropdown && (
                                    <div
                                        className={`absolute left-0 right-0 z-50 mt-1.5 max-h-56 overflow-y-auto rounded-xl border shadow-2xl ${isDarkMode
                                            ? 'bg-slate-800 border-slate-600 divide-y divide-slate-700'
                                            : 'bg-white border-slate-200 divide-y divide-slate-100'
                                            }`}
                                    >
                                        {searchingPic ? (
                                            <div className="px-3.5 py-3 text-xs text-slate-400">
                                                Mencari karyawan...
                                            </div>
                                        ) : picSuggestions.length === 0 ? (
                                            <div className="px-3.5 py-3 text-xs text-slate-400">
                                                PIC tidak ditemukan untuk &ldquo;{genForm.picDisplay}&rdquo;
                                            </div>
                                        ) : (
                                            picSuggestions.map((p) => (
                                                <div
                                                    key={p.nip}
                                                    onClick={() => handleSelectPic(p)}
                                                    className={`px-3.5 py-2.5 text-sm cursor-pointer transition flex items-center justify-between ${isDarkMode
                                                        ? 'hover:bg-indigo-600 hover:text-white'
                                                        : 'hover:bg-indigo-50 hover:text-indigo-700'
                                                        }`}
                                                >
                                                    <span className="font-semibold">{p.nama}</span>
                                                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                                        {p.nip}
                                                    </span>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Cabang Pemroses (Hanya Nama Cabang) */}
                            <div>
                                <label className={`block text-xs font-semibold mb-1.5 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                                    Cabang Pemroses <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    required
                                    value={genForm.agenid}
                                    onChange={(e) => setGenForm({ ...genForm, agenid: e.target.value })}
                                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 ${isDarkMode
                                        ? 'bg-slate-800 border-slate-600 text-white'
                                        : 'bg-white border-slate-300 text-slate-900'
                                        }`}
                                >
                                    {cabangs.map((c) => (
                                        <option key={c.agen_id} value={c.agen_id}>
                                            {c.agen_nama}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Rentang Periode */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className={`block text-xs font-semibold mb-1.5 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                                        Periode Pelunasan Dari <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={genForm.periodeawal}
                                        onChange={(e) => setGenForm({ ...genForm, periodeawal: e.target.value })}
                                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 ${isDarkMode
                                            ? 'bg-slate-800 border-slate-600 text-white'
                                            : 'bg-white border-slate-300 text-slate-900'
                                            }`}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-xs font-semibold mb-1.5 ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                                        Periode Pelunasan S/D <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={genForm.periodeakhir}
                                        onChange={(e) => setGenForm({ ...genForm, periodeakhir: e.target.value })}
                                        className={`w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 ${isDarkMode
                                            ? 'bg-slate-800 border-slate-600 text-white'
                                            : 'bg-white border-slate-300 text-slate-900'
                                            }`}
                                    />
                                </div>
                            </div>

                            {/* Modern Info Callout Box */}
                            <div
                                className={`p-3.5 rounded-xl border flex items-start gap-3 text-xs leading-relaxed ${isDarkMode
                                    ? 'bg-indigo-950/50 border-indigo-800/60 text-indigo-200'
                                    : 'bg-indigo-50/90 border-indigo-200 text-slate-700'
                                    }`}
                            >
                                <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-[11px] flex-shrink-0 mt-0.5">
                                    i
                                </div>
                                <div>
                                    Insentif dihitung sebesar{' '}
                                    <span className="font-bold text-indigo-600">
                                        {persenParam ? `${persenParam}%` : 'tarif aktif (INSENTIF_PIC)'}
                                    </span>{' '}
                                    dari <span className="font-semibold">Biaya Kirim BTT Kredit lunas</span> pada rentang tanggal di atas. Syarat pengembalian SJ (LSPB) &amp; pemotongan klaim otomatis divalidasi.
                                </div>
                            </div>

                            {/* Footer Action Buttons */}
                            <div className="flex justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowGenerate(false)}
                                    className={`px-4 py-2.5 rounded-xl border text-xs font-semibold transition ${isDarkMode
                                        ? 'border-slate-600 text-slate-300 hover:bg-slate-800'
                                        : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                                        }`}
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={generating}
                                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-xs font-semibold shadow-md shadow-indigo-500/25 transition disabled:opacity-50"
                                >
                                    {generating ? 'Memproses...' : 'Generate Sekarang'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL DETAIL DOKUMEN INSENTIF (MODERN HIGH CONTRAST) */}
            {(loadingDetail || detailData) && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-3">
                    <div
                        className={`w-full max-w-7xl max-h-[92vh] flex flex-col rounded-2xl shadow-2xl border overflow-hidden ${isDarkMode
                            ? 'bg-slate-900 border-slate-700 text-slate-100'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                            }`}
                    >
                        {loadingDetail ? (
                            <div className="p-16 text-center">
                                <div className="inline-block w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3"></div>
                                <div className="text-sm font-semibold">Memuat detail dokumen insentif...</div>
                            </div>
                        ) : (
                            <>
                                {/* Header Modal */}
                                <div
                                    className={`px-6 py-4 border-b flex flex-wrap justify-between items-center gap-3 ${isDarkMode
                                        ? 'bg-slate-800 border-slate-700'
                                        : 'bg-white border-slate-200'
                                        }`}
                                >
                                    <div>
                                        <div className="flex items-center gap-3">
                                            <h2 className="text-xl font-extrabold font-mono tracking-tight text-indigo-600">
                                                {detailData.header.ipich_no}
                                            </h2>
                                            <span
                                                className={`px-3 py-0.5 rounded-full text-xs font-bold tracking-wide ${detailData.header.ipich_status === 'FINAL'
                                                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                                                    }`}
                                            >
                                                {detailData.header.ipich_status}
                                            </span>
                                        </div>
                                        <p className={`text-xs mt-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                            PIC:{' '}
                                            <span className={`font-semibold ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                                                {detailData.header.ipich_picnama} - {detailData.header.pic_kry_nama}
                                            </span>{' '}
                                            &bull; Periode:{' '}
                                            <span className={`font-semibold ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                                                {detailData.header.ipich_periodeawal} s/d {detailData.header.ipich_periodeakhir}
                                            </span>{' '}
                                            &bull; Cabang:{' '}
                                            <span className={`font-semibold ${isDarkMode ? 'text-slate-200' : 'text-slate-700'}`}>
                                                {detailData.header.ipich_agenid}
                                            </span>
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {isSuperAdmin && detailData.header.ipich_status === 'DRAFT' && (
                                            <>
                                                <button
                                                    disabled={processingAction}
                                                    onClick={() => handleFinalisasi(detailData.header.ipich_no)}
                                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition disabled:opacity-50"
                                                >
                                                    Finalisasi Dokumen
                                                </button>
                                                <button
                                                    disabled={processingAction}
                                                    onClick={() => handleDeleteDraft(detailData.header.ipich_no)}
                                                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition disabled:opacity-50"
                                                >
                                                    Hapus Draft
                                                </button>
                                            </>
                                        )}
                                        <button
                                            type="button"
                                            onClick={handleExportDetailExcel}
                                            className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white transition inline-flex items-center gap-1.5 shadow-sm"
                                        >
                                            <FileSpreadsheet size={14} />
                                            Export Excel
                                        </button>
                                        <button
                                            onClick={handlePrintDokumen}
                                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${isDarkMode
                                                ? 'bg-slate-700 border-slate-600 text-slate-200 hover:bg-slate-600'
                                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                                }`}
                                        >
                                            Cetak
                                        </button>
                                        <button
                                            onClick={() => setDetailData(null)}
                                            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${isDarkMode
                                                ? 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                                                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                                                }`}
                                        >
                                            Tutup
                                        </button>
                                    </div>
                                </div>

                                {/* Body Scrollable */}
                                <div className="p-6 overflow-y-auto space-y-5">
                                    {/* 4 Summary Cards dengan Accent Border Modern */}
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <div
                                            className={`p-4 rounded-xl border border-l-4 border-l-slate-500 shadow-sm ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                                                }`}
                                        >
                                            <div className={`text-[11px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                                Total Biaya Kirim
                                            </div>
                                            <div className="text-lg font-extrabold mt-1">
                                                {formatRp(detailData.header.ipich_totalbiayakirim)}
                                            </div>
                                        </div>

                                        <div
                                            className={`p-4 rounded-xl border border-l-4 border-l-indigo-600 shadow-sm ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                                                }`}
                                        >
                                            <div className={`text-[11px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                                Insentif Kotor ({detailData.header.ipich_perseninsentif}%)
                                            </div>
                                            <div className="text-lg font-extrabold text-indigo-600 mt-1">
                                                {formatRp(detailData.header.ipich_totalinsentifkotor)}
                                            </div>
                                        </div>

                                        <div
                                            className={`p-4 rounded-xl border border-l-4 border-l-rose-500 shadow-sm ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                                                }`}
                                        >
                                            <div className={`text-[11px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                                Pengurang Insentif (Klaim)
                                            </div>
                                            <div className="text-lg font-extrabold text-rose-600 mt-1">
                                                {formatRp(detailData.header.ipich_totalpenguranganinsentif)}
                                            </div>
                                        </div>

                                        <div
                                            className={`p-4 rounded-xl border border-l-4 border-l-emerald-500 shadow-sm ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                                                }`}
                                        >
                                            <div className={`text-[11px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                                Insentif Bersih
                                            </div>
                                            <div className="text-lg font-extrabold text-emerald-600 mt-1">
                                                {formatRp(detailData.header.ipich_totalinsentifbersih)}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Mode Switcher Tabs */}
                                    <div
                                        className={`inline-flex p-1 rounded-xl border ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-200/70 border-slate-200'
                                            }`}
                                    >
                                        <button
                                            onClick={() => setDetailTab('detail')}
                                            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${detailTab === 'detail'
                                                ? 'bg-indigo-600 text-white shadow-sm'
                                                : isDarkMode
                                                    ? 'text-slate-300 hover:text-white'
                                                    : 'text-slate-600 hover:text-slate-900'
                                                }`}
                                        >
                                            Tampilan Detail BTT &amp; Klaim
                                        </button>
                                        <button
                                            onClick={() => setDetailTab('rekap')}
                                            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${detailTab === 'rekap'
                                                ? 'bg-indigo-600 text-white shadow-sm'
                                                : isDarkMode
                                                    ? 'text-slate-300 hover:text-white'
                                                    : 'text-slate-600 hover:text-slate-900'
                                                }`}
                                        >
                                            Tampilan Rekap Per Customer
                                        </button>
                                    </div>

                                    {detailTab === 'rekap' ? (
                                        <div
                                            className={`rounded-xl border shadow-sm overflow-x-auto ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                                                }`}
                                        >
                                            <table className="w-full text-xs">
                                                <thead
                                                    className={`uppercase border-b ${isDarkMode
                                                        ? 'bg-slate-700/70 border-slate-600 text-slate-200'
                                                        : 'bg-slate-100 border-slate-200 text-slate-600'
                                                        }`}
                                                >
                                                    <tr>
                                                        <th className="p-3 text-left">Customer</th>
                                                        <th className="p-3 text-right">Jml BTT</th>
                                                        <th className="p-3 text-right">Biaya Kirim</th>
                                                        <th className="p-3 text-right">Insentif Kotor</th>
                                                        <th className="p-3 text-right">Jml Klaim</th>
                                                        <th className="p-3 text-right">Potongan Klaim</th>
                                                        <th className="p-3 text-right">Pengurang Insentif</th>
                                                        <th className="p-3 text-right">Insentif Bersih</th>
                                                        <th className="p-3 text-right">BTT Lewat Dok</th>
                                                    </tr>
                                                </thead>
                                                <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-slate-100'}`}>
                                                    {(detailData.rekaps || []).map((r, idx) => (
                                                        <tr key={idx} className={isDarkMode ? 'hover:bg-slate-700/40' : 'hover:bg-slate-50'}>
                                                            <td className="p-3 font-semibold">{r.cust_name}</td>
                                                            <td className="p-3 text-right">{r.jml_btt}</td>
                                                            <td className="p-3 text-right">{formatRp(r.total_biaya_kirim)}</td>
                                                            <td className="p-3 text-right font-medium text-indigo-600">{formatRp(r.total_insentif_kotor)}</td>
                                                            <td className="p-3 text-right">{r.jml_klaim}</td>
                                                            <td className="p-3 text-right">{formatRp(r.total_nilai_potong)}</td>
                                                            <td className="p-3 text-right text-rose-600">{formatRp(r.total_pengurang_insentif)}</td>
                                                            <td className="p-3 text-right font-bold text-emerald-600">{formatRp(r.insentif_bersih)}</td>
                                                            <td className="p-3 text-right">{r.jml_btt_lewat}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <>
                                            {/* SUMMARY ATAS: BTT */}
                                            <div
                                                className={`rounded-xl border shadow-sm overflow-x-auto ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                                                    }`}
                                            >
                                                <div
                                                    className={`px-4 py-3 font-bold text-xs uppercase tracking-wider border-b flex items-center justify-between ${isDarkMode
                                                        ? 'bg-slate-700/70 border-slate-600 text-slate-100'
                                                        : 'bg-indigo-50/80 border-indigo-100 text-indigo-900'
                                                        }`}
                                                >
                                                    <span>Summary Atas &mdash; BTT Dasar Hitung Insentif</span>
                                                    <span className="text-[11px] font-semibold opacity-75">
                                                        Total: {(detailData.details || []).length} BTT
                                                    </span>
                                                </div>
                                                <table className="w-full text-xs">
                                                    <thead
                                                        className={`border-b ${isDarkMode
                                                            ? 'bg-slate-800 border-slate-700 text-slate-300'
                                                            : 'bg-slate-50 border-slate-200 text-slate-600'
                                                            }`}
                                                    >
                                                        <tr>
                                                            <th className="p-3 text-left">No. BTT</th>
                                                            <th className="p-3 text-left">Invoice</th>
                                                            <th className="p-3 text-left">Customer</th>
                                                            <th className="p-3 text-left">Tujuan</th>
                                                            <th className="p-3 text-left">Nama Penerima</th>
                                                            <th className="p-3 text-left">Layanan</th>
                                                            <th className="p-3 text-left">Tgl Lunas</th>
                                                            <th className="p-3 text-right">Biaya Kirim</th>
                                                            <th className="p-3 text-right">Biaya Penerus</th>
                                                            <th className="p-3 text-right">Biaya Packing</th>
                                                            <th className="p-3 text-right">Total Tagihan</th>
                                                            <th className="p-3 text-right">% Insentif</th>
                                                            <th className="p-3 text-right">Nilai Insentif</th>
                                                            <th className="p-3 text-left">Wajib Kembali</th>
                                                            <th className="p-3 text-left">Tgl Kembali</th>
                                                            <th className="p-3 text-left">Keterangan &amp; Saran</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-slate-100'}`}>
                                                        {(detailData.details || []).map((d) => {
                                                            const isHangus = Boolean(d.ipicd_keterangan);
                                                            return (
                                                                <tr
                                                                    key={d.ipicd_id}
                                                                    className={
                                                                        isHangus
                                                                            ? isDarkMode
                                                                                ? 'bg-rose-950/35 text-slate-100'
                                                                                : 'bg-rose-50/75 text-slate-800'
                                                                            : isDarkMode
                                                                                ? 'hover:bg-slate-700/40'
                                                                                : 'hover:bg-slate-50'
                                                                    }
                                                                >
                                                                    <td className="p-3 font-mono font-bold text-indigo-600 whitespace-nowrap">
                                                                        {d.ipicd_bttid}
                                                                    </td>
                                                                    <td className="p-3 font-mono whitespace-nowrap">{d.ipicd_artihid || '-'}</td>
                                                                    <td className="p-3 font-medium">{d.ipicd_custname}</td>
                                                                    <td className="p-3">{d.kota_tujuan}</td>
                                                                    <td className="p-3">{d.nama_penerima || '-'}</td>
                                                                    <td className="p-3 whitespace-nowrap">
                                                                        {d.layanan} {d.jenis_kiriman ? `(${d.jenis_kiriman})` : ''}
                                                                    </td>
                                                                    <td className="p-3 whitespace-nowrap">{d.ipicd_tgllunas}</td>
                                                                    <td className="p-3 text-right whitespace-nowrap">{formatRp(d.ipicd_biayakirim)}</td>
                                                                    <td className="p-3 text-right whitespace-nowrap">{formatRp(d.biaya_penerus)}</td>
                                                                    <td className="p-3 text-right whitespace-nowrap">{formatRp(d.biaya_packing)}</td>
                                                                    <td className="p-3 text-right whitespace-nowrap font-medium">{formatRp(d.total_tagihan)}</td>
                                                                    <td className="p-3 text-right whitespace-nowrap">
                                                                        {Number(d.ipicd_perseninsentif || 0).toFixed(2)}%
                                                                    </td>
                                                                    <td
                                                                        className={`p-3 text-right font-bold whitespace-nowrap ${isHangus ? 'text-rose-600' : 'text-emerald-600'
                                                                            }`}
                                                                    >
                                                                        {formatRp(d.ipicd_nilaiinsentif)}
                                                                    </td>
                                                                    <td className="p-3 whitespace-nowrap">{d.ipicd_tglwajibkembali || '-'}</td>
                                                                    <td className="p-3 whitespace-nowrap">{d.ipicd_tglkembali || '-'}</td>
                                                                    <td className="p-2.5 w-[340px] min-w-[300px] max-w-[340px] whitespace-normal break-words align-top">
                                                                        {d.ipicd_keterangan && (
                                                                            <span className="inline-block px-2 py-0.5 mb-1.5 rounded-md bg-rose-100 text-rose-800 border border-rose-200 font-bold text-[10px] leading-snug">
                                                                                {d.ipicd_keterangan}
                                                                            </span>
                                                                        )}
                                                                        {d.saran_perbaikan && (() => {
                                                                            const parts = d.saran_perbaikan.split(' | Saran: ');
                                                                            const penyebabText = parts[0]?.replace(/^Penyebab:\s*/i, '');
                                                                            const saranText = parts[1];
                                                                            return (
                                                                                <div className={`space-y-1 text-[11px] leading-relaxed ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                                                                                    {penyebabText && (
                                                                                        <div>
                                                                                            <span className="font-bold text-rose-600">Penyebab:</span>{' '}
                                                                                            {penyebabText}
                                                                                        </div>
                                                                                    )}
                                                                                    {saranText && (
                                                                                        <div className={`p-2 rounded-lg border ${isDarkMode ? 'bg-slate-800/80 border-slate-700 text-slate-200' : 'bg-white/90 border-rose-200/80 text-slate-700'}`}>
                                                                                            <span className="font-bold text-indigo-600">Saran:</span>{' '}
                                                                                            {saranText}
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        })()}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                    <tfoot>
                                                        <tr
                                                            className={`font-bold border-t-2 ${isDarkMode
                                                                ? 'bg-slate-700/70 border-slate-600 text-slate-100'
                                                                : 'bg-slate-100 border-slate-300 text-slate-800'
                                                                }`}
                                                        >
                                                            <td colSpan={7} className="p-3 text-right uppercase">
                                                                Total
                                                            </td>
                                                            <td className="p-3 text-right whitespace-nowrap">
                                                                {formatRp(detailData.header.ipich_totalbiayakirim)}
                                                            </td>
                                                            <td className="p-3 text-right whitespace-nowrap">
                                                                {formatRp((detailData.details || []).reduce((acc, d) => acc + Number(d.biaya_penerus || 0), 0))}
                                                            </td>
                                                            <td className="p-3 text-right whitespace-nowrap">
                                                                {formatRp((detailData.details || []).reduce((acc, d) => acc + Number(d.biaya_packing || 0), 0))}
                                                            </td>
                                                            <td className="p-3 text-right whitespace-nowrap">
                                                                {formatRp((detailData.details || []).reduce((acc, d) => acc + Number(d.total_tagihan || 0), 0))}
                                                            </td>
                                                            <td className="p-3"></td>
                                                            <td className="p-3 text-right whitespace-nowrap text-emerald-600">
                                                                {formatRp(detailData.header.ipich_totalinsentifkotor)}
                                                            </td>
                                                            <td colSpan={3} className="p-3"></td>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div>

                                            {/* SUMMARY BAWAH: KLAIM PENGURANG */}
                                            <div
                                                className={`rounded-xl border shadow-sm overflow-x-auto ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'
                                                    }`}
                                            >
                                                <div
                                                    className={`px-4 py-3 font-bold text-xs uppercase tracking-wider border-b ${isDarkMode
                                                        ? 'bg-slate-700/70 border-slate-600 text-slate-100'
                                                        : 'bg-slate-100 border-slate-200 text-slate-700'
                                                        }`}
                                                >
                                                    Summary Bawah &mdash; Klaim Pengurang (Customer Terkait)
                                                </div>
                                                <table className="w-full text-xs">
                                                    <thead
                                                        className={`border-b ${isDarkMode
                                                            ? 'bg-slate-800 border-slate-700 text-slate-300'
                                                            : 'bg-slate-50 border-slate-200 text-slate-600'
                                                            }`}
                                                    >
                                                        <tr>
                                                            <th className="p-3 text-left">No. Klaim</th>
                                                            <th className="p-3 text-left">No. BTT</th>
                                                            <th className="p-3 text-left">Customer</th>
                                                            <th className="p-3 text-left">Keterangan</th>
                                                            <th className="p-3 text-right">Nilai Potong</th>
                                                            <th className="p-3 text-right">Pengurang Insentif</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-slate-100'}`}>
                                                        {(detailData.klaims || []).length === 0 ? (
                                                            <tr>
                                                                <td colSpan="6" className={`p-5 text-center ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                                                                    Tidak ada klaim pengurang.
                                                                </td>
                                                            </tr>
                                                        ) : (
                                                            detailData.klaims.map((k, idx) => (
                                                                <tr key={idx} className={isDarkMode ? 'hover:bg-slate-700/40' : 'hover:bg-slate-50'}>
                                                                    <td className="p-3 font-mono font-bold text-indigo-600">{k.ipicdk_klmhno}</td>
                                                                    <td className="p-3 font-mono">{k.ipicdk_bttid}</td>
                                                                    <td className="p-3">{k.ipicdk_custname}</td>
                                                                    <td className="p-3">{k.ipicdk_keterangan}</td>
                                                                    <td className="p-3 text-right">{formatRp(k.ipicdk_nilaipotong)}</td>
                                                                    <td className="p-3 text-right font-bold text-rose-600">
                                                                        {formatRp(k.pengurangan_insentif)}
                                                                    </td>
                                                                </tr>
                                                            ))
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default InsentifSuperadmin;