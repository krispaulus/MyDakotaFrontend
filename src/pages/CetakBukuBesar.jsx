import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useDarkMode } from '../context/DarkModeContext';
import { Search, Printer, FileSpreadsheet, BookOpen, RefreshCw, Building2, Eye, X } from 'lucide-react';
import Swal from 'sweetalert2';
import dakotaLogo from '../assets/new_logo 2.png';

const CetakBukuBesar = () => {
    const { isDarkMode } = useDarkMode();

    // Deteksi sesi cabang login (identik perilaku gl_t_bukubesar.asp)
    const activeAgenId = (localStorage.getItem('active_agen_id') || localStorage.getItem('active_cabang_id') || '').trim();
    const activeAgenNama = (localStorage.getItem('active_agen_nama') || localStorage.getItem('active_cabang_nama') || '').trim().toUpperCase();
    const isPusatUser = !activeAgenId || activeAgenId === '1' || activeAgenId === '001' || activeAgenNama.includes('PUSAT') || activeAgenNama.includes('HOLDING');

    const todayStr = new Date().toISOString().split('T')[0];
    const [filterParams, setFilterParams] = useState({
        tanggalStart: todayStr,
        tanggalEnd: todayStr,
        useAkun: false,
        akuna: '',
        akune: '',
        useCabang: !isPusatUser,
        cabang: isPusatUser ? '' : activeAgenId,
        piltrans: 'S' // "S" = Semua, "A" = Ada Transaksi Saja
    });

    const [agens, setAgens] = useState([]);
    const [searchCoaA, setSearchCoaA] = useState([]);
    const [searchCoaE, setSearchCoaE] = useState([]);
    const [akunaDisplay, setAkunaDisplay] = useState('');
    const [akuneDisplay, setAkuneDisplay] = useState('');
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState([]);
    const [reportHeader, setReportHeader] = useState({
        pt_nama: 'DAKOTA LOGISTIK INDONESIA',
        agen_nama: 'KONSOLIDASI',
        agen_alamat: 'Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi',
        agen_kota: 'BEKASI KOTA',
        agen_phone1: '(021) 8603278',
        agen_phone2: '(021) 86608589'
    });

    // Modal Pratinjau Voucher Jurnal saat No. Jurnal diklik (pengganti gl_t_jurnal_voucher_print.asp)
    const [voucherModal, setVoucherModal] = useState({ open: false, loading: false, header: null, details: [] });

    useEffect(() => {
        const loadAgens = async () => {
            try {
                const token = localStorage.getItem('token');
                const ptId = localStorage.getItem('pt_id') || 'C';
                const res = await api.get(`/agens?pt_id=${ptId}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setAgens(res.data?.data || []);
            } catch (err) {
                console.error('Gagal load daftar cabang:', err);
            }
        };
        loadAgens();
    }, []);

    const formatRp = (val) =>
        (Number(val) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // Live Search COA Awal
    const handleSearchCoaA = async (val) => {
        setAkunaDisplay(val);
        const codeOnly = val.split(' - ')[0].trim();
        setFilterParams(prev => ({ ...prev, akuna: codeOnly }));
        if (val.trim().length < 2) return setSearchCoaA([]);
        try {
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get(`/gl/search-coa`, { params: { caname: val, pt_id: ptId } });
            setSearchCoaA(res.data.data || []);
        } catch (err) {
            console.error('Gagal search COA:', err);
        }
    };

    // Live Search COA Akhir
    const handleSearchCoaE = async (val) => {
        setAkuneDisplay(val);
        const codeOnly = val.split(' - ')[0].trim();
        setFilterParams(prev => ({ ...prev, akune: codeOnly }));
        if (val.trim().length < 2) return setSearchCoaE([]);
        try {
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get(`/gl/search-coa`, { params: { caname: val, pt_id: ptId } });
            setSearchCoaE(res.data.data || []);
        } catch (err) {
            console.error('Gagal search COA:', err);
        }
    };

    // Fetch Laporan Buku Besar
    const fetchBukuBesar = async (e) => {
        if (e) e.preventDefault();
        if (filterParams.useAkun && (!filterParams.akuna.trim() || !filterParams.akune.trim())) {
            Swal.fire('Peringatan', 'Isi Account (Awal) dan S/D Account (Akhir) terlebih dahulu!', 'warning');
            return;
        }
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const params = {
                pt_id: ptId,
                tanggalStart: filterParams.tanggalStart,
                tanggalEnd: filterParams.tanggalEnd,
                piltrans: filterParams.piltrans
            };

            if (filterParams.useAkun) {
                params.akuna = filterParams.akuna.trim();
                params.akune = filterParams.akune.trim();
            }
            if (filterParams.useCabang && filterParams.cabang) {
                params.cabang = filterParams.cabang;
            }

            const res = await api.get('/gl/buku-besar-report', {
                params,
                headers: { Authorization: `Bearer ${token}` }
            });

            setReportData(res.data.data || []);
            if (res.data.header) setReportHeader(res.data.header);

            if (e) {
                Swal.fire({
                    title: 'BERHASIL',
                    text: `Ditemukan ${res.data.data?.length || 0} Akun COA Buku Besar`,
                    icon: 'success',
                    timer: 1400,
                    showConfirmButton: false
                });
            }
        } catch (err) {
            console.error('Gagal narik Buku Besar:', err);
            Swal.fire('Error', err.response?.data?.message || 'Gagal memuat laporan Buku Besar', 'error');
            setReportData([]);
        } finally {
            setLoading(false);
        }
    };

    // Lihat Detail Voucher Jurnal saat No. Jurnal diklik
    const handleOpenVoucherJurnal = async (noJurnal) => {
        if (!noJurnal || noJurnal === '-') return;
        setVoucherModal({ open: true, loading: true, header: null, details: [] });
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get(`/gl/jurnal/detail/${encodeURIComponent(noJurnal)}?pt_id=${ptId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setVoucherModal({
                open: true,
                loading: false,
                header: res.data?.header || { tjurh_no: noJurnal },
                details: res.data?.details || []
            });
        } catch (err) {
            setVoucherModal({ open: false, loading: false, header: null, details: [] });
            Swal.fire('Info', `Rincian jurnal ${noJurnal} tidak ditemukan.`, 'info');
        }
    };

    // Export Excel (.xls) persis format aplikasi lawas
    const exportToExcelReal = async () => {
        try {
            Swal.fire({
                title: 'MEMPROSES EXCEL',
                text: 'Sedang menyiapkan file Excel Buku Besar...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            const currentToken = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const queryParams = new URLSearchParams({
                pt_id: ptId,
                tanggalStart: filterParams.tanggalStart,
                tanggalEnd: filterParams.tanggalEnd,
                piltrans: filterParams.piltrans,
                akuna: filterParams.useAkun ? filterParams.akuna.trim() : '',
                akune: filterParams.useAkun ? filterParams.akune.trim() : '',
                cabang: filterParams.useCabang ? filterParams.cabang : ''
            }).toString();

            const response = await api.get(`/gl/export-buku-besar-xls?${queryParams}`, {
                headers: { Authorization: `Bearer ${currentToken}` },
                responseType: 'blob'
            });

            const blob = new Blob([response.data], { type: 'application/vnd.ms-excel' });
            const downloadUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.setAttribute('download', `BUKU_BESAR_${filterParams.tanggalStart}_s.d_${filterParams.tanggalEnd}.xls`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(downloadUrl);

            Swal.fire({
                title: 'EXPORT EXCEL BERHASIL',
                text: 'File Buku Besar .xls berhasil diunduh.',
                icon: 'success',
                timer: 1500,
                showConfirmButton: false
            });
        } catch (err) {
            console.error('Gagal export Excel Buku Besar:', err);
            Swal.fire('GAGAL EXPORT', 'Terjadi kesalahan saat mengunduh file Excel.', 'error');
        }
    };

    // Cetak Buku Besar Desain Modern (A4 Landscape)
    const handlePrintBukuBesar = () => {
        if (!reportData || reportData.length === 0) {
            Swal.fire({
                title: 'DATA KOSONG',
                text: 'Silakan klik PROSES LAPORAN terlebih dahulu sebelum mencetak.',
                icon: 'warning',
                confirmButtonColor: '#2563eb'
            });
            return;
        }

        const printWindow = window.open('', '_blank', 'width=1200,height=820');
        if (!printWindow) {
            Swal.fire('Popup Diblokir', 'Mohon izinkan popup browser untuk mencetak dokumen ini.', 'warning');
            return;
        }

        const todayFormatted = new Date().toLocaleDateString('id-ID', {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        const cabangTitle = filterParams.useCabang && filterParams.cabang
            ? (reportHeader.agen_nama || activeAgenNama || 'CABANG')
            : 'KONSOLIDASI';

        const totalAllDebet = reportData.reduce((acc, a) => acc + (Number(a.total_debet) || 0), 0);
        const totalAllKredit = reportData.reduce((acc, a) => acc + (Number(a.total_kredit) || 0), 0);

        const accountBlocksHtml = reportData.map(account => {
            const detailRows = (account.details && account.details.length > 0)
                ? account.details.map((det, idx) => `
                    <tr class="${idx % 2 === 1 ? 'row-alt' : ''}">
                        <td class="col-date">${det.tanggal || '-'}</td>
                        <td class="col-jurnal">${det.no_jurnal || '-'}</td>
                        <td class="col-ket">${det.keterangan || '-'}</td>
                        <td class="col-num">${formatRp(det.debet)}</td>
                        <td class="col-num">${formatRp(det.kredit)}</td>
                        <td class="col-num font-semibold">${formatRp(det.saldo)}</td>
                    </tr>
                `).join('')
                : `
                    <tr>
                        <td colspan="6" class="empty-mutasi">Tidak ada mutasi transaksi pada periode ini</td>
                    </tr>
                `;

            return `
                <tbody class="account-group">
                    <tr class="acc-header-row">
                        <td colspan="3">
                            <span class="coa-badge">${account.ca_id}</span>
                            <span class="coa-title">${account.ca_name}</span>
                            <span class="coa-type">(${account.ca_jenis === 'K' ? 'Kredit' : 'Debet'})</span>
                        </td>
                        <td class="col-num"><span class="lbl-sa">Saldo Awal:</span> ${formatRp(account.saldo_awal_debet)}</td>
                        <td class="col-num"><span class="lbl-sa">Kredit:</span> ${formatRp(account.saldo_awal_kredit)}</td>
                        <td class="col-num font-bold">${formatRp(account.saldo_awal)}</td>
                    </tr>
                    ${detailRows}
                    <tr class="acc-footer-row">
                        <td colspan="3" class="text-right">Saldo Akhir &mdash; <b>${account.ca_id} (${account.ca_name})</b> :</td>
                        <td class="col-num">${formatRp(account.total_debet)}</td>
                        <td class="col-num">${formatRp(account.total_kredit)}</td>
                        <td class="col-num saldo-final">${formatRp(account.saldo_akhir)}</td>
                    </tr>
                </tbody>
            `;
        }).join('');

        printWindow.document.write(`
            <!DOCTYPE html>
            <html lang="id">
            <head>
                <meta charset="UTF-8">
                <title>Buku Besar - ${filterParams.tanggalStart} s/d ${filterParams.tanggalEnd}</title>
                <style>
                    @page {
                        size: A4 landscape;
                        margin: 9mm 10mm;
                    }
                    * {
                        box-sizing: border-box;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    body {
                        font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
                        font-size: 10px;
                        color: #1e293b;
                        background: #f1f5f9;
                        margin: 0;
                        padding: 0;
                    }
                    /* Toolbar Cetak Modern (Hilang saat Print) */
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
                    .toolbar-info {
                        font-size: 11px;
                        color: #cbd5e1;
                    }
                    .toolbar-info b {
                        color: #fff;
                    }
                    .toolbar-actions {
                        display: flex;
                        gap: 8px;
                    }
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

                    /* Lembar Dokumen */
                    .sheet {
                        max-width: 1180px;
                        margin: 16px auto;
                        background: #ffffff;
                        padding: 20px 24px;
                        border-radius: 12px;
                        box-shadow: 0 4px 20px rgba(15, 23, 42, 0.08);
                    }
                    .doc-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: flex-start;
                        border-bottom: 2.5px solid #004b84;
                        padding-bottom: 10px;
                        margin-bottom: 12px;
                    }
                    .company-name {
                        font-size: 14px;
                        font-weight: 900;
                        color: #004b84;
                        letter-spacing: 0.5px;
                    }
                    .company-addr {
                        font-size: 9.5px;
                        color: #475569;
                        line-height: 1.35;
                        margin-top: 2px;
                    }
                    .logo-wrap img {
                        height: 42px;
                        width: auto;
                        object-fit: contain;
                    }
                    .report-title-box {
                        text-align: center;
                        margin-bottom: 10px;
                    }
                    .report-title {
                        font-size: 16px;
                        font-weight: 900;
                        color: #0f172a;
                        letter-spacing: 1px;
                    }
                    .report-subtitle {
                        display: inline-block;
                        margin-top: 3px;
                        padding: 2px 12px;
                        background: #e0f2fe;
                        color: #0369a1;
                        border-radius: 999px;
                        font-size: 10px;
                        font-weight: 800;
                        letter-spacing: 0.5px;
                    }
                    .report-period {
                        font-size: 10.5px;
                        font-weight: 700;
                        color: #334155;
                        margin-top: 4px;
                    }
                    .meta-bar {
                        display: flex;
                        justify-content: space-between;
                        font-size: 9px;
                        color: #64748b;
                        margin-bottom: 8px;
                    }

                    /* Tabel Buku Besar */
                    table.ledger-table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 9.5px;
                    }
                    table.ledger-table thead th {
                        background: #004b84;
                        color: #ffffff;
                        font-weight: 700;
                        text-transform: uppercase;
                        letter-spacing: 0.4px;
                        padding: 7px 8px;
                        border: 1px solid #003a66;
                        font-size: 9px;
                    }
                    .account-group {
                        page-break-inside: auto;
                    }
                    .acc-header-row td {
                        background: #f1f5f9;
                        border-top: 1.5px solid #94a3b8;
                        border-bottom: 1px solid #cbd5e1;
                        border-left: 1px solid #e2e8f0;
                        border-right: 1px solid #e2e8f0;
                        padding: 6px 8px;
                        color: #0f172a;
                    }
                    .coa-badge {
                        display: inline-block;
                        font-family: 'Courier New', Courier, monospace;
                        font-weight: 800;
                        font-size: 10px;
                        background: #004b84;
                        color: #fff;
                        padding: 1.5px 6px;
                        border-radius: 4px;
                        margin-right: 6px;
                    }
                    .coa-title {
                        font-weight: 800;
                        font-size: 10px;
                        text-transform: uppercase;
                    }
                    .coa-type {
                        font-size: 8.5px;
                        color: #64748b;
                        margin-left: 4px;
                    }
                    .lbl-sa {
                        font-size: 8.5px;
                        color: #64748b;
                        font-weight: 600;
                    }
                    table.ledger-table tbody td {
                        padding: 4.5px 8px;
                        border-left: 1px solid #e2e8f0;
                        border-right: 1px solid #e2e8f0;
                        border-bottom: 1px solid #f1f5f9;
                        vertical-align: top;
                    }
                    tr.row-alt td {
                        background-color: #fafcff;
                    }
                    .col-date {
                        width: 9%;
                        text-align: center;
                        font-family: 'Courier New', Courier, monospace;
                        color: #334155;
                    }
                    .col-jurnal {
                        width: 13%;
                        font-family: 'Courier New', Courier, monospace;
                        font-weight: 700;
                        color: #0369a1;
                    }
                    .col-ket {
                        width: 42%;
                        color: #1e293b;
                    }
                    .col-num {
                        width: 12%;
                        text-align: right;
                        font-family: 'Courier New', Courier, monospace;
                    }
                    .font-semibold { font-weight: 600; }
                    .font-bold { font-weight: 700; }
                    .text-right { text-align: right; }
                    .empty-mutasi {
                        text-align: center;
                        font-style: italic;
                        color: #94a3b8;
                        padding: 5px 8px !important;
                    }
                    .acc-footer-row td {
                        background: #e2e8f0;
                        border-top: 1px solid #94a3b8;
                        border-bottom: 1.5px solid #64748b;
                        border-left: 1px solid #cbd5e1;
                        border-right: 1px solid #cbd5e1;
                        padding: 5.5px 8px;
                        font-weight: 700;
                        color: #0f172a;
                    }
                    .saldo-final {
                        background: #dbeafe !important;
                        color: #1e3a8a !important;
                        font-weight: 900 !important;
                    }
                    .grand-footer td {
                        background: #0f172a;
                        color: #ffffff;
                        padding: 7px 8px;
                        font-weight: 800;
                        border: 1px solid #0f172a;
                    }
                    .doc-note {
                        margin-top: 12px;
                        font-size: 8.5px;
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
                        Pratinjau Cetak <b>BUKU BESAR (${cabangTitle})</b> &mdash; Periode <b>${filterParams.tanggalStart}</b> s/d <b>${filterParams.tanggalEnd}</b> (${reportData.length} Akun)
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
                        <div class="report-title">BUKU BESAR (GENERAL LEDGER)</div>
                        <div class="report-subtitle">${cabangTitle.toUpperCase()}</div>
                        <div class="report-period">PERIODE : ${filterParams.tanggalStart} s/d ${filterParams.tanggalEnd}</div>
                    </div>

                    <div class="meta-bar">
                        <span>Filter Transaksi: <b>${filterParams.piltrans === 'A' ? 'Ada Transaksi Saja' : 'Semua Akun Aktif'}</b>${filterParams.useAkun ? ` &bull; Akun: <b>${filterParams.akuna} s/d ${filterParams.akune}</b>` : ''}</span>
                        <span>Tanggal Cetak: <b>${todayFormatted}</b></span>
                    </div>

                    <table class="ledger-table">
                        <thead>
                            <tr>
                                <th style="width: 9%;">Tanggal</th>
                                <th style="width: 13%;">No. Jurnal</th>
                                <th style="width: 42%;">Keterangan</th>
                                <th style="width: 12%; text-align: right;">Debet</th>
                                <th style="width: 12%; text-align: right;">Kredit</th>
                                <th style="width: 12%; text-align: right;">Saldo</th>
                            </tr>
                        </thead>
                        ${accountBlocksHtml}
                        <tfoot>
                            <tr class="grand-footer">
                                <td colspan="3" class="text-right">TOTAL KESELURUHAN MUTASI + SALDO AWAL (${reportData.length} AKUN) :</td>
                                <td class="col-num">${formatRp(totalAllDebet)}</td>
                                <td class="col-num">${formatRp(totalAllKredit)}</td>
                                <td class="col-num">&mdash;</td>
                            </tr>
                        </tfoot>
                    </table>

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

    return (
        <div className={`p-6 space-y-6 min-h-screen ${isDarkMode ? 'bg-gray-900 text-white' : 'bg-slate-50 text-slate-800'}`}>
            {/* Header Page */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                    <h1 className="text-base font-black uppercase tracking-wider text-blue-600 flex items-center gap-2">
                        <BookOpen size={20} /> CETAK BUKU BESAR
                    </h1>
                    <p className="text-[11px] text-slate-400 font-medium">
                        Modul cetak dan eksport mutasi saldo awal, mutasi jurnal berjalan, serta saldo akhir seluruh akun Chart of Accounts (COA).
                    </p>
                </div>
            </div>

            {/* PANEL FILTER LENGKAP (IDENTIK FUNGSI ASP LAWAS) */}
            <div className={`p-5 rounded-2xl border shadow-xs space-y-4 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center gap-2 text-blue-600 font-black tracking-wider border-b border-slate-100 pb-2 text-xs">
                    <Search size={16} />
                    <span>PANEL FILTER LAPORAN BUKU BESAR</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-5 text-xs">
                    {/* Tanggal Awal */}
                    <div className="space-y-1.5">
                        <label className="font-bold text-slate-600 uppercase block">Tanggal Awal</label>
                        <input
                            type="date"
                            value={filterParams.tanggalStart}
                            onChange={e => setFilterParams({ ...filterParams, tanggalStart: e.target.value })}
                            className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 outline-none focus:border-blue-500"
                        />
                    </div>

                    {/* Sampai Tanggal */}
                    <div className="space-y-1.5">
                        <label className="font-bold text-slate-600 uppercase block">Sampai Tanggal</label>
                        <input
                            type="date"
                            value={filterParams.tanggalEnd}
                            onChange={e => setFilterParams({ ...filterParams, tanggalEnd: e.target.value })}
                            className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 outline-none focus:border-blue-500"
                        />
                    </div>

                    {/* Filter Agen / Cabang (Identik gl_t_bukubesar.asp) */}
                    <div className="space-y-1.5">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-600 uppercase">
                            <input
                                type="checkbox"
                                checked={filterParams.useCabang}
                                disabled={!isPusatUser}
                                onChange={e => setFilterParams({
                                    ...filterParams,
                                    useCabang: e.target.checked,
                                    cabang: e.target.checked ? (filterParams.cabang || activeAgenId || (agens[0]?.agen_id || '')) : ''
                                })}
                                className="rounded text-blue-600 cursor-pointer"
                            />
                            <Building2 size={13} className="text-blue-600" /> Agen / Cabang
                        </label>
                        <select
                            disabled={!filterParams.useCabang || !isPusatUser}
                            value={filterParams.cabang}
                            onChange={e => setFilterParams({ ...filterParams, cabang: e.target.value })}
                            className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-bold text-slate-900 disabled:opacity-50 outline-none focus:border-blue-500"
                        >
                            {isPusatUser ? (
                                <>
                                    <option value="">-- KONSOLIDASI (SEMUA CABANG) --</option>
                                    {agens.map((a, idx) => (
                                        <option key={`${a.agen_id}-${idx}`} value={a.agen_id}>
                                            {a.agen_nama}
                                        </option>
                                    ))}
                                </>
                            ) : (
                                <option value={activeAgenId}>{activeAgenNama || activeAgenId}</option>
                            )}
                        </select>
                    </div>

                    {/* Pilihan Transaksi */}
                    <div className="space-y-1.5">
                        <label className="font-bold text-slate-600 uppercase block">Pilihan Transaksi</label>
                        <div className="flex items-center gap-4 pt-2.5">
                            <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                                <input
                                    type="radio"
                                    name="piltrans"
                                    value="S"
                                    checked={filterParams.piltrans === 'S'}
                                    onChange={e => setFilterParams({ ...filterParams, piltrans: e.target.value })}
                                /> Semua
                            </label>
                            <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                                <input
                                    type="radio"
                                    name="piltrans"
                                    value="A"
                                    checked={filterParams.piltrans === 'A'}
                                    onChange={e => setFilterParams({ ...filterParams, piltrans: e.target.value })}
                                /> Ada Transaksi Saja
                            </label>
                        </div>
                    </div>
                </div>

                {/* Filter Rentang Account COA */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs pt-2 border-t border-slate-100">
                    <div className="space-y-1.5 relative">
                        <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-600 uppercase">
                            <input
                                type="checkbox"
                                checked={filterParams.useAkun}
                                onChange={e => setFilterParams({ ...filterParams, useAkun: e.target.checked })}
                                className="rounded text-blue-600 cursor-pointer"
                            />
                            Account (Awal)
                        </label>
                        <input
                            type="text"
                            placeholder="Ketik Kode / Nama Akun Awal..."
                            disabled={!filterParams.useAkun}
                            value={akunaDisplay}
                            onChange={e => handleSearchCoaA(e.target.value)}
                            onBlur={() => setTimeout(() => setSearchCoaA([]), 180)}
                            className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-mono font-bold text-slate-900 uppercase disabled:opacity-40 outline-none focus:border-blue-500"
                        />
                        {searchCoaA.length > 0 && (
                            <div className="absolute z-50 bg-white border border-slate-300 rounded-lg shadow-xl w-full max-h-44 overflow-y-auto mt-1">
                                {searchCoaA.map((item, idx) => (
                                    <div
                                        key={`${item.ca_id}-${idx}`}
                                        onMouseDown={() => {
                                            setFilterParams(prev => ({ ...prev, akuna: item.ca_id }));
                                            setAkunaDisplay(`${item.ca_id} - ${item.ca_name}`);
                                            setSearchCoaA([]);
                                        }}
                                        className="p-2 hover:bg-blue-50 cursor-pointer text-[11px] font-mono border-b border-slate-100"
                                    >
                                        <b className="text-blue-700">{item.ca_id}</b> - {item.ca_name}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="space-y-1.5 relative">
                        <label className="font-bold text-slate-600 uppercase block pt-0.5">S/D Account (Akhir)</label>
                        <input
                            type="text"
                            placeholder="Ketik Kode / Nama Akun Akhir..."
                            disabled={!filterParams.useAkun}
                            value={akuneDisplay}
                            onChange={e => handleSearchCoaE(e.target.value)}
                            onBlur={() => setTimeout(() => setSearchCoaE([]), 180)}
                            className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-mono font-bold text-slate-900 uppercase disabled:opacity-40 outline-none focus:border-blue-500"
                        />
                        {searchCoaE.length > 0 && (
                            <div className="absolute z-50 bg-white border border-slate-300 rounded-lg shadow-xl w-full max-h-44 overflow-y-auto mt-1">
                                {searchCoaE.map((item, idx) => (
                                    <div
                                        key={`${item.ca_id}-${idx}`}
                                        onMouseDown={() => {
                                            setFilterParams(prev => ({ ...prev, akune: item.ca_id }));
                                            setAkuneDisplay(`${item.ca_id} - ${item.ca_name}`);
                                            setSearchCoaE([]);
                                        }}
                                        className="p-2 hover:bg-blue-50 cursor-pointer text-[11px] font-mono border-b border-slate-100"
                                    >
                                        <b className="text-blue-700">{item.ca_id}</b> - {item.ca_name}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={fetchBukuBesar}
                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-bold rounded-xl text-xs uppercase tracking-wider shadow-xs cursor-pointer flex items-center gap-2 transition"
                        >
                            <RefreshCw size={14} /> PROSES LAPORAN
                        </button>
                        <button
                            type="button"
                            onClick={handlePrintBukuBesar}
                            className="px-4 py-2.5 bg-[#004b84] hover:bg-sky-900 text-white font-bold rounded-xl text-xs uppercase tracking-wider cursor-pointer flex items-center gap-2 transition shadow-xs"
                        >
                            <Printer size={14} /> CETAK BUKU BESAR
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

            {/* TAMPILAN LAPORAN BUKU BESAR */}
            <div className="space-y-5">
                {loading ? (
                    <div className="p-10 text-center font-bold text-slate-500 animate-pulse bg-white rounded-2xl border border-slate-200">
                        Sedang menghitung saldo awal & mutasi jurnal Buku Besar...
                    </div>
                ) : reportData.length === 0 ? (
                    <div className="p-10 text-center font-bold text-slate-400 bg-white rounded-2xl border border-slate-200">
                        Silakan klik <b className="text-blue-600">PROSES LAPORAN</b> untuk menampilkan data Buku Besar.
                    </div>
                ) : (
                    reportData.map((account, index) => (
                        <div key={`${account.ca_id}-${index}`} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                            {/* Header Akun */}
                            <div className="bg-slate-100 p-4 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3 text-xs font-bold">
                                <div className="flex gap-3 items-center">
                                    <span className="font-mono text-white font-black text-xs bg-[#004b84] px-2.5 py-1 rounded-md">
                                        {account.ca_id}
                                    </span>
                                    <span className="uppercase text-slate-800 text-sm">{account.ca_name}</span>
                                    <span className="text-[11px] text-slate-400 font-semibold">
                                        ({account.ca_jenis === 'K' ? 'Normal: Kredit' : 'Normal: Debet'})
                                    </span>
                                </div>
                                <div className="flex items-center gap-4 text-slate-600 font-mono">
                                    <span>SA Debet: <b className="text-slate-900">Rp {formatRp(account.saldo_awal_debet)}</b></span>
                                    <span>SA Kredit: <b className="text-slate-900">Rp {formatRp(account.saldo_awal_kredit)}</b></span>
                                    <span className="bg-blue-50 text-blue-800 px-2.5 py-1 rounded border border-blue-200">
                                        Saldo Awal: <b>Rp {formatRp(account.saldo_awal)}</b>
                                    </span>
                                </div>
                            </div>

                            {/* Tabel Mutasi Detail */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase text-[11px]">
                                        <tr>
                                            <th className="p-3 w-28">TANGGAL</th>
                                            <th className="p-3 w-40">NO. JURNAL</th>
                                            <th className="p-3">KETERANGAN</th>
                                            <th className="p-3 text-right w-36">DEBET</th>
                                            <th className="p-3 text-right w-36">KREDIT</th>
                                            <th className="p-3 text-right w-40">SALDO</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                                        {account.details && account.details.length > 0 ? (
                                            account.details.map((det, dIdx) => (
                                                <tr key={dIdx} className="hover:bg-sky-50/50 transition-colors">
                                                    <td className="p-3 font-mono">{det.tanggal}</td>
                                                    <td className="p-3 font-mono">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenVoucherJurnal(det.no_jurnal)}
                                                            className="text-blue-600 hover:text-blue-800 hover:underline font-bold inline-flex items-center gap-1 cursor-pointer"
                                                            title="Lihat Voucher Jurnal"
                                                        >
                                                            {det.no_jurnal} <Eye size={12} />
                                                        </button>
                                                    </td>
                                                    <td className="p-3">{det.keterangan}</td>
                                                    <td className="p-3 text-right font-mono font-bold text-blue-700">
                                                        {formatRp(det.debet)}
                                                    </td>
                                                    <td className="p-3 text-right font-mono font-bold text-slate-800">
                                                        {formatRp(det.kredit)}
                                                    </td>
                                                    <td className="p-3 text-right font-mono font-bold text-emerald-700">
                                                        {formatRp(det.saldo)}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan="6" className="p-3 text-center italic text-slate-400">
                                                    Tidak ada mutasi transaksi pada periode ini.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                    {/* Footer Saldo Akhir Akun */}
                                    <tfoot className="bg-slate-50 font-black text-xs border-t border-slate-200">
                                        <tr>
                                            <td colSpan="3" className="p-3 text-right uppercase">Saldo Akhir (Saldo Awal + Mutasi):</td>
                                            <td className="p-3 text-right font-mono text-blue-700">
                                                Rp {formatRp(account.total_debet)}
                                            </td>
                                            <td className="p-3 text-right font-mono text-slate-800">
                                                Rp {formatRp(account.total_kredit)}
                                            </td>
                                            <td className="p-3 text-right font-mono text-sm bg-blue-50 text-blue-900">
                                                Rp {formatRp(account.saldo_akhir)}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* MODAL PRATINJAU VOUCHER JURNAL (PENGGANTI gl_t_jurnal_voucher_print.asp) */}
            {voucherModal.open && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200">
                        <div className="px-6 py-4 bg-[#004b84] text-white flex justify-between items-center">
                            <span className="font-black text-xs uppercase tracking-wider">
                                Rincian Voucher Jurnal &mdash; {voucherModal.header?.tjurh_no || ''}
                            </span>
                            <button
                                type="button"
                                onClick={() => setVoucherModal({ open: false, loading: false, header: null, details: [] })}
                                className="p-1 rounded-full hover:bg-white/20 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="p-6 text-xs space-y-4 max-h-[80vh] overflow-y-auto">
                            {voucherModal.loading ? (
                                <div className="py-10 text-center text-slate-500 font-bold">Memuat rincian jurnal...</div>
                            ) : (
                                <>
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-2 gap-2">
                                        <div><span className="text-slate-400 font-bold">No. Jurnal:</span> <b className="font-mono text-blue-700">{voucherModal.header?.tjurh_no}</b></div>
                                        <div><span className="text-slate-400 font-bold">Tanggal:</span> <b className="font-mono">{String(voucherModal.header?.tjurh_tanggal || '').split('T')[0]}</b></div>
                                        <div className="col-span-2"><span className="text-slate-400 font-bold">Keterangan:</span> <b>{voucherModal.header?.tjurh_keterangan || '-'}</b></div>
                                    </div>
                                    <table className="w-full border-collapse border border-slate-300 text-xs">
                                        <thead className="bg-[#004b84] text-white font-bold uppercase text-[10px]">
                                            <tr>
                                                <th className="p-2 border border-slate-300">Kode Akun</th>
                                                <th className="p-2 border border-slate-300">Nama Akun</th>
                                                <th className="p-2 border border-slate-300">Keterangan</th>
                                                <th className="p-2 border border-slate-300 text-right">Debet</th>
                                                <th className="p-2 border border-slate-300 text-right">Kredit</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {voucherModal.details.map((d, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50">
                                                    <td className="p-2 border border-slate-200 font-mono font-bold text-blue-700">{d.tjurd_acccode}</td>
                                                    <td className="p-2 border border-slate-200 font-bold uppercase">{d.sakun_nama}</td>
                                                    <td className="p-2 border border-slate-200">{d.tjurd_keterangan}</td>
                                                    <td className="p-2 border border-slate-200 text-right font-mono">{formatRp(d.tjurd_debet)}</td>
                                                    <td className="p-2 border border-slate-200 text-right font-mono">{formatRp(d.tjurd_kredit)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CetakBukuBesar;