import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import {
    Edit3, Trash2, Printer, X, CheckCircle2, Calendar,
    User, Search, RotateCcw, Building, FileText, Hash,
    FileCheck2, Layers, Calculator, CreditCard, Receipt,
    PlusCircle, Check, ArrowRightLeft, ShieldCheck,
    RefreshCw
} from 'lucide-react';
import Swal from 'sweetalert2';
import logoDLI from '../assets/logoDLI.png';

const PenerimaanPembayaran = () => {
    const { isDarkMode } = useDarkMode();
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [agens, setAgens] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [accounts, setAccounts] = useState([]);
    const [showFilter, setShowFilter] = useState(true);
    const [bankOptions, setBankOptions] = useState([]);
    const [isReportTipe2Open, setIsReportTipe2Open] = useState(false);
    const [dataTipe2, setDataTipe2] = useState([]);
    const [loadingTipe2, setLoadingTipe2] = useState(false);

    // Pembulatan Rupiah: > 0.5 dibulatkan ke atas (+1), <= 0.5 dibulatkan ke bawah (0)
    const bulatkanRupiah = (nilai) => {
        const num = Number(nilai) || 0;
        const sign = num < 0 ? -1 : 1;
        const absVal = Math.abs(num);
        const floorVal = Math.floor(absVal);
        const decimal = Number((absVal - floorVal).toFixed(6));
        const rounded = decimal >= 0.5 ? floorVal + 1 : floorVal;
        return sign * rounded;
    };

    // Helper dinamis membaca cabang aktif di header
    // Helper dinamis membaca cabang aktif di header
    const getActiveAgenId = () => (localStorage.getItem('active_agen_id') || localStorage.getItem('active_cabang_id') || '').trim();
    const getActiveAgenNama = () => (localStorage.getItem('active_agen_nama') || localStorage.getItem('active_cabang_nama') || '').trim().toUpperCase();

    const canAccessAllCabang = () => {
        let userObj = {};
        try {
            userObj = JSON.parse(localStorage.getItem('user') || '{}') || {};
        } catch {
            userObj = {};
        }

        const username = String(
            localStorage.getItem('username') ||
            userObj.username ||
            ''
        ).trim().toUpperCase();

        const nama = String(
            localStorage.getItem('nama') ||
            localStorage.getItem('user_nama') ||
            localStorage.getItem('fullname') ||
            userObj.nama ||
            userObj.name ||
            userObj.fullname ||
            ''
        ).trim().toUpperCase();

        const role = String(
            localStorage.getItem('role') ||
            localStorage.getItem('user_role') ||
            localStorage.getItem('jabatan') ||
            userObj.role ||
            userObj.jabatan ||
            ''
        ).trim().toUpperCase();

        const allowedUsernames = ['TRI', 'TRISUGIARTI', 'KEPALA_KEUANGAN', 'KEPALAKET', 'KADEP_KEUANGAN'];
        const isTri =
            allowedUsernames.some((u) => username === u) ||
            username.includes('TRI') ||
            nama.includes('TRI SUGIARTI');
        const isKepalaKeuangan =
            allowedUsernames.some((u) => username === u) ||
            role.includes('KEPALA KEUANGAN') ||
            role.includes('HEAD OF FINANCE') ||
            role.includes('MANAGER KEUANGAN') ||
            nama.includes('KEPALA KEUANGAN');

        return isTri || isKepalaKeuangan;
    };

    const isHoldingUser = () => {
        const nama = getActiveAgenNama();
        return !getActiveAgenId() || nama.includes('HOLDING') || canAccessAllCabang();
    };

    // 2. Deklarasikan state agen aktif
    const [activeAgenId, setActiveAgenId] = useState(getActiveAgenId);
    const [activeAgenNama, setActiveAgenNama] = useState(getActiveAgenNama);

    // 3. BARU panggil isHoldingUser() setelah deklarasinya
    const isCabangLocked = !isHoldingUser();

    // Filter Form State
    const [startDate, setStartDate] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    });
    const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [filterCabang, setFilterCabang] = useState(() => (isHoldingUser() ? 'ALL' : (getActiveAgenNama() || getActiveAgenId())));
    const [filterCustomer, setFilterCustomer] = useState('');
    const [filterNoReceipt, setFilterNoReceipt] = useState('');
    const [filterNoKwitansi, setFilterNoKwitansi] = useState('');
    const [filterPosting, setFilterPosting] = useState('ALL');
    const [isJurnalPrintModalOpen, setIsJurnalPrintModalOpen] = useState(false);
    const [isReportTipe1Open, setIsReportTipe1Open] = useState(false);

    const handleCetakTipe1 = () => {
        if (!data || data.length === 0) {
            Swal.fire('Info', 'Tidak ada data penerimaan untuk dicetak pada periode ini.', 'info');
            return;
        }
        setIsReportTipe1Open(true);
    };

    const handleExecutePrintTipe1 = () => {
        if (!data || data.length === 0) {
            Swal.fire('Info', 'Tidak ada data untuk dicetak.', 'info');
            return;
        }

        const grandTotal = data.reduce((acc, curr) => acc + (parseFloat(curr.jbayar || curr.trecth_total) || 0), 0);

        const printWindow = window.open('', '_blank', 'width=1150,height=800');
        if (!printWindow) {
            Swal.fire('Peringatan', 'Pop-up browser terblokir. Izinkan pop-up untuk mencetak!', 'warning');
            return;
        }

        const htmlContent = `
                <!DOCTYPE html>
                <html lang="id">
                <head>
                    <meta charset="UTF-8">
                    <title>Laporan Penerimaan Pembayaran</title>
                    <style>
                        @page {
                            size: A4 landscape;
                            margin: 8mm 10mm;
                        }
                        * {
                            box-sizing: border-box;
                            font-family: Arial, Helvetica, sans-serif;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }
                        body {
                            margin: 0;
                            padding: 10px 14px;
                            color: #000;
                            background: #fff;
                            font-size: 11px;
                        }
                        /* Kop Surat Sisi Kiri */
                        .header-container {
                            display: flex;
                            flex-direction: column;
                            align-items: flex-start;
                            margin-bottom: 6px;
                        }
                        .header-container img {
                            height: 38px;
                            width: auto;
                            object-fit: contain;
                            margin-bottom: 0;
                        }
                        .address-box {
                            margin-left: 44px;
                            margin-top: -6px;
                            font-size: 9.5px;
                            color: #222;
                            line-height: 1.3;
                        }
                        /* Judul Tengah */
                        .title-section {
                            text-align: center;
                            margin-top: 4px;
                            margin-bottom: 12px;
                        }
                        .title-section h2 {
                            margin: 0;
                            font-size: 13.5px;
                            font-weight: 900;
                            letter-spacing: 1.5px;
                            text-transform: uppercase;
                        }
                        .title-section p {
                            margin: 3px 0 0 0;
                            font-size: 10px;
                            font-weight: bold;
                            color: #222;
                        }
                        /* Tabel Dokumen Sesuai Format Gambar 1 */
                        table {
                            width: 100%;
                            border-collapse: collapse;
                            font-size: 10px;
                        }
                        table th {
                            background-color: #a6a6a6 !important;
                            color: #000;
                            font-weight: bold;
                            text-align: center;
                            padding: 5px 6px;
                            border: 1px solid #777;
                            font-size: 10px;
                            letter-spacing: 0.3px;
                        }
                        table td {
                            border: 1px solid #999;
                            padding: 4.5px 6px;
                            vertical-align: middle;
                        }
                        .text-center { text-align: center; }
                        .text-right { text-align: right; }
                        .font-mono { font-family: 'Courier New', Courier, monospace; }
                        .font-bold { font-weight: bold; }
                        .row-total {
                            background-color: #cdcdcd !important;
                            font-weight: bold;
                            border-top: 1.5px solid #555;
                        }
                        /* Kolom Tanda Tangan */
                        .signature-section {
                            margin-top: 36px;
                            display: flex;
                            justify-content: space-around;
                            text-align: center;
                            font-size: 10.5px;
                            page-break-inside: avoid;
                        }
                        .sig-box {
                            width: 28%;
                        }
                        .sig-space {
                            height: 52px;
                        }
                    </style>
                </head>
                <body>
                    <!-- 🌟 Logo di Sebelah Kiri dan Alamat di Bawah Huruf D Sesuai Gambar 1 -->
                    <div class="header-container">
                        <img src="${window.location.origin}/src/assets/logoDLI.png" alt="DAKOTA LOGISTIK INDONESIA" onerror="this.style.display='none'" />
                        <div class="address-box">
                            <div>Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi Kota</div>
                            <div>Telp: (021) 8602278 / (021) 86008589</div>
                        </div>
                    </div>

                    <!-- 🌟 Judul Laporan di Tengah Sesuai Gambar 1 -->
                    <div class="title-section">
                        <h2>LAPORAN PENERIMAAN</h2>
                        <p>Periode : ${startDate || '-'} - ${endDate || '-'}</p>
                    </div>

                    <table>
                        <thead>
                            <tr>
                                <th style="width: 190px;">No Penerimaan</th>
                                <th style="width: 95px;">Tanggal</th>
                                <th>Pelanggan</th>
                                <th style="width: 140px;">Total</th>
                                <th style="width: 190px;">Keterangan</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${data.map(item => `
                                <tr>
                                    <td class="font-mono">${item.trecth_no || '-'}</td>
                                    <td class="text-center font-mono">${item.trecth_tanggal_str || item.trecth_tanggal || '-'}</td>
                                    <td style="text-transform: uppercase;">${item.trecth_custname || '-'}</td>
                                    <td class="text-right font-mono">
                                        ${Number(item.jbayar || item.trecth_total || 0).toLocaleString('en-US')}
                                    </td>
                                    <td>${item.trecth_keterangan || '-'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                        <tfoot>
                            <tr class="row-total">
                                <td colspan="3" class="text-right" style="padding-right: 12px;"><b>TOTAL KESELURUHAN</b></td>
                                <td class="text-right font-mono"><b>${grandTotal.toLocaleString('en-US')}</b></td>
                                <td></td>
                            </tr>
                        </tfoot>
                    </table>

                    <div class="signature-section">
                        <div class="sig-box">
                            <div>Dibuat Oleh</div>
                            <div class="sig-space"></div>
                            <div><u>( Kasir / Keuangan )</u></div>
                        </div>
                        <div class="sig-box">
                            <div>Diperiksa Oleh</div>
                            <div class="sig-space"></div>
                            <div><u>( Supervisor Accounting )</u></div>
                        </div>
                        <div class="sig-box">
                            <div>Mengetahui</div>
                            <div class="sig-space"></div>
                            <div><u>( Pimpinan Cabang )</u></div>
                        </div>
                    </div>

                    <script>
                        window.onload = function() {
                            setTimeout(function() {
                                window.print();
                            }, 300);
                        };
                    </script>
                </body>
                </html>
                        `;

        printWindow.document.open();
        printWindow.document.write(htmlContent);
        printWindow.document.close();
    };

    // Modal Transaksi Terpadu
    const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
    const [editForm, setEditForm] = useState({
        noreceipt: '',
        cabang: activeAgenNama || '',
        cabang_id: activeAgenId || '',
        posting_yn: 'N',
        nojurnal: '',
        customer: '',
        custid: '',
        tanggal: new Date().toISOString().split('T')[0],
        keterangan: '',
        pembayaran_customer: [],
        pelunasan_faktur: [],
        kurang_lebih: []
    });

    const [custSearchQuery, setCustSearchQuery] = useState('');
    const [showCustModalDropdown, setShowCustModalDropdown] = useState(false);

    // Sub-tab Rincian: 'terima' | 'pelunasan' | 'hub'
    const [activeTabRincian, setActiveTabRincian] = useState('terima');

    // Form Sub 1: Pembayaran Customer
    const [inputBayarTipe, setInputBayarTipe] = useState('2');
    const [inputBayarBG, setInputBayarBG] = useState('');
    const [inputBayarBank, setInputBayarBank] = useState('');
    const [inputBayarJT, setInputBayarJT] = useState(() => new Date().toISOString().split('T')[0]);
    const [inputBayarNilai, setInputBayarNilai] = useState('');

    // Form Sub 2: Pelunasan Faktur
    const [unpaidInvoices, setUnpaidInvoices] = useState([]);
    const [loadingUnpaid, setLoadingUnpaid] = useState(false);
    const [searchInvoiceQuery, setSearchInvoiceQuery] = useState('');
    const [filterDocType, setFilterDocType] = useState('ALL');

    // Form Sub 3: Kurang / Lebih Bayar
    const [inputHubJenis, setInputHubJenis] = useState('K');
    const [inputHubCAID, setInputHubCAID] = useState('');
    const [inputHubJumlah, setInputHubJumlah] = useState('');
    const [inputHubKet, setInputHubKet] = useState('');

    // Modal Preview Cetak Kwitansi
    const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
    const [selectedDetail, setSelectedDetail] = useState(null);
    const toggleFilterPanel = () => setShowFilter(prev => !prev);

    const fetchData = async (useDateFilter = true, overrideCabang = null, overrideAgenId = null) => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || '';

            const currentAgenId = overrideAgenId !== null ? overrideAgenId : getActiveAgenId();
            const currentCabang = overrideCabang !== null
                ? overrideCabang
                : (isCabangLocked ? (getActiveAgenNama() || currentAgenId) : filterCabang);

            const params = { pt_id: ptId };
            if (useDateFilter && startDate && endDate) {
                params.start_date = startDate;
                params.end_date = endDate;
            }
            if (isCabangLocked && currentAgenId) {
                params.agen_id = currentAgenId;
            } else {
                params.agen_id = 'ALL';
            }
            if (currentCabang && currentCabang !== 'ALL') {
                params.cabang = currentCabang;
            } else if (!isCabangLocked) {
                params.cabang = 'ALL';
            }
            if (filterCustomer.trim()) params.customer = filterCustomer.trim();
            if (filterNoReceipt.trim()) params.no_receipt = filterNoReceipt.trim();
            if (filterNoKwitansi.trim()) params.no_kwitansi = filterNoKwitansi.trim();
            if (filterPosting !== 'ALL') params.posting_yn = filterPosting;

            const res = await api.get('/piutang/penerimaan-pembayaran-kredit', {
                params,
                headers: { Authorization: `Bearer ${token}` }
            });

            setData(res.data?.data || []);
        } catch (err) {
            console.error("Gagal load penerimaan pembayaran:", err);
            Swal.fire('Error', 'Gagal memuat data penerimaan pembayaran', 'error');
        } finally {
            setLoading(false);
        }
    };

    const fetchOptions = async () => {
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';

            const [resAgen, resAcc, resBank] = await Promise.all([
                api.get(`/agens?pt_id=${ptId}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: { data: [] } })),
                api.get(`/akun/kas-bank-dropdown?pt_id=${ptId}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: { data: [] } })),
                api.get(`/piutang/penerimaan-pembayaran-kredit/banks?pt_id=${ptId}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: { data: [] } }))
            ]);
            const bList = resBank.data?.data || [];
            setBankOptions(bList);
            if (bList.length > 0) {
                setInputBayarBank(bList[0].bank_name);
            }

            const agenList = resAgen.data?.data || [];
            setAgens(agenList);
            await fetchCustomersByCabang(!isCabangLocked ? 'ALL' : (activeAgenNama || activeAgenId));

            const accList = resAcc.data?.data || [];
            setAccounts(accList);
            if (accList.length > 0) {
                setInputHubCAID(accList[0].ca_id);
            }
        } catch (err) {
            console.error("Gagal load options:", err);
        }
    };

    // Fungsi Reset Filter
    const handleResetFilter = () => {
        const d = new Date();
        setStartDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
        setEndDate(new Date().toISOString().split('T')[0]);
        setFilterCabang(!isCabangLocked ? 'ALL' : (activeAgenNama || activeAgenId));
        setFilterCustomer('');
        setFilterNoReceipt('');
        setFilterNoKwitansi('');
        setFilterPosting('ALL');
        fetchData(false);
    };

    useEffect(() => {
        fetchData();
        fetchOptions();

        const handleAgenChanged = () => {
            const latestId = getActiveAgenId();
            const latestNama = getActiveAgenNama();
            setActiveAgenId(latestId);
            setActiveAgenNama(latestNama);

            const locked = !(!latestId || latestNama.includes('HOLDING') || canAccessAllCabang());
            const nextCabang = locked ? (latestNama || latestId) : 'ALL';
            setFilterCabang(nextCabang);
            fetchCustomersByCabang(nextCabang);
            fetchData(true, nextCabang, latestId);
        };

        window.addEventListener('storage', handleAgenChanged);
        window.addEventListener('agen_changed', handleAgenChanged);
        return () => {
            window.removeEventListener('storage', handleAgenChanged);
            window.removeEventListener('agen_changed', handleAgenChanged);
        };
    }, []);

    // Load Daftar Tagihan Belum Lunas
    const fetchUnpaidInvoices = async (custID, searchStr = '') => {
        const cleanCust = (custID || '').trim();
        if (!cleanCust || cleanCust === '-') return;

        setLoadingUnpaid(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || '';
            const res = await api.get('/piutang/penerimaan-pembayaran-kredit/unpaid-invoices', {
                params: {
                    pt_id: ptId,
                    cust_id: cleanCust,
                    q: searchStr,
                    tipe: filterDocType
                },
                headers: { Authorization: `Bearer ${token}` }
            });
            const rawList = res.data?.data || [];
            setUnpaidInvoices(
                rawList.filter((inv) => bulatkanRupiah(inv.jumlah_tagihan || inv.jumlahTagihan || 0) > 0)
            );
        } catch (err) {
            console.error("Gagal memuat faktur belum lunas:", err);
            setUnpaidInvoices([]);
        } finally {
            setLoadingUnpaid(false);
        }
    };

    useEffect(() => {
        if (activeTabRincian === 'pelunasan' && editForm.custid) {
            fetchUnpaidInvoices(editForm.custid, searchInvoiceQuery);
        }
    }, [activeTabRincian, editForm.custid, filterDocType]);

    // Kalkulasi Total
    const totalPembayaranCustomer = bulatkanRupiah((editForm.pembayaran_customer || []).reduce((acc, curr) => acc + (parseFloat(curr.trectd_nilai || curr.nilai) || 0), 0));
    const totalPelunasanFaktur = bulatkanRupiah((editForm.pelunasan_faktur || []).reduce((acc, curr) => acc + (parseFloat(curr.trectdd_jumlah || curr.jumlah) || 0), 0));
    const totalLebihBayar = bulatkanRupiah((editForm.kurang_lebih || []).filter(k => (k.thrd_kodelk || k.kodelk) === 'L').reduce((acc, curr) => acc + (parseFloat(curr.thrd_jumlah || curr.jumlah) || 0), 0));
    const totalKurangBayar = bulatkanRupiah((editForm.kurang_lebih || []).filter(k => (k.thrd_kodelk || k.kodelk) === 'K').reduce((acc, curr) => acc + (parseFloat(curr.thrd_jumlah || curr.jumlah) || 0), 0));

    const selisihPembayaran = bulatkanRupiah((totalPembayaranCustomer + totalKurangBayar) - (totalPelunasanFaktur + totalLebihBayar));

    // Buka Modal Tambah Baru
    const handleOpenCreate = () => {
        const pusatAgenObj = agens.find(a => String(a.agen_nama || '').toUpperCase().includes('PUSAT'));
        const defaultCabang = !isCabangLocked
            ? (activeAgenNama || pusatAgenObj?.agen_nama || (agens[0]?.agen_nama || ''))
            : (activeAgenNama || activeAgenId);

        setEditForm({
            noreceipt: '(OTOMATIS SISTEM)',
            cabang: defaultCabang,
            cabang_id: activeAgenId || pusatAgenObj?.agen_id || '',
            posting_yn: 'N',
            nojurnal: '',
            customer: '',
            custid: '',
            tanggal: new Date().toISOString().split('T')[0],
            keterangan: '',
            pembayaran_customer: [],
            pelunasan_faktur: [],
            kurang_lebih: []
        });
        fetchCustomersByCabang(defaultCabang);
        setActiveTabRincian('terima');
        setIsTransactionModalOpen(true);
        setCustSearchQuery('');
        setShowCustModalDropdown(false);
    };

    const fetchCustomersByCabang = async (cabangParam = '') => {
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const targetCabang = cabangParam || (!isCabangLocked ? 'ALL' : (activeAgenNama || activeAgenId));

            const resCust = await api.get('/piutang/penerimaan-pembayaran-kredit/customers', {
                params: {
                    pt_id: ptId,
                    cabang: targetCabang,
                    agen_id: !isCabangLocked ? '' : activeAgenId
                },
                headers: { Authorization: `Bearer ${token}` }
            });
            setCustomers(resCust.data?.data || []);
        } catch (err) {
            console.error("Gagal load customer per cabang:", err);
        }
    };

    // Buka Modal Edit
    const handleOpenEdit = async (receiptNo) => {
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';

            const res = await api.get('/piutang/penerimaan-pembayaran-kredit/detail', {
                params: { no_receipt: receiptNo, pt_id: ptId },
                headers: { Authorization: `Bearer ${token}` }
            });

            const det = res.data?.data || {};
            const h = det.header || {};

            setEditForm({
                noreceipt: h.trecth_no || receiptNo,
                cabang: h.agen_nama || activeAgenNama || 'DLI PUSAT',
                posting_yn: h.trecth_postingyn || 'N',
                nojurnal: h.trecth_tjurhno && h.trecth_tjurhno !== '-' ? h.trecth_tjurhno : '',
                customer: h.trecth_custname || '',
                custid: h.trecth_custid || '',
                tanggal: h.trecth_tanggal ? h.trecth_tanggal.split('T')[0] : new Date().toISOString().split('T')[0],
                keterangan: h.trecth_keterangan || '',
                pembayaran_customer: det.payments || [],
                pelunasan_faktur: (det.invoices || []).map(inv => ({
                    ...inv,
                    artih_dpp: bulatkanRupiah(inv.artih_dpp || inv.harga_jual || 0),
                    artih_ppn: bulatkanRupiah(inv.artih_ppn || 0),
                    harga_jual: bulatkanRupiah(inv.harga_jual || inv.artih_dpp || 0),
                    artih_total: bulatkanRupiah(inv.artih_total || inv.trectdd_jumlah || 0),
                    trectdd_jumlah: bulatkanRupiah(inv.trectdd_jumlah || 0)
                })),
                kurang_lebih: det.kurang_lebih || []
            });

            setActiveTabRincian('pelunasan');
            setIsTransactionModalOpen(true);
            setCustSearchQuery(h.trecth_custname || '');
            setShowCustModalDropdown(false);
        } catch (err) {
            console.error("Gagal load detail receipt:", err);
            Swal.fire('Error', 'Gagal memuat rincian transaksi', 'error');
        }
    };

    // Simpan Transaksi
    const handleSaveTransaction = async () => {
        if (!editForm.custid) {
            Swal.fire('Peringatan', 'Pilih customer terlebih dahulu!', 'warning');
            return;
        }

        let currentPayments = [...editForm.pembayaran_customer];
        if (currentPayments.length === 0 && inputBayarNilai && parseFloat(inputBayarNilai) > 0) {
            currentPayments.push({
                trectd_type: inputBayarTipe,
                trectd_nobg: inputBayarBG,
                trectd_nmbank: inputBayarBank || 'BANK',
                trectd_tanggaljt: inputBayarJT,
                trectd_nilai: parseFloat(inputBayarNilai)
            });
            setInputBayarNilai('');
        }

        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';

            const payload = {
                pt_id: ptId,
                no_receipt: editForm.noreceipt,
                tanggal: editForm.tanggal,
                cabang: editForm.cabang,
                cust_id: editForm.custid,
                cust_name: editForm.customer,
                keterangan: editForm.keterangan,
                payments: currentPayments.map(p => ({
                    tipe: p.trectd_type || '2',
                    no_bg: p.trectd_nobg || '',
                    bank: p.trectd_nmbank || 'BANK',
                    tanggal_jt: p.trectd_tanggaljt || editForm.tanggal,
                    nilai: p.trectd_nilai || p.nilai
                })),
                invoices: editForm.pelunasan_faktur.map(f => ({
                    no_fpum: f.trectdd_nofpum || f.no_kwitansi,
                    jumlah: f.trectdd_jumlah || f.jumlah_tagihan
                })),
                kurang_lebih: editForm.kurang_lebih.map(k => ({
                    ca_id: k.thrd_caid || k.ca_id,
                    kodelk: k.thrd_kodelk || k.kodelk,
                    jumlah: k.thrd_jumlah || k.jumlah,
                    keterangan: k.thrd_keterangan || k.keterangan
                }))
            };

            const res = await api.post('/piutang/penerimaan-pembayaran-kredit', payload, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const newNo = res.data?.no_receipt || editForm.noreceipt;

            Swal.fire({
                title: 'Tersimpan!',
                text: `Data penerimaan ${newNo} berhasil disimpan. Lanjutkan pelunasan faktur.`,
                icon: 'success',
                timer: 1500,
                showConfirmButton: false
            });

            fetchData();
            handleOpenEdit(newNo);
        } catch (err) {
            Swal.fire('Gagal', err.response?.data?.message || 'Gagal menyimpan transaksi', 'error');
        }
    };

    const handlePilihInvoice = (inv) => {
        const exists = editForm.pelunasan_faktur.some(
            (item) => (item.trectdd_nofpum || item.no_fpum) === inv.no_kwitansi
        );
        if (exists) {
            Swal.fire('Info', 'Faktur ini sudah dimasukkan ke dalam daftar pelunasan.', 'info');
            return;
        }

        const piutangUsaha = bulatkanRupiah(inv.jumlahTagihan || inv.jumlah_tagihan || 0);
        const ppnVal = bulatkanRupiah(inv.artih_ppn || inv.ppn || 0);
        const dppVal = bulatkanRupiah(inv.artih_dpp || inv.dpp || (ppnVal > 0 ? (piutangUsaha / 1.011) : piutangUsaha));
        const hargaJualVal = bulatkanRupiah(inv.harga_jual || inv.hargaJual || dppVal);

        setEditForm((prev) => ({
            ...prev,
            pelunasan_faktur: [
                ...prev.pelunasan_faktur,
                {
                    trectdd_nofpum: inv.no_kwitansi,
                    trectdd_tgljt: inv.tanggalStr || inv.tanggal,
                    artih_dpp: dppVal,
                    artih_ppn: ppnVal,
                    harga_jual: hargaJualVal,
                    artih_total: hargaJualVal,
                    trectdd_jumlah: piutangUsaha
                }
            ]
        }));
    };

    // Tambah Kurang/Lebih Bayar
    const handleAddKurangLebih = (e) => {
        e.preventDefault();
        if (!inputHubJumlah || parseFloat(inputHubJumlah) <= 0) {
            Swal.fire('Peringatan', 'Nominal selisih harus lebih dari 0!', 'warning');
            return;
        }
        const accObj = accounts.find(a => a.ca_id === inputHubCAID);
        const newItem = {
            thrd_caid: inputHubCAID,
            ca_name: accObj ? accObj.ca_nama : inputHubCAID,
            thrd_kodelk: inputHubJenis,
            thrd_keterangan: inputHubKet || editForm.customer,
            thrd_jumlah: parseFloat(inputHubJumlah)
        };

        setEditForm(prev => ({
            ...prev,
            kurang_lebih: [...prev.kurang_lebih, newItem]
        }));

        setInputHubJumlah('');
        setInputHubKet('');
    };

    // Posting
    const handlePosting = async () => {
        if (Math.abs(selisihPembayaran) > 0.01) {
            Swal.fire({
                title: 'Transaksi Selisih!',
                text: `Transaksi masih memiliki selisih sebesar Rp ${Math.abs(selisihPembayaran).toLocaleString('en-US')}. Mohon seimbangkan terlebih dahulu!`,
                icon: 'warning',
                confirmButtonColor: '#e11d48'
            });
            return;
        }

        Swal.fire({
            title: 'Posting Transaksi?',
            text: `Posting penerimaan pembayaran ${editForm.noreceipt} ke Jurnal Finansial?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#004b84',
            confirmButtonText: 'Ya, Posting!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    const res = await api.post('/piutang/penerimaan-pembayaran-kredit/posting', {
                        no_receipt: editForm.noreceipt
                    }, { headers: { Authorization: `Bearer ${token}` } });

                    const noJur = res.data?.no_jurnal || '';
                    setEditForm(prev => ({
                        ...prev,
                        posting_yn: 'Y',
                        nojurnal: noJur
                    }));

                    Swal.fire('Berhasil!', `Transaksi berhasil diposting. No. Jurnal: ${noJur}`, 'success');
                    fetchData();
                } catch (err) {
                    Swal.fire('Gagal', err.response?.data?.message || 'Gagal memposting transaksi', 'error');
                }
            }
        });
    };

    // Unposting
    const handleUnposting = async () => {
        Swal.fire({
            title: 'Batalkan Posting (Unposting)?',
            text: `Yakin ingin mengembalikan transaksi ${editForm.noreceipt} ke status Draft?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            confirmButtonText: 'Ya, Unposting!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    await api.post('/piutang/penerimaan-pembayaran-kredit/unposting', {
                        no_receipt: editForm.noreceipt
                    }, { headers: { Authorization: `Bearer ${token}` } });

                    setEditForm(prev => ({
                        ...prev,
                        posting_yn: 'N',
                        nojurnal: ''
                    }));

                    Swal.fire('Berhasil!', 'Status transaksi telah kembali menjadi Draft.', 'success');
                    fetchData();
                } catch (err) {
                    Swal.fire('Gagal', err.response?.data?.message || 'Gagal unposting transaksi', 'error');
                }
            }
        });
    };

    const columns = [
        {
            header: 'NO. RECEIPT',
            accessor: 'trecth_no',
            render: (item) => (
                <button
                    type="button"
                    onClick={() => handleOpenEdit(item.trecth_no)}
                    className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer text-left"
                >
                    {item.trecth_no}
                </button>
            )
        },
        {
            header: 'TANGGAL',
            accessor: 'trecth_tanggal_str',
            render: (item) => <span className="font-mono text-xs">{item.trecth_tanggal_str}</span>
        },
        {
            header: 'PELANGGAN',
            accessor: 'trecth_custname',
            render: (item) => <span className="font-bold text-xs uppercase">{item.trecth_custname}</span>
        },
        {
            header: 'TOTAL PEMBAYARAN',
            accessor: 'jbayar',
            render: (item) => (
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    Rp {Number(item.jbayar || item.trecth_total || 0).toLocaleString('en-US')}
                </span>
            )
        },
        {
            header: 'KETERANGAN',
            accessor: 'trecth_keterangan',
            render: (item) => <span className="text-slate-600 dark:text-gray-300 text-xs">{item.trecth_keterangan || '-'}</span>
        },
        {
            header: 'STATUS',
            accessor: 'trecth_deleteyn',
            render: (item) => (
                item.trecth_deleteyn === 'Y' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 border border-rose-200">
                        BATAL
                    </span>
                ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 border border-emerald-200">
                        AKTIF
                    </span>
                )
            )
        },
        {
            header: 'POSTING',
            accessor: 'trecth_postingyn',
            render: (item) => (
                item.trecth_postingyn === 'Y' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-700 border border-blue-200">
                        POSTED
                    </span>
                ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-700 border border-amber-200">
                        DRAFT
                    </span>
                )
            )
        }
    ];

    const renderCustomActions = (item) => (
        <div className="flex items-center justify-center gap-1.5">
            {/* 1. EDIT BUTTON */}
            <button
                type="button"
                onClick={() => handleOpenEdit(item.trecth_no || item)}
                className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-100/70 active:scale-95 rounded-lg transition-all duration-150 cursor-pointer shadow-2xs"
                title="Buka / Edit Transaksi"
            >
                <Edit3 size={15} />
            </button>

            {/* 2. PRINT BUTTON (Panggil handleOpenDetailPrint agar data lengkap terambil & modal cetak terbuka) */}
            <button
                type="button"
                onClick={() => {
                    if (typeof handleOpenDetailPrint === 'function') {
                        handleOpenDetailPrint(item);
                    } else {
                        // Fallback jika handleOpenDetailPrint belum tersedia
                        setSelectedDetail({
                            header: item,
                            payments: item.payments || [],
                            invoices: item.invoices || []
                        });
                        setIsPrintModalOpen(true);
                    }
                }}
                className="p-1.5 text-sky-600 hover:text-sky-800 hover:bg-sky-100/70 active:scale-95 rounded-lg transition-all duration-150 cursor-pointer shadow-2xs"
                title="Cetak Kwitansi / Bukti Penerimaan"
            >
                <Printer size={15} />
            </button>

            {/* 3. DELETE BUTTON */}
            <button
                type="button"
                onClick={() => handleDeleteReceipt(item)}
                title="Hapus Penerimaan"
                className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-100/70 active:scale-95 rounded-lg transition-all duration-150 cursor-pointer shadow-2xs"
            >
                <Trash2 size={15} />
            </button>
        </div>
    );

    const handleOpenDetailPrint = async (item) => {
        const noReceipt = item.trecth_no || item;
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/piutang/penerimaan-pembayaran-kredit/detail', {
                params: { no_receipt: noReceipt },
                headers: { Authorization: `Bearer ${token}` }
            });

            const detailData = res.data?.data || {};
            const header = detailData.header || item;
            const payments = detailData.payments || [];
            const invoices = detailData.invoices || [];
            const hubs = detailData.kurang_lebih || detailData.hubs || [];

            const printWindow = window.open('', '_blank', 'width=1100,height=850');
            if (!printWindow) {
                Swal.fire('Peringatan', 'Pop-up browser diblokir. Izinkan pop-up untuk mencetak!', 'warning');
                return;
            }

            const grandTotalBayar = payments.reduce((acc, curr) => acc + (parseFloat(curr.trectd_nilai || curr.nilai || 0) || 0), 0);
            const totalFaktur = invoices.reduce((acc, curr) => acc + (parseFloat(curr.trectdd_jumlah || curr.jumlah || 0) || 0), 0);
            const totalKurang = hubs.filter(h => (h.thrd_kodelk || h.kodelk) === 'K').reduce((acc, curr) => acc + (parseFloat(curr.thrd_jumlah || curr.jumlah || 0) || 0), 0);
            const totalLebih = hubs.filter(h => (h.thrd_kodelk || h.kodelk) === 'L').reduce((acc, curr) => acc + (parseFloat(curr.thrd_jumlah || curr.jumlah || 0) || 0), 0);

            const htmlContent = `
                    <!DOCTYPE html>
                    <html lang="id">
                    <head>
                        <meta charset="UTF-8">
                        <title>Bukti Penerimaan - ${header.trecth_no || noReceipt}</title>
                        <style>
                            @page {
                                size: A4 portrait;
                                margin: 8mm 12mm 10mm 12mm;
                            }
                            * {
                                box-sizing: border-box;
                                font-family: Arial, Helvetica, sans-serif;
                                -webkit-print-color-adjust: exact;
                                print-color-adjust: exact;
                            }
                            body {
                                margin: 0;
                                padding: 8px 10px;
                                color: #000;
                                background: #fff;
                                font-size: 10.5px;
                                line-height: 1.35;
                            }
                            /* Header Kop Surat */
                            .header-wrap {
                                display: flex;
                                justify-content: space-between;
                                align-items: flex-end;
                                border-bottom: 2px solid #000;
                                padding-bottom: 6px;
                                margin-bottom: 10px;
                            }
                            .brand-box {
                                display: flex;
                                flex-direction: column;
                                align-items: flex-start;
                            }
                            .brand-box img {
                                height: 38px;
                                width: auto;
                                object-fit: contain;
                                margin-bottom: 0;
                            }
                            .brand-address {
                                margin-left: 58px;
                                margin-top: -6px;
                                font-size: 9px;
                                color: #333;
                                line-height: 1.25;
                            }
                            .doc-title-box {
                                text-align: right;
                                font-family: 'Courier New', Courier, monospace;
                            }
                            .doc-title-box h2 {
                                margin: 0;
                                font-size: 13.5px;
                                font-weight: 900;
                                letter-spacing: 0.8px;
                                text-transform: uppercase;
                            }
                            .doc-meta {
                                margin-top: 3px;
                                font-size: 10px;
                                color: #111;
                            }
                            /* Info Grid Header */
                            .info-card {
                                border: 1px solid #000;
                                padding: 6px 10px;
                                margin-bottom: 12px;
                                background-color: #fafafa;
                            }
                            .info-grid {
                                display: grid;
                                grid-template-columns: 1fr 1fr;
                                gap: 4px 20px;
                                font-size: 10.5px;
                            }
                            .info-row {
                                display: flex;
                            }
                            .info-lbl {
                                width: 105px;
                                font-weight: bold;
                                color: #333;
                            }
                            .info-val {
                                flex: 1;
                            }
                            /* Section Header & Tables */
                            .section-title {
                                font-size: 10.5px;
                                font-weight: bold;
                                text-transform: uppercase;
                                margin: 10px 0 3px 0;
                                letter-spacing: 0.3px;
                            }
                            table {
                                width: 100%;
                                border-collapse: collapse;
                                font-size: 10px;
                                margin-bottom: 8px;
                            }
                            table th, table td {
                                border: 1px solid #000;
                                padding: 4px 6px;
                            }
                            table th {
                                background-color: #e5e7eb !important;
                                font-weight: bold;
                                text-align: center;
                                font-size: 9.5px;
                                letter-spacing: 0.2px;
                            }
                            .text-center { text-align: center; }
                            .text-right { text-align: right; }
                            .font-mono { font-family: 'Courier New', Courier, monospace; }
                            .font-bold { font-weight: bold; }
                            .bg-total {
                                background-color: #f3f4f6 !important;
                                font-weight: bold;
                            }
                            /* Tanda Tangan */
                            .sig-section {
                                margin-top: 28px;
                                display: flex;
                                justify-content: space-around;
                                text-align: center;
                                font-size: 10px;
                                page-break-inside: avoid;
                            }
                            .sig-box {
                                width: 28%;
                            }
                            .sig-space {
                                height: 48px;
                            }
                        </style>
                    </head>
                    <body>
                        <!-- KOP RESMI DAKOTA -->
                        <div class="header-wrap">
                            <div class="brand-box">
                                <img src="${window.location.origin}/src/assets/logoDLI.png" alt="DAKOTA LOGISTIK INDONESIA" onerror="this.style.display='none'" />
                                <div class="brand-address">
                                    <div>Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi Kota</div>
                                    <div>Telp: (021) 8602278 / (021) 86008589</div>
                                </div>
                            </div>
                            <div class="doc-title-box">
                                <h2>BUKTI PENERIMAAN PEMBAYARAN</h2>
                                <div class="doc-meta">NO. RECEIPT : <b>${header.trecth_no || noReceipt}</b></div>
                                <div class="doc-meta">STATUS : <b>${header.trecth_postingyn === 'Y' ? 'POSTED' : 'DRAFT'}</b></div>
                            </div>
                        </div>

                        <!-- IDENTITAS DOKUMEN -->
                        <div class="info-card">
                            <div class="info-grid">
                                <div class="info-row"><span class="info-lbl">TANGGAL</span><span class="info-val font-mono">: ${header.trecth_tanggal_str || (header.trecth_tanggal ? header.trecth_tanggal.split('T')[0] : '-')}</span></div>
                                <div class="info-row"><span class="info-lbl">NO. JURNAL</span><span class="info-val font-mono">: ${header.trecth_tjurhno || header.nojurnal || '-'}</span></div>
                                <div class="info-row"><span class="info-lbl">PELANGGAN</span><span class="info-val font-bold" style="text-transform: uppercase;">: ${header.trecth_custname || '-'}</span></div>
                                <div class="info-row"><span class="info-lbl">CABANG</span><span class="info-val">: ${header.agen_nama || header.cabang || activeAgenNama || '-'}</span></div>
                                <div class="info-row" style="grid-column: span 2;"><span class="info-lbl">KETERANGAN</span><span class="info-val">: ${header.trecth_keterangan || '-'}</span></div>
                            </div>
                        </div>

                        <!-- 1. PEMBAYARAN CUSTOMER -->
                        <div class="section-title">1. Rincian Pembayaran Customer</div>
                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 32px;">NO</th>
                                    <th style="width: 125px;">TIPE PEMBAYARAN</th>
                                    <th>NO. BG / REFF</th>
                                    <th>BANK</th>
                                    <th style="width: 95px;">JATUH TEMPO</th>
                                    <th style="width: 135px;">JUMLAH (RP)</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${payments.length > 0 ? payments.map((p, idx) => `
                                    <tr>
                                        <td class="text-center font-mono">${idx + 1}</td>
                                        <td class="font-bold">${p.trectd_type === '0' ? 'CASH / TUNAI' : p.trectd_type === '1' ? 'GIRO / CEK' : 'TRANSFER BANK'}</td>
                                        <td class="font-mono">${p.trectd_nobg || '-'}</td>
                                        <td style="text-transform: uppercase;">${p.trectd_nmbank || '-'}</td>
                                        <td class="text-center font-mono">${p.trectd_tanggaljt ? p.trectd_tanggaljt.split('T')[0] : '-'}</td>
                                        <td class="text-right font-mono font-bold">${Number(p.trectd_nilai || p.nilai || 0).toLocaleString('en-US')}</td>
                                    </tr>
                                `).join('') : `
                                    <tr>
                                        <td colspan="6" class="text-center" style="color: #666; font-style: italic;">- Tidak Ada Pembayaran Fisik -</td>
                                    </tr>
                                `}
                            </tbody>
                            <tfoot>
                                <tr class="bg-total">
                                    <td colspan="5" class="text-right font-bold">TOTAL PEMBAYARAN CUSTOMER :</td>
                                    <td class="text-right font-mono font-bold">Rp ${grandTotalBayar.toLocaleString('en-US')}</td>
                                </tr>
                            </tfoot>
                        </table>

                        <!-- 2. PELUNASAN FAKTUR -->
                        <div class="section-title">2. Rincian Pelunasan Faktur / Kwitansi</div>
                        <table>
                            <thead>
                                <tr>
                                    <th style="width: 32px;">NO</th>
                                    <th>NO. FAKTUR / KWITANSI</th>
                                    <th style="width: 110px;">TANGGAL JT</th>
                                    <th style="width: 135px;">TAGIHAN TERBAYAR (RP)</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${invoices.length > 0 ? invoices.map((inv, idx) => `
                                    <tr>
                                        <td class="text-center font-mono">${idx + 1}</td>
                                        <td class="font-mono font-bold">${inv.trectdd_nofpum || inv.no_fpum || '-'}</td>
                                        <td class="text-center font-mono">${inv.trectdd_tgljt ? inv.trectdd_tgljt.split('T')[0] : '-'}</td>
                                        <td class="text-right font-mono font-bold">${Number(inv.trectdd_jumlah || inv.jumlah || 0).toLocaleString('en-US')}</td>
                                    </tr>
                                `).join('') : `
                                    <tr>
                                        <td colspan="4" class="text-center" style="color: #666; font-style: italic;">- Tidak Ada Tagihan Faktur -</td>
                                    </tr>
                                `}
                            </tbody>
                            <tfoot>
                                <tr class="bg-total">
                                    <td colspan="3" class="text-right font-bold">TOTAL PELUNASAN FAKTUR :</td>
                                    <td class="text-right font-mono font-bold">Rp ${totalFaktur.toLocaleString('en-US')}</td>
                                </tr>
                            </tfoot>
                        </table>

                        <!-- 3. KURANG / LEBIH BAYAR (JIKA ADA) -->
                        ${hubs.length > 0 ? `
                            <div class="section-title">3. Kurang / Lebih Bayar</div>
                            <table>
                                <thead>
                                    <tr>
                                        <th style="width: 32px;">NO</th>
                                        <th style="width: 125px;">JENIS</th>
                                        <th style="width: 160px;">KODE AKUN</th>
                                        <th>KETERANGAN</th>
                                        <th style="width: 135px;">JUMLAH (RP)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${hubs.map((h, idx) => `
                                        <tr>
                                            <td class="text-center font-mono">${idx + 1}</td>
                                            <td class="font-bold">${(h.thrd_kodelk || h.kodelk) === 'L' ? 'LEBIH BAYAR' : 'KURANG BAYAR'}</td>
                                            <td class="font-mono">${h.thrd_caid || h.caid || '-'} ${h.ca_name ? '(' + h.ca_name + ')' : ''}</td>
                                            <td>${h.thrd_keterangan || h.keterangan || '-'}</td>
                                            <td class="text-right font-mono font-bold">${Number(h.thrd_jumlah || h.jumlah || 0).toLocaleString('en-US')}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                                <tfoot>
                                    <tr class="bg-total">
                                        <td colspan="4" class="text-right font-bold">TOTAL KURANG: Rp ${totalKurang.toLocaleString('en-US')} | TOTAL LEBIH: Rp ${totalLebih.toLocaleString('en-US')}</td>
                                        <td class="text-right font-mono font-bold">Rp ${(totalKurang + totalLebih).toLocaleString('en-US')}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        ` : ''}

                        <!-- TANDA TANGAN -->
                        <div class="sig-section">
                            <div class="sig-box">
                                <div>Dibuat Oleh</div>
                                <div class="sig-space"></div>
                                <div><b><u>( KASIR / KEUANGAN )</u></b></div>
                            </div>
                            <div class="sig-box">
                                <div>Diperiksa Oleh</div>
                                <div class="sig-space"></div>
                                <div><b><u>( SUPERVISOR ACCOUNTING )</u></b></div>
                            </div>
                            <div class="sig-box">
                                <div>Mengetahui</div>
                                <div class="sig-space"></div>
                                <div><b><u>( PIMPINAN CABANG )</u></b></div>
                            </div>
                        </div>

                        <script>
                            window.onload = function() {
                                setTimeout(function() {
                                    window.print();
                                }, 300);
                            };
                        </script>
                    </body>
                    </html>
                                `;

            printWindow.document.open();
            printWindow.document.write(htmlContent);
            printWindow.document.close();

        } catch (err) {
            console.error("Gagal mengambil detail untuk cetak:", err);
            Swal.fire('Error', 'Gagal memuat rincian data cetak kwitansi.', 'error');
        }
    };

    const handleOpenCetakTipe2 = async () => {
        setLoadingTipe2(true);
        setIsReportTipe2Open(true);
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/piutang/penerimaan-pembayaran-kredit/rekapitulasi-tipe2', {
                params: {
                    start_date: startDate,
                    end_date: endDate,
                    cabang: filterCabang,
                    customer: filterCustomer,
                    no_receipt: filterNoReceipt,
                    posting_yn: filterPosting
                },
                headers: { Authorization: `Bearer ${token}` }
            });
            setDataTipe2(res.data?.data || []);
        } catch (err) {
            console.error("Gagal load rekapitulasi tipe 2:", err);
            Swal.fire('Error', 'Gagal memuat data rekapitulasi tipe 2', 'error');
        } finally {
            setLoadingTipe2(false);
        }
    };

    const handleExecutePrintTipe2 = () => {
        if (!dataTipe2 || dataTipe2.length === 0) {
            Swal.fire('Info', 'Tidak ada data untuk dicetak.', 'info');
            return;
        }

        const tCash = dataTipe2.reduce((acc, curr) => acc + (curr.cash || 0), 0);
        const tBG = dataTipe2.reduce((acc, curr) => acc + (curr.bg || 0), 0);
        const tTransfer = dataTipe2.reduce((acc, curr) => acc + (curr.transfer || 0), 0);
        const tKurang = dataTipe2.reduce((acc, curr) => acc + (curr.kurang || 0), 0);
        const tLebih = dataTipe2.reduce((acc, curr) => acc + (curr.lebih || 0), 0);
        const tBTT = dataTipe2.reduce((acc, curr) => acc + curr.invoices.reduce((a, b) => a + (b.btt || 0), 0), 0);
        const tAsr = dataTipe2.reduce((acc, curr) => acc + curr.invoices.reduce((a, b) => a + (b.asuransi || 0), 0), 0);
        const tTerbayar = dataTipe2.reduce((acc, curr) => acc + curr.invoices.reduce((a, b) => a + (b.terbayar || 0), 0), 0);
        const tKalUang = dataTipe2.reduce((acc, curr) => acc + (curr.total_kal_uang || 0), 0);
        const tKalTrans = dataTipe2.reduce((acc, curr) => acc + (curr.total_kal_trans || 0), 0);

        const printWindow = window.open('', '_blank', 'width=1200,height=800');
        if (!printWindow) {
            Swal.fire('Peringatan', 'Pop-up browser terblokir. Mohon izinkan pop-up!', 'warning');
            return;
        }

        const htmlContent = `
                <!DOCTYPE html>
                <html lang="id">
                <head>
                    <meta charset="UTF-8">
                    <title>Rekapitulasi Penerimaan Pembayaran (Tipe 2)</title>
                    <style>
                        @page {
                            size: A4 landscape;
                            margin: 6mm 8mm;
                        }
                        * {
                            box-sizing: border-box;
                            font-family: Arial, Helvetica, sans-serif;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }
                        body {
                            margin: 0;
                            padding: 8px;
                            font-size: 9.5px;
                            color: #000;
                            background: #fff;
                        }
                        .header {
                            display: flex;
                            justify-content: space-between;
                            align-items: flex-end;
                            border-bottom: 2px solid #000;
                            padding-bottom: 4px;
                            margin-bottom: 8px;
                        }
                        .logo-area img {
                            height: 36px;
                            object-fit: contain;
                        }
                        .address-box {
                            margin-left: 44px;
                            margin-top: -6px;
                            font-size: 8.5px;
                            color: #222;
                            line-height: 1.2;
                        }
                        .title-area {
                            text-align: right;
                            font-family: 'Courier New', Courier, monospace;
                        }
                        .title-area h2 {
                            margin: 0;
                            font-size: 13px;
                            font-weight: 900;
                        }
                        .title-area p {
                            margin: 2px 0 0 0;
                            font-size: 9px;
                        }
                        table {
                            width: 100%;
                            border-collapse: collapse;
                            font-size: 9px;
                        }
                        table th, table td {
                            border: 1px solid #333;
                            padding: 3px 4px;
                        }
                        table th {
                            background-color: #e2e8f0 !important;
                            font-weight: bold;
                            text-align: center;
                            font-size: 8.5px;
                            letter-spacing: 0.3px;
                        }
                        .text-center { text-align: center; }
                        .text-right { text-align: right; }
                        .font-mono { font-family: 'Courier New', Courier, monospace; }
                        .font-bold { font-weight: bold; }
                        .bg-summary {
                            background-color: #f1f5f9 !important;
                            font-weight: bold;
                        }
                        .bg-total {
                            background-color: #cbd5e1 !important;
                            font-weight: bold;
                        }
                        .sub-btt {
                            color: #555;
                            padding-left: 14px;
                        }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="logo-area">
                            <img src="${window.location.origin}/src/assets/logoDLI.png" alt="DAKOTA LOGISTIK INDONESIA" onerror="this.style.display='none'" />
                            <div class="address-box">
                                <div>Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi Kota</div>
                                <div>Telp: (021) 8602278 / (021) 86008589</div>
                            </div>
                        </div>
                        <div class="title-area">
                            <h2>REKAPITULASI PENERIMAAN PEMBAYARAN</h2>
                            <p>Periode : <b>${startDate || '-'}</b> s/d <b>${endDate || '-'}</b></p>
                            <p>Cabang : <b>${filterCabang === 'ALL' ? 'SEMUA CABANG' : filterCabang}</b></p>
                        </div>
                    </div>

                    <table>
                        <thead>
                            <tr>
                                <th rowspan="2">NO RECEIPT</th>
                                <th rowspan="2">NO JURNAL</th>
                                <th rowspan="2">TANGGAL</th>
                                <th rowspan="2">CUSTOMER</th>
                                <th rowspan="2">CUST ID</th>
                                <th colspan="3">PEMBAYARAN DARI CUSTOMER</th>
                                <th colspan="2">KURANG/LEBIH</th>
                                <th colspan="6">PELUNASAN FAKTUR</th>
                                <th colspan="2">KALKULASI PEMBAYARAN</th>
                            </tr>
                            <tr>
                                <th>CASH</th>
                                <th>BG</th>
                                <th>TRANSFER</th>
                                <th>KURANG</th>
                                <th>LEBIH</th>
                                <th>NO FAKTUR</th>
                                <th>TANGGAL</th>
                                <th>BTT</th>
                                <th>ASURANSI</th>
                                <th>JUMLAH</th>
                                <th>TERBAYAR</th>
                                <th>UANG</th>
                                <th>TRANSAKSI</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${dataTipe2.map(item => `
                                <tr>
                                    <td class="font-mono font-bold">${item.no_receipt}</td>
                                    <td class="font-mono">${item.no_jurnal || '-'}</td>
                                    <td class="text-center font-mono">${item.tanggal}</td>
                                    <td class="font-bold">${item.cust_name}</td>
                                    <td class="font-mono">${item.cust_id}</td>
                                    <td class="text-right font-mono">${Number(item.cash || 0).toLocaleString('en-US')}</td>
                                    <td class="text-right font-mono">${Number(item.bg || 0).toLocaleString('en-US')}</td>
                                    <td class="text-right font-mono">${Number(item.transfer || 0).toLocaleString('en-US')}</td>
                                    <td class="text-right font-mono">${Number(item.kurang || 0).toLocaleString('en-US')}</td>
                                    <td class="text-right font-mono">${Number(item.lebih || 0).toLocaleString('en-US')}</td>
                                    ${item.invoices && item.invoices.length > 0 ? `
                                        <td class="font-mono font-bold">${item.invoices[0].no_fpum}</td>
                                        <td class="text-center font-mono">${item.invoices[0].tanggal}</td>
                                        <td class="text-right font-mono">${Number(item.invoices[0].btt || 0).toLocaleString('en-US')}</td>
                                        <td class="text-right font-mono">${Number(item.invoices[0].asuransi || 0).toLocaleString('en-US')}</td>
                                        <td class="text-right font-mono">${Number(item.invoices[0].tagihan || 0).toLocaleString('en-US')}</td>
                                        <td class="text-right font-mono font-bold">${Number(item.invoices[0].terbayar || 0).toLocaleString('en-US')}</td>
                                    ` : `
                                        <td colspan="6" class="text-center" style="color:#888;">- Tidak Ada Rincian Faktur -</td>
                                    `}
                                    <td class="text-right font-mono font-bold">${Number(item.total_kal_uang || 0).toLocaleString('en-US')}</td>
                                    <td class="text-right font-mono font-bold">${Number(item.total_kal_trans || 0).toLocaleString('en-US')}</td>
                                </tr>

                                ${item.invoices && item.invoices.length > 0 ? item.invoices[0].sub_btts.map(b => `
                                    <tr>
                                        <td colspan="10" style="border-top:none;border-bottom:none;"></td>
                                        <td class="sub-btt font-mono">${b.btt_id}</td>
                                        <td class="text-center font-mono" style="color:#666;">${b.tanggal}</td>
                                        <td class="text-right font-mono" style="color:#666;">${Number(b.jumlah || 0).toLocaleString('en-US')}</td>
                                        <td></td>
                                        <td></td>
                                        <td></td>
                                        <td colspan="2" style="border-top:none;border-bottom:none;"></td>
                                    </tr>
                                `).join('') : ''}

                                ${item.invoices && item.invoices.slice(1).map(inv => `
                                    <tr>
                                        <td colspan="10" style="border-top:none;border-bottom:none;"></td>
                                        <td class="font-mono font-bold">${inv.no_fpum}</td>
                                        <td class="text-center font-mono">${inv.tanggal}</td>
                                        <td class="text-right font-mono">${Number(inv.btt || 0).toLocaleString('en-US')}</td>
                                        <td class="text-right font-mono">${Number(inv.asuransi || 0).toLocaleString('en-US')}</td>
                                        <td class="text-right font-mono">${Number(inv.tagihan || 0).toLocaleString('en-US')}</td>
                                        <td class="text-right font-mono font-bold">${Number(inv.terbayar || 0).toLocaleString('en-US')}</td>
                                        <td colspan="2" style="border-top:none;border-bottom:none;"></td>
                                    </tr>
                                    ${inv.sub_btts.map(b => `
                                        <tr>
                                            <td colspan="10" style="border-top:none;border-bottom:none;"></td>
                                            <td class="sub-btt font-mono">${b.btt_id}</td>
                                            <td class="text-center font-mono" style="color:#666;">${b.tanggal}</td>
                                            <td class="text-right font-mono" style="color:#666;">${Number(b.jumlah || 0).toLocaleString('en-US')}</td>
                                            <td></td>
                                            <td></td>
                                            <td></td>
                                            <td colspan="2" style="border-top:none;border-bottom:none;"></td>
                                        </tr>
                                    `).join('')}
                                `).join('')}

                                <tr class="bg-summary">
                                    <td colspan="16" class="text-right font-bold">SUMMARY :</td>
                                    <td class="text-right font-mono font-bold">${Number(item.total_kal_uang || 0).toLocaleString('en-US')}</td>
                                    <td class="text-right font-mono font-bold">${Number(item.total_kal_trans || 0).toLocaleString('en-US')}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                        <tfoot>
                            <tr class="bg-total">
                                <td colspan="5" class="text-right font-bold">TOTAL REKAPITULASI :</td>
                                <td class="text-right font-mono font-bold">${tCash.toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${tBG.toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${tTransfer.toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${tKurang.toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${tLebih.toLocaleString('en-US')}</td>
                                <td colspan="2"></td>
                                <td class="text-right font-mono font-bold">${tBTT.toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${tAsr.toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${(tBTT + tAsr).toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${tTerbayar.toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${tKalUang.toLocaleString('en-US')}</td>
                                <td class="text-right font-mono font-bold">${tKalTrans.toLocaleString('en-US')}</td>
                            </tr>
                        </tfoot>
                    </table>

                    <script>
                        window.onload = function() {
                            setTimeout(function() {
                                window.print();
                            }, 300);
                        };
                    </script>
                </body>
                </html>
                    `;

        printWindow.document.open();
        printWindow.document.write(htmlContent);
        printWindow.document.close();
    };

    // 🗑️ Handler Hapus Penerimaan Pembayaran Kredit
    const handleDeleteReceipt = (item) => {
        // Validasi jika data sudah diposting
        if (item.trecth_postingyn === 'Y' || item.posting === 'POSTED') {
            Swal.fire({
                title: 'Tidak Dapat Dihapus!',
                text: 'Transaksi ini sudah di-POSTING ke jurnal keuangan. Harap UNPOSTING terlebih dahulu sebelum menghapus.',
                icon: 'warning',
                confirmButtonColor: '#004b84',
                confirmButtonText: 'Mengerti'
            });
            return;
        }

        Swal.fire({
            title: 'Hapus Penerimaan Pembayaran?',
            html: `Apakah Anda yakin ingin menghapus penerimaan <b>${item.trecth_no}</b> dari pelanggan <b>${item.trecth_custname}</b>?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#EF4444',
            cancelButtonColor: '#64748B',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    // Panggil endpoint soft-delete ke backend
                    const res = await api.delete('/piutang/penerimaan-pembayaran-kredit/delete', {
                        params: { no_receipt: item.trecth_no },
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    Swal.fire('Terhapus!', res.data?.message || 'Data penerimaan pembayaran berhasil dihapus.', 'success');
                    fetchData(true); // Muat ulang data tabel
                } catch (err) {
                    Swal.fire('Gagal!', err.response?.data?.message || 'Gagal menghapus data transaksi.', 'error');
                }
            }
        });
    };

    const handleExecutePrintJurnal = () => {
        const jData = editForm || {};
        const accountsToPrint = jurnalDetailRows.length > 0 ? jurnalDetailRows : [];

        const totalDebet = accountsToPrint.reduce((acc, curr) => acc + (curr.debet || 0), 0);
        const totalKredit = accountsToPrint.reduce((acc, curr) => acc + (curr.kredit || 0), 0);

        const printWindow = window.open('', '_blank', 'width=1100,height=800');
        if (!printWindow) {
            Swal.fire('Peringatan', 'Pop-up browser terblokir. Izinkan pop-up untuk mencetak!', 'warning');
            return;
        }

        const htmlContent = `
            <!DOCTYPE html>
            <html lang="id">
            <head>
                <meta charset="UTF-8">
                <title>Bukti Jurnal - ${jData.nojurnal || '-'}</title>
                <style>
                    @page { size: A4 portrait; margin: 10mm 14mm; }
                    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                    body { margin: 0; padding: 10px; color: #000; background: #fff; font-size: 11px; }
                    .company-hdr { font-size: 13px; font-weight: 900; color: #004b84; letter-spacing: 0.5px; text-transform: uppercase; }
                    .title-box { text-align: center; margin: 8px 0 14px 0; }
                    .title-box h2 { margin: 0; font-size: 15px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; border-bottom: 2px solid #004b84; display: inline-block; padding-bottom: 2px; }
                    .meta-table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-bottom: 12px; background: #f8fafc; border: 1px solid #cbd5e1; }
                    .meta-table td { padding: 4px 8px; }
                    table.data-table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-bottom: 12px; }
                    table.data-table th, table.data-table td { border: 1px solid #475569; padding: 6px 8px; }
                    table.data-table th { background-color: #e2e8f0 !important; font-weight: bold; text-align: center; font-size: 10px; }
                    .text-right { text-align: right; }
                    .font-mono { font-family: 'Courier New', Courier, monospace; }
                    .font-bold { font-weight: bold; }
                    .sig-section { margin-top: 36px; display: flex; justify-content: space-around; text-align: center; font-size: 10.5px; page-break-inside: avoid; }
                    .sig-col { width: 28%; }
                    .sig-space { height: 50px; }
                    @media print { .no-print { display: none !important; } }
                </style>
            </head>
            <body>
                <div class="no-print" style="text-align: right; margin-bottom: 8px;">
                    <button style="background: #16a34a; color: #fff; border: none; padding: 6px 16px; border-radius: 6px; font-weight: bold; cursor: pointer;" onclick="window.print()">PRINT</button>
                    <button style="background: #e11d48; color: #fff; border: none; padding: 6px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; margin-left: 4px;" onclick="window.close()">TUTUP</button>
                </div>

                <div class="company-hdr">PT DAKOTA LOGISTIK INDONESIA</div>
                <div style="font-size: 10px; color: #555;">Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi Kota</div>

                <div class="title-box">
                    <h2>BUKTI MEMORIAL / JURNAL PENERIMAAN</h2>
                </div>

                <table class="meta-table">
                    <tr>
                        <td style="width: 15%; font-weight: bold;">NO. JURNAL</td>
                        <td style="width: 35%; font-family: monospace; font-weight: bold; color: #0284c7;">: ${jData.nojurnal || '-'}</td>
                        <td style="width: 15%; font-weight: bold;">TANGGAL</td>
                        <td style="width: 35%; font-family: monospace;">: ${jData.tanggal || '-'}</td>
                    </tr>
                    <tr>
                        <td style="font-weight: bold;">NO. RECEIPT</td>
                        <td style="font-family: monospace;">: ${jData.noreceipt || '-'}</td>
                        <td style="font-weight: bold;">CABANG / AGEN</td>
                        <td>: ${jData.cabang || 'DLI PUSAT'}</td>
                    </tr>
                    <tr>
                        <td style="font-weight: bold;">CUSTOMER</td>
                        <td colspan="3" style="font-weight: bold; text-transform: uppercase;">: ${jData.customer || '-'} [${jData.custid || '-'}]</td>
                    </tr>
                    <tr>
                        <td style="font-weight: bold;">KETERANGAN</td>
                        <td colspan="3">: ${jData.keterangan || 'Penerimaan Pembayaran Piutang Dagang'}</td>
                    </tr>
                </table>

                <table class="data-table">
                    <thead>
                        <tr>
                            <th style="width: 150px;">KODE AKUN</th>
                            <th>KETERANGAN AKUN (MASTER COA)</th>
                            <th style="width: 150px;">DEBET (RP)</th>
                            <th style="width: 150px;">KREDIT (RP)</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${accountsToPrint.map(a => `
                            <tr>
                                <td class="font-mono font-bold">${a.kode}</td>
                                <td style="text-transform: uppercase;">${a.nama}</td>
                                <td class="text-right font-mono font-bold">${a.debet > 0 ? Number(a.debet).toLocaleString('en-US') : '0'}</td>
                                <td class="text-right font-mono font-bold">${a.kredit > 0 ? Number(a.kredit).toLocaleString('en-US') : '0'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                    <tfoot>
                        <tr style="background: #f1f5f9; font-weight: bold;">
                            <td colspan="2" class="text-right" style="letter-spacing: 0.5px;">TOTAL BALANCE :</td>
                            <td class="text-right font-mono font-bold">Rp ${Number(totalDebet).toLocaleString('en-US')}</td>
                            <td class="text-right font-mono font-bold">Rp ${Number(totalKredit).toLocaleString('en-US')}</td>
                        </tr>
                    </tfoot>
                </table>

                <div class="sig-section">
                    <div class="sig-col">
                        <div class="font-bold">Diterima</div>
                        <div class="sig-space"></div>
                        <div><b><u>( Keuangan )</u></b></div>
                    </div>
                    <div class="sig-col">
                        <div class="font-bold">Disetujui</div>
                        <div class="sig-space"></div>
                        <div><b><u>( Direksi )</u></b></div>
                    </div>
                    <div class="sig-col">
                        <div class="font-bold">Diketahui</div>
                        <div class="sig-space"></div>
                        <div><b><u>( Akunting )</u></b></div>
                    </div>
                </div>

                <script>
                    window.onload = function() {
                        setTimeout(function() { window.print(); }, 300);
                    };
                </script>
            </body>
            </html>
        `;

        printWindow.document.open();
        printWindow.document.write(htmlContent);
        printWindow.document.close();
    };

    // State rincian akun jurnal dinamis dari database/master
    const [jurnalDetailRows, setJurnalDetailRows] = useState([]);
    const [loadingJurnalDetail, setLoadingJurnalDetail] = useState(false);

    // Ambil akun piutang default dari master
    const getNamaAkun = (caId, fallbackNama = '') => {
        if (!caId) return fallbackNama;
        const found = accounts.find(a => String(a.ca_id).trim() === String(caId).trim());
        return found ? found.ca_nama : fallbackNama;
    };

    const handleOpenCetakJurnal = async () => {
        if (!editForm.nojurnal) {
            Swal.fire('Info', 'Nomor jurnal belum tersedia atau transaksi belum diposting!', 'info');
            return;
        }

        setIsJurnalPrintModalOpen(true);
        setLoadingJurnalDetail(true);

        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';

            // Ambil rincian debet/kredit asli dari tabel gl_t_jurnald
            const res = await api.get(`/gl/jurnal/detail/${encodeURIComponent(editForm.nojurnal)}?pt_id=${ptId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const details = res.data?.details || res.data?.data?.details || [];
            if (details.length > 0) {
                setJurnalDetailRows(details.map(d => ({
                    kode: d.tjurd_acccode || d.ca_id || '-',
                    nama: d.sakun_nama || d.ca_name || getNamaAkun(d.tjurd_acccode, 'AKUN PERKIRAAN'),
                    debet: parseFloat(d.tjurd_debet || d.debet || 0),
                    kredit: parseFloat(d.tjurd_kredit || d.kredit || 0)
                })));
            } else {
                buildFallbackJurnalRows();
            }
        } catch (err) {
            console.warn("Menggunakan fallback kalkulasi lokal:", err);
            buildFallbackJurnalRows();
        } finally {
            setLoadingJurnalDetail(false);
        }
    };

    // Fallback kalkulasi jika detail jurnal di gl_t_jurnald belum ditemukan (404)
    const buildFallbackJurnalRows = () => {
        const rows = [];

        // 1. Akun Kas / Bank Penerimaan (Debet)
        const totalBayar = (editForm.pembayaran_customer || []).reduce(
            (acc, curr) => acc + (parseFloat(curr.trectd_nilai || curr.nilai || 0) || 0),
            0
        );

        if (totalBayar > 0) {
            // Ambil akun bank pertama yang ada di master atau fallback akun kas/bank
            const bankPayment = (editForm.pembayaran_customer || [])[0];
            const bankName = bankPayment?.trectd_nmbank || '';

            // Cari akun bank yang cocok dari master COA
            const matchedBankAcc = accounts.find(a =>
                (bankName && a.ca_nama.toUpperCase().includes(bankName.toUpperCase())) ||
                a.ca_id.startsWith('B006') ||
                a.ca_id.startsWith('A101')
            );

            const kodeBank = matchedBankAcc ? matchedBankAcc.ca_id : 'A101010000';
            const namaBank = matchedBankAcc ? matchedBankAcc.ca_nama : (bankName ? `BANK ${bankName.toUpperCase()}` : 'KAS / BANK OPERASIONAL');

            rows.push({
                kode: kodeBank,
                nama: namaBank,
                debet: totalBayar,
                kredit: 0
            });
        }

        // 2. Akun Kurang / Lebih Bayar (Lookup langsung ke Master Data COA)
        (editForm.kurang_lebih || []).forEach(hub => {
            const jml = parseFloat(hub.thrd_jumlah || hub.jumlah || 0);
            const isLebih = (hub.thrd_kodelk || hub.kodelk) === 'L';
            const caId = hub.thrd_caid || hub.caid || 'A104010600';

            // 🌟 Lookup nama akun asli dari master accounts (misal: UANG MUKA PPH 23 INTRANSIT)
            const namaAkunResmi = getNamaAkun(caId, hub.ca_name || (isLebih ? 'PENDAPATAN LEBIH BAYAR' : 'BIAYA KURANG BAYAR'));

            rows.push({
                kode: caId,
                nama: namaAkunResmi,
                debet: isLebih ? 0 : jml,
                kredit: isLebih ? jml : 0
            });
        });

        // 3. Akun Piutang Usaha Dagang Customer (Kredit)
        const totalFaktur = (editForm.pelunasan_faktur || []).reduce(
            (acc, curr) => acc + (parseFloat(curr.trectdd_jumlah || curr.jumlah || 0) || 0),
            0
        );

        if (totalFaktur > 0) {
            // Cari akun piutang usaha dari master (biasanya diawali A103)
            const piutangAccObj = accounts.find(a =>
                a.ca_id.startsWith('A103') ||
                a.ca_nama.toUpperCase().includes('PIUTANG USAHA') ||
                a.ca_nama.toUpperCase().includes('PIUTANG DAGANG')
            );

            const kodePiutang = piutangAccObj ? piutangAccObj.ca_id : 'A103010000';
            const namaPiutang = piutangAccObj ? piutangAccObj.ca_nama : 'PIUTANG USAHA DAGANG';

            rows.push({
                kode: kodePiutang,
                nama: namaPiutang,
                debet: 0,
                kredit: totalFaktur
            });
        }

        setJurnalDetailRows(rows);
    };

    return (
        <div className="space-y-4 font-sans">
            {/* Filter Panel */}
            {showFilter && (
                <div className={`p-6 rounded-3xl border shadow-sm transition-all mb-5 ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-x-4 gap-y-4 text-xs font-semibold">
                        <div className="md:col-span-3">
                            <label className="mb-1.5 flex items-center gap-1.5 uppercase font-bold text-[10px] tracking-wider text-slate-500">
                                <Calendar size={13} className="text-blue-500" /> DARI TANGGAL
                            </label>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="w-full h-10 px-3.5 border rounded-xl font-bold font-mono outline-none bg-slate-50 border-slate-200 text-slate-800"
                            />
                        </div>
                        <div className="md:col-span-3">
                            <label className="mb-1.5 flex items-center gap-1.5 uppercase font-bold text-[10px] tracking-wider text-slate-500">
                                <Calendar size={13} className="text-blue-500" /> SAMPAI TANGGAL
                            </label>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="w-full h-10 px-3.5 border rounded-xl font-bold font-mono outline-none bg-slate-50 border-slate-200 text-slate-800"
                            />
                        </div>
                        <div className="md:col-span-3">
                            <label className="mb-1.5 flex items-center gap-1.5 uppercase font-bold text-[10px] tracking-wider text-slate-500">
                                <Building size={13} className="text-blue-500" /> CABANG / AGEN
                            </label>
                            <select
                                value={filterCabang}
                                disabled={isCabangLocked}
                                onChange={(e) => {
                                    setFilterCabang(e.target.value);
                                    fetchCustomersByCabang(e.target.value);
                                    setCustSearchQuery('');
                                    setShowCustModalDropdown(false);
                                }}
                                className={`w-full h-10 px-3 border rounded-xl font-bold outline-none ${isCabangLocked ? 'bg-slate-200/70 border-slate-300 text-slate-700 cursor-not-allowed' : 'bg-slate-50 border-slate-200 text-slate-800 cursor-pointer'}`}
                            >
                                {!isCabangLocked ? (
                                    <>
                                        <option value="ALL">-- SEMUA CABANG --</option>
                                        {agens.map((a) => (
                                            <option key={a.agen_id} value={a.agen_nama}>{a.agen_nama}</option>
                                        ))}
                                    </>
                                ) : (
                                    <option value={activeAgenNama || activeAgenId}>{activeAgenNama || activeAgenId}</option>
                                )}
                            </select>
                        </div>
                        <div className="md:col-span-3">
                            <label className="mb-1.5 flex items-center gap-1.5 uppercase font-bold text-[10px] tracking-wider text-slate-500">
                                <FileCheck2 size={13} className="text-blue-500" /> STATUS POSTING
                            </label>
                            <select
                                value={filterPosting}
                                onChange={(e) => setFilterPosting(e.target.value)}
                                className="w-full h-10 px-3 border rounded-xl font-bold outline-none bg-slate-50 border-slate-200 text-slate-800 cursor-pointer"
                            >
                                <option value="ALL">-- SEMUA STATUS --</option>
                                <option value="Y">POSTED (SUDAH POSTING)</option>
                                <option value="N">DRAFT (BELUM POSTING)</option>
                            </select>
                        </div>

                        <div className="md:col-span-4">
                            <label className="mb-1.5 flex items-center gap-1.5 uppercase font-bold text-[10px] tracking-wider text-slate-500">
                                <Hash size={13} className="text-blue-500" /> NO. RECEIPT
                            </label>
                            <input
                                type="text"
                                placeholder="Contoh: 001/REC/..."
                                value={filterNoReceipt}
                                onChange={(e) => setFilterNoReceipt(e.target.value)}
                                className="w-full h-10 px-3.5 border rounded-xl font-bold font-mono outline-none uppercase bg-slate-50 border-slate-200 text-slate-800"
                            />
                        </div>
                        <div className="md:col-span-4">
                            <label className="mb-1.5 flex items-center gap-1.5 uppercase font-bold text-[10px] tracking-wider text-slate-500">
                                <FileText size={13} className="text-blue-500" /> NO. KWITANSI / INVOICE
                            </label>
                            <input
                                type="text"
                                placeholder="Contoh: 001/INV/..."
                                value={filterNoKwitansi}
                                onChange={(e) => setFilterNoKwitansi(e.target.value)}
                                className="w-full h-10 px-3.5 border rounded-xl font-bold font-mono outline-none uppercase bg-slate-50 border-slate-200 text-slate-800"
                            />
                        </div>
                        <div className="md:col-span-4">
                            <label className="mb-1.5 flex items-center gap-1.5 uppercase font-bold text-[10px] tracking-wider text-slate-500">
                                <User size={13} className="text-blue-500" /> CUSTOMER / PELANGGAN
                            </label>
                            <input
                                type="text"
                                list="customer-list-all"
                                placeholder="Pilih nama pelanggan..."
                                value={filterCustomer}
                                onChange={(e) => setFilterCustomer(e.target.value)}
                                className="w-full h-10 px-3.5 border rounded-xl font-bold outline-none uppercase bg-slate-50 border-slate-200 text-slate-800"
                            />
                            <datalist id="customer-list-all">
                                {customers.map((c) => (
                                    <option key={c.cust_id} value={c.cust_name} />
                                ))}
                            </datalist>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-slate-100">
                        <div className="flex items-center gap-2.5">
                            {/* 🌟 CETAK TIPE 1 MEMANGGIL MODAL LAPORAN RESMI */}
                            <button
                                type="button"
                                onClick={handleCetakTipe1}
                                className="h-10 px-5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black rounded-xl text-xs flex items-center gap-2 transition shadow-sm cursor-pointer uppercase tracking-wider"
                            >
                                <Printer size={15} /> CETAK TIPE 1
                            </button>
                            <button
                                type="button"
                                onClick={handleOpenCetakTipe2}
                                className="h-10 px-5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black rounded-xl text-xs flex items-center gap-2 transition shadow-sm cursor-pointer uppercase tracking-wider"
                            >
                                <Layers size={15} /> CETAK TIPE 2
                            </button>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={handleResetFilter}
                                className="h-10 px-4 border border-slate-200 rounded-xl font-bold text-xs flex items-center gap-1.5 transition text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                                <RotateCcw size={14} /> Reset Filter
                            </button>
                            <button
                                type="button"
                                onClick={() => fetchData(true)}
                                disabled={loading}
                                className="h-10 px-6 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black rounded-xl text-xs flex items-center gap-2 transition shadow-sm cursor-pointer disabled:opacity-50 uppercase tracking-wider"
                            >
                                <Search size={15} /> {loading ? 'MEMUAT...' : 'CARI DATA'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Table Template */}
            <DataTableTemplate
                title="PENERIMAAN PEMBAYARAN KREDIT"
                columns={columns}
                data={data}
                loading={loading}
                isDarkMode={isDarkMode}
                onAdd={handleOpenCreate}
                addButtonText="Tambah PENERIMAAN PEMBAYARAN KREDIT"
                onFilter={toggleFilterPanel}
                renderExtraActions={renderCustomActions}
            />

            {/* ========================================================================= */}
            {/* 🌟 MODAL TRANSAKSI PENERIMAAN PEMBAYARAN KREDIT SESUAI SISTEM LAWAS     */}
            {/* ========================================================================= */}
            {isTransactionModalOpen && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-[70] p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-6xl bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 max-h-[94vh]">
                        {/* Header Modal Bar */}
                        <div className="px-8 py-4 bg-[#004b84] text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white/10 rounded-xl">
                                    <Receipt size={20} className="text-emerald-300" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-black uppercase tracking-wider">
                                        Data Penerimaan Pembayaran Kredit
                                    </h2>
                                    <p className="text-[11px] text-sky-100 font-mono">
                                        No. Receipt: <b className="text-white">{editForm.noreceipt || '-'}</b> &nbsp;|&nbsp; Cabang: {editForm.cabang || 'DLI PUSAT'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsTransactionModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer font-bold"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Modal Body: Scrollable */}
                        <div className="p-6 overflow-y-auto space-y-5 text-xs font-semibold text-slate-700 flex-1">

                            {/* ============================================================== */}
                            {/* BAGIAN 1: INPUT INFORMASI DOKUMEN PENERIMAAN KREDIT            */}
                            {/* ============================================================== */}
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3.5">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                                    <span className="font-black text-slate-800 uppercase tracking-wide flex items-center gap-2 text-xs">
                                        <FileText size={15} className="text-[#004b84]" /> INPUT PENERIMAAN PEMBAYARAN KREDIT
                                    </span>
                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${editForm.posting_yn === 'Y' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                                        {editForm.posting_yn === 'Y' ? 'STATUS: POSTED' : 'STATUS: DRAFT'}
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                    {/* Baris 1: No Receipt, Cabang, Posting, No Jurnal */}
                                    <div className="md:col-span-3">
                                        <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">NO. RECEIPT :</label>
                                        <input
                                            type="text"
                                            value={editForm.noreceipt || ''}
                                            readOnly
                                            className="w-full h-9 px-3 bg-slate-200/70 border border-slate-300 rounded-xl font-mono font-bold text-slate-800 outline-none"
                                        />
                                    </div>
                                    <div className="md:col-span-3">
                                        <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">CABANG / AGEN :</label>
                                        <select
                                            value={editForm.cabang || (!isCabangLocked ? '' : activeAgenNama)}
                                            disabled={isCabangLocked}
                                            onChange={(e) => {
                                                const selectedCab = e.target.value;
                                                setEditForm({ ...editForm, cabang: selectedCab, custid: '', customer: '' });
                                                fetchCustomersByCabang(selectedCab);
                                                setCustSearchQuery('');
                                                setShowCustModalDropdown(false);
                                            }}
                                            className={`w-full h-9 px-3 border rounded-xl font-bold text-xs uppercase outline-none ${isCabangLocked ? 'bg-slate-200/70 border-slate-300 text-slate-700 cursor-not-allowed' : 'bg-white border-slate-300 focus:border-blue-500 cursor-pointer'}`}
                                        >
                                            {!isCabangLocked ? (
                                                agens.map((a) => (
                                                    <option key={a.agen_id} value={a.agen_nama}>{a.agen_nama}</option>
                                                ))
                                            ) : (
                                                <option value={activeAgenNama || activeAgenId}>{activeAgenNama || activeAgenId}</option>
                                            )}
                                        </select>
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">POSTING :</label>
                                        <div className="h-9 px-3 bg-white border border-slate-300 rounded-xl flex items-center justify-around font-bold text-xs">
                                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                                <input
                                                    type="radio"
                                                    name="vpostingyn"
                                                    value="Y"
                                                    checked={editForm.posting_yn === 'Y'}
                                                    onChange={() => setEditForm({ ...editForm, posting_yn: 'Y' })}
                                                    className="text-blue-600 cursor-pointer"
                                                />
                                                <span className={editForm.posting_yn === 'Y' ? 'text-blue-600 font-black' : 'text-slate-600'}>Ya</span>
                                            </label>
                                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                                <input
                                                    type="radio"
                                                    name="vpostingyn"
                                                    value="N"
                                                    checked={editForm.posting_yn === 'N' || !editForm.posting_yn}
                                                    onChange={() => setEditForm({ ...editForm, posting_yn: 'N' })}
                                                    className="text-amber-600 cursor-pointer"
                                                />
                                                <span className={editForm.posting_yn === 'N' || !editForm.posting_yn ? 'text-amber-600 font-black' : 'text-slate-600'}>Tidak</span>
                                            </label>
                                        </div>
                                    </div>
                                    <div className="md:col-span-4">
                                        <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">NO. JURNAL :</label>
                                        <div className="flex items-center gap-1.5">
                                            <input
                                                type="text"
                                                value={editForm.nojurnal || '-'}
                                                readOnly
                                                className={`w-full h-9 px-3 border rounded-xl font-mono font-bold outline-none ${editForm.nojurnal ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-slate-100 border-slate-300 text-slate-500'}`}
                                            />
                                            {editForm.nojurnal && (
                                                <button
                                                    type="button"
                                                    onClick={handleOpenCetakJurnal}
                                                    className="h-9 px-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1 shrink-0 cursor-pointer shadow-xs"
                                                    title="Cetak Bukti Jurnal Memorial"
                                                >
                                                    <Printer size={13} /> CETAK
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Baris 2: Customer, Cust ID, Tanggal, Keterangan */}
                                    {/* Baris 2: Customer (Searchable Autocomplete), Cust ID, Tanggal, Keterangan */}
                                    <div className="md:col-span-4 relative">
                                        <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">
                                            CUSTOMER : <span className="text-slate-400 font-normal">(Ketik untuk cari)</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                placeholder="Ketik nama customer (misal: LIMANDARA)..."
                                                value={custSearchQuery}
                                                onFocus={() => setShowCustModalDropdown(true)}
                                                onBlur={() => setTimeout(() => setShowCustModalDropdown(false), 180)}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setCustSearchQuery(val);
                                                    setShowCustModalDropdown(true);
                                                    if (!val.trim()) {
                                                        setEditForm(prev => ({ ...prev, custid: '', customer: '' }));
                                                    }
                                                }}
                                                className="w-full h-9 pl-3 pr-8 bg-white border border-slate-300 rounded-xl font-bold text-xs uppercase outline-none focus:border-blue-500"
                                            />
                                            {custSearchQuery && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setCustSearchQuery('');
                                                        setEditForm(prev => ({ ...prev, custid: '', customer: '' }));
                                                        setUnpaidInvoices([]);
                                                        setShowCustModalDropdown(true);
                                                    }}
                                                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-rose-600 cursor-pointer font-bold"
                                                    title="Hapus pilihan customer"
                                                >
                                                    <X size={13} />
                                                </button>
                                            )}
                                        </div>

                                        {showCustModalDropdown && (
                                            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-xl shadow-2xl max-h-60 overflow-y-auto z-50 divide-y divide-slate-100 text-xs">
                                                {(() => {
                                                    const q = custSearchQuery.trim().toLowerCase();
                                                    const filtered = customers.filter(c => {
                                                        const nama = String(c.cust_name || c.CustName || '').toLowerCase();
                                                        const id = String(c.cust_id || c.CustID || '').toLowerCase();
                                                        return !q || nama.includes(q) || id.includes(q);
                                                    });

                                                    if (filtered.length === 0) {
                                                        return (
                                                            <div className="p-3 text-center text-slate-400 italic">
                                                                Customer tidak ditemukan di cabang ini
                                                            </div>
                                                        );
                                                    }

                                                    return filtered.map((c, idx) => {
                                                        const cId = String(c.cust_id || c.CustID || '').trim();
                                                        const cName = String(c.cust_name || c.CustName || '').trim();
                                                        return (
                                                            <div
                                                                key={`${cId}-${idx}`}
                                                                onMouseDown={(e) => {
                                                                    e.preventDefault();
                                                                    setCustSearchQuery(cName);
                                                                    setShowCustModalDropdown(false);
                                                                    setEditForm(prev => ({
                                                                        ...prev,
                                                                        custid: cId,
                                                                        customer: cName
                                                                    }));
                                                                    if (cId) fetchUnpaidInvoices(cId);
                                                                }}
                                                                className={`px-3 py-2 hover:bg-sky-50 cursor-pointer flex items-center justify-between gap-2 transition ${String(editForm.custid).trim() === cId ? 'bg-sky-100 font-black text-sky-900' : 'text-slate-800 font-bold'}`}
                                                            >
                                                                <span className="truncate uppercase">{cName}</span>
                                                                <span className="font-mono text-[10px] text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200 shrink-0">
                                                                    {cId}
                                                                </span>
                                                            </div>
                                                        );
                                                    });
                                                })()}
                                            </div>
                                        )}
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">CUST ID :</label>
                                        <input
                                            type="text"
                                            value={editForm.custid || '-'}
                                            readOnly
                                            className="w-full h-9 px-3 bg-slate-100 border border-slate-300 rounded-xl font-mono font-bold text-slate-700 outline-none"
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">TANGGAL :</label>
                                        <input
                                            type="date"
                                            value={editForm.tanggal || ''}
                                            onChange={(e) => setEditForm({ ...editForm, tanggal: e.target.value })}
                                            className="w-full h-9 px-3 bg-white border border-slate-300 rounded-xl font-mono font-bold text-slate-800 outline-none focus:border-blue-500"
                                        />
                                    </div>
                                    <div className="md:col-span-4">
                                        <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">KETERANGAN :</label>
                                        <input
                                            type="text"
                                            value={editForm.keterangan || ''}
                                            onChange={(e) => setEditForm({ ...editForm, keterangan: e.target.value })}
                                            placeholder="Catatan pelunasan..."
                                            className="w-full h-9 px-3 bg-white border border-slate-300 rounded-xl font-medium text-slate-800 outline-none focus:border-blue-500"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* ============================================================== */}
                            {/* BAGIAN 2: TABEL 1. PEMBAYARAN DARI CUSTOMER (SESUAI GAMBAR 2)  */}
                            {/* ============================================================== */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-black text-slate-800 uppercase text-xs flex items-center gap-1.5">
                                        <CreditCard size={15} className="text-blue-700" /> 1. PEMBAYARAN DARI CUSTOMER
                                    </span>
                                    <span className="font-mono font-bold text-emerald-700 text-xs">
                                        Total Bayar: Rp {totalPembayaranCustomer.toLocaleString('en-US')}
                                    </span>
                                </div>
                                <div className="rounded-xl border border-slate-300 overflow-hidden shadow-2xs">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead className="bg-[#004b84] text-white font-bold uppercase text-[10px]">
                                            <tr>
                                                <th className="p-2 w-10 text-center">NO</th>
                                                <th className="p-2 w-28">TYPE</th>
                                                <th className="p-2">NO. BG</th>
                                                <th className="p-2">BANK</th>
                                                <th className="p-2 text-center w-28">JATUH TEMPO</th>
                                                <th className="p-2 text-right w-36">NILAI (RP)</th>
                                                <th className="p-2 text-center w-16">HAPUS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 font-medium">
                                            {editForm.pembayaran_customer.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="p-4 text-center text-slate-400 italic bg-slate-50/50">
                                                        Belum ada rincian pembayaran dari customer.
                                                    </td>
                                                </tr>
                                            ) : (
                                                editForm.pembayaran_customer.map((p, idx) => (
                                                    <tr key={idx} className="hover:bg-slate-50">
                                                        <td className="p-2 text-center font-mono">{idx + 1}</td>
                                                        <td className="p-2 font-bold uppercase">
                                                            {p.trectd_type === '0' || p.trectd_type === 0 ? 'Cash' : p.trectd_type === '1' || p.trectd_type === 1 ? 'Giro / Cek' : 'Transfer'}
                                                        </td>
                                                        <td className="p-2 font-mono">{p.trectd_nobg || '-'}</td>
                                                        <td className="p-2 uppercase">{p.trectd_nmbank || '-'}</td>
                                                        <td className="p-2 text-center font-mono">
                                                            {p.trectd_tanggaljt ? p.trectd_tanggaljt.split('T')[0] : '-'}
                                                        </td>
                                                        <td className="p-2 text-right font-mono font-bold text-emerald-700">
                                                            {Number(p.trectd_nilai || p.nilai || 0).toLocaleString('en-US')}
                                                        </td>
                                                        <td className="p-2 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditForm(prev => ({
                                                                    ...prev,
                                                                    pembayaran_customer: prev.pembayaran_customer.filter((_, i) => i !== idx)
                                                                }))}
                                                                className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer transition"
                                                                title="Hapus baris pembayaran ini"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* ============================================================== */}
                            {/* BAGIAN 3: TABEL 2. PELUNASAN FAKTUR                            */}
                            {/* ============================================================== */}
                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-black text-slate-800 uppercase text-xs flex items-center gap-1.5">
                                        <Receipt size={15} className="text-blue-700" /> 2. PELUNASAN FAKTUR ({editForm.pelunasan_faktur.length} FAKTUR)
                                    </span>
                                    <div className="flex items-center gap-3">
                                        <span className="font-mono font-bold text-blue-700 text-xs">
                                            Total Tagihan: Rp {totalPelunasanFaktur.toLocaleString('en-US')}
                                        </span>
                                        {editForm.pelunasan_faktur.length > 0 && editForm.posting_yn !== 'Y' && (
                                            <button
                                                type="button"
                                                onClick={() => setEditForm(prev => ({ ...prev, pelunasan_faktur: [] }))}
                                                className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold rounded-lg text-[10px] uppercase flex items-center gap-1 cursor-pointer transition"
                                                title="Kosongkan semua faktur terpilih"
                                            >
                                                <Trash2 size={12} /> Hapus Semua
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="rounded-xl border border-slate-300 overflow-hidden shadow-2xs">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead className="bg-[#004b84] text-white font-bold uppercase text-[10px]">
                                            <tr>
                                                <th className="p-2 w-10 text-center">NO</th>
                                                <th className="p-2">NO. FAKTUR</th>
                                                <th className="p-2 text-center w-28">TANGGAL</th>
                                                <th className="p-2 text-right w-28">DPP</th>
                                                <th className="p-2 text-right w-24">PPN</th>
                                                <th className="p-2 text-right w-36">JML. TAGIHAN</th>
                                                <th className="p-2 text-right w-40">TAGIHAN TERBAYAR</th>
                                                <th className="p-2 text-center w-16">HAPUS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 font-medium">
                                            {editForm.pelunasan_faktur.length === 0 ? (
                                                <tr>
                                                    <td colSpan={8} className="p-4 text-center text-slate-400 italic bg-slate-50/50">
                                                        Belum ada faktur yang dipilih untuk dilunasi.
                                                    </td>
                                                </tr>
                                            ) : (
                                                editForm.pelunasan_faktur.map((inv, idx) => (
                                                    <tr key={idx} className="hover:bg-slate-50">
                                                        <td className="p-2 text-center font-mono">{idx + 1}</td>
                                                        <td className="p-2 font-mono font-bold text-blue-700">
                                                            {inv.trectdd_nofpum || inv.no_fpum}
                                                        </td>
                                                        <td className="p-2 text-center font-mono">
                                                            {String(inv.trectdd_tgljt || inv.tanggal || '-').split('T')[0]}
                                                        </td>
                                                        <td className="p-2 text-right font-mono">
                                                            {Number(inv.artih_dpp || inv.dpp || 0).toLocaleString('en-US')}
                                                        </td>
                                                        <td className="p-2 text-right font-mono">
                                                            {Number(inv.artih_ppn || inv.ppn || 0).toLocaleString('en-US')}
                                                        </td>
                                                        <td className="p-2 text-right font-mono font-semibold">
                                                            {Number(inv.harga_jual || inv.artih_dpp || inv.artih_total || 0).toLocaleString('en-US')}
                                                        </td>
                                                        <td className="p-2 text-right font-mono">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                disabled={editForm.posting_yn === 'Y'}
                                                                value={inv.trectdd_jumlah ?? 0}
                                                                onChange={(e) => {
                                                                    const val = parseFloat(e.target.value) || 0;
                                                                    setEditForm(prev => ({
                                                                        ...prev,
                                                                        pelunasan_faktur: prev.pelunasan_faktur.map((row, i) =>
                                                                            i === idx ? { ...row, trectdd_jumlah: val } : row
                                                                        )
                                                                    }));
                                                                }}
                                                                onBlur={(e) => {
                                                                    const roundedVal = bulatkanRupiah(e.target.value);
                                                                    setEditForm(prev => ({
                                                                        ...prev,
                                                                        pelunasan_faktur: prev.pelunasan_faktur.map((row, i) =>
                                                                            i === idx ? { ...row, trectdd_jumlah: roundedVal } : row
                                                                        )
                                                                    }));
                                                                }}
                                                                className="w-32 h-7 px-2 bg-emerald-50/70 border border-emerald-300 rounded-lg text-right font-mono font-bold text-emerald-800 outline-none focus:border-emerald-600"
                                                            />
                                                        </td>
                                                        <td className="p-2 text-center">
                                                            <button
                                                                type="button"
                                                                disabled={editForm.posting_yn === 'Y'}
                                                                onClick={() => setEditForm(prev => ({
                                                                    ...prev,
                                                                    pelunasan_faktur: prev.pelunasan_faktur.filter((_, i) => i !== idx)
                                                                }))}
                                                                className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer transition disabled:opacity-40"
                                                                title="Hapus faktur ini"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* ============================================================== */}
                            {/* BAGIAN 4: TABEL 3. KURANG / LEBIH BAYAR (SESUAI GAMBAR 2)       */}
                            {/* ============================================================== */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-black text-slate-800 uppercase text-xs flex items-center gap-1.5">
                                        <ArrowRightLeft size={15} className="text-amber-600" /> 3. KURANG / LEBIH BAYAR
                                    </span>
                                    <span className="font-mono font-bold text-amber-700 text-xs">
                                        Lebih: Rp {totalLebihBayar.toLocaleString('en-US')} &nbsp;|&nbsp; Kurang: Rp {totalKurangBayar.toLocaleString('en-US')}
                                    </span>
                                </div>
                                <div className="rounded-xl border border-slate-300 overflow-hidden shadow-2xs">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead className="bg-[#004b84] text-white font-bold uppercase text-[10px]">
                                            <tr>
                                                <th className="p-2 w-10 text-center">NO</th>
                                                <th className="p-2 w-32">JENIS</th>
                                                <th className="p-2 w-36">KODE AKUN</th>
                                                <th className="p-2">NAMA AKUN</th>
                                                <th className="p-2">KETERANGAN</th>
                                                <th className="p-2 text-right w-36">JUMLAH (RP)</th>
                                                <th className="p-2 text-center w-16">HAPUS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 font-medium">
                                            {editForm.kurang_lebih.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="p-4 text-center text-slate-400 italic bg-slate-50/50">
                                                        Belum ada penyesuaian kurang / lebih bayar.
                                                    </td>
                                                </tr>
                                            ) : (
                                                editForm.kurang_lebih.map((hub, idx) => (
                                                    <tr key={idx} className="hover:bg-slate-50">
                                                        <td className="p-2 text-center font-mono">{idx + 1}</td>
                                                        <td className="p-2 font-bold uppercase">
                                                            {(hub.thrd_kodelk || hub.kodelk) === 'L' ? (
                                                                <span className="text-sky-700">LEBIH BAYAR</span>
                                                            ) : (
                                                                <span className="text-amber-600">KURANG BAYAR</span>
                                                            )}
                                                        </td>
                                                        <td className="p-2 font-mono font-bold">{hub.thrd_caid || hub.caid}</td>
                                                        <td className="p-2">{hub.ca_name || '-'}</td>
                                                        <td className="p-2">{hub.thrd_keterangan || hub.keterangan || '-'}</td>
                                                        <td className="p-2 text-right font-mono font-bold">
                                                            {Number(hub.thrd_jumlah || hub.jumlah || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                                        </td>
                                                        <td className="p-2 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditForm(prev => ({
                                                                    ...prev,
                                                                    kurang_lebih: prev.kurang_lebih.filter((_, i) => i !== idx)
                                                                }))}
                                                                className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer transition"
                                                                title="Hapus baris ini"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* ============================================================== */}
                            {/* BAGIAN 5: KALKULASI PEMBAYARAN SUMMARY CARD                     */}
                            {/* ============================================================== */}
                            <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4.5 space-y-2">
                                <span className="font-black text-slate-800 uppercase tracking-wide flex items-center gap-2 text-xs">
                                    <Calculator size={15} className="text-[#004b84]" /> KALKULASI PEMBAYARAN
                                </span>

                                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-1">
                                    <div className="bg-white p-3 rounded-xl border border-slate-200">
                                        <span className="text-[10px] text-slate-400 uppercase font-bold block">LEBIH BAYAR</span>
                                        <span className="font-mono font-black text-sky-700 text-sm">
                                            {totalLebihBayar.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                        </span>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-200">
                                        <span className="text-[10px] text-slate-400 uppercase font-bold block">KURANG BAYAR</span>
                                        <span className="font-mono font-black text-amber-600 text-sm">
                                            {totalKurangBayar.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                        </span>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-200">
                                        <span className="text-[10px] text-slate-400 uppercase font-bold block">TOTAL TAGIHAN TERBAYAR</span>
                                        <span className="font-mono font-black text-slate-800 text-sm">
                                            {totalPelunasanFaktur.toLocaleString('en-US')}
                                        </span>
                                    </div>
                                    <div className="bg-white p-3 rounded-xl border border-slate-200">
                                        <span className="text-[10px] text-slate-400 uppercase font-bold block">TOTAL PEMBAYARAN</span>
                                        <span className="font-mono font-black text-emerald-700 text-sm">
                                            {totalPembayaranCustomer.toLocaleString('en-US')}
                                        </span>
                                    </div>
                                    <div className={`p-3 rounded-xl border ${Math.abs(selisihPembayaran) <= 0.01 ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-rose-50 border-rose-300 text-rose-900'}`}>
                                        <span className="text-[10px] uppercase font-black block">SELISIH :</span>
                                        <span className="font-mono font-black text-base">
                                            {selisihPembayaran.toLocaleString('en-US')}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* ============================================================== */}
                            {/* BAGIAN 6: FORM TAMBAH RINCIAN PEMBAYARAN (INPUT ENTRY BARU)    */}
                            {/* ============================================================== */}
                            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                                    <span className="font-black text-slate-800 uppercase tracking-wide flex items-center gap-2 text-xs">
                                        <PlusCircle size={15} className="text-[#004b84]" /> TAMBAH RINCIAN PEMBAYARAN
                                    </span>

                                    <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                                        <button
                                            type="button"
                                            onClick={() => setActiveTabRincian('terima')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${activeTabRincian === 'terima' ? 'bg-white text-blue-600 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'}`}
                                        >
                                            <CreditCard size={13} /> 1. Pembayaran Customer
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTabRincian('pelunasan')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${activeTabRincian === 'pelunasan' ? 'bg-white text-blue-600 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'}`}
                                        >
                                            <Receipt size={13} /> 2. Pelunasan Faktur
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTabRincian('hub')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${activeTabRincian === 'hub' ? 'bg-white text-blue-600 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'}`}
                                        >
                                            <ArrowRightLeft size={13} /> 3. Kurang / Lebih Bayar
                                        </button>
                                    </div>
                                </div>

                                {/* Form 1. Entry Pembayaran Customer */}
                                {activeTabRincian === 'terima' && (
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                                        <div className="md:col-span-2">
                                            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">TIPE :</label>
                                            <select
                                                value={inputBayarTipe}
                                                onChange={(e) => setInputBayarTipe(e.target.value)}
                                                className="w-full h-9 px-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-xs outline-none"
                                            >
                                                <option value="0">Cash / Tunai</option>
                                                <option value="1">Giro / Cek</option>
                                                <option value="2">Transfer Bank</option>
                                            </select>
                                        </div>
                                        <div className="md:col-span-3">
                                            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">NO. BG / CEK / REFF :</label>
                                            <input
                                                type="text"
                                                disabled={inputBayarTipe === '0'}
                                                placeholder={inputBayarTipe === '0' ? '(Tidak Perlu BG)' : 'Ketik No BG...'}
                                                value={inputBayarBG}
                                                onChange={(e) => setInputBayarBG(e.target.value)}
                                                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono outline-none disabled:bg-slate-100 uppercase"
                                            />
                                        </div>
                                        <div className="md:col-span-3">
                                            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">NAMA BANK :</label>
                                            <select
                                                disabled={inputBayarTipe === '0'}
                                                value={inputBayarBank}
                                                onChange={(e) => setInputBayarBank(e.target.value)}
                                                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-xl font-bold text-xs outline-none disabled:bg-slate-100 uppercase cursor-pointer"
                                            >
                                                {inputBayarTipe === '0' ? (
                                                    <option value="">(TUNAI / KAS)</option>
                                                ) : bankOptions.length > 0 ? (
                                                    bankOptions.map((b, idx) => (
                                                        <option key={`${b.bank_id}-${idx}`} value={b.bank_name}>
                                                            {b.bank_name}
                                                        </option>
                                                    ))
                                                ) : (
                                                    <option value="BCA">BCA</option>
                                                )}
                                            </select>
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">JATUH TEMPO :</label>
                                            <input
                                                type="date"
                                                value={inputBayarJT}
                                                onChange={(e) => setInputBayarJT(e.target.value)}
                                                className="w-full h-9 px-2 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold outline-none"
                                            />
                                        </div>
                                        <div className="md:col-span-2 flex gap-2">
                                            <div className="flex-1">
                                                <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">NILAI (RP) :</label>
                                                <input
                                                    type="number"
                                                    placeholder="0"
                                                    value={inputBayarNilai}
                                                    onChange={(e) => setInputBayarNilai(e.target.value)}
                                                    className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-xl font-mono font-bold text-emerald-700 outline-none text-right"
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (!inputBayarNilai || parseFloat(inputBayarNilai) <= 0) {
                                                        Swal.fire('Peringatan', 'Isi nominal pembayaran customer!', 'warning');
                                                        return;
                                                    }
                                                    setEditForm(prev => ({
                                                        ...prev,
                                                        pembayaran_customer: [
                                                            ...prev.pembayaran_customer,
                                                            {
                                                                trectd_type: inputBayarTipe,
                                                                trectd_nobg: inputBayarBG,
                                                                trectd_nmbank: inputBayarBank || 'BANK',
                                                                trectd_tanggaljt: inputBayarJT,
                                                                trectd_nilai: parseFloat(inputBayarNilai)
                                                            }
                                                        ]
                                                    }));
                                                    setInputBayarNilai('');
                                                }}
                                                className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl text-xs uppercase cursor-pointer"
                                            >
                                                TAMBAH
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Form 2. Entry Pelunasan Faktur */}
                                {activeTabRincian === 'pelunasan' && (
                                    <div className="space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                                            <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                                                <span>Tipe:</span>
                                                {['ALL', 'INVOICE', 'ORDER JEMPUT', 'PACKING', 'ASURANSI'].map((t) => (
                                                    <label key={t} className="inline-flex items-center gap-1 cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            name="filterDocType"
                                                            checked={filterDocType === t}
                                                            onChange={() => setFilterDocType(t)}
                                                        />
                                                        <span className="text-[11px] uppercase">{t}</span>
                                                    </label>
                                                ))}
                                            </div>

                                            <div className="relative w-64">
                                                <input
                                                    type="text"
                                                    placeholder="Cari No. Dokumen / Kwitansi..."
                                                    value={searchInvoiceQuery}
                                                    onChange={(e) => {
                                                        setSearchInvoiceQuery(e.target.value);
                                                        fetchUnpaidInvoices(editForm.custid, e.target.value);
                                                    }}
                                                    className="w-full h-8 pl-8 pr-3 bg-white border border-slate-300 rounded-lg text-xs font-mono outline-none"
                                                />
                                                <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
                                            </div>
                                        </div>

                                        <div className="rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                                            <table className="w-full text-left text-xs border-collapse">
                                                <thead className="bg-[#004b84] text-white font-bold uppercase text-[10px]">
                                                    <tr>
                                                        <th className="p-2 w-10 text-center">NO</th>
                                                        <th className="p-2 w-24">TIPE</th>
                                                        <th className="p-2">NO. KWITANSI</th>
                                                        <th className="p-2">NO. INVOICE</th>
                                                        <th className="p-2">TANGGAL</th>
                                                        <th className="p-2 text-right">JUMLAH TAGIHAN</th>
                                                        <th className="p-2 text-center w-20">AKSI</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200 font-medium">
                                                    {loadingUnpaid ? (
                                                        <tr>
                                                            <td colSpan={7} className="p-6 text-center text-slate-400">
                                                                Memuat daftar tagihan belum lunas...
                                                            </td>
                                                        </tr>
                                                    ) : unpaidInvoices.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={7} className="p-6 text-center text-slate-400 italic">
                                                                Tidak ada faktur atau tagihan yang belum lunas untuk customer ini.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        unpaidInvoices.map((inv, idx) => (
                                                            <tr key={idx} className="hover:bg-sky-50/50">
                                                                <td className="p-2 text-center font-mono">{idx + 1}</td>
                                                                <td className="p-2 font-bold">{inv.tipe}</td>
                                                                <td className="p-2 font-mono font-bold text-sky-800">{inv.no_kwitansi}</td>
                                                                <td className="p-2 font-mono text-slate-600">{inv.no_invoice}</td>
                                                                <td className="p-2 font-mono">{inv.tanggal_str || inv.tanggalStr || '-'}</td>
                                                                <td className="p-2 text-right font-mono font-bold">
                                                                    Rp {Number(inv.jumlah_tagihan || inv.jumlahTagihan || 0).toLocaleString('en-US')}
                                                                </td>
                                                                <td className="p-2 text-center">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handlePilihInvoice(inv)}
                                                                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-lg text-xs uppercase cursor-pointer shadow-xs"
                                                                    >
                                                                        PILIH
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {/* Form 3. Entry Kurang / Lebih Bayar (Searchable Akun) */}
                                {activeTabRincian === 'hub' && (
                                    <form onSubmit={handleAddKurangLebih} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                                        <div className="md:col-span-2">
                                            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">JENIS :</label>
                                            <select
                                                value={inputHubJenis}
                                                onChange={(e) => setInputHubJenis(e.target.value)}
                                                className="w-full h-9 px-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-xs outline-none cursor-pointer"
                                            >
                                                <option value="K">KURANG BAYAR</option>
                                                <option value="L">LEBIH BAYAR</option>
                                            </select>
                                        </div>

                                        {/* Searchable Akun Datalist */}
                                        <div className="md:col-span-4 relative">
                                            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">
                                                NAMA AKUN / KODE BIAYA :
                                            </label>
                                            <div className="relative">
                                                <input
                                                    type="text"
                                                    list="accounts-datalist"
                                                    placeholder="Ketik kode (B10...) atau nama akun..."
                                                    value={inputHubCAID}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        if (val.includes(' - ')) {
                                                            const code = val.split(' - ')[0].trim();
                                                            setInputHubCAID(code);
                                                        } else {
                                                            setInputHubCAID(val);
                                                        }
                                                    }}
                                                    className="w-full h-9 px-3 pr-8 bg-white border border-slate-300 rounded-xl font-bold font-mono text-xs outline-none focus:border-blue-500 uppercase transition"
                                                />
                                                {inputHubCAID && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setInputHubCAID('')}
                                                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                                                        title="Hapus Pilihan"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                )}
                                            </div>
                                            <datalist id="accounts-datalist">
                                                {accounts.map((a, idx) => (
                                                    <option key={`${a.ca_id}-${idx}`} value={`${a.ca_id} - ${a.ca_nama}`}>
                                                        {a.ca_id} - {a.ca_nama}
                                                    </option>
                                                ))}
                                            </datalist>
                                        </div>

                                        <div className="md:col-span-3">
                                            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">KETERANGAN :</label>
                                            <input
                                                type="text"
                                                placeholder="Contoh: Potongan Bank / Admin..."
                                                value={inputHubKet}
                                                onChange={(e) => setInputHubKet(e.target.value)}
                                                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-xl text-xs outline-none"
                                            />
                                        </div>
                                        <div className="md:col-span-2">
                                            <label className="block text-[10px] text-slate-500 font-bold uppercase mb-1">JUMLAH (RP) :</label>
                                            <input
                                                type="number"
                                                step="any"
                                                placeholder="0"
                                                value={inputHubJumlah}
                                                onChange={(e) => setInputHubJumlah(e.target.value)}
                                                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-xl font-mono font-bold text-slate-800 outline-none text-right"
                                            />
                                        </div>
                                        <div className="md:col-span-1">
                                            <button
                                                type="submit"
                                                className="w-full h-9 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl text-xs uppercase cursor-pointer"
                                            >
                                                SIMPAN
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>

                        </div>

                        {/* Modal Footer Actions */}
                        <div className="px-8 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                            <div className="flex items-center gap-2">
                                {editForm.posting_yn !== 'Y' && (
                                    <button
                                        type="button"
                                        onClick={handleSaveTransaction}
                                        className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-black rounded-xl text-xs uppercase flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                                    >
                                        <Check size={15} /> SIMPAN
                                    </button>
                                )}

                                {editForm.posting_yn !== 'Y' ? (
                                    <button
                                        type="button"
                                        onClick={handlePosting}
                                        className="px-5 py-2.5 bg-[#004b84] hover:bg-sky-900 active:scale-95 text-white font-black rounded-xl text-xs uppercase flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                                    >
                                        <ShieldCheck size={15} /> POSTING
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleUnposting}
                                        className="px-5 py-2.5 bg-slate-800 hover:bg-black active:scale-95 text-white font-black rounded-xl text-xs uppercase flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                                    >
                                        <RotateCcw size={15} /> UNPOSTING
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleOpenDetailPrint(editForm.noreceipt)}
                                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                                >
                                    <Printer size={15} /> CETAK
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={() => setIsTransactionModalOpen(false)}
                                className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-black rounded-xl text-xs uppercase transition shadow-sm cursor-pointer"
                            >
                                KELUAR
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ========================================================================= */}
            {/* 🌟 MODAL DOKUMEN CETAK TIPE 1: LAPORAN PENERIMAAN (FORMAT ASLI LAWAS)      */}
            {/* ========================================================================= */}
            {isReportTipe1Open && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-[90] p-4 animate-in fade-in duration-150">
                    <div className="w-full max-w-5xl bg-white text-black rounded-3xl shadow-2xl flex flex-col max-h-[94vh] overflow-hidden border border-slate-300">
                        {/* Header Modal Bar */}
                        <div className="px-6 py-4 bg-[#004b84] text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-2">
                                <Printer size={18} className="text-emerald-300" />
                                <h3 className="text-sm font-black uppercase tracking-wider">
                                    Pratinjau Cetak: Laporan Penerimaan Pembayaran Kredit (Tipe 1)
                                </h3>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleExecutePrintTipe1}
                                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                                >
                                    <Printer size={14} /> Cetak ke Printer / PDF
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsReportTipe1Open(false)}
                                    className="p-1.5 hover:bg-white/20 rounded-full cursor-pointer text-white transition"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Dokumen Kertas Laporan */}
                        <div className="p-8 overflow-y-auto space-y-3 text-xs font-sans text-black flex-1 bg-white">
                            {/* Kop Surat Kiri & Logo Kanan */}
                            <div className="relative flex justify-between items-start pb-1 min-h-[60px]">
                                <div className="flex flex-col items-start">
                                    <img
                                        src={logoDLI}
                                        alt="DAKOTA LOGISTIK INDONESIA"
                                        className="h-10 w-auto object-contain mb-1"
                                    />
                                    <div className="ml-[62px] -mt-1.5 space-y-0.5">
                                        <p className="text-[10px] text-slate-700 leading-tight">
                                            Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi Kota
                                        </p>
                                        <p className="text-[10px] text-slate-700 leading-tight">
                                            Telp: (021) 8602278 / (021) 86008589
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Judul Laporan di Tengah */}
                            <div className="text-center py-1">
                                <h2 className="text-sm font-black tracking-widest uppercase text-black">
                                    LAPORAN PENERIMAAN
                                </h2>
                                <p className="text-[11px] font-bold text-slate-800 mt-0.5">
                                    Periode : {startDate || '-'} - {endDate || '-'}
                                </p>
                            </div>

                            {/* Tabel Format Lawas */}
                            <div className="border border-slate-700 overflow-hidden mt-2">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-[#a6a6a6] text-black font-bold text-[11px]">
                                            <th className="p-2 border border-slate-600 text-center w-48">No Penerimaan</th>
                                            <th className="p-2 border border-slate-600 text-center w-28">Tanggal</th>
                                            <th className="p-2 border border-slate-600 text-center">Pelanggan</th>
                                            <th className="p-2 border border-slate-600 text-center w-36">Total</th>
                                            <th className="p-2 border border-slate-600 text-center w-48">Keterangan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-400 font-medium text-black">
                                        {data.map((item, idx) => (
                                            <tr key={item.trecth_no || idx} className="hover:bg-slate-50">
                                                <td className="p-1.5 font-mono border border-slate-400">{item.trecth_no}</td>
                                                <td className="p-1.5 font-mono text-center border border-slate-400">{item.trecth_tanggal_str || item.trecth_tanggal}</td>
                                                <td className="p-1.5 uppercase border border-slate-400">{item.trecth_custname || '-'}</td>
                                                <td className="p-1.5 text-right font-mono border border-slate-400">
                                                    {Number(item.jbayar || item.trecth_total || 0).toLocaleString('en-US')}
                                                </td>
                                                <td className="p-1.5 border border-slate-400">{item.trecth_keterangan || '-'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className="bg-[#cdcdcd] font-bold text-black border-t-2 border-slate-700">
                                            <td colSpan={3} className="p-2 text-right uppercase border border-slate-500">
                                                TOTAL KESELURUHAN
                                            </td>
                                            <td className="p-2 text-right font-mono border border-slate-500">
                                                {data.reduce((acc, curr) => acc + (parseFloat(curr.jbayar || curr.trecth_total) || 0), 0).toLocaleString('en-US')}
                                            </td>
                                            <td className="p-2 border border-slate-500"></td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>

                            {/* Kolom Tanda Tangan */}
                            <div className="pt-8 grid grid-cols-3 text-center text-xs text-black font-medium">
                                <div>
                                    <p className="font-bold mb-14">Dibuat Oleh</p>
                                    <p className="underline uppercase">( Kasir / Keuangan )</p>
                                </div>
                                <div>
                                    <p className="font-bold mb-14">Diperiksa Oleh</p>
                                    <p className="underline uppercase">( Supervisor Accounting )</p>
                                </div>
                                <div>
                                    <p className="font-bold mb-14">Mengetahui</p>
                                    <p className="underline uppercase">( Pimpinan Cabang )</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}



            {/* ========================================================================= */}
            {/* 🌟 MODAL PRATINJAU REKAPITULASI PENERIMAAN PEMBAYARAN (CETAK TIPE 2)      */}
            {/* ========================================================================= */}
            {isReportTipe2Open && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center z-[95] p-3 animate-in fade-in duration-150">
                    <div className="w-full max-w-[96vw] bg-white text-black rounded-3xl shadow-2xl flex flex-col max-h-[96vh] overflow-hidden border border-slate-300">
                        {/* Header Modal */}
                        <div className="px-6 py-4 bg-[#004b84] text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-2">
                                <Layers size={18} className="text-amber-300" />
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-wider">
                                        Pratinjau Cetak: Rekapitulasi Penerimaan Pembayaran Kredit (Tipe 2)
                                    </h3>
                                    <p className="text-[11px] text-sky-100 font-mono">
                                        Format Detail Pelunasan Faktur & Sub-BTT
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleExecutePrintTipe2}
                                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                                >
                                    <Printer size={14} /> Cetak ke Printer / PDF
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsReportTipe2Open(false)}
                                    className="p-1.5 hover:bg-white/20 rounded-full cursor-pointer text-white transition"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Konten Kertas Rekapitulasi */}
                        <div className="p-6 overflow-y-auto space-y-3 text-[11px] font-sans text-black flex-1 bg-white">
                            {/* Kop Surat */}
                            <div className="flex justify-between items-end border-b-2 border-black pb-3">
                                <div className="flex flex-col items-start">
                                    <img src={logoDLI} alt="DAKOTA LOGISTIK INDONESIA" className="h-10 w-auto object-contain mb-0" />
                                    <div className="ml-[44px] -mt-1.5 space-y-0.5">
                                        <p className="text-[10px] text-slate-700 leading-tight">Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi Kota</p>
                                        <p className="text-[10px] text-slate-700 leading-tight">Telp: (021) 8602278 / (021) 86008589</p>
                                    </div>
                                </div>
                                <div className="text-right font-mono">
                                    <h2 className="text-sm font-black uppercase tracking-widest text-black">REKAPITULASI PENERIMAAN PEMBAYARAN</h2>
                                    <p className="text-[10px] text-slate-800 mt-1">Periode : <b>{startDate || '-'}</b> s/d <b>{endDate || '-'}</b></p>
                                    <p className="text-[10px] text-slate-800">Cabang : <b>{filterCabang === 'ALL' ? 'SEMUA CABANG' : filterCabang}</b></p>
                                </div>
                            </div>

                            {/* Tabel Matrix Rekapitulasi Berlapis */}
                            {loadingTipe2 ? (
                                <div className="py-20 text-center text-slate-500 font-bold">
                                    Memuat data rekapitulasi penerimaan pembayaran kredit...
                                </div>
                            ) : dataTipe2.length === 0 ? (
                                <div className="py-20 text-center text-slate-400 italic">
                                    Tidak ada data penerimaan pembayaran untuk periode ini.
                                </div>
                            ) : (
                                <div className="border border-black overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-[10px]">
                                        <thead>
                                            <tr className="bg-slate-100 text-black border-b border-black font-black text-center text-[9px] uppercase">
                                                <th className="p-1.5 border-r border-black" rowSpan={2}>NO RECEIPT</th>
                                                <th className="p-1.5 border-r border-black" rowSpan={2}>NO JURNAL</th>
                                                <th className="p-1.5 border-r border-black" rowSpan={2}>TANGGAL</th>
                                                <th className="p-1.5 border-r border-black" rowSpan={2}>CUSTOMER</th>
                                                <th className="p-1.5 border-r border-black" rowSpan={2}>CUST ID</th>
                                                <th className="p-1.5 border-r border-black" colSpan={3}>PEMBAYARAN DARI CUSTOMER</th>
                                                <th className="p-1.5 border-r border-black" colSpan={2}>KURANG / LEBIH</th>
                                                <th className="p-1.5 border-r border-black" colSpan={6}>PELUNASAN FAKTUR</th>
                                                <th className="p-1.5" colSpan={2}>KALKULASI PEMBAYARAN</th>
                                            </tr>
                                            <tr className="bg-slate-100 text-black border-b border-black font-black text-center text-[9px] uppercase">
                                                <th className="p-1 border-r border-black">CASH</th>
                                                <th className="p-1 border-r border-black">BG</th>
                                                <th className="p-1 border-r border-black">TRANSFER</th>
                                                <th className="p-1 border-r border-black">KURANG</th>
                                                <th className="p-1 border-r border-black">LEBIH</th>
                                                <th className="p-1 border-r border-black">NO FAKTUR</th>
                                                <th className="p-1 border-r border-black">TANGGAL</th>
                                                <th className="p-1 border-r border-black">BTT</th>
                                                <th className="p-1 border-r border-black">ASURANSI</th>
                                                <th className="p-1 border-r border-black">JUMLAH</th>
                                                <th className="p-1 border-r border-black">TERBAYAR</th>
                                                <th className="p-1 border-r border-black">UANG</th>
                                                <th className="p-1">TRANSAKSI</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-black/30 font-medium text-black">
                                            {dataTipe2.map((item, idx) => (
                                                <React.Fragment key={idx}>
                                                    <tr className="hover:bg-slate-50">
                                                        <td className="p-1.5 font-mono font-bold border-r border-black/30">{item.no_receipt}</td>
                                                        <td className="p-1.5 font-mono border-r border-black/30">{item.no_jurnal}</td>
                                                        <td className="p-1.5 text-center font-mono border-r border-black/30">{item.tanggal}</td>
                                                        <td className="p-1.5 font-bold uppercase border-r border-black/30">{item.cust_name}</td>
                                                        <td className="p-1.5 font-mono border-r border-black/30">{item.cust_id}</td>
                                                        <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(item.cash || 0).toLocaleString('en-US')}</td>
                                                        <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(item.bg || 0).toLocaleString('en-US')}</td>
                                                        <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(item.transfer || 0).toLocaleString('en-US')}</td>
                                                        <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(item.kurang || 0).toLocaleString('en-US')}</td>
                                                        <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(item.lebih || 0).toLocaleString('en-US')}</td>

                                                        {item.invoices && item.invoices.length > 0 ? (
                                                            <>
                                                                <td className="p-1.5 font-mono font-bold border-r border-black/30">{item.invoices[0].no_fpum}</td>
                                                                <td className="p-1.5 text-center font-mono border-r border-black/30">{item.invoices[0].tanggal}</td>
                                                                <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(item.invoices[0].btt || 0).toLocaleString('en-US')}</td>
                                                                <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(item.invoices[0].asuransi || 0).toLocaleString('en-US')}</td>
                                                                <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(item.invoices[0].tagihan || 0).toLocaleString('en-US')}</td>
                                                                <td className="p-1.5 text-right font-mono font-bold border-r border-black/30">{Number(item.invoices[0].terbayar || 0).toLocaleString('en-US')}</td>
                                                            </>
                                                        ) : (
                                                            <td colSpan={6} className="p-1.5 text-center text-slate-400 border-r border-black/30 italic">-</td>
                                                        )}
                                                        <td className="p-1.5 text-right font-mono font-bold border-r border-black/30">{Number(item.total_kal_uang || 0).toLocaleString('en-US')}</td>
                                                        <td className="p-1.5 text-right font-mono font-bold">{Number(item.total_kal_trans || 0).toLocaleString('en-US')}</td>
                                                    </tr>

                                                    {/* Sub-BTT Faktur Pertama */}
                                                    {item.invoices && item.invoices.length > 0 && item.invoices[0].sub_btts.map((b, bi) => (
                                                        <tr key={`btt-0-${bi}`} className="text-slate-600 bg-slate-50/50">
                                                            <td colSpan={10} className="border-r border-black/30"></td>
                                                            <td className="p-1 pl-4 font-mono text-[9px] border-r border-black/30">↳ {b.btt_id}</td>
                                                            <td className="p-1 text-center font-mono text-[9px] border-r border-black/30">{b.tanggal}</td>
                                                            <td className="p-1 text-right font-mono text-[9px] border-r border-black/30">{Number(b.jumlah || 0).toLocaleString('en-US')}</td>
                                                            <td className="border-r border-black/30"></td>
                                                            <td className="border-r border-black/30"></td>
                                                            <td className="border-r border-black/30"></td>
                                                            <td colSpan={2}></td>
                                                        </tr>
                                                    ))}

                                                    {/* Baris Faktur Berikutnya (Jika > 1) */}
                                                    {item.invoices && item.invoices.slice(1).map((inv, ii) => (
                                                        <React.Fragment key={`inv-${ii}`}>
                                                            <tr className="hover:bg-slate-50">
                                                                <td colSpan={10} className="border-r border-black/30"></td>
                                                                <td className="p-1.5 font-mono font-bold border-r border-black/30">{inv.no_fpum}</td>
                                                                <td className="p-1.5 text-center font-mono border-r border-black/30">{inv.tanggal}</td>
                                                                <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(inv.btt || 0).toLocaleString('en-US')}</td>
                                                                <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(inv.asuransi || 0).toLocaleString('en-US')}</td>
                                                                <td className="p-1.5 text-right font-mono border-r border-black/30">{Number(inv.tagihan || 0).toLocaleString('en-US')}</td>
                                                                <td className="p-1.5 text-right font-mono font-bold border-r border-black/30">{Number(inv.terbayar || 0).toLocaleString('en-US')}</td>
                                                                <td colSpan={2}></td>
                                                            </tr>
                                                            {inv.sub_btts.map((b, bi) => (
                                                                <tr key={`btt-${ii}-${bi}`} className="text-slate-600 bg-slate-50/50">
                                                                    <td colSpan={10} className="border-r border-black/30"></td>
                                                                    <td className="p-1 pl-4 font-mono text-[9px] border-r border-black/30">↳ {b.btt_id}</td>
                                                                    <td className="p-1 text-center font-mono text-[9px] border-r border-black/30">{b.tanggal}</td>
                                                                    <td className="p-1 text-right font-mono text-[9px] border-r border-black/30">{Number(b.jumlah || 0).toLocaleString('en-US')}</td>
                                                                    <td className="border-r border-black/30"></td>
                                                                    <td className="border-r border-black/30"></td>
                                                                    <td className="border-r border-black/30"></td>
                                                                    <td colSpan={2}></td>
                                                                </tr>
                                                            ))}
                                                        </React.Fragment>
                                                    ))}

                                                    {/* Baris Summary per Transaksi */}
                                                    <tr className="bg-slate-200/60 font-black text-black">
                                                        <td colSpan={16} className="p-1.5 text-right uppercase border-r border-black/30 tracking-wider">
                                                            SUMMARY [{item.no_receipt}] :
                                                        </td>
                                                        <td className="p-1.5 text-right font-mono border-r border-black/30 text-emerald-800">
                                                            {Number(item.total_kal_uang || 0).toLocaleString('en-US')}
                                                        </td>
                                                        <td className="p-1.5 text-right font-mono text-blue-800">
                                                            {Number(item.total_kal_trans || 0).toLocaleString('en-US')}
                                                        </td>
                                                    </tr>
                                                </React.Fragment>
                                            ))}
                                        </tbody>
                                        <tfoot>
                                            <tr className="bg-slate-300 font-black border-t-2 border-black text-black text-[10px]">
                                                <td colSpan={5} className="p-2 text-right uppercase tracking-wider border-r border-black">
                                                    TOTAL REKAPITULASI :
                                                </td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + (c.cash || 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + (c.bg || 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + (c.transfer || 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + (c.kurang || 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + (c.lebih || 0), 0).toLocaleString('en-US')}</td>
                                                <td colSpan={2} className="border-r border-black"></td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + c.invoices.reduce((x, y) => x + (y.btt || 0), 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + c.invoices.reduce((x, y) => x + (y.asuransi || 0), 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + c.invoices.reduce((x, y) => x + (y.btt || 0) + (y.asuransi || 0), 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono border-r border-black">{dataTipe2.reduce((a, c) => a + c.invoices.reduce((x, y) => x + (y.terbayar || 0), 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono border-r border-black text-emerald-900">{dataTipe2.reduce((a, c) => a + (c.total_kal_uang || 0), 0).toLocaleString('en-US')}</td>
                                                <td className="p-2 text-right font-mono text-blue-900">{dataTipe2.reduce((a, c) => a + (c.total_kal_trans || 0), 0).toLocaleString('en-US')}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}



            {/* ========================================================================= */}
            {/* 🌟 MODAL CETAK BUKTI JURNAL MEMORIAL - MODERN & SINKRON MASTER COA       */}
            {/* ========================================================================= */}
            {isJurnalPrintModalOpen && (
                <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center z-[85] p-4 animate-in fade-in zoom-in-95 duration-200">
                    <div className="w-full max-w-4xl bg-white text-slate-800 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden border border-slate-100">
                        {/* Header Modal Modern */}
                        <div className="px-7 py-4.5 bg-gradient-to-r from-[#004b84] to-[#0284c7] text-white flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-white/15 backdrop-blur-md rounded-2xl shadow-inner">
                                    <FileText size={20} className="text-sky-200" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black uppercase tracking-wider">
                                        Bukti Jurnal Transaksi (Memorial)
                                    </h3>
                                    <p className="text-[11px] text-sky-100 font-mono">
                                        No. Jurnal: <span className="font-bold text-white">{editForm.nojurnal}</span> &nbsp;|&nbsp; No. Receipt: {editForm.noreceipt}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleExecutePrintJurnal}
                                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 transition shadow-md cursor-pointer"
                                >
                                    <Printer size={15} /> Cetak Dokumen
                                </button>
                                <button
                                    onClick={() => setIsJurnalPrintModalOpen(false)}
                                    className="p-2 text-white/80 hover:text-white hover:bg-white/15 rounded-full cursor-pointer transition"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Area Isi Dokumen */}
                        <div className="p-7 overflow-y-auto space-y-5 text-xs flex-1 bg-white">
                            {/* Kop & Identitas Transaksi */}
                            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-5 space-y-4">
                                <div className="flex justify-between items-start border-b border-slate-200 pb-3">
                                    <div>
                                        <div className="text-xs font-black uppercase tracking-widest text-[#004b84]">
                                            PT DAKOTA LOGISTIK INDONESIA
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                            Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi Kota
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                                            JURNAL PENERIMAAN
                                        </span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-semibold text-slate-700">
                                    <div className="p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-2xs">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase block">NO. JURNAL</span>
                                        <span className="font-mono font-black text-sky-700 text-xs">{editForm.nojurnal}</span>
                                    </div>
                                    <div className="p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-2xs">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase block">TANGGAL TRANSAKSI</span>
                                        <span className="font-mono font-bold text-slate-800 text-xs">{editForm.tanggal}</span>
                                    </div>
                                    <div className="p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-2xs">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase block">NO. RECEIPT</span>
                                        <span className="font-mono font-bold text-slate-800 text-xs">{editForm.noreceipt}</span>
                                    </div>
                                    <div className="p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-2xs">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase block">CABANG / AGEN</span>
                                        <span className="font-bold text-slate-800 text-xs">{editForm.cabang || 'DLI PUSAT'}</span>
                                    </div>
                                    <div className="col-span-2 p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-2xs">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase block">CUSTOMER / PELANGGAN</span>
                                        <span className="font-bold text-slate-900 text-xs uppercase">{editForm.customer} [{editForm.custid}]</span>
                                    </div>
                                    <div className="col-span-2 p-2.5 bg-white rounded-xl border border-slate-200/60 shadow-2xs">
                                        <span className="text-[10px] text-slate-400 font-bold uppercase block">KETERANGAN</span>
                                        <span className="font-medium text-slate-700 text-xs">{editForm.keterangan || 'Penerimaan Pembayaran Piutang Dagang'}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Tabel Rincian Akun Jurnal */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-black uppercase tracking-wider text-[11px] text-slate-800 flex items-center gap-1.5">
                                        <ArrowRightLeft size={14} className="text-[#004b84]" /> RINCIAN POSISI AKUN (DEBET / KREDIT)
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-semibold italic">
                                        *Data mengacu langsung pada Master Chart of Accounts (COA)
                                    </span>
                                </div>

                                <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                                    <table className="w-full text-left border-collapse text-xs">
                                        <thead className="bg-[#004b84] text-white font-bold text-[10px] uppercase tracking-wider">
                                            <tr>
                                                <th className="p-3 w-40">Kode Akun</th>
                                                <th className="p-3">Nama / Keterangan Akun (Master COA)</th>
                                                <th className="p-3 text-right w-44">Debet (Rp)</th>
                                                <th className="p-3 text-right w-44">Kredit (Rp)</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 font-semibold">
                                            {loadingJurnalDetail ? (
                                                <tr>
                                                    <td colSpan={4} className="p-8 text-center text-slate-400">
                                                        <RefreshCw size={18} className="animate-spin inline mr-2 text-sky-600" />
                                                        Memuat rincian akun jurnal dari database...
                                                    </td>
                                                </tr>
                                            ) : jurnalDetailRows.length === 0 ? (
                                                <tr>
                                                    <td colSpan={4} className="p-8 text-center text-slate-400 italic">
                                                        Tidak ada rincian akun transaksi.
                                                    </td>
                                                </tr>
                                            ) : (
                                                jurnalDetailRows.map((acc, idx) => (
                                                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                                        <td className="p-3 font-mono font-black text-sky-800">{acc.kode}</td>
                                                        <td className="p-3 font-bold text-slate-900 uppercase">{acc.nama}</td>
                                                        <td className="p-3 text-right font-mono font-black text-emerald-700">
                                                            {acc.debet > 0 ? acc.debet.toLocaleString('en-US') : '0'}
                                                        </td>
                                                        <td className="p-3 text-right font-mono font-black text-blue-700">
                                                            {acc.kredit > 0 ? acc.kredit.toLocaleString('en-US') : '0'}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                        <tfoot>
                                            <tr className="bg-slate-100 font-black border-t-2 border-slate-300 text-slate-900">
                                                <td colSpan={2} className="p-3 text-right uppercase tracking-wider">
                                                    TOTAL BALANCE :
                                                </td>
                                                <td className="p-3 text-right font-mono font-black text-emerald-800 text-sm">
                                                    Rp {jurnalDetailRows.reduce((acc, c) => acc + (c.debet || 0), 0).toLocaleString('en-US')}
                                                </td>
                                                <td className="p-3 text-right font-mono font-black text-blue-800 text-sm">
                                                    Rp {jurnalDetailRows.reduce((acc, c) => acc + (c.kredit || 0), 0).toLocaleString('en-US')}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>

                            {/* Kolom Tanda Tangan Modern 3 Kolom */}
                            <div className="pt-6 grid grid-cols-3 text-center text-xs text-slate-700 font-bold">
                                <div className="space-y-16">
                                    <p className="uppercase text-slate-500 font-bold">Diterima</p>
                                    <p className="border-t border-slate-300 mx-8 pt-1.5 uppercase font-black text-slate-900">( Keuangan )</p>
                                </div>
                                <div className="space-y-16">
                                    <p className="uppercase text-slate-500 font-bold">Disetujui</p>
                                    <p className="border-t border-slate-300 mx-8 pt-1.5 uppercase font-black text-slate-900">( Direksi )</p>
                                </div>
                                <div className="space-y-16">
                                    <p className="uppercase text-slate-500 font-bold">Diketahui</p>
                                    <p className="border-t border-slate-300 mx-8 pt-1.5 uppercase font-black text-slate-900">( Akunting )</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PenerimaanPembayaran;