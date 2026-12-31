import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useDarkMode } from '../context/DarkModeContext';
import {
    FileText, Search, Printer, Calendar, Building, User, Layers,
    Wallet, TrendingUp, ArrowDownLeft, ArrowUpRight, CheckCircle2, Filter
} from 'lucide-react';
import Swal from 'sweetalert2';
import dakotaLogo from '../assets/new_logo 2.png';

const MutasiPiutang = () => {
    const { isDarkMode } = useDarkMode();
    const [loading, setLoading] = useState(false);
    const [agens, setAgens] = useState([]);
    const [customers, setCustomers] = useState([]);

    // Filter State
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    });
    const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [cabangId, setCabangId] = useState('ALL');
    const [custId, setCustId] = useState('ALL');
    const [modeLaporan, setModeLaporan] = useState('1'); // 1 = Detail, 2 = Rekap, 3 = Kartu

    // Result Data
    const [reportData, setReportData] = useState([]);

    const [tableSearch, setTableSearch] = useState('');

    // Helper format angka konsisten (2 desimal agar sejajar secara vertikal)
    const formatAngka = (val) =>
        Number(val || 0).toLocaleString('id-ID', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

    // Filter cepat di sisi client untuk Mode 1, 2, dan 3
    const filteredReportData = (Array.isArray(reportData) ? reportData : []).filter((item) => {
        const q = tableSearch.trim().toLowerCase();
        if (!q) return true;
        return (
            String(item.cust_name || '').toLowerCase().includes(q) ||
            String(item.cust_id || '').toLowerCase().includes(q) ||
            String(item.cabang_nama || '').toLowerCase().includes(q)
        );
    });

    // Fetch Master Options
    useEffect(() => {
        const fetchOptions = async () => {
            try {
                const token = localStorage.getItem('token');
                const ptId = localStorage.getItem('pt_id') || 'C';

                // Fetch Agen
                const resAgens = await api.get(`/agens?pt_id=${ptId}`, {
                    headers: { Authorization: `Bearer ${token}` }
                }).catch(() => ({ data: { data: [] } }));
                setAgens(resAgens.data?.data || []);

                // Fetch Customer
                let resCust;
                try {
                    resCust = await api.get(`/customers?pt_id=${ptId}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                } catch {
                    resCust = await api.get(`/marketing/customers?pt_id=${ptId}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    }).catch(() => ({ data: { data: [] } }));
                }

                setCustomers(resCust.data?.data || resCust.data?.customers || []);
            } catch (err) {
                console.error("Gagal load filter master:", err);
            }
        };
        fetchOptions();
    }, []);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';

            const res = await api.get('/piutang/mutasi-piutang', {
                params: {
                    pt_id: ptId,
                    start_date: startDate,
                    end_date: endDate,
                    cabang_id: cabangId,
                    cust_id: custId,
                    mode: modeLaporan
                },
                headers: { Authorization: `Bearer ${token}` }
            });

            // Normalisasi array secara aman
            const raw = res.data?.data;
            const dataArr = Array.isArray(raw) ? raw : (raw?.items || raw?.groups || []);
            setReportData(dataArr);
        } catch (err) {
            console.error("Gagal load mutasi piutang:", err);
            Swal.fire('Error', 'Gagal memuat data mutasi piutang.', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchReport();
    }, [modeLaporan]);

    // 🖨️ CETAK DOKUMEN MUTASI PIUTANG (DENGAN BASE64 LOGO DAKOTA & LANDSCAPE RESMI)
    const handlePrint = async () => {
        const currentData = Array.isArray(reportData)
            ? reportData
            : (reportData?.items || reportData?.groups || []);

        if (!currentData || currentData.length === 0) {
            Swal.fire({
                title: 'DATA KOSONG',
                text: 'Silakan klik PROSES FILTER terlebih dahulu sebelum mencetak.',
                icon: 'warning',
                confirmButtonColor: '#2563eb'
            });
            return;
        }

        // 🖼️ Convert Asset Logo ke DataURL Base64 agar pasti muncul di about:blank
        let base64Logo = '';
        try {
            const logoImg = new Image();
            logoImg.src = dakotaLogo;
            await new Promise((resolve) => {
                if (logoImg.complete) {
                    resolve();
                } else {
                    logoImg.onload = () => resolve();
                    logoImg.onerror = () => resolve();
                }
            });

            if (logoImg.naturalWidth > 0) {
                const canvas = document.createElement('canvas');
                canvas.width = logoImg.naturalWidth;
                canvas.height = logoImg.naturalHeight;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(logoImg, 0, 0);
                base64Logo = canvas.toDataURL('image/png');
            }
        } catch {
            base64Logo = dakotaLogo;
        }

        const printWindow = window.open('', '_blank', 'width=1150,height=800');
        if (!printWindow) {
            Swal.fire('Popup Diblokir', 'Mohon izinkan popup browser untuk mencetak dokumen ini.', 'warning');
            return;
        }

        const todayFormatted = new Date().toLocaleDateString('id-ID', {
            day: '2-digit', month: '2-digit', year: 'numeric'
        });

        const selectedCabang = agens.find(a => String(a.agen_id) === String(cabangId));
        const namaCabang = cabangId === 'ALL' ? 'KONSOLIDASI (SEMUA CABANG)' : (selectedCabang?.agen_nama || 'CABANG ' + cabangId);

        let judulLaporan = 'LAPORAN MUTASI PIUTANG DETAIL';
        if (modeLaporan === '2') judulLaporan = 'LAPORAN REKAP MUTASI PIUTANG PELANGGAN';
        if (modeLaporan === '3') judulLaporan = 'LAPORAN KARTU PIUTANG PELANGGAN';

        let tabelHtml = '';

        // 1. FORMAT DETAIL TRANSAKSI
        if (modeLaporan === '1') {
            tabelHtml = currentData.map((group) => {
                const rows = (group.details || []).map(d => `
                    <tr style="font-family: monospace; font-size: 10px;">
                        <td style="border: 1px solid #000; padding: 5px;">${d.tanggal || '-'}</td>
                        <td style="border: 1px solid #000; padding: 5px; font-weight: bold;">${d.no_bukti || '-'}</td>
                        <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(d.invoice_nominal) || 0).toLocaleString('id-ID')}</td>
                        <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(d.total_terbayar) || 0).toLocaleString('id-ID')}</td>
                        <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(d.pengurang_piutang) || 0).toLocaleString('id-ID')}</td>
                        <td style="border: 1px solid #000; padding: 5px; text-align: right; font-weight: bold;">${(Number(d.bayar_kwitansi) || 0).toLocaleString('id-ID')}</td>
                        <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(d.selisih_penambah) || 0).toLocaleString('id-ID')}</td>
                    </tr>
                `).join('');

                return `
                    <div style="margin-bottom: 20px; page-break-inside: avoid;">
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr style="background-color: #f1f5f9; font-weight: bold; font-size: 11px;">
                                <td colspan="5" style="border: 1px solid #000; padding: 6px;">
                                    <b>CUSTOMER:</b> ${group.cust_name || '-'} [${group.cust_id || '-'}]
                                </td>
                                <td colspan="2" style="border: 1px solid #000; padding: 6px; text-align: right; font-family: monospace;">
                                    Saldo Awal: Rp ${(Number(group.saldo_awal) || 0).toLocaleString('id-ID')}
                                </td>
                            </tr>
                            <tr style="background-color: #cfcfcf; font-weight: bold; font-size: 10px; text-align: center;">
                                <th style="border: 1px solid #000; padding: 6px; width: 12%;">TANGGAL</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 18%;">NO. BUKTI</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 14%; text-align: right;">INVOICE (RP)</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 14%; text-align: right;">TOTAL TERBAYAR (RP)</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 14%; text-align: right;">PENGURANG (RP)</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 14%; text-align: right;">KWITANSI (RP)</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 14%; text-align: right;">SELISIH (RP)</th>
                            </tr>
                            <tbody>
                                ${rows || `<tr><td colspan="7" style="border: 1px solid #000; padding: 7px; text-align: center; font-style: italic; color: #555;">Tidak ada mutasi transaksi pada periode ini.</td></tr>`}
                            </tbody>
                            <tfoot>
                                <tr style="font-weight: bold; background-color: #f8fafc; font-size: 10px; font-family: monospace;">
                                    <td colspan="2" style="border: 1px solid #000; padding: 5px; text-align: right;">SUBTOTAL :</td>
                                    <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(group.subtotal_invoice) || 0).toLocaleString('id-ID')}</td>
                                    <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(group.subtotal_terbayar) || 0).toLocaleString('id-ID')}</td>
                                    <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(group.subtotal_potongan) || 0).toLocaleString('id-ID')}</td>
                                    <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(group.subtotal_kwitansi) || 0).toLocaleString('id-ID')}</td>
                                    <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(group.subtotal_penambah) || 0).toLocaleString('id-ID')}</td>
                                </tr>
                                <tr style="font-weight: bold; background-color: #e2e8f0; font-size: 11px; font-family: monospace;">
                                    <td colspan="5" style="border: 1px solid #000; padding: 6px; text-align: right;">SALDO AKHIR CUSTOMER :</td>
                                    <td colspan="2" style="border: 1px solid #000; padding: 6px; text-align: right;">
                                        Rp ${(Number(group.saldo_akhir) || 0).toLocaleString('id-ID')}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                `;
            }).join('');
        }

        // 2. FORMAT REKAP PELANGGAN
        else if (modeLaporan === '2') {
            const rows = currentData.map((row, idx) => `
                <tr style="font-family: monospace; font-size: 10px;">
                    <td style="border: 1px solid #000; padding: 5px; text-align: center;">${idx + 1}</td>
                    <td style="border: 1px solid #000; padding: 5px;">${row.cabang_nama || '-'}</td>
                    <td style="border: 1px solid #000; padding: 5px; font-weight: bold;">${row.cust_id || '-'}</td>
                    <td style="border: 1px solid #000; padding: 5px; font-family: sans-serif;">${row.cust_name || '-'}</td>
                    <td style="border: 1px solid #000; padding: 5px; text-align: right;">${(Number(row.saldo_awal) || 0).toLocaleString('id-ID')}</td>
                    <td style="border: 1px solid #000; padding: 5px; text-align: right; font-weight: bold;">${(Number(row.transaksi) || 0).toLocaleString('id-ID')}</td>
                    <td style="border: 1px solid #000; padding: 5px; text-align: right; font-weight: bold;">${(Number(row.pembayaran) || 0).toLocaleString('id-ID')}</td>
                    <td style="border: 1px solid #000; padding: 5px; text-align: right; font-weight: bold;">Rp ${(Number(row.saldo_akhir) || 0).toLocaleString('id-ID')}</td>
                </tr>
            `).join('');

            tabelHtml = `
                <table style="width: 100%; border-collapse: collapse;">
                    <thead>
                        <tr style="background-color: #cfcfcf; font-weight: bold; font-size: 10px; text-align: center;">
                            <th style="border: 1px solid #000; padding: 6px; width: 4%;">NO</th>
                            <th style="border: 1px solid #000; padding: 6px; width: 14%;">CABANG</th>
                            <th style="border: 1px solid #000; padding: 6px; width: 12%;">KODE</th>
                            <th style="border: 1px solid #000; padding: 6px; width: 28%;">NAMA PELANGGAN</th>
                            <th style="border: 1px solid #000; padding: 6px; width: 10%; text-align: right;">SALDO AWAL</th>
                            <th style="border: 1px solid #000; padding: 6px; width: 10%; text-align: right;">TRANSAKSI</th>
                            <th style="border: 1px solid #000; padding: 6px; width: 10%; text-align: right;">PEMBAYARAN</th>
                            <th style="border: 1px solid #000; padding: 6px; width: 12%; text-align: right;">SALDO AKHIR</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows}
                    </tbody>
                    <tfoot>
                        <tr style="background-color: #ebebeb; font-weight: bold; font-size: 11px; font-family: monospace;">
                            <td colspan="4" style="border: 1px solid #000; padding: 6px; text-align: center;">GRAND TOTAL :</td>
                            <td style="border: 1px solid #000; padding: 6px; text-align: right;">${grand.awal.toLocaleString('id-ID')}</td>
                            <td style="border: 1px solid #000; padding: 6px; text-align: right;">${grand.trans.toLocaleString('id-ID')}</td>
                            <td style="border: 1px solid #000; padding: 6px; text-align: right;">${grand.bayar.toLocaleString('id-ID')}</td>
                            <td style="border: 1px solid #000; padding: 6px; text-align: right;">Rp ${grand.akhir.toLocaleString('id-ID')}</td>
                        </tr>
                    </tfoot>
                </table>
            `;
        }

        // 3. FORMAT KARTU PIUTANG
        else if (modeLaporan === '3') {
            tabelHtml = currentData.map((group) => {
                const rows = (group.rows || []).map(r => `
                    <tr style="font-family: monospace; font-size: 10px;">
                        <td style="border: 1px solid #000; padding: 5px;">${r.tanggal || '-'}</td>
                        <td style="border: 1px solid #000; padding: 5px; font-weight: bold;">${r.no_bukti || '-'}</td>
                        <td style="border: 1px solid #000; padding: 5px; font-family: sans-serif;">${r.keterangan || '-'}</td>
                        <td style="border: 1px solid #000; padding: 5px; text-align: right;">${r.penjualan ? (Number(r.penjualan) || 0).toLocaleString('id-ID') : '-'}</td>
                        <td style="border: 1px solid #000; padding: 5px; text-align: right;">${r.pembayaran ? (Number(r.pembayaran) || 0).toLocaleString('id-ID') : '-'}</td>
                        <td style="border: 1px solid #000; padding: 5px; text-align: right; font-weight: bold;">Rp ${(Number(r.saldo) || 0).toLocaleString('id-ID')}</td>
                    </tr>
                `).join('');

                return `
                    <div style="margin-bottom: 20px; page-break-inside: avoid;">
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr style="background-color: #f1f5f9; font-weight: bold; font-size: 11px;">
                                <td colspan="4" style="border: 1px solid #000; padding: 6px;">
                                    <b>KARTU PIUTANG:</b> ${group.cust_name || '-'} [${group.cust_id || '-'}]
                                </td>
                                <td colspan="2" style="border: 1px solid #000; padding: 6px; text-align: right; font-family: monospace;">
                                    Saldo Awal: Rp ${(Number(group.saldo_awal) || 0).toLocaleString('id-ID')}
                                </td>
                            </tr>
                            <tr style="background-color: #cfcfcf; font-weight: bold; font-size: 10px; text-align: center;">
                                <th style="border: 1px solid #000; padding: 6px; width: 12%;">TANGGAL</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 18%;">NO. BUKTI</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 34%;">KETERANGAN</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 12%; text-align: right;">PENJUALAN (DEBET)</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 12%; text-align: right;">PEMBAYARAN (KREDIT)</th>
                                <th style="border: 1px solid #000; padding: 6px; width: 12%; text-align: right;">SALDO PIUTANG</th>
                            </tr>
                            <tbody>
                                ${rows || `<tr><td colspan="6" style="border: 1px solid #000; padding: 7px; text-align: center; font-style: italic; color: #555;">Tidak ada transaksi kartu piutang pada periode ini.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                `;
            }).join('');
        }

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>${judulLaporan} - Periode ${startDate} s/d ${endDate}</title>
                <style>
                    @page { 
                        size: landscape; 
                        margin: 8mm 10mm 10mm 10mm; 
                    }
                    * { 
                        box-sizing: border-box; 
                    }
                    body { 
                        font-family: Arial, Helvetica, sans-serif; 
                        font-size: 10px; 
                        color: #000; 
                        margin: 0; 
                        padding: 0; 
                        -webkit-print-color-adjust: exact !important; 
                        print-color-adjust: exact !important; 
                    }
                    table { 
                        width: 100%; 
                        border-collapse: collapse; 
                    }
                    .header-kop {
                        border-bottom: 2px solid #000;
                        padding-bottom: 6px;
                        margin-bottom: 12px;
                    }
                </style>
            </head>
            <body>
                <div class="header-kop">
                    <table style="width: 100%; border: none;">
                        <tr>
                            <td style="width: 55%; vertical-align: middle; border: none;">
                                <div style="display: flex; align-items: center; gap: 12px;">
                                    ${base64Logo ? `<img src="${base64Logo}" alt="Logo Dakota" style="height: 44px; width: auto; object-fit: contain;" />` : ''}
                                    <div>
                                        <div style="font-size: 13px; font-weight: bold; color: #000; letter-spacing: 0.5px;">
                                            PT DAKOTA LOGISTIK INDONESIA
                                        </div>
                                        <div style="font-size: 10px; color: #333; margin-top: 1px;">
                                            Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi - BEKASI KOTA
                                        </div>
                                        <div style="font-size: 10px; color: #333;">
                                            Telp: (021) 8603278 / (021) 86608589
                                        </div>
                                    </div>
                                </div>
                            </td>
                            <td style="width: 45%; text-align: right; vertical-align: middle; border: none;">
                                <div style="font-size: 14px; font-weight: 900; text-decoration: underline; letter-spacing: 0.5px;">
                                    ${judulLaporan}
                                </div>
                                <div style="font-size: 11px; margin-top: 2px; font-weight: bold; color: #111;">
                                    ${namaCabang}
                                </div>
                                <div style="font-size: 10px; color: #222; margin-top: 2px;">
                                    PERIODE: ${startDate} s/d ${endDate}
                                </div>
                                <div style="font-size: 9px; color: #555; margin-top: 1px;">
                                    Tanggal Cetak: ${todayFormatted}
                                </div>
                            </td>
                        </tr>
                    </table>
                </div>

                ${tabelHtml}

                <div style="margin-top: 25px; page-break-inside: avoid;">
                    <table style="width: 100%; border: none; font-size: 11px;">
                        <tr style="text-align: center; border: none;">
                            <td style="width: 33%; border: none;">
                                <div>Dibuat Oleh,</div>
                                <div style="height: 45px;"></div>
                                <div style="font-weight: bold; text-decoration: underline;">( Staff Piutang / AR )</div>
                            </td>
                            <td style="width: 33%; border: none;">
                                <div>Diperiksa Oleh,</div>
                                <div style="height: 45px;"></div>
                                <div style="font-weight: bold; text-decoration: underline;">( Supervisor Piutang )</div>
                            </td>
                            <td style="width: 33%; border: none;">
                                <div>Disetujui Oleh,</div>
                                <div style="height: 45px;"></div>
                                <div style="font-weight: bold; text-decoration: underline;">( Manager Keuangan )</div>
                            </td>
                        </tr>
                    </table>
                </div>

                <script>
                    window.onload = () => {
                        window.print();
                    };
                </script>
            </body>
            </html>
        `);
        printWindow.document.close();
    };

    const handleExportExcel = () => {
        const currentData = Array.isArray(reportData) ? reportData : [];
        if (currentData.length === 0) {
            Swal.fire('DATA KOSONG', 'Silakan klik PROSES FILTER terlebih dahulu.', 'warning');
            return;
        }

        let htmlTable = '';
        if (modeLaporan === '2') {
            const rows = currentData.map((r, i) => `
            <tr>
                <td>${i + 1}</td>
                <td>${r.cabang_nama || '-'}</td>
                <td style="mso-number-format:'\\@'">${r.cust_id || '-'}</td>
                <td>${r.cust_name || '-'}</td>
                <td>${Number(r.saldo_awal || 0)}</td>
                <td>${Number(r.transaksi || 0)}</td>
                <td>${Number(r.pembayaran || 0)}</td>
                <td>${Number(r.saldo_akhir || 0)}</td>
            </tr>`).join('');

            htmlTable = `
            <table border="1">
                <thead>
                    <tr>
                        <th>NO</th><th>CABANG</th><th>KODE</th><th>PELANGGAN</th>
                        <th>SALDO AWAL</th><th>TRANSAKSI</th><th>PEMBAYARAN</th><th>SALDO AKHIR</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
                <tfoot>
                    <tr>
                        <td colspan="4"><b>GRAND TOTAL</b></td>
                        <td><b>${grand.awal}</b></td>
                        <td><b>${grand.trans}</b></td>
                        <td><b>${grand.bayar}</b></td>
                        <td><b>${grand.akhir}</b></td>
                    </tr>
                </tfoot>
            </table>`;
        } else if (modeLaporan === '1') {
            const rows = currentData.flatMap(g =>
                (g.details || []).map(d => `
                <tr>
                    <td style="mso-number-format:'\\@'">${g.cust_id || '-'}</td>
                    <td>${g.cust_name || '-'}</td>
                    <td>${d.tanggal || '-'}</td>
                    <td style="mso-number-format:'\\@'">${d.no_bukti || '-'}</td>
                    <td>${Number(d.invoice_nominal || 0)}</td>
                    <td>${Number(d.total_terbayar || 0)}</td>
                    <td>${Number(d.pengurang_piutang || 0)}</td>
                    <td>${Number(d.bayar_kwitansi || 0)}</td>
                    <td>${Number(d.selisih_penambah || 0)}</td>
                </tr>`)
            ).join('');

            htmlTable = `
            <table border="1">
                <thead>
                    <tr>
                        <th>KODE</th><th>PELANGGAN</th><th>TANGGAL</th><th>NO BUKTI</th>
                        <th>INVOICE</th><th>TOTAL TERBAYAR</th><th>PENGURANG</th><th>KWITANSI</th><th>SELISIH</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>`;
        } else {
            const rows = currentData.flatMap(g =>
                (g.rows || []).map(r => `
                <tr>
                    <td style="mso-number-format:'\\@'">${g.cust_id || '-'}</td>
                    <td>${g.cust_name || '-'}</td>
                    <td>${r.tanggal || '-'}</td>
                    <td style="mso-number-format:'\\@'">${r.no_bukti || '-'}</td>
                    <td>${r.keterangan || '-'}</td>
                    <td>${Number(r.penjualan || 0)}</td>
                    <td>${Number(r.pembayaran || 0)}</td>
                    <td>${Number(r.saldo || 0)}</td>
                </tr>`)
            ).join('');

            htmlTable = `
            <table border="1">
                <thead>
                    <tr>
                        <th>KODE</th><th>PELANGGAN</th><th>TANGGAL</th><th>NO BUKTI</th>
                        <th>KETERANGAN</th><th>PENJUALAN</th><th>PEMBAYARAN</th><th>SALDO</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>`;
        }

        const excelHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body><h3>MUTASI PIUTANG (${startDate} s/d ${endDate})</h3>${htmlTable}</body></html>`;
        const blob = new Blob(['\uFEFF' + excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Mutasi_Piutang_Mode${modeLaporan}_${startDate}_${endDate}.xls`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    // Kalkulasi Total Grand
    const calculateGrandTotal = () => {
        if (!reportData || !Array.isArray(reportData) || reportData.length === 0) {
            return { awal: 0, trans: 0, bayar: 0, akhir: 0 };
        }

        if (modeLaporan === '2') {
            return reportData.reduce((acc, curr) => ({
                awal: acc.awal + (curr.saldo_awal || 0),
                trans: acc.trans + (curr.transaksi || 0),
                bayar: acc.bayar + (curr.pembayaran || 0),
                akhir: acc.akhir + (curr.saldo_akhir || 0)
            }), { awal: 0, trans: 0, bayar: 0, akhir: 0 });
        }

        if (modeLaporan === '1') {
            return reportData.reduce((acc, curr) => ({
                awal: acc.awal + (curr.saldo_awal || 0),
                trans: acc.trans + (curr.subtotal_invoice || 0),
                bayar: acc.bayar + ((curr.subtotal_kwitansi || 0) + (curr.subtotal_potongan || 0) + (curr.subtotal_penambah || 0)),
                akhir: acc.akhir + (curr.saldo_akhir || 0)
            }), { awal: 0, trans: 0, bayar: 0, akhir: 0 });
        }

        return { awal: 0, trans: 0, bayar: 0, akhir: 0 };
    };

    const grand = calculateGrandTotal();

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            {/* Header & Filter Card */}
            <div className={`p-6 rounded-2xl border shadow-sm transition-all print:hidden ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-slate-200 text-slate-800'
                }`}>
                <div className={`flex items-center justify-between border-b pb-4 mb-5 ${isDarkMode ? 'border-gray-700' : 'border-slate-100'
                    }`}>
                    <div className="flex items-center gap-3">
                        <div className={`p-3 rounded-xl ${isDarkMode ? 'bg-sky-950 text-sky-400' : 'bg-sky-50 text-sky-600'
                            }`}>
                            <FileText size={24} />
                        </div>
                        <div>
                            <h1 className="text-base font-black uppercase tracking-wider">MUTASI PIUTANG</h1>
                            <p className={`text-xs ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>
                                Rekonsiliasi saldo awal, faktur invoice, pelunasan kas/bank, dan kartu piutang pelanggan.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={handleExportExcel}
                            className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                        >
                            <FileText size={16} /> EXPORT EXCEL
                        </button>
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                        >
                            <Printer size={16} /> CETAK LAPORAN
                        </button>
                    </div>
                </div>

                {/* Filter Grid */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-semibold">
                    <div>
                        <label className={`block mb-1 flex items-center gap-1 uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                            <Calendar size={13} /> DARI TANGGAL :
                        </label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className={`w-full p-2.5 border rounded-xl font-bold font-mono outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'
                                }`}
                        />
                    </div>
                    <div>
                        <label className={`block mb-1 flex items-center gap-1 uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                            <Calendar size={13} /> SAMPAI TANGGAL :
                        </label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className={`w-full p-2.5 border rounded-xl font-bold font-mono outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'
                                }`}
                        />
                    </div>
                    <div>
                        <label className={`block mb-1 flex items-center gap-1 uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                            <Building size={13} /> CABANG / AGEN :
                        </label>
                        <select
                            value={cabangId}
                            onChange={(e) => setCabangId(e.target.value)}
                            className={`w-full p-2.5 border rounded-xl font-bold outline-none cursor-pointer ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'
                                }`}
                        >
                            <option value="ALL">-- SEMUA CABANG --</option>
                            {agens.map((a) => (
                                <option key={a.agen_id} value={a.agen_id}>
                                    {a.agen_id} - {a.agen_nama}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className={`block mb-1 flex items-center gap-1 uppercase tracking-wider ${isDarkMode ? 'text-gray-300' : 'text-slate-600'}`}>
                            <User size={13} /> CUSTOMER :
                        </label>
                        <select
                            value={custId}
                            onChange={(e) => setCustId(e.target.value)}
                            className={`w-full p-2.5 border rounded-xl font-bold outline-none cursor-pointer ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'
                                }`}
                        >
                            <option value="ALL">-- SEMUA CUSTOMER --</option>
                            {customers.map((c) => (
                                <option key={c.cust_id} value={c.cust_id}>
                                    {c.cust_name} ({c.cust_id})
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Radio Format Laporan & Action Button */}
                <div className={`flex flex-wrap items-center justify-between pt-4 mt-4 border-t gap-4 ${isDarkMode ? 'border-gray-700' : 'border-slate-100'
                    }`}>
                    <div className="flex items-center gap-6 text-xs font-bold">
                        <span className={`uppercase tracking-wider flex items-center gap-1 ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>
                            <Layers size={14} /> FORMAT :
                        </span>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="radio"
                                name="modeLaporan"
                                value="1"
                                checked={modeLaporan === '1'}
                                onChange={() => setModeLaporan('1')}
                                className="accent-sky-600"
                            />
                            <span>Detail Transaksi</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="radio"
                                name="modeLaporan"
                                value="2"
                                checked={modeLaporan === '2'}
                                onChange={() => setModeLaporan('2')}
                                className="accent-sky-600"
                            />
                            <span>Rekap Pelanggan</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="radio"
                                name="modeLaporan"
                                value="3"
                                checked={modeLaporan === '3'}
                                onChange={() => setModeLaporan('3')}
                                className="accent-sky-600"
                            />
                            <span>Kartu Piutang</span>
                        </label>
                    </div>

                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={fetchReport}
                            disabled={loading}
                            className="px-6 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition shadow-sm cursor-pointer disabled:opacity-50"
                        >
                            <Search size={15} /> {loading ? 'MEMUAT...' : 'PROSES FILTER'}
                        </button>
                    </div>
                </div>
            </div>

            {/* TABEL AREA TAMPILAN LAPORAN */}
            {/* KARTU KPI RINGKASAN (UNTUK MODE DETAIL & REKAP) */}
            {(modeLaporan === '1' || modeLaporan === '2') && filteredReportData.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
                    <div className={`p-4 rounded-2xl border shadow-xs flex items-center gap-3.5 transition ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-200'}`}>
                        <div className={`p-3 rounded-xl shrink-0 ${isDarkMode ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>
                            <Wallet size={20} />
                        </div>
                        <div className="min-w-0">
                            <p className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>Total Saldo Awal</p>
                            <p className={`text-sm font-black font-mono truncate ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>
                                Rp {formatAngka(grand.awal)}
                            </p>
                        </div>
                    </div>

                    <div className={`p-4 rounded-2xl border shadow-xs flex items-center gap-3.5 transition ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-200'}`}>
                        <div className={`p-3 rounded-xl shrink-0 ${isDarkMode ? 'bg-sky-950 text-sky-400' : 'bg-sky-50 text-sky-600'}`}>
                            <ArrowUpRight size={20} />
                        </div>
                        <div className="min-w-0">
                            <p className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>Total Transaksi (Invoice)</p>
                            <p className="text-sm font-black font-mono truncate text-sky-600 dark:text-sky-400">
                                Rp {formatAngka(grand.trans)}
                            </p>
                        </div>
                    </div>

                    <div className={`p-4 rounded-2xl border shadow-xs flex items-center gap-3.5 transition ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-200'}`}>
                        <div className={`p-3 rounded-xl shrink-0 ${isDarkMode ? 'bg-emerald-950 text-emerald-400' : 'bg-emerald-50 text-emerald-600'}`}>
                            <ArrowDownLeft size={20} />
                        </div>
                        <div className="min-w-0">
                            <p className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>Total Pembayaran</p>
                            <p className="text-sm font-black font-mono truncate text-emerald-600 dark:text-emerald-400">
                                Rp {formatAngka(grand.bayar)}
                            </p>
                        </div>
                    </div>

                    <div className={`p-4 rounded-2xl border shadow-xs flex items-center gap-3.5 transition ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-200'}`}>
                        <div className={`p-3 rounded-xl shrink-0 ${isDarkMode ? 'bg-rose-950 text-rose-400' : 'bg-rose-50 text-rose-600'}`}>
                            <TrendingUp size={20} />
                        </div>
                        <div className="min-w-0">
                            <p className={`text-[10px] font-bold uppercase tracking-wider ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>Saldo Akhir Piutang</p>
                            <p className="text-sm font-black font-mono truncate text-rose-600 dark:text-rose-400">
                                Rp {formatAngka(grand.akhir)}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* TABEL AREA TAMPILAN LAPORAN */}
            <div className={`rounded-2xl border shadow-sm overflow-hidden transition-all ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
                {/* Header Judul & Live Search */}
                <div className={`px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b ${isDarkMode ? 'bg-gray-900/40 border-gray-700' : 'bg-slate-50/70 border-slate-100'}`}>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-sm font-black tracking-wide uppercase">
                                {modeLaporan === '1' && 'Laporan Mutasi Piutang Detail'}
                                {modeLaporan === '2' && 'Laporan Rekap Mutasi Piutang Pelanggan'}
                                {modeLaporan === '3' && 'Laporan Kartu Piutang Pelanggan'}
                            </h2>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isDarkMode ? 'bg-sky-950 text-sky-300 border border-sky-800' : 'bg-sky-50 text-sky-700 border border-sky-200'}`}>
                                {filteredReportData.length} Pelanggan
                            </span>
                        </div>
                        <p className={`text-[11px] font-mono mt-0.5 ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>
                            Periode: {startDate} s/d {endDate}
                        </p>
                    </div>

                    <div className="relative w-full sm:w-72 print:hidden">
                        <Filter size={14} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? 'text-gray-400' : 'text-slate-400'}`} />
                        <input
                            type="text"
                            value={tableSearch}
                            onChange={(e) => setTableSearch(e.target.value)}
                            placeholder="Cari pelanggan / kode / cabang..."
                            className={`w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border outline-none transition ${isDarkMode
                                ? 'bg-gray-900 border-gray-600 text-white focus:border-sky-500'
                                : 'bg-white border-slate-200 text-slate-800 focus:border-sky-500 focus:ring-2 focus:ring-sky-100'
                                }`}
                        />
                    </div>
                </div>

                {/* Loading State */}
                {loading && (
                    <div className="p-12 text-center space-y-2">
                        <div className="w-8 h-8 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mx-auto" />
                        <p className={`text-xs font-bold ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>
                            Menghitung mutasi piutang...
                        </p>
                    </div>
                )}

                {/* 1. TAMPILAN MODE DETAIL */}
                {!loading && modeLaporan === '1' && (
                    <div className="p-5 space-y-5 overflow-x-auto text-xs">
                        {filteredReportData.map((group, gIdx) => (
                            <div key={gIdx} className={`border rounded-xl overflow-hidden shadow-xs ${isDarkMode ? 'border-gray-700 bg-gray-900/30' : 'border-slate-200 bg-white'}`}>
                                <div className={`px-4 py-3 flex flex-wrap justify-between items-center gap-2 border-b ${isDarkMode ? 'bg-slate-800/80 border-gray-700' : 'bg-gradient-to-r from-sky-50 to-white border-slate-200'}`}>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-600 text-white">
                                            {group.cust_id}
                                        </span>
                                        <span className="font-black text-slate-800 dark:text-white uppercase">
                                            {group.cust_name}
                                        </span>
                                    </div>
                                    <div className="text-[11px]">
                                        <span className={isDarkMode ? 'text-gray-400' : 'text-slate-500'}>Saldo Awal: </span>
                                        <strong className={`font-mono ${group.saldo_awal < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-white'}`}>
                                            Rp {formatAngka(group.saldo_awal)}
                                        </strong>
                                    </div>
                                </div>

                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className={`border-b text-[10px] font-black uppercase tracking-wider ${isDarkMode ? 'bg-gray-900 border-gray-700 text-gray-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                                            <th className="px-4 py-2.5">Tanggal</th>
                                            <th className="px-4 py-2.5">No. Bukti</th>
                                            <th className="px-4 py-2.5 text-right">Invoice</th>
                                            <th className="px-4 py-2.5 text-right">Total Terbayar</th>
                                            <th className="px-4 py-2.5 text-right">Pengurang</th>
                                            <th className="px-4 py-2.5 text-right">Kwitansi</th>
                                            <th className="px-4 py-2.5 text-right">Selisih</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-gray-700/70 font-mono text-[11px]">
                                        {(group.details || []).map((d, dIdx) => (
                                            <tr key={dIdx} className={`transition ${isDarkMode ? 'hover:bg-gray-800/60 text-gray-200' : 'hover:bg-sky-50/50 text-slate-700'}`}>
                                                <td className="px-4 py-2.5 whitespace-nowrap">{d.tanggal}</td>
                                                <td className="px-4 py-2.5 font-bold whitespace-nowrap">{d.no_bukti}</td>
                                                <td className="px-4 py-2.5 text-right text-sky-600 dark:text-sky-400">{d.invoice_nominal ? formatAngka(d.invoice_nominal) : '-'}</td>
                                                <td className="px-4 py-2.5 text-right">{d.total_terbayar ? formatAngka(d.total_terbayar) : '-'}</td>
                                                <td className="px-4 py-2.5 text-right text-rose-500">{d.pengurang_piutang ? formatAngka(d.pengurang_piutang) : '-'}</td>
                                                <td className="px-4 py-2.5 text-right font-bold text-emerald-600 dark:text-emerald-400">{d.bayar_kwitansi ? formatAngka(d.bayar_kwitansi) : '-'}</td>
                                                <td className="px-4 py-2.5 text-right">{d.selisih_penambah ? formatAngka(d.selisih_penambah) : '-'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className={`font-bold text-[11px] border-t ${isDarkMode ? 'bg-gray-900 border-gray-700 text-gray-200' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                                            <td colSpan={2} className="px-4 py-2.5 text-right uppercase tracking-wider text-[10px]">Subtotal</td>
                                            <td className="px-4 py-2.5 text-right font-mono text-sky-600 dark:text-sky-400">{formatAngka(group.subtotal_invoice)}</td>
                                            <td className="px-4 py-2.5 text-right font-mono">{formatAngka(group.subtotal_terbayar)}</td>
                                            <td className="px-4 py-2.5 text-right font-mono text-rose-500">{formatAngka(group.subtotal_potongan)}</td>
                                            <td className="px-4 py-2.5 text-right font-mono text-emerald-600 dark:text-emerald-400">{formatAngka(group.subtotal_kwitansi)}</td>
                                            <td className="px-4 py-2.5 text-right font-mono">{formatAngka(group.subtotal_penambah)}</td>
                                        </tr>
                                        <tr className={`font-black border-t ${isDarkMode ? 'bg-sky-950/40 border-sky-900' : 'bg-sky-50/70 border-sky-100'}`}>
                                            <td colSpan={6} className="px-4 py-2.5 text-right uppercase tracking-wider text-[10px] text-slate-600 dark:text-sky-200">
                                                Saldo Akhir Customer
                                            </td>
                                            <td className={`px-4 py-2.5 text-right font-mono text-xs ${group.saldo_akhir < -1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                                Rp {formatAngka(group.saldo_akhir)}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        ))}
                    </div>
                )}

                {/* 2. TAMPILAN MODE REKAP */}
                {!loading && modeLaporan === '2' && (
                    <div className="overflow-x-auto text-xs">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className={`text-[10px] font-bold uppercase tracking-wider border-b ${isDarkMode ? 'bg-gray-900/80 border-gray-700 text-gray-400' : 'bg-slate-50 border-slate-200/80 text-slate-500'}`}>
                                    <th className="px-4 py-3.5">Cabang</th>
                                    <th className="px-4 py-3.5">Kode</th>
                                    <th className="px-4 py-3.5">Pelanggan</th>
                                    <th className="px-4 py-3.5 text-right">Saldo Awal</th>
                                    <th className="px-4 py-3.5 text-right">Transaksi (Invoice)</th>
                                    <th className="px-4 py-3.5 text-right">Pembayaran</th>
                                    <th className="px-4 py-3.5 text-right">Saldo Akhir Piutang</th>
                                </tr>
                            </thead>
                            <tbody className={`divide-y ${isDarkMode ? 'divide-gray-700/60' : 'divide-slate-100'}`}>
                                {filteredReportData.map((row, idx) => {
                                    const saldo = Number(row.saldo_akhir || 0);
                                    const isLunas = Math.abs(saldo) < 1;
                                    const isLebihBayar = saldo <= -1;

                                    return (
                                        <tr
                                            key={idx}
                                            className={`transition-colors ${isDarkMode
                                                    ? `${idx % 2 === 1 ? 'bg-gray-900/20' : ''} hover:bg-gray-700/30 text-gray-200`
                                                    : `${idx % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'} hover:bg-sky-50/40 text-slate-700`
                                                }`}
                                        >
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${isDarkMode ? 'bg-gray-700/50 text-gray-300' : 'bg-slate-100/80 text-slate-500'}`}>
                                                    {row.cabang_nama}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <span className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md ${isDarkMode ? 'bg-sky-950/50 text-sky-300' : 'bg-sky-50/80 text-sky-600'}`}>
                                                    {row.cust_id}
                                                </span>
                                            </td>
                                            <td className={`px-4 py-3 font-semibold uppercase text-[11px] tracking-tight ${isDarkMode ? 'text-gray-100' : 'text-slate-700'}`}>
                                                {row.cust_name}
                                            </td>
                                            <td className={`px-4 py-3 text-right font-mono text-[11px] whitespace-nowrap ${Number(row.saldo_awal || 0) < 0
                                                    ? (isDarkMode ? 'text-teal-300' : 'text-teal-600')
                                                    : (isDarkMode ? 'text-gray-300' : 'text-slate-500')
                                                }`}>
                                                {formatAngka(row.saldo_awal)}
                                            </td>
                                            <td className={`px-4 py-3 text-right font-mono text-[11px] font-semibold whitespace-nowrap ${isDarkMode ? 'text-sky-300' : 'text-sky-600'}`}>
                                                {Number(row.transaksi || 0) === 0 ? (
                                                    <span className={isDarkMode ? 'text-gray-600 font-normal' : 'text-slate-300 font-normal'}>-</span>
                                                ) : formatAngka(row.transaksi)}
                                            </td>
                                            <td className={`px-4 py-3 text-right font-mono text-[11px] font-semibold whitespace-nowrap ${isDarkMode ? 'text-emerald-300' : 'text-emerald-600'}`}>
                                                {Number(row.pembayaran || 0) === 0 ? (
                                                    <span className={isDarkMode ? 'text-gray-600 font-normal' : 'text-slate-300 font-normal'}>-</span>
                                                ) : formatAngka(row.pembayaran)}
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                {isLunas ? (
                                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${isDarkMode
                                                            ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                                                            : 'bg-emerald-50 text-emerald-600 border-emerald-200/70'
                                                        }`}>
                                                        <CheckCircle2 size={11} /> LUNAS
                                                    </span>
                                                ) : isLebihBayar ? (
                                                    <span className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md border ${isDarkMode
                                                            ? 'bg-teal-950/50 text-teal-300 border-teal-800'
                                                            : 'bg-teal-50 text-teal-700 border-teal-200/70'
                                                        }`}>
                                                        Rp {formatAngka(saldo)}
                                                    </span>
                                                ) : (
                                                    <span className={`font-mono text-[11px] font-semibold ${isDarkMode ? 'text-rose-300' : 'text-rose-600'}`}>
                                                        Rp {formatAngka(saldo)}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot>
                                <tr className={`font-black border-t-2 text-xs ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-slate-100 border-slate-300 text-slate-900'}`}>
                                    <td colSpan={3} className="px-4 py-3.5 text-right uppercase tracking-wider text-[11px]">
                                        Grand Total
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono whitespace-nowrap">
                                        Rp {formatAngka(grand.awal)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-sky-600 dark:text-sky-400 whitespace-nowrap">
                                        Rp {formatAngka(grand.trans)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                        Rp {formatAngka(grand.bayar)}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono text-rose-600 dark:text-rose-400 whitespace-nowrap text-sm">
                                        Rp {formatAngka(grand.akhir)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                )}

                {/* 3. TAMPILAN MODE KARTU PIUTANG */}
                {!loading && modeLaporan === '3' && (
                    <div className="p-5 space-y-5 overflow-x-auto text-xs">
                        {filteredReportData.map((group, kIdx) => (
                            <div key={kIdx} className={`border rounded-xl overflow-hidden shadow-xs ${isDarkMode ? 'border-gray-700 bg-gray-900/30' : 'border-slate-200 bg-white'}`}>
                                <div className={`px-4 py-3 flex flex-wrap justify-between items-center gap-2 border-b ${isDarkMode ? 'bg-slate-800/80 border-gray-700' : 'bg-gradient-to-r from-slate-50 to-white border-slate-200'}`}>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-800 text-white dark:bg-sky-600">
                                            {group.cust_id}
                                        </span>
                                        <span className="font-black uppercase">{group.cust_name}</span>
                                    </div>
                                    <div className="text-[11px]">
                                        <span className={isDarkMode ? 'text-gray-400' : 'text-slate-500'}>Saldo Awal: </span>
                                        <strong className="font-mono">Rp {formatAngka(group.saldo_awal)}</strong>
                                    </div>
                                </div>

                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className={`border-b text-[10px] font-black uppercase tracking-wider ${isDarkMode ? 'bg-gray-900 border-gray-700 text-gray-400' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                                            <th className="px-4 py-2.5">Tanggal</th>
                                            <th className="px-4 py-2.5">No. Bukti</th>
                                            <th className="px-4 py-2.5">Keterangan</th>
                                            <th className="px-4 py-2.5 text-right">Penjualan (Debet)</th>
                                            <th className="px-4 py-2.5 text-right">Pembayaran (Kredit)</th>
                                            <th className="px-4 py-2.5 text-right">Saldo</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-gray-700/70 font-mono text-[11px]">
                                        {(group.rows || []).map((r, rIdx) => (
                                            <tr key={rIdx} className={`transition ${isDarkMode ? 'hover:bg-gray-800/60 text-gray-200' : 'hover:bg-sky-50/50 text-slate-700'}`}>
                                                <td className="px-4 py-2.5 whitespace-nowrap">{r.tanggal}</td>
                                                <td className="px-4 py-2.5 font-bold whitespace-nowrap">{r.no_bukti}</td>
                                                <td className="px-4 py-2.5 font-sans font-medium">{r.keterangan}</td>
                                                <td className="px-4 py-2.5 text-right text-sky-600 dark:text-sky-400">{r.penjualan ? formatAngka(r.penjualan) : '-'}</td>
                                                <td className="px-4 py-2.5 text-right text-emerald-600 dark:text-emerald-400">{r.pembayaran ? formatAngka(r.pembayaran) : '-'}</td>
                                                <td className="px-4 py-2.5 text-right font-black whitespace-nowrap">Rp {formatAngka(r.saldo)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </div>
                )}

                {/* Empty State */}
                {!loading && filteredReportData.length === 0 && (
                    <div className="p-14 text-center space-y-2">
                        <FileText size={32} className={`mx-auto ${isDarkMode ? 'text-gray-600' : 'text-slate-300'}`} />
                        <p className={`text-xs font-bold ${isDarkMode ? 'text-gray-400' : 'text-slate-500'}`}>
                            {tableSearch ? `Tidak ada pelanggan yang cocok dengan "${tableSearch}".` : 'Tidak ada catatan mutasi piutang pada filter periode ini.'}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MutasiPiutang;