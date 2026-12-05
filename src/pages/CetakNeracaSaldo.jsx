import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useDarkMode } from '../context/DarkModeContext';
import {
    Search, Printer, FileSpreadsheet, Scale, RefreshCw,
    CheckCircle, AlertTriangle, Filter, Building2
} from 'lucide-react';
import Swal from 'sweetalert2';
import dakotaLogo from '../assets/new_logo 2.png';

const CetakNeracaSaldo = () => {
    const { isDarkMode } = useDarkMode();

    const now = new Date();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    const currentYear = String(now.getFullYear());

    // Deteksi sesi cabang login (identik perilaku gl_t_neracasaldo.asp)
    const activeAgenId = (localStorage.getItem('active_agen_id') || localStorage.getItem('active_cabang_id') || '').trim();
    const activeAgenNama = (localStorage.getItem('active_agen_nama') || localStorage.getItem('active_cabang_nama') || '').trim().toUpperCase();
    const isPusatUser = !activeAgenId || activeAgenId === '1' || activeAgenId === '001' || activeAgenNama.includes('PUSAT') || activeAgenNama.includes('HOLDING');

    const [showFilter, setShowFilter] = useState(true);
    const [filterParams, setFilterParams] = useState({
        bulan: currentMonth,
        tahun: currentYear,
        pilcab: isPusatUser ? 'N' : 'Y', // Pusat default Konsolidasi (unchecked), Cabang terkunci ke cabangnya
        cabang: isPusatUser ? '1' : activeAgenId
    });

    const [cabangList, setCabangList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState([]);
    const [reportHeader, setReportHeader] = useState({
        pt_nama: 'DAKOTA LOGISTIK INDONESIA',
        agen_nama: 'KONSOLIDASI',
        agen_alamat: 'Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi',
        agen_kota: 'BEKASI KOTA',
        agen_phone1: '(021) 8603278',
        agen_phone2: '(021) 86608589',
        per_tanggal: ''
    });
    const [summary, setSummary] = useState({
        total_sa_debet: 0,
        total_sa_kredit: 0,
        total_mut_debet: 0,
        total_mut_kredit: 0,
        total_ytd_debet: 0,
        total_ytd_kredit: 0,
        total_sk_debet: 0,
        total_sk_kredit: 0,
        is_balanced: true
    });

    const formatNum = (val) => (Number(val) || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });

    useEffect(() => {
        const fetchCabang = async () => {
            try {
                const token = localStorage.getItem('token');
                const ptId = localStorage.getItem('pt_id') || 'C';
                const res = await api.get(`/agens?pt_id=${ptId}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setCabangList(res.data.data || []);
            } catch (err) {
                console.error('Gagal load agen:', err);
            }
        };
        fetchCabang();
    }, []);

    const fetchNeracaSaldo = async (e) => {
        if (e) e.preventDefault();
        if (!filterParams.tahun || String(filterParams.tahun).trim().length !== 4) {
            Swal.fire('Peringatan', 'Tahun harus 4 digit angka!', 'warning');
            return;
        }

        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get('/gl/neraca-saldo-report', {
                params: {
                    pt_id: ptId,
                    bulan: filterParams.bulan,
                    tahun: filterParams.tahun,
                    pilcab: filterParams.pilcab,
                    cabang: filterParams.cabang
                },
                headers: { Authorization: `Bearer ${token}` }
            });

            const data = res.data.data || [];
            setReportData(data);
            if (res.data.header) setReportHeader(res.data.header);

            if (res.data.summary) {
                setSummary(res.data.summary);
            } else {
                const totSkD = data.reduce((s, i) => s + (Number(i.saldo_debet) || 0), 0);
                const totSkK = data.reduce((s, i) => s + (Number(i.saldo_kredit) || 0), 0);
                setSummary({
                    total_sa_debet: data.reduce((s, i) => s + (Number(i.saldo_awal_debet) || 0), 0),
                    total_sa_kredit: data.reduce((s, i) => s + (Number(i.saldo_awal_kredit) || 0), 0),
                    total_mut_debet: data.reduce((s, i) => s + (Number(i.mutasi_debet) || 0), 0),
                    total_mut_kredit: data.reduce((s, i) => s + (Number(i.mutasi_kredit) || 0), 0),
                    total_ytd_debet: data.reduce((s, i) => s + (Number(i.mutasi_ytd_debet) || 0), 0),
                    total_ytd_kredit: data.reduce((s, i) => s + (Number(i.mutasi_ytd_kredit) || 0), 0),
                    total_sk_debet: totSkD,
                    total_sk_kredit: totSkK,
                    is_balanced: Math.abs(totSkD - totSkK) < 0.01
                });
            }

            if (e) {
                Swal.fire({
                    title: 'BERHASIL',
                    text: `Ditemukan ${data.length} Akun Neraca Saldo`,
                    icon: 'success',
                    timer: 1300,
                    showConfirmButton: false
                });
            }
        } catch (err) {
            console.error('Gagal load Neraca Saldo:', err);
            Swal.fire('Error', err.response?.data?.message || 'Gagal memuat Neraca Saldo', 'error');
            setReportData([]);
        } finally {
            setLoading(false);
        }
    };

    // Cetak Neraca Saldo Desain Modern (A4 Landscape 8 Kolom)
    const handlePrintNeracaSaldo = () => {
        if (!reportData || reportData.length === 0) {
            Swal.fire({
                title: 'DATA KOSONG',
                text: 'Silakan klik PROSES LAPORAN terlebih dahulu sebelum mencetak.',
                icon: 'warning',
                confirmButtonColor: '#2563eb'
            });
            return;
        }

        const printWindow = window.open('', '_blank', 'width=1250,height=820');
        if (!printWindow) {
            Swal.fire('Popup Diblokir', 'Mohon izinkan popup browser untuk mencetak dokumen ini.', 'warning');
            return;
        }

        const todayFormatted = new Date().toLocaleDateString('id-ID', {
            day: '2-digit', month: '2-digit', year: 'numeric'
        });

        const namaCabang = filterParams.pilcab === 'Y'
            ? (reportHeader.agen_nama || activeAgenNama || 'CABANG')
            : 'KONSOLIDASI';

        const perTanggal = reportHeader.per_tanggal || `${filterParams.bulan}/${filterParams.tahun}`;

        const rowsHtml = reportData.map((row, idx) => `
            <tr class="${idx % 2 === 1 ? 'row-alt' : ''}">
                <td class="col-code">${row.ca_id || '-'}</td>
                <td class="col-name">${row.ca_name || '-'}</td>
                <td class="col-num">${formatNum(row.saldo_awal_debet)}</td>
                <td class="col-num">${formatNum(row.saldo_awal_kredit)}</td>
                <td class="col-num">${formatNum(row.mutasi_debet)}</td>
                <td class="col-num">${formatNum(row.mutasi_kredit)}</td>
                <td class="col-num">${formatNum(row.mutasi_ytd_debet)}</td>
                <td class="col-num">${formatNum(row.mutasi_ytd_kredit)}</td>
                <td class="col-num col-final">${formatNum(row.saldo_debet)}</td>
                <td class="col-num col-final">${formatNum(row.saldo_kredit)}</td>
            </tr>
        `).join('');

        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="id">
            <head>
                <meta charset="UTF-8">
                <title>Neraca Saldo - ${namaCabang} (${perTanggal})</title>
                <style>
                    @page {
                        size: A4 landscape;
                        margin: 8mm 9mm;
                    }
                    * {
                        box-sizing: border-box;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    body {
                        font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
                        font-size: 9.5px;
                        color: #1e293b;
                        background: #f1f5f9;
                        margin: 0;
                        padding: 0;
                    }
                    .print-toolbar {
                        position: sticky;
                        top: 0;
                        z-index: 100;
                        background: #0f172a;
                        color: #fff;
                        padding: 10px 24px;
                        display: flex;
                        align-items: center;
                        justify-content: space-between;
                        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.25);
                    }
                    .toolbar-info { font-size: 11px; color: #cbd5e1; }
                    .toolbar-info b { color: #fff; }
                    .toolbar-actions { display: flex; gap: 8px; }
                    .btn-tool {
                        border: none;
                        padding: 7px 16px;
                        border-radius: 8px;
                        font-size: 11px;
                        font-weight: 700;
                        cursor: pointer;
                        text-transform: uppercase;
                        letter-spacing: 0.4px;
                    }
                    .btn-print { background: #0284c7; color: #fff; }
                    .btn-print:hover { background: #0369a1; }
                    .btn-close { background: #e11d48; color: #fff; }
                    .btn-close:hover { background: #be123c; }

                    .sheet {
                        max-width: 1240px;
                        margin: 14px auto;
                        background: #ffffff;
                        padding: 18px 22px;
                        border-radius: 12px;
                        box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08);
                    }
                    .doc-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: flex-start;
                        border-bottom: 2.5px solid #004b84;
                        padding-bottom: 10px;
                        margin-bottom: 10px;
                    }
                    .company-name {
                        font-size: 14px;
                        font-weight: 900;
                        color: #004b84;
                        letter-spacing: 0.5px;
                    }
                    .company-addr {
                        font-size: 9px;
                        color: #475569;
                        line-height: 1.35;
                        margin-top: 2px;
                    }
                    .logo-wrap img {
                        height: 40px;
                        width: auto;
                        object-fit: contain;
                    }
                    .report-title-box {
                        text-align: center;
                        margin-bottom: 8px;
                    }
                    .report-title {
                        font-size: 15px;
                        font-weight: 900;
                        color: #0f172a;
                        letter-spacing: 1px;
                    }
                    .report-subtitle {
                        display: inline-block;
                        margin-top: 2px;
                        padding: 2px 12px;
                        background: #e0f2fe;
                        color: #0369a1;
                        border-radius: 999px;
                        font-size: 9.5px;
                        font-weight: 800;
                    }
                    .report-period {
                        font-size: 10px;
                        font-weight: 700;
                        color: #334155;
                        margin-top: 3px;
                    }
                    .meta-bar {
                        display: flex;
                        justify-content: space-between;
                        font-size: 8.5px;
                        color: #64748b;
                        margin-bottom: 6px;
                    }

                    table.tb-table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 8.5px;
                    }
                    table.tb-table thead th {
                        background: #004b84;
                        color: #ffffff;
                        font-weight: 700;
                        text-transform: uppercase;
                        letter-spacing: 0.3px;
                        padding: 5px 5px;
                        border: 1px solid #003a66;
                        text-align: center;
                    }
                    table.tb-table thead tr.sub-hdr th {
                        background: #0369a1;
                        font-size: 8px;
                        padding: 4px 5px;
                    }
                    table.tb-table tbody td {
                        padding: 4px 5px;
                        border: 1px solid #e2e8f0;
                        vertical-align: middle;
                    }
                    tr.row-alt td {
                        background-color: #f8fafc;
                    }
                    .col-code {
                        width: 9%;
                        font-family: 'Courier New', Courier, monospace;
                        font-weight: 700;
                        color: #004b84;
                    }
                    .col-name {
                        width: 23%;
                        color: #0f172a;
                        font-weight: 600;
                    }
                    .col-num {
                        width: 8.5%;
                        text-align: right;
                        font-family: 'Courier New', Courier, monospace;
                        color: #1e293b;
                    }
                    .col-final {
                        font-weight: 700;
                        background-color: #f0f9ff !important;
                        color: #0c4a6e;
                    }
                    table.tb-table tfoot td {
                        background: #0f172a;
                        color: #ffffff;
                        font-weight: 800;
                        padding: 6px 5px;
                        border: 1px solid #0f172a;
                        font-family: 'Courier New', Courier, monospace;
                    }
                    .sig-grid {
                        margin-top: 26px;
                        display: grid;
                        grid-template-columns: repeat(3, 1fr);
                        text-align: center;
                        font-size: 9.5px;
                        page-break-inside: avoid;
                    }
                    .sig-space { height: 44px; }
                    .sig-name { font-weight: 700; text-decoration: underline; }
                    .doc-note {
                        margin-top: 10px;
                        font-size: 8px;
                        color: #64748b;
                        display: flex;
                        justify-content: space-between;
                    }

                    @media print {
                        body { background: #fff; }
                        .print-toolbar { display: none !important; }
                        .sheet {
                            max-width: 100%;
                            margin: 0;
                            padding: 0;
                            box-shadow: none;
                            border-radius: 0;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="print-toolbar">
                    <div class="toolbar-info">
                        Pratinjau Cetak <b>NERACA SALDO (${namaCabang})</b> &mdash; PER <b>${perTanggal}</b> (${reportData.length} Akun)
                    </div>
                    <div class="toolbar-actions">
                        <button class="btn-tool btn-print" onclick="window.print()">Cetak Dokumen / Simpan PDF</button>
                        <button class="btn-tool btn-close" onclick="window.close()">Tutup</button>
                    </div>
                </div>

                <div class="sheet">
                    <div class="doc-header">
                        <div>
                            <div class="company-name">${reportHeader.pt_nama || 'DAKOTA LOGISTIK INDONESIA'}</div>
                            <div class="company-addr">
                                ${reportHeader.agen_alamat || 'Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi'}<br>
                                ${reportHeader.agen_kota || 'BEKASI KOTA'} &bull; Telp: ${reportHeader.agen_phone1 || '(021) 8603278'}${reportHeader.agen_phone2 ? ' / ' + reportHeader.agen_phone2 : ''}
                            </div>
                        </div>
                        <div class="logo-wrap">
                            <img id="logoDakota" src="${dakotaLogo}" alt="Dakota Cargo" />
                        </div>
                    </div>

                    <div class="report-title-box">
                        <div class="report-title">NERACA SALDO</div>
                        <div class="report-subtitle">${namaCabang.toUpperCase()}</div>
                        <div class="report-period">PER ${perTanggal}</div>
                    </div>

                    <div class="meta-bar">
                        <span>Status Keseimbangan: <b>${summary.is_balanced ? 'SEIMBANG (BALANCED)' : 'SELISIH'}</b></span>
                        <span>Tanggal Cetak: <b>${todayFormatted}</b></span>
                    </div>

                    <table class="tb-table">
                        <thead>
                            <tr>
                                <th rowspan="2">Kode Acc</th>
                                <th rowspan="2">Nama Account</th>
                                <th colspan="2">Saldo Awal</th>
                                <th colspan="2">Mutasi Bln Ini</th>
                                <th colspan="2">Mutasi YTD</th>
                                <th colspan="2">Saldo Akhir</th>
                            </tr>
                            <tr class="sub-hdr">
                                <th>Debet</th>
                                <th>Kredit</th>
                                <th>Debet</th>
                                <th>Kredit</th>
                                <th>Debet</th>
                                <th>Kredit</th>
                                <th>Debet</th>
                                <th>Kredit</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colspan="2" style="text-align: right; font-family: 'Segoe UI', Arial, sans-serif;">GRAND TOTAL :</td>
                                <td style="text-align: right;">${formatNum(summary.total_sa_debet)}</td>
                                <td style="text-align: right;">${formatNum(summary.total_sa_kredit)}</td>
                                <td style="text-align: right;">${formatNum(summary.total_mut_debet)}</td>
                                <td style="text-align: right;">${formatNum(summary.total_mut_kredit)}</td>
                                <td style="text-align: right;">${formatNum(summary.total_ytd_debet)}</td>
                                <td style="text-align: right;">${formatNum(summary.total_ytd_kredit)}</td>
                                <td style="text-align: right; background: #0284c7;">${formatNum(summary.total_sk_debet)}</td>
                                <td style="text-align: right; background: #0284c7;">${formatNum(summary.total_sk_kredit)}</td>
                            </tr>
                        </tfoot>
                    </table>

                    <div class="sig-grid">
                        <div>
                            <div>Dibuat Oleh,</div>
                            <div class="sig-space"></div>
                            <div class="sig-name">( Accounting Staff )</div>
                        </div>
                        <div>
                            <div>Diperiksa Oleh,</div>
                            <div class="sig-space"></div>
                            <div class="sig-name">( Supervisor GL )</div>
                        </div>
                        <div>
                            <div>Disetujui Oleh,</div>
                            <div class="sig-space"></div>
                            <div class="sig-name">( Manager Keuangan )</div>
                        </div>
                    </div>

                    <div class="doc-note">
                        <span>Dicetak melalui Sistem Informasi Keuangan Dakota Group</span>
                        <span>*Dokumen ini sah apabila dicetak dari sistem resmi perusahaan</span>
                    </div>
                </div>
            </body>
            </html>
        `);
        printWindow.document.close();
    };

    // Export Excel (.xls) 8 Kolom persis format aplikasi lawas
    const exportToExcelReal = async () => {
        try {
            Swal.fire({
                title: 'MEMPROSES EXCEL',
                text: 'Sedang menyiapkan file Excel Neraca Saldo...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            const currentToken = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const queryParams = new URLSearchParams({
                pt_id: ptId,
                bulan: filterParams.bulan,
                tahun: filterParams.tahun,
                pilcab: filterParams.pilcab,
                cabang: filterParams.cabang
            }).toString();

            const response = await api.get(`/gl/export-neraca-saldo-xls?${queryParams}`, {
                headers: { Authorization: `Bearer ${currentToken}` },
                responseType: 'blob'
            });

            const blob = new Blob([response.data], { type: 'application/vnd.ms-excel' });
            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.setAttribute('download', `NERACA_SALDO_${filterParams.bulan}_${filterParams.tahun}.xls`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(downloadUrl);

            Swal.fire({
                title: 'EXPORT EXCEL BERHASIL',
                text: 'File Neraca Saldo .xls otomatis tersimpan!',
                icon: 'success',
                timer: 1400,
                showConfirmButton: false
            });
        } catch (err) {
            console.error('Gagal export Excel:', err);
            Swal.fire('GAGAL EXPORT', 'Terjadi kesalahan saat unduh file Excel.', 'error');
        }
    };

    return (
        <div className={`p-6 space-y-6 min-h-screen ${isDarkMode ? 'bg-gray-900 text-white' : 'bg-slate-50 text-slate-800'}`}>
            {/* Header Page & Tombol Toggle Filter */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                    <h1 className="text-base font-black uppercase tracking-wider text-blue-600 flex items-center gap-2">
                        <Scale size={20} /> CETAK NERACA SALDO
                    </h1>
                    <p className="text-[11px] text-slate-400 font-medium">
                        Modul laporan neraca saldo (Trial Balance) mencakup Saldo Awal, Mutasi Bulan Ini, Mutasi YTD, dan Saldo Akhir per akun detail COA.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setShowFilter(prev => !prev)}
                    className="px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition"
                >
                    <Filter size={14} className={showFilter ? 'text-blue-600' : 'text-slate-400'} />
                    {showFilter ? 'Sembunyikan Filter' : 'Tampilkan Filter'}
                </button>
            </div>

            {/* PANEL FILTER */}
            {showFilter && (
                <div className={`p-5 rounded-2xl border shadow-xs space-y-4 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-200'}`}>
                    <div className="flex items-center gap-2 text-blue-600 font-black tracking-wider border-b border-slate-100 pb-2 text-xs">
                        <Search size={16} />
                        <span>PANEL FILTER LAPORAN NERACA SALDO</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                        {/* Bulan */}
                        <div className="space-y-1.5">
                            <label className="font-bold text-slate-600 uppercase block">Bulan</label>
                            <select
                                value={filterParams.bulan}
                                onChange={e => setFilterParams({ ...filterParams, bulan: e.target.value })}
                                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 outline-none focus:border-blue-500"
                            >
                                {Array.from({ length: 12 }, (_, i) => {
                                    const m = String(i + 1).padStart(2, '0');
                                    return <option key={m} value={m}>Bulan {m}</option>;
                                })}
                            </select>
                        </div>

                        {/* Tahun */}
                        <div className="space-y-1.5">
                            <label className="font-bold text-slate-600 uppercase block">Tahun</label>
                            <input
                                type="number"
                                maxLength={4}
                                value={filterParams.tahun}
                                onChange={e => setFilterParams({ ...filterParams, tahun: e.target.value })}
                                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 outline-none focus:border-blue-500"
                            />
                        </div>

                        {/* Agen / Cabang (Identik checkbox pilcab di gl_t_neracasaldo.asp) */}
                        <div className="space-y-1.5">
                            <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-600 uppercase">
                                <input
                                    type="checkbox"
                                    checked={filterParams.pilcab === 'Y'}
                                    disabled={!isPusatUser}
                                    onChange={e => setFilterParams({
                                        ...filterParams,
                                        pilcab: e.target.checked ? 'Y' : 'N'
                                    })}
                                    className="rounded text-blue-600 cursor-pointer"
                                />
                                <Building2 size={13} className="text-blue-600" /> Agen / Cabang
                            </label>
                            <select
                                disabled={filterParams.pilcab !== 'Y' || !isPusatUser}
                                value={filterParams.cabang}
                                onChange={e => setFilterParams({ ...filterParams, cabang: e.target.value })}
                                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 disabled:opacity-50 outline-none focus:border-blue-500"
                            >
                                {isPusatUser ? (
                                    cabangList.map((c, idx) => (
                                        <option key={`${c.agen_id}-${idx}`} value={c.agen_id}>{c.agen_nama}</option>
                                    ))
                                ) : (
                                    <option value={activeAgenId}>{activeAgenNama || activeAgenId}</option>
                                )}
                            </select>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={fetchNeracaSaldo}
                                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-bold rounded-xl text-xs uppercase tracking-wider shadow-xs cursor-pointer flex items-center gap-2 transition"
                            >
                                <RefreshCw size={14} /> PROSES LAPORAN
                            </button>
                            <button
                                type="button"
                                onClick={handlePrintNeracaSaldo}
                                className="px-4 py-2.5 bg-[#004b84] hover:bg-sky-900 text-white font-bold rounded-xl text-xs uppercase tracking-wider cursor-pointer flex items-center gap-2 transition shadow-xs"
                            >
                                <Printer size={14} /> CETAK NERACA SALDO
                            </button>
                            <button
                                type="button"
                                onClick={exportToExcelReal}
                                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase tracking-wider cursor-pointer flex items-center gap-2 transition shadow-xs"
                            >
                                <FileSpreadsheet size={14} /> EXPORT TO EXCEL
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => window.history.back()}
                            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs uppercase tracking-wider cursor-pointer transition"
                        >
                            KELUAR
                        </button>
                    </div>
                </div>
            )}

            {/* TABEL NERACA SALDO 8 KOLOM MODERN */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                {reportData.length > 0 && (
                    <div className={`p-3.5 text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${summary.is_balanced ? 'bg-emerald-50 text-emerald-800 border-b border-emerald-200' : 'bg-rose-50 text-rose-800 border-b border-rose-200'}`}>
                        <div className="flex items-center gap-2">
                            {summary.is_balanced ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
                            <span>
                                STATUS KESEIMBANGAN: <b>{summary.is_balanced ? 'SEIMBANG (BALANCED)' : 'TIDAK SEIMBANG (UNBALANCED)'}</b>
                            </span>
                        </div>
                        <div className="font-mono text-[11px]">
                            Mode: <b>{filterParams.pilcab === 'Y' ? reportHeader.agen_nama : 'KONSOLIDASI'}</b> &bull; Per <b>{reportHeader.per_tanggal}</b>
                        </div>
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-[#004b84] text-white font-black uppercase text-[10px] tracking-wider">
                                <th rowSpan={2} className="p-2.5 border-r border-sky-800 w-28">Kode Acc</th>
                                <th rowSpan={2} className="p-2.5 border-r border-sky-800 min-w-[200px]">Nama Account</th>
                                <th colSpan={2} className="p-2 border-r border-sky-800 text-center">Saldo Awal</th>
                                <th colSpan={2} className="p-2 border-r border-sky-800 text-center">Mutasi Bln Ini</th>
                                <th colSpan={2} className="p-2 border-r border-sky-800 text-center">Mutasi YTD</th>
                                <th colSpan={2} className="p-2 text-center bg-sky-900">Saldo Akhir</th>
                            </tr>
                            <tr className="bg-sky-800 text-sky-100 font-bold uppercase text-[10px]">
                                <th className="p-2 border-r border-sky-700 text-right">Debet</th>
                                <th className="p-2 border-r border-sky-700 text-right">Kredit</th>
                                <th className="p-2 border-r border-sky-700 text-right">Debet</th>
                                <th className="p-2 border-r border-sky-700 text-right">Kredit</th>
                                <th className="p-2 border-r border-sky-700 text-right">Debet</th>
                                <th className="p-2 border-r border-sky-700 text-right">Kredit</th>
                                <th className="p-2 border-r border-sky-800 text-right bg-sky-950">Debet</th>
                                <th className="p-2 text-right bg-sky-950">Kredit</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={10} className="p-10 text-center font-bold text-slate-400 animate-pulse">
                                        Sedang menghitung Neraca Saldo...
                                    </td>
                                </tr>
                            ) : reportData.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="p-10 text-center italic text-slate-400">
                                        Klik <b className="text-blue-600">PROSES LAPORAN</b> untuk menampilkan Neraca Saldo.
                                    </td>
                                </tr>
                            ) : (
                                reportData.map((item, idx) => (
                                    <tr key={`${item.ca_id}-${idx}`} className="hover:bg-sky-50/40 transition-colors">
                                        <td className="p-2.5 font-mono font-bold text-blue-700 border-r border-slate-100">{item.ca_id}</td>
                                        <td className="p-2.5 font-medium text-slate-800 border-r border-slate-100">{item.ca_name}</td>
                                        <td className="p-2.5 text-right font-mono border-r border-slate-100">{formatNum(item.saldo_awal_debet)}</td>
                                        <td className="p-2.5 text-right font-mono border-r border-slate-100">{formatNum(item.saldo_awal_kredit)}</td>
                                        <td className="p-2.5 text-right font-mono border-r border-slate-100">{formatNum(item.mutasi_debet)}</td>
                                        <td className="p-2.5 text-right font-mono border-r border-slate-100">{formatNum(item.mutasi_kredit)}</td>
                                        <td className="p-2.5 text-right font-mono border-r border-slate-100">{formatNum(item.mutasi_ytd_debet)}</td>
                                        <td className="p-2.5 text-right font-mono border-r border-slate-100">{formatNum(item.mutasi_ytd_kredit)}</td>
                                        <td className="p-2.5 text-right font-mono font-bold text-blue-900 bg-sky-50/50 border-r border-slate-100">{formatNum(item.saldo_debet)}</td>
                                        <td className="p-2.5 text-right font-mono font-bold text-slate-900 bg-sky-50/50">{formatNum(item.saldo_kredit)}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        {reportData.length > 0 && (
                            <tfoot className="bg-slate-900 text-white font-black text-[11px] font-mono">
                                <tr>
                                    <td colSpan={2} className="p-3 text-right uppercase font-sans tracking-wider">GRAND TOTAL :</td>
                                    <td className="p-3 text-right">{formatNum(summary.total_sa_debet)}</td>
                                    <td className="p-3 text-right">{formatNum(summary.total_sa_kredit)}</td>
                                    <td className="p-3 text-right">{formatNum(summary.total_mut_debet)}</td>
                                    <td className="p-3 text-right">{formatNum(summary.total_mut_kredit)}</td>
                                    <td className="p-3 text-right">{formatNum(summary.total_ytd_debet)}</td>
                                    <td className="p-3 text-right">{formatNum(summary.total_ytd_kredit)}</td>
                                    <td className="p-3 text-right bg-sky-700">{formatNum(summary.total_sk_debet)}</td>
                                    <td className="p-3 text-right bg-sky-700">{formatNum(summary.total_sk_kredit)}</td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>
        </div>
    );
};

export default CetakNeracaSaldo;