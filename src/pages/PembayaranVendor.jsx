import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import { Filter, Printer, X, RefreshCw, RotateCcw, SquarePen, Trash2, Lock } from 'lucide-react';
import Swal from 'sweetalert2';

const PembayaranVendor = () => {
    const { isDarkMode } = useDarkMode();
    const [data, setData] = useState([]);
    const [cabangList, setCabangList] = useState([]);
    const [vendorList, setVendorList] = useState([]);
    const [loading, setLoading] = useState(false);

    // 🌟 State Buka-Tutup (Toggle) Filter
    const [showFilter, setShowFilter] = useState(true);

    // Filter State
    const today = new Date().toISOString().split('T')[0];
    const [startDate, setStartDate] = useState(today);
    const [endDate, setEndDate] = useState(today);
    const [selectedCabang, setSelectedCabang] = useState('');
    const [searchVendor, setSearchVendor] = useState('');
    const [searchNoPayment, setSearchNoPayment] = useState('');
    const [searchNoInvoice, setSearchNoInvoice] = useState('');
    const [selectedPosting, setSelectedPosting] = useState('');
    const [isFilterActive, setIsFilterActive] = useState(false);
    const [searchNoKwitansi, setSearchNoKwitansi] = useState('');

    // Invoice Picker Modal State
    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const [pickerStartDate, setPickerStartDate] = useState(today);
    const [pickerEndDate, setPickerEndDate] = useState(today);
    const [pickerBypassDate, setPickerBypassDate] = useState(true);
    const [invoiceOptions, setInvoiceOptions] = useState([]);
    const [selectedInvoiceIds, setSelectedInvoiceIds] = useState([]);
    const [pickerLoading, setPickerLoading] = useState(false);

    // Modal Form State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [formData, setFormData] = useState({
        tpayh_cbid: '',
        tpayh_no: '',
        tpayh_tanggal: today,
        tpayh_vendid: '',
        tpayh_vendname: '',
        tpayh_keterangan: '',
        total_dpp: 0,
        nilai_ppn: 0,
        nilai_pph: 0,
        tpayh_postingyn: 'N',
        details: []
    });

    const isLocked = isEditMode && formData.tpayh_postingyn === 'Y';

    // Ambil cabang aktif user login dari localStorage / sesuaikan key dengan AuthContext aplikasi kamu
    const getLoginCabangId = (list = []) => {
        let tokenPayload = {};
        try {
            const token = localStorage.getItem('token');
            if (token && token.includes('.')) {
                tokenPayload = JSON.parse(atob(token.split('.')[1]));
            }
        } catch (e) {
            console.error('[CABANG LOGIN] Gagal decode token:', e);
        }

        let userObj = {};
        try {
            userObj = JSON.parse(localStorage.getItem('user') || '{}');
        } catch (e) {
            userObj = {};
        }

        const loginId = String(
            tokenPayload.agent_code ||
            localStorage.getItem('agent_code') ||
            localStorage.getItem('agen_id') ||
            localStorage.getItem('cabang_id') ||
            localStorage.getItem('server_id') ||
            userObj.agent_code ||
            userObj.agen_id ||
            userObj.cabang_id ||
            userObj.server_id ||
            ''
        ).trim();

        const loginNama = String(
            localStorage.getItem('cabang') ||
            localStorage.getItem('agen_nama') ||
            userObj.cabang ||
            userObj.agen_nama ||
            userObj.nama_cabang ||
            ''
        ).trim().toUpperCase();

        const to3Digit = (v) => {
            const digits = String(v || '').replace(/\D/g, '');
            return digits ? digits.padStart(3, '0').slice(-3) : '';
        };
        const stripZeros = (v) => String(v || '').replace(/\D/g, '').replace(/^0+/, '') || '0';

        const matched = list.find((c) => {
            const cId = String(c.agen_id ?? '').trim();
            const cNama = String(c.agen_nama ?? '').trim().toUpperCase();
            return (
                (loginId && (cId === loginId || stripZeros(cId) === stripZeros(loginId))) ||
                (loginNama && cNama === loginNama)
            );
        });

        console.log('[CEK CABANG]', {
            agent_code: tokenPayload.agent_code,
            loginId,
            matched: matched || null,
            adaId1: list.find((c) => String(c.agen_id ?? '').replace(/^0+/, '') === '1') || null,
            jumlahList: list.length,
            contoh: list.slice(0, 3)
        });

        // Jika ketemu di list pakai ID dari list (dinormalisasi 3 digit); jika tidak ketemu pakai loginId 3 digit
        if (matched && matched.agen_id != null) {
            return to3Digit(matched.agen_id) || String(matched.agen_id);
        }
        return to3Digit(loginId) || '001';
    };

    const fetchCabangList = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/gl/agen-ca?stt=2', {
                headers: { Authorization: `Bearer ${token}` }
            });
            const list = res.data?.data || [];
            setCabangList(list);

            if (list.length > 0) {
                const defaultCbId = getLoginCabangId(list);
                setFormData(prev => ({
                    ...prev,
                    tpayh_cbid: prev.tpayh_cbid || defaultCbId
                }));
                setSelectedCabang(prev => prev || defaultCbId);
                fetchPembayaranVendorData(defaultCbId);
            }
        } catch (err) {
            console.error("Gagal load cabang options:", err);
        }
    };

    const fetchVendorList = async () => {
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get(`/master/vendor?pt_id=${ptId}`, {
                headers: { Authorization: `Bearer ${token}` }
            }).catch(() =>
                api.get(`/master/vendor/list?pt_id=${ptId}`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
            );
            setVendorList(res.data?.data || []);
        } catch (err) {
            console.error("Gagal load vendor options:", err);
        }
    };

    const fetchPembayaranVendorData = async (overrideCbId = null, forceFilter = null) => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            let queryParams = `/gl/pembayaran-vendor?limit=500`;

            const filterOn = forceFilter !== null ? forceFilter : isFilterActive;

            // Jika filter aktif & user memilih "-- SEMUA CABANG --" (""), jangan dipaksa cbid login
            const activeCbId = overrideCbId !== null
                ? overrideCbId
                : (filterOn ? selectedCabang : (selectedCabang || getLoginCabangId(cabangList)));

            if (activeCbId) {
                queryParams += `&cbid=${encodeURIComponent(activeCbId)}`;
            }

            if (filterOn) {
                if (startDate && endDate) queryParams += `&start_date=${startDate}&end_date=${endDate}`;
                if (searchVendor) queryParams += `&vend_name=${encodeURIComponent(searchVendor.trim())}`;
                if (searchNoPayment) queryParams += `&no_payment=${encodeURIComponent(searchNoPayment.trim())}`;
                if (searchNoKwitansi) queryParams += `&no_kwitansi=${encodeURIComponent(searchNoKwitansi.trim())}`;
                if (searchNoInvoice) queryParams += `&no_invoice=${encodeURIComponent(searchNoInvoice.trim())}`;
                if (selectedPosting) queryParams += `&posting_yn=${selectedPosting}`;
            }

            const res = await api.get(queryParams, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setData(res.data?.data || []);
        } catch (err) {
            console.error("Gagal tarik data Pembayaran Vendor:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCabangList();
        fetchVendorList();
    }, []);

    useEffect(() => {
        fetchPembayaranVendorData();
    }, [isFilterActive]);

    const handleApplyFilter = (e) => {
        e.preventDefault();
        setIsFilterActive(true);
        fetchPembayaranVendorData(selectedCabang, true);
    };

    const handleResetFilter = () => {
        setStartDate(today);
        setEndDate(today);
        setSelectedCabang(getLoginCabangId(cabangList));
        setSearchVendor('');
        setSearchNoPayment('');
        setSearchNoInvoice('');
        setSelectedPosting('');
        setIsFilterActive(false);
        setSearchNoKwitansi('');
    };

    const handleAdd = () => {
        setIsEditMode(false);
        setFormData({
            tpayh_cbid: getLoginCabangId(cabangList),
            tpayh_no: '',
            tpayh_tanggal: today,
            tpayh_vendid: '',
            tpayh_vendname: '',
            tpayh_keterangan: '',
            total_dpp: 0,
            nilai_ppn: 0,
            nilai_pph: 0,
            tpayh_postingyn: 'N',
            details: []
        });
        setIsModalOpen(true);
    };

    const handleEdit = async (item) => {
        setIsEditMode(true);
        const selectedVendor = vendorList.find(v => v.vend_name === item.tpayh_vendname);

        try {
            const token = localStorage.getItem('token');
            const res = await api.get(`/gl/pembayaran-vendor/${encodeURIComponent(item.tpayh_no)}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const header = res.data?.header || {};
            const details = Array.isArray(res.data?.details) ? res.data.details : [];

            setFormData({
                tpayh_cbid: header?.tpayh_cbid || item.tpayh_cbid || (cabangList.length > 0 ? (cabangList[0].agen_id || cabangList[0].agen_nama) : ''),
                tpayh_no: header?.tpayh_no || item.tpayh_no,
                tpayh_tanggal: header?.tpayh_tanggal || item.tpayh_tanggal || today,
                tpayh_vendid: header?.tpayh_vendid || (selectedVendor ? selectedVendor.vend_id : ''),
                tpayh_vendname: header?.tpayh_vendname || (item.tpayh_vendname !== '-' ? item.tpayh_vendname : ''),
                tpayh_keterangan: header?.tpayh_keterangan || (item.tpayh_keterangan !== '-' ? item.tpayh_keterangan : ''),
                total_dpp: header?.total_dpp ?? item.total_dpp ?? 0,
                nilai_ppn: header?.nilai_ppn ?? 0,
                nilai_pph: header?.nilai_pph ?? 0,
                tpayh_postingyn: header?.tpayh_postingyn || item.tpayh_postingyn || 'N',
                details
            });
            setIsModalOpen(true);
        } catch (err) {
            Swal.fire({
                title: 'GAGAL!',
                text: err.response?.data?.message || 'Gagal memuat detail pembayaran vendor.',
                icon: 'error',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
        }
    };

    const handleSaveForm = async (e) => {
        e.preventDefault();
        try {
            const token = localStorage.getItem('token');
            const payload = {
                ...formData,
                total_dpp: parseFloat(formData.total_dpp) || 0,
                nilai_ppn: parseFloat(formData.nilai_ppn) || 0,
                nilai_pph: parseFloat(formData.nilai_pph) || 0,
                details: formData.details.map(d => ({
                    invoice_id: d.aptivh_id,
                    nilai: parseFloat(d.nilai_bayar) || 0
                }))
            };

            if (isEditMode) {
                await api.put('/gl/pembayaran-vendor/update', payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            } else {
                await api.post('/gl/pembayaran-vendor/create', payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            }

            Swal.fire({
                title: 'BERHASIL!',
                text: isEditMode ? 'Pembayaran Vendor Berhasil Diperbarui.' : 'Pembayaran Vendor Berhasil Disimpan.',
                icon: 'success',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });

            setIsModalOpen(false);
            fetchPembayaranVendorData();
        } catch (err) {
            Swal.fire({
                title: 'GAGAL!',
                text: err.response?.data?.message || 'Gagal menyimpan transaksi.',
                icon: 'error',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
        }
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: 'Batalkan Pembayaran Vendor?',
            text: `Apakah Anda yakin ingin membatalkan pembayaran No ${item.tpayh_no}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Batalkan!',
            cancelButtonText: 'Batal',
            didOpen: () => {
                const container = document.querySelector('.swal2-container');
                if (container) container.style.zIndex = '9999999';
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await api.delete(`/gl/pembayaran-vendor/${item.tpayh_no}`);
                    Swal.fire({
                        title: 'TERHAPUS!',
                        text: 'Pembayaran Vendor berhasil dibatalkan.',
                        icon: 'success',
                        didOpen: () => {
                            const container = document.querySelector('.swal2-container');
                            if (container) container.style.zIndex = '9999999';
                        }
                    });
                    fetchPembayaranVendorData();
                } catch (err) {
                    Swal.fire({
                        title: 'GAGAL!',
                        text: err.response?.data?.message || 'Gagal membatalkan transaksi.',
                        icon: 'error',
                        didOpen: () => {
                            const container = document.querySelector('.swal2-container');
                            if (container) container.style.zIndex = '9999999';
                        }
                    });
                }
            }
        });
    };

    const handlePrint = async (item) => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/gl/pembayaran-vendor/print', {
                params: { no: item.tpayh_no },
                headers: { Authorization: `Bearer ${token}` }
            });
            const header = res.data?.header || {};
            const details = Array.isArray(res.data?.details) ? res.data.details : [];
            const jurnal = Array.isArray(res.data?.jurnal) ? res.data.jurnal : [];

            const fmt = (n) => Number(n || 0).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

            const formatTgl = (tgl) => {
                if (!tgl) return '-';
                const clean = String(tgl).split('T')[0];
                const p = clean.split('-');
                return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : clean;
            };

            // Gunakan nilai DPP, PPN, PPH, dan Total Harus Bayar (bukan DPP saja)
            const sumDetail = details.reduce((acc, d) => acc + (Number(d.trectd_nilai) || 0), 0);
            const jumlahBayar = Number(sumDetail || header.tpayh_total || item.total_dpp || 0);
            const ppnAmt = Number(header.tpayh_ppn ?? 0);
            const pphAmt = Number(header.tpayh_pph ?? 0);
            const totalHarusBayar = Number(
                item.total_harus_bayar ?? (jumlahBayar + ppnAmt - pphAmt)
            );

            const ppnPct = jumlahBayar > 0 && ppnAmt > 0 ? ((ppnAmt / jumlahBayar) * 100).toFixed(2) : '0.00';
            const pphPct = jumlahBayar > 0 && pphAmt > 0 ? ((pphAmt / jumlahBayar) * 100).toFixed(2) : '0.00';

            const noPrefix = String(header.tpayh_no || item.tpayh_no || '').trim();
            const prefixCbId = /^\d{3}/.test(noPrefix) ? noPrefix.slice(0, 3) : '';
            const effectiveCbId = String(prefixCbId || header.tpayh_cbid || '1').trim();
            const stripZero = (v) => String(v || '').trim().replace(/^0+/, '') || '0';

            const cabangObj = cabangList.find((c) => stripZero(c.agen_id) === stripZero(effectiveCbId));
            const cabangNama = cabangObj?.agen_nama || (stripZero(effectiveCbId) === '1' ? 'DLI PUSAT' : `CABANG ${effectiveCbId}`);

            const logoUrl = `${window.location.origin}/logo.png`;
            const statusPosting = header.tpayh_postingyn === 'Y' ? 'POSTING' : 'UNPOSTED';
            const statusPrint = header.tpayh_printyn === 'Y' ? 'SUDAH DICETAK' : 'BELUM DICETAK';
            const printTime = new Date().toLocaleString('id-ID');
            const createdBy = header.tpayh_updateid || '-';

            const detailRows = details.length > 0
                ? details.map((d, i) => `
                    <tr>
                        <td class="center mono">${i + 1}</td>
                        <td class="mono">${d.trectd_aptivhid || '-'}</td>
                        <td class="mono">${String(d.aptivh_tanggal || '-').split('T')[0]}</td>
                        <td>${d.aptivh_keterangan || '-'}</td>
                        <td class="right mono">${fmt(d.trectd_nilai)}</td>
                    </tr>
                `).join('')
                : `<tr><td colspan="5" class="center muted">Tidak ada detail invoice.</td></tr>`;

            let totalDebet = 0;
            let totalKredit = 0;
            const jurnalRows = jurnal.map((j) => {
                const deb = Number(j.tjurd_debet || 0);
                const kre = Number(j.tjurd_kredit || 0);
                totalDebet += deb;
                totalKredit += kre;
                const cc = String(j.tjurd_agenid || '1').replace(/^0+/, '') || '1';
                const accLabel = j.acc_name ? `<strong>${String(j.acc_name).toUpperCase()}</strong> : ` : '';
                return `
                    <tr>
                        <td class="mono">${j.tjurd_acccode || '-'}</td>
                        <td class="center mono">${cc}</td>
                        <td>${accLabel}${j.tjurd_keterangan || '-'}</td>
                        <td class="right mono">${fmt(deb)}</td>
                        <td class="right mono">${fmt(kre)}</td>
                    </tr>
                `;
            }).join('');

            const win = window.open('', '_blank', 'width=960,height=780');
            if (!win) {
                throw new Error('Pop-up cetak diblokir browser. Izinkan pop-up untuk localhost.');
            }
            win.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8" />
                    <title>Bukti Pembayaran Vendor - ${header.tpayh_no || item.tpayh_no}</title>
                    <style id="page-orientation">
                        @page { size: A4 portrait; margin: 12mm; }
                    </style>
                    <style>
                        * { box-sizing: border-box; }
                        body {
                            font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
                            font-size: 11px;
                            color: #1e293b;
                            margin: 0;
                            padding: 20px;
                            background: #f1f5f9;
                        }
                        .sheet {
                            max-width: 780px;
                            margin: 0 auto;
                            background: #fff;
                            border: 1px solid #e2e8f0;
                            border-radius: 10px;
                            padding: 24px 28px;
                            box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
                        }
                        .top-header {
                            display: flex;
                            justify-content: space-between;
                            align-items: flex-start;
                            padding-bottom: 12px;
                            border-bottom: 2px solid #0f172a;
                        }
                        .brand-left { display: flex; gap: 14px; align-items: center; }
                        .brand-left img { height: 42px; object-fit: contain; }
                        .company-name { font-size: 14px; font-weight: 800; color: #0f172a; }
                        .branch-name { font-size: 11px; font-weight: 700; color: #0284c7; margin-top: 1px; }
                        .company-addr { font-size: 10px; color: #475569; line-height: 1.4; margin-top: 2px; }
                        .doc-right { text-align: right; }
                        .doc-title { font-size: 14px; font-weight: 800; color: #0f172a; letter-spacing: 0.4px; }
                        .doc-no { font-size: 12px; font-weight: 700; color: #334155; margin-top: 3px; }

                        table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
                        th, td { border: 1px solid #cbd5e1; padding: 6px 9px; }
                        .info-table td.lbl { background: #f8fafc; font-weight: 700; color: #475569; width: 18%; }
                        .info-table td.val { color: #0f172a; font-weight: 600; width: 32%; }

                        .section-title {
                            font-size: 11.5px;
                            font-weight: 800;
                            color: #0f172a;
                            margin: 16px 0 4px;
                            text-transform: uppercase;
                            letter-spacing: 0.3px;
                        }
                        .tax-table td.lbl { background: #f8fafc; font-weight: 700; color: #475569; }
                        .tax-table tr.grand td {
                            background: #ecfdf5;
                            color: #065f46;
                            font-weight: 800;
                            font-size: 12px;
                            border-top: 2px solid #10b981;
                        }

                        .data-table thead th {
                            background: #1e293b;
                            color: #fff;
                            font-size: 10px;
                            font-weight: 700;
                            text-transform: uppercase;
                            padding: 7px 9px;
                            border-color: #1e293b;
                        }
                        .data-table tbody tr:nth-child(even) { background: #f8fafc; }
                        .data-table tfoot td {
                            background: #f1f5f9;
                            font-weight: 800;
                            border-top: 2px solid #94a3b8;
                        }

                        .sig-grid {
                            display: grid;
                            grid-template-columns: 1fr 1fr;
                            gap: 80px;
                            margin: 28px 0 18px;
                            text-align: center;
                            font-size: 11px;
                        }
                        .sig-line { border-top: 1px solid #334155; padding-top: 6px; margin-top: 52px; font-weight: 700; }
                        .sig-meta { font-size: 10px; color: #475569; margin-top: 2px; }

                        .badge {
                            display: inline-block;
                            padding: 2px 7px;
                            border-radius: 4px;
                            font-size: 10px;
                            font-weight: 700;
                        }
                        .badge-ok { background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; }
                        .badge-warn { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }

                        .mono { font-family: 'Consolas', 'Courier New', monospace; }
                        .right { text-align: right; }
                        .center { text-align: center; }
                        .muted { color: #94a3b8; }

                        .actions { text-align: center; margin-top: 18px; }
                        .btn {
                            padding: 8px 16px;
                            border: none;
                            border-radius: 6px;
                            font-size: 11px;
                            font-weight: 700;
                            cursor: pointer;
                            margin: 0 4px;
                        }
                        .btn-dark { background: #1e293b; color: #fff; }
                        .btn-primary { background: #0284c7; color: #fff; }
                        .btn-light { background: #e2e8f0; color: #334155; }

                        @media print {
                            body { background: #fff; padding: 0; }
                            .sheet { border: none; box-shadow: none; padding: 0; max-width: 100%; }
                            .no-print { display: none !important; }
                            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                        }
                    </style>
                </head>
                <body>
                    <div class="sheet">
                        <div class="top-header">
                            <div class="brand-left">
                                <img src="${logoUrl}" alt="DAKOTA" onerror="this.style.display='none'" />
                                <div>
                                    <div class="company-name">DAKOTA LOGISTIK INDONESIA</div>
                                    <div class="branch-name">${cabangNama}</div>
                                    <div class="company-addr">
                                        Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi<br />
                                        BEKASI KOTA<br />
                                        (021) 8603278 / (021) 86608589
                                    </div>
                                </div>
                            </div>
                            <div class="doc-right">
                                <div class="doc-title">BUKTI PEMBAYARAN VENDOR</div>
                                <div class="doc-no mono">No. ${header.tpayh_no || item.tpayh_no}</div>
                            </div>
                        </div>

                        <table class="info-table">
                            <tr>
                                <td class="lbl">Tanggal</td>
                                <td class="val mono">${formatTgl(header.tpayh_tanggal)}</td>
                                <td class="lbl">Vendor ID</td>
                                <td class="val mono">${header.tpayh_vendid || '-'}</td>
                            </tr>
                            <tr>
                                <td class="lbl">Nama Vendor</td>
                                <td class="val" colspan="3">${header.tpayh_vendname || '-'}</td>
                            </tr>
                            <tr>
                                <td class="lbl">Total Pembayaran</td>
                                <td class="val mono">Rp ${fmt(totalHarusBayar)}</td>
                                <td class="lbl">Jumlah Bayar (DPP)</td>
                                <td class="val mono">Rp ${fmt(jumlahBayar)}</td>
                            </tr>
                            <tr>
                                <td class="lbl">Status Posting</td>
                                <td class="val">
                                    <span class="badge ${header.tpayh_postingyn === 'Y' ? 'badge-ok' : 'badge-warn'}">${statusPosting}</span>
                                </td>
                                <td class="lbl">Status Print</td>
                                <td class="val">${statusPrint}</td>
                            </tr>
                            <tr>
                                <td class="lbl">Keterangan</td>
                                <td class="val" colspan="3">${header.tpayh_keterangan || '-'}</td>
                            </tr>
                        </table>

                        <div class="section-title">Ringkasan Pajak &amp; Total</div>
                        <table class="tax-table">
                            <tr>
                                <td class="lbl" style="width:28%">Sub Total (Jumlah Bayar / DPP)</td>
                                <td class="right mono" colspan="3">${fmt(jumlahBayar)}</td>
                            </tr>
                            <tr>
                                <td class="lbl">PPN (${ppnPct}%)</td>
                                <td class="right mono" style="width:22%">${fmt(ppnAmt)}</td>
                                <td class="lbl" style="width:25%">PPH 23 (${pphPct}%)</td>
                                <td class="right mono" style="width:25%">${fmt(pphAmt)}</td>
                            </tr>
                            <tr class="grand">
                                <td>Total Harus Dibayar</td>
                                <td class="right mono" colspan="3">Rp ${fmt(totalHarusBayar)}</td>
                            </tr>
                        </table>

                        <div class="section-title">Detail Pembayaran</div>
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th class="center" style="width:6%">No.</th>
                                    <th style="width:22%">ID Invoice</th>
                                    <th style="width:14%">Tanggal</th>
                                    <th>Keterangan</th>
                                    <th class="right" style="width:18%">Nilai Bayar</th>
                                </tr>
                            </thead>
                            <tbody>${detailRows}</tbody>
                        </table>

                        <div class="sig-grid">
                            <div>
                                <div class="sig-line">Dibuat Oleh</div>
                                <div class="sig-meta">${createdBy}</div>
                                <div class="sig-meta">${printTime}</div>
                            </div>
                            <div>
                                <div class="sig-line">Disetujui Oleh</div>
                                <div class="sig-meta">&nbsp;</div>
                            </div>
                        </div>

<div class="section-title">Detail Jurnal (${header.tpayh_tjurhno || '-'})</div>
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th style="width:15%">Account</th>
                                    <th class="center" style="width:6%">CC</th>
                                    <th>Keterangan</th>
                                    <th class="right" style="width:16%">Debet</th>
                                    <th class="right" style="width:16%">Kredit</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${jurnal.length > 0
                    ? jurnalRows
                    : `<tr><td colspan="5" class="center muted">Data jurnal ${header.tpayh_tjurhno || '-'} tidak ditemukan di database.</td></tr>`
                }
                            </tbody>
                            ${jurnal.length > 0 ? `
                                <tfoot>
                                    <tr>
                                        <td colspan="3">TOTAL</td>
                                        <td class="right mono">${fmt(totalDebet)}</td>
                                        <td class="right mono">${fmt(totalKredit)}</td>
                                    </tr>
                                </tfoot>
                            ` : ''}
                        </table>
                    </div>

                    <div class="actions no-print">
                        <button id="btn-portrait" class="btn btn-dark" onclick="setOrientation('portrait')">PORTRAIT</button>
                        <button id="btn-landscape" class="btn btn-light" onclick="setOrientation('landscape')">LANDSCAPE</button>
                        <button class="btn btn-primary" onclick="window.print()">CETAK</button>
                        <button class="btn btn-light" onclick="window.close()">TUTUP</button>
                    </div>

                    <script>
                        function setOrientation(mode) {
                            var st = document.getElementById('page-orientation');
                            var bp = document.getElementById('btn-portrait');
                            var bl = document.getElementById('btn-landscape');
                            var sh = document.querySelector('.sheet');
                            if (mode === 'landscape') {
                                st.innerHTML = '@page { size: A4 landscape; margin: 12mm; }';
                                sh.style.maxWidth = '980px';
                                bl.className = 'btn btn-dark';
                                bp.className = 'btn btn-light';
                            } else {
                                st.innerHTML = '@page { size: A4 portrait; margin: 12mm; }';
                                sh.style.maxWidth = '780px';
                                bp.className = 'btn btn-dark';
                                bl.className = 'btn btn-light';
                            }
                        }
                    </script>
                </body>
                </html>
            `);
            win.document.close();
            fetchPembayaranVendorData();
        } catch (err) {
            console.error('Error print pembayaran vendor:', err.response || err);
            Swal.fire(
                'GAGAL!',
                err.response?.data?.message || err.message || 'Gagal memuat data cetak.',
                'error'
            );
        }
    };

    const handlePosting = (item) => {
        Swal.fire({
            title: 'Posting Pembayaran Vendor?',
            text: `Yakin ingin memposting transaksi No ${item.tpayh_no}?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#059669',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Posting!',
            cancelButtonText: 'Batal',
            didOpen: () => {
                const container = document.querySelector('.swal2-container');
                if (container) container.style.zIndex = '9999999';
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    const res = await api.post(
                        `/gl/pembayaran-vendor/${encodeURIComponent(item.tpayh_no)}/posting`,
                        {},
                        { headers: { Authorization: `Bearer ${token}` } }
                    );
                    Swal.fire({
                        title: 'BERHASIL!',
                        text: res.data?.message || 'Pembayaran Vendor berhasil di-posting.',
                        icon: 'success',
                        didOpen: () => {
                            const container = document.querySelector('.swal2-container');
                            if (container) container.style.zIndex = '9999999';
                        }
                    });
                    fetchPembayaranVendorData();
                } catch (err) {
                    Swal.fire({
                        title: 'GAGAL!',
                        text: err.response?.data?.message || 'Gagal memposting transaksi.',
                        icon: 'error',
                        didOpen: () => {
                            const container = document.querySelector('.swal2-container');
                            if (container) container.style.zIndex = '9999999';
                        }
                    });
                }
            }
        });
    };

    const handleUnposting = (item) => {
        Swal.fire({
            title: 'Unposting Pembayaran Vendor?',
            text: `Yakin ingin membatalkan posting No ${item.tpayh_no}? Jurnal ${item.tpayh_tjurhno || ''} akan ditandai BATAL.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d97706',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Unposting!',
            cancelButtonText: 'Batal',
            didOpen: () => {
                const container = document.querySelector('.swal2-container');
                if (container) container.style.zIndex = '9999999';
            }
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    const res = await api.post(
                        `/gl/pembayaran-vendor/${encodeURIComponent(item.tpayh_no)}/unposting`,
                        {},
                        { headers: { Authorization: `Bearer ${token}` } }
                    );
                    Swal.fire({
                        title: 'BERHASIL!',
                        text: res.data?.message || 'Pembayaran Vendor berhasil di-unposting.',
                        icon: 'success',
                        didOpen: () => {
                            const container = document.querySelector('.swal2-container');
                            if (container) container.style.zIndex = '9999999';
                        }
                    });
                    fetchPembayaranVendorData();
                } catch (err) {
                    Swal.fire({
                        title: 'GAGAL!',
                        text: err.response?.data?.message || 'Gagal melakukan unposting transaksi.',
                        icon: 'error',
                        didOpen: () => {
                            const container = document.querySelector('.swal2-container');
                            if (container) container.style.zIndex = '9999999';
                        }
                    });
                }
            }
        });
    };

    const formatDate = (dateString) => {
        if (!dateString || dateString === '-') return '-';
        const parts = dateString.split('-');
        if (parts.length === 3) {
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        }
        return dateString;
    };

    const columns = [
        {
            header: 'NO. PEMBAYARAN',
            accessor: 'tpayh_no',
            render: (item) => <span className="font-mono font-bold text-sky-600">{item.tpayh_no}</span>
        },
        {
            header: 'NO. INVOICE VENDOR',
            accessor: 'no_invoice',
            render: (item) => <span className="font-mono text-slate-700">{item.no_invoice}</span>
        },
        {
            header: 'NO. KWITANSI',
            accessor: 'no_kwitansi',
            render: (item) => <span className="font-mono text-slate-600">{item.no_kwitansi || '-'}</span>
        },
        {
            header: 'TANGGAL',
            accessor: 'tpayh_tanggal',
            render: (item) => <span className="font-mono text-slate-800">{formatDate(item.tpayh_tanggal)}</span>
        },
        {
            header: 'NAMA VENDOR',
            accessor: 'tpayh_vendname',
            render: (item) => <span className="font-bold text-slate-800 uppercase">{item.tpayh_vendname}</span>
        },
        {
            header: 'DPP (RP)',
            accessor: 'total_dpp',
            render: (item) => <span className="font-mono text-slate-700">Rp {(item.total_dpp || 0).toLocaleString('id-ID')}</span>
        },
        {
            header: 'TOTAL HARUS BAYAR (RP)',
            accessor: 'total_harus_bayar',
            render: (item) => <span className="font-mono font-bold text-emerald-600">Rp {(item.total_harus_bayar || 0).toLocaleString('id-ID')}</span>
        },
        {
            header: 'KETERANGAN',
            accessor: 'tpayh_keterangan',
            render: (item) => <span className="text-slate-600">{item.tpayh_keterangan}</span>
        },
        {
            header: 'STATUS',
            accessor: 'tpayh_deleteyn',
            render: (item) => item.tpayh_deleteyn === 'Y' ? (
                <span className="font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded text-[10px]">BATAL</span>
            ) : (
                <span className="font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[10px]">AKTIF</span>
            )
        },
        {
            header: 'NO. JURNAL',
            accessor: 'tpayh_tjurhno',
            render: (item) => <span className="font-mono text-indigo-600 font-bold">{item.tpayh_tjurhno}</span>
        },
        {
            header: 'POSTING',
            accessor: 'tpayh_postingyn',
            render: (item) => {
                if (item.tpayh_deleteyn === 'Y') {
                    return (
                        <span className="font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded text-[10px]">
                            BATAL
                        </span>
                    );
                }
                return item.tpayh_postingyn === 'Y' ? (
                    <button
                        type="button"
                        onClick={() => handleUnposting(item)}
                        title="Klik untuk Unposting"
                        className="font-bold text-sky-700 bg-sky-50 border border-sky-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200 px-2.5 py-1 rounded-lg text-[10px] uppercase transition cursor-pointer"
                    >
                        POSTING
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => handlePosting(item)}
                        title="Klik untuk Posting"
                        className="font-bold text-amber-700 bg-amber-50 border border-amber-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 px-2.5 py-1 rounded-lg text-[10px] uppercase transition cursor-pointer"
                    >
                        UNPOSTED
                    </button>
                );
            }
        },
        {
            header: 'ACTION',
            accessor: 'actions',
            render: (item) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => handlePrint(item)}
                        title="Cetak Bukti Pembayaran"
                        className="p-1.5 bg-sky-50 text-sky-600 border border-sky-200 rounded-lg hover:bg-sky-100 transition cursor-pointer"
                    >
                        <Printer size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        title="Edit"
                        className="p-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-100 transition cursor-pointer"
                    >
                        <SquarePen size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        title="Hapus / Batalkan"
                        className="p-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-100 transition cursor-pointer"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
            )
        }
    ];


    const validateTaxConsistency = (existing, incoming) => {
        const toPattern = (inv) => ({
            hasPPH: (Number(inv.pph) || 0) > 0,
            hasPPN: (Number(inv.ppn) || 0) > 0,
            hasTaxLain: (Number(inv.tax_lain) || 0) > 0
        });
        const all = [...existing, ...incoming];
        if (all.length === 0) return true;
        const ref = toPattern(all[0]);
        for (const inv of all.slice(1)) {
            const p = toPattern(inv);
            if (p.hasPPH !== ref.hasPPH || p.hasPPN !== ref.hasPPN || p.hasTaxLain !== ref.hasTaxLain) {
                Swal.fire('PERINGATAN', 'INVOICE DENGAN PPN ATAU PPH TIDAK BISA DIGABUNG DENGAN INVOICE TANPA PPN ATAU PPH, SILAHKAN DIPISAH UNTUK PEMBAYARANNYA', 'warning');
                return false;
            }
        }
        return true;
    };

    const recalcTotals = (details) => {
        let totalDPP = 0;
        let totalPPN = 0;
        let totalPPH = 0;

        details.forEach((d) => {
            const isSecondPayment = (Number(d.terbayar) || 0) > 0;
            const nilaiBayar = parseFloat(d.nilai_bayar) || 0;
            totalDPP += nilaiBayar;
            if (!isSecondPayment) {
                const base = parseFloat(d.total) || 0;
                totalPPN += (base * (parseFloat(d.ppn) || 0)) / 100;
                totalPPH += (base * (parseFloat(d.pph) || 0)) / 100;
            }
        });

        setFormData((prev) => ({
            ...prev,
            details,
            total_dpp: totalDPP,
            nilai_ppn: totalPPN,
            nilai_pph: totalPPH
        }));
    };

    const handleOpenPicker = async () => {
        if (!formData.tpayh_vendid && !formData.tpayh_vendname) {
            Swal.fire('PERINGATAN', 'Pilih Nama Vendor terlebih dahulu!', 'warning');
            return;
        }
        setIsPickerOpen(true);
        setSelectedInvoiceIds([]);
        await loadPickerInvoices();
    };

    const loadPickerInvoices = async () => {
        setPickerLoading(true);
        try {
            const token = localStorage.getItem('token');
            const activeCbId = formData.tpayh_cbid || selectedCabang || getLoginCabangId(cabangList);
            const params = new URLSearchParams({
                vend_id: formData.tpayh_vendid || '',
                cbid: activeCbId || '',
                start_date: pickerStartDate,
                end_date: pickerEndDate,
                bypass_date: String(pickerBypassDate)
            });
            const res = await api.get(`/gl/pembayaran-vendor/invoices?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setInvoiceOptions(res.data?.data || []);
        } catch (err) {
            Swal.fire('GAGAL', err.response?.data?.message || 'Gagal memuat daftar invoice.', 'error');
        } finally {
            setPickerLoading(false);
        }
    };

    const handleApplyPickedInvoices = () => {
        const picked = invoiceOptions.filter((inv) => selectedInvoiceIds.includes(inv.aptivh_id));
        if (picked.length === 0) {
            Swal.fire('PERINGATAN', 'Pilih minimal satu invoice!', 'warning');
            return;
        }
        const existingIds = new Set(formData.details.map((d) => d.aptivh_id));
        const newOnes = picked.filter((inv) => !existingIds.has(inv.aptivh_id));

        if (!validateTaxConsistency(formData.details, newOnes)) return;

        const mapped = newOnes.map((inv) => {
            const isSecondPayment = (Number(inv.terbayar) || 0) > 0;
            return {
                ...inv,
                ppn: isSecondPayment ? 0 : (Number(inv.ppn) || 0),
                pph: isSecondPayment ? 0 : (Number(inv.pph) || 0),
                tax_lain: isSecondPayment ? 0 : (Number(inv.tax_lain) || 0),
                nilai_bayar: Number(inv.sisa) || 0
            };
        });

        recalcTotals([...formData.details, ...mapped]);
        setIsPickerOpen(false);
    };

    const handleRemoveDetail = (invId) => {
        const next = formData.details.filter((d) => d.aptivh_id !== invId);
        recalcTotals(next);
    };

    const handleChangeNilaiBayar = (invId, val) => {
        const next = formData.details.map((d) =>
            d.aptivh_id === invId ? { ...d, nilai_bayar: val } : d
        );
        recalcTotals(next);
    };

    const modalElement = isModalOpen ? (
        <div
            className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            style={{ zIndex: 99999 }}
        >
            <div className={`w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl transition-all transform ${isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-slate-800'}`}>
                <div className={`px-8 py-5 border-b sticky top-0 z-10 flex items-center justify-between ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-100'}`}>
                    <div className="flex items-center gap-2">
                        <h2 className="text-base font-black uppercase tracking-wider text-slate-800">
                            {isEditMode ? `EDIT PEMBAYARAN VENDOR (${formData.tpayh_no})` : 'ADD PEMBAYARAN VENDOR INFO'}
                        </h2>
                        {isLocked && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200 rounded">
                                <Lock size={11} /> READ-ONLY (SUDAH POSTING)
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSaveForm} className="p-8 space-y-5 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="md:col-span-2">
                            <label className="font-bold text-slate-700 block mb-1.5">Kode Cabang</label>
                            <select
                                required
                                disabled
                                value={String(formData.tpayh_cbid || '')}
                                onChange={(e) => setFormData({ ...formData, tpayh_cbid: e.target.value })}
                                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg bg-slate-100 font-bold text-slate-600 uppercase outline-none cursor-not-allowed"
                            >
                                <option value="">-- Pilih Kode Cabang --</option>
                                {formData.tpayh_cbid &&
                                    !cabangList.some((c) => String(c.agen_id ?? '').trim() === String(formData.tpayh_cbid).trim()) && (() => {
                                        const raw = String(formData.tpayh_cbid).trim();
                                        const digits = raw.replace(/\D/g, '').replace(/^0+/, '') || '';
                                        const matchedByDigits = digits
                                            ? cabangList.find((c) => String(c.agen_id ?? '').replace(/\D/g, '').replace(/^0+/, '') === digits)
                                            : null;
                                        const label = matchedByDigits
                                            ? `${matchedByDigits.agen_nama} (${raw})`
                                            : (digits === '1' || digits === '' ? `DLI PUSAT (001)` : `CABANG (${raw})`);
                                        return <option value={raw}>{label}</option>;
                                    })()}
                                {cabangList.map((cabang, idx) => {
                                    const idVal = cabang.agen_id ? String(cabang.agen_id) : '1';
                                    return (
                                        <option key={idx} value={idVal}>
                                            {cabang.agen_nama} ({idVal})
                                        </option>
                                    );
                                })}
                            </select>
                        </div>

                        {isEditMode && (
                            <div className="md:col-span-2">
                                <label className="font-bold text-slate-700 block mb-1.5">No. Pembayaran</label>
                                <input
                                    type="text"
                                    disabled
                                    value={formData.tpayh_no}
                                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg bg-slate-100 font-bold text-slate-700 font-mono"
                                />
                            </div>
                        )}

                        <div>
                            <label className="font-bold text-slate-700 block mb-1.5">Tanggal Pembayaran</label>
                            <input
                                type="date"
                                required
                                disabled={isLocked}
                                value={formData.tpayh_tanggal}
                                onChange={(e) => setFormData({ ...formData, tpayh_tanggal: e.target.value })}
                                className={`w-full px-3.5 py-2.5 border border-slate-200 rounded-lg font-medium outline-none transition ${isLocked
                                    ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                                    : 'bg-white text-slate-800 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600'
                                    }`}
                            />
                        </div>

                        <div>
                            <label className="font-bold text-slate-700 block mb-1.5">Nama Vendor</label>
                            <select
                                required
                                disabled={isLocked}
                                value={formData.tpayh_vendname}
                                onChange={(e) => {
                                    const selected = vendorList.find(v => v.vend_name === e.target.value);
                                    setFormData({
                                        ...formData,
                                        tpayh_vendname: e.target.value,
                                        tpayh_vendid: selected ? selected.vend_id : ''
                                    });
                                }}
                                className={`w-full px-3.5 py-2.5 border border-slate-200 rounded-lg font-bold uppercase outline-none transition ${isLocked
                                    ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                                    : 'bg-white text-slate-800 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600'
                                    }`}
                            >
                                <option value="">-- Pilih Vendor --</option>
                                {vendorList.map((vendor, idx) => (
                                    <option key={idx} value={vendor.vend_name}>
                                        {vendor.vend_name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="font-bold text-slate-700 block mb-1.5">Nominal DPP (Rp)</label>
                            <input
                                type="number"
                                required
                                disabled={isLocked}
                                value={formData.total_dpp}
                                onChange={(e) => setFormData({ ...formData, total_dpp: e.target.value })}
                                className={`w-full px-3.5 py-2.5 border border-slate-200 rounded-lg font-mono font-bold outline-none transition ${isLocked
                                    ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                                    : 'bg-white text-emerald-600 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600'
                                    }`}
                            />
                        </div>

                        <div className="md:col-span-2 space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="font-bold text-slate-700">Detail Invoice Vendor</label>
                                {!isLocked && (
                                    <button
                                        type="button"
                                        onClick={handleOpenPicker}
                                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition cursor-pointer"
                                    >
                                        + Cari Invoice Vendor
                                    </button>
                                )}
                            </div>

                            <div className="overflow-x-auto border border-slate-200 rounded-lg">
                                <table className="w-full text-[11px]">
                                    <thead className="bg-slate-100 text-slate-700 uppercase">
                                        <tr>
                                            <th className="p-2 text-left">ID Invoice</th>
                                            <th className="p-2 text-left">Tanggal</th>
                                            <th className="p-2 text-left">Keterangan</th>
                                            <th className="p-2 text-right">PPN%</th>
                                            <th className="p-2 text-right">PPH%</th>
                                            <th className="p-2 text-right">Sisa</th>
                                            <th className="p-2 text-right">Nilai Bayar</th>
                                            <th className="p-2 text-center">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {formData.details.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="p-4 text-center text-slate-400">
                                                    Belum ada invoice dipilih. Klik &quot;Cari Invoice Vendor&quot;.
                                                </td>
                                            </tr>
                                        ) : (
                                            formData.details.map((d) => (
                                                <tr key={d.aptivh_id} className="border-t border-slate-200">
                                                    <td className="p-2 font-mono font-bold">{d.aptivh_id}</td>
                                                    <td className="p-2 font-mono">{d.tanggal}</td>
                                                    <td className="p-2">{d.keterangan}</td>
                                                    <td className="p-2 text-right">{Number(d.ppn || 0).toFixed(2)}%</td>
                                                    <td className="p-2 text-right">{Number(d.pph || 0).toFixed(2)}%</td>
                                                    <td className="p-2 text-right font-mono">{Number(d.sisa || 0).toLocaleString('id-ID')}</td>
                                                    <td className="p-2 text-right">
                                                        <input
                                                            type="number"
                                                            disabled={isLocked}
                                                            value={d.nilai_bayar}
                                                            onChange={(e) => handleChangeNilaiBayar(d.aptivh_id, e.target.value)}
                                                            className={`w-32 px-2 py-1 border border-slate-300 rounded text-right font-mono font-bold ${isLocked ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''
                                                                }`}
                                                        />
                                                    </td>
                                                    <td className="p-2 text-center">
                                                        {!isLocked ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveDetail(d.aptivh_id)}
                                                                className="px-2 py-1 bg-rose-500 hover:bg-rose-600 text-white rounded cursor-pointer"
                                                            >
                                                                Hapus
                                                            </button>
                                                        ) : (
                                                            <span className="text-slate-400">-</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div className="grid grid-cols-3 gap-3 pt-2 text-right font-mono">
                                <div className="p-2 bg-slate-50 rounded border">
                                    <div className="text-[10px] text-slate-500">PPN (Rp)</div>
                                    <div className="font-bold text-slate-700">{Number(formData.nilai_ppn || 0).toLocaleString('id-ID')}</div>
                                </div>
                                <div className="p-2 bg-slate-50 rounded border">
                                    <div className="text-[10px] text-slate-500">PPH 23 (Rp)</div>
                                    <div className="font-bold text-slate-700">{Number(formData.nilai_pph || 0).toLocaleString('id-ID')}</div>
                                </div>
                                <div className="p-2 bg-emerald-50 rounded border border-emerald-200">
                                    <div className="text-[10px] text-emerald-700">Total Bayar (Rp)</div>
                                    <div className="font-bold text-emerald-700">
                                        {(Number(formData.total_dpp || 0) + Number(formData.nilai_ppn || 0) - Number(formData.nilai_pph || 0)).toLocaleString('id-ID')}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="font-bold text-slate-700 block mb-1.5">Keterangan</label>
                            <textarea
                                rows={3}
                                disabled={isLocked}
                                placeholder="Masukkan rincian keterangan pelunasan..."
                                value={formData.tpayh_keterangan}
                                onChange={(e) => setFormData({ ...formData, tpayh_keterangan: e.target.value })}
                                className={`w-full px-3.5 py-2.5 border border-slate-200 rounded-lg font-medium outline-none transition ${isLocked
                                    ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                                    : 'bg-white text-slate-800 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600'
                                    }`}
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-center gap-3 pt-6">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="px-8 py-2.5 border border-slate-300 text-slate-700 font-bold rounded-lg hover:bg-slate-50 transition uppercase cursor-pointer"
                        >
                            {isLocked ? 'TUTUP' : 'CANCEL'}
                        </button>
                        {!isLocked && (
                            <button
                                type="submit"
                                className="px-8 py-2.5 bg-indigo-900 hover:bg-indigo-950 text-white font-bold rounded-lg transition shadow-md uppercase cursor-pointer"
                            >
                                {isEditMode ? 'UPDATE PEMBAYARAN' : 'ADD PEMBAYARAN'}
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </div>
    ) : null;

    const invoicePickerModal = isPickerOpen ? (
        <div
            className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
            style={{ zIndex: 999999 }}
        >
            <div className={`w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden ${isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-slate-800'}`}>
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-black uppercase">Pilih Invoice Vendor — {formData.tpayh_vendname}</h3>
                    <button type="button" onClick={() => setIsPickerOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                        <X size={18} />
                    </button>
                </div>

                <div className="p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-end gap-3">
                        <div>
                            <label className="font-bold text-slate-500 block mb-1">Periode Mulai</label>
                            <input
                                type="date"
                                value={pickerStartDate}
                                disabled={pickerBypassDate}
                                onChange={(e) => setPickerStartDate(e.target.value)}
                                className="p-2 border border-slate-300 rounded-lg"
                            />
                        </div>
                        <div>
                            <label className="font-bold text-slate-500 block mb-1">Periode Akhir</label>
                            <input
                                type="date"
                                value={pickerEndDate}
                                disabled={pickerBypassDate}
                                onChange={(e) => setPickerEndDate(e.target.value)}
                                className="p-2 border border-slate-300 rounded-lg"
                            />
                        </div>
                        <label className="flex items-center gap-2 pb-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={pickerBypassDate}
                                onChange={(e) => setPickerBypassDate(e.target.checked)}
                            />
                            Tampilkan semua periode
                        </label>
                        <button
                            type="button"
                            onClick={loadPickerInvoices}
                            className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg cursor-pointer"
                        >
                            Muat Ulang
                        </button>
                    </div>

                    <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-lg">
                        <table className="w-full text-[11px]">
                            <thead className="bg-slate-100 text-slate-700 sticky top-0">
                                <tr>
                                    <th className="p-2 text-center w-10">
                                        <input
                                            type="checkbox"
                                            checked={invoiceOptions.length > 0 && selectedInvoiceIds.length === invoiceOptions.length}
                                            onChange={(e) =>
                                                setSelectedInvoiceIds(e.target.checked ? invoiceOptions.map((i) => i.aptivh_id) : [])
                                            }
                                        />
                                    </th>
                                    <th className="p-2 text-left">ID Invoice</th>
                                    <th className="p-2 text-left">No. Kwitansi</th>
                                    <th className="p-2 text-left">Tanggal</th>
                                    <th className="p-2 text-right">Total</th>
                                    <th className="p-2 text-right">Terbayar</th>
                                    <th className="p-2 text-right">Sisa</th>
                                    <th className="p-2 text-right">PPN%</th>
                                    <th className="p-2 text-right">PPH%</th>
                                </tr>
                            </thead>
                            <tbody>
                                {pickerLoading ? (
                                    <tr><td colSpan={9} className="p-4 text-center">Memuat data invoice...</td></tr>
                                ) : invoiceOptions.length === 0 ? (
                                    <tr><td colSpan={9} className="p-4 text-center text-slate-400">Tidak ada invoice dengan sisa tagihan.</td></tr>
                                ) : (
                                    invoiceOptions.map((inv) => {
                                        const checked = selectedInvoiceIds.includes(inv.aptivh_id);
                                        return (
                                            <tr key={inv.aptivh_id} className="border-t border-slate-200 hover:bg-slate-50">
                                                <td className="p-2 text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={(e) =>
                                                            setSelectedInvoiceIds((prev) =>
                                                                e.target.checked ? [...prev, inv.aptivh_id] : prev.filter((id) => id !== inv.aptivh_id)
                                                            )
                                                        }
                                                    />
                                                </td>
                                                <td className="p-2 font-mono font-bold">{inv.aptivh_id}</td>
                                                <td className="p-2 font-mono">{inv.no_kwitansi}</td>
                                                <td className="p-2 font-mono">{inv.tanggal}</td>
                                                <td className="p-2 text-right font-mono">{Number(inv.total || 0).toLocaleString('id-ID')}</td>
                                                <td className="p-2 text-right font-mono">{Number(inv.terbayar || 0).toLocaleString('id-ID')}</td>
                                                <td className="p-2 text-right font-mono font-bold text-emerald-600">{Number(inv.sisa || 0).toLocaleString('id-ID')}</td>
                                                <td className="p-2 text-right">{Number(inv.ppn || 0).toFixed(2)}%</td>
                                                <td className="p-2 text-right">{Number(inv.pph || 0).toFixed(2)}%</td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsPickerOpen(false)}
                            className="px-5 py-2 border border-slate-300 text-slate-700 font-bold rounded-lg cursor-pointer"
                        >
                            Tutup
                        </button>
                        <button
                            type="button"
                            onClick={handleApplyPickedInvoices}
                            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer"
                        >
                            Tambahkan ({selectedInvoiceIds.length})
                        </button>
                    </div>
                </div>
            </div>
        </div>
    ) : null;

    return (
        <div className="space-y-4">
            {/* 🌟 PANEL FILTER BERSYARAT (TOGGLE BUKA/TUTUP) */}
            {showFilter && (
                <form onSubmit={handleApplyFilter} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 text-xs transition-all">
                    <div className="flex items-center gap-2 font-black uppercase text-slate-700 tracking-wider">
                        <Filter size={16} className="text-sky-600" />
                        FILTER PEMBAYARAN VENDOR
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="flex items-center gap-2">
                            <div className="flex-1">
                                <label className="font-bold text-slate-500 block mb-1">TGL MULAI</label>
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                                />
                            </div>
                            <div className="flex-1">
                                <label className="font-bold text-slate-500 block mb-1">TGL SAMPAI</label>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">CABANG / AGEN</label>
                            <select
                                value={selectedCabang}
                                onChange={(e) => setSelectedCabang(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500 cursor-pointer"
                            >
                                <option value="">-- SEMUA CABANG --</option>
                                {cabangList.map((cabang, idx) => (
                                    <option key={idx} value={cabang.agen_id}>
                                        {cabang.agen_nama}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NAMA VENDOR</label>
                            <select
                                value={searchVendor}
                                onChange={(e) => setSearchVendor(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500 cursor-pointer"
                            >
                                <option value="">-- SEMUA VENDOR --</option>
                                {vendorList.map((vendor, idx) => (
                                    <option key={idx} value={vendor.vend_name}>
                                        {vendor.vend_name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NO. PEMBAYARAN</label>
                            <input
                                type="text"
                                placeholder="Ketik No Pembayaran..."
                                value={searchNoPayment}
                                onChange={(e) => setSearchNoPayment(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NO. KWITANSI VENDOR</label>
                            <input
                                type="text"
                                placeholder="Ketik No Kwitansi..."
                                value={searchNoKwitansi}
                                onChange={(e) => setSearchNoKwitansi(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NO. INVOICE VENDOR</label>
                            <input
                                type="text"
                                placeholder="Ketik No Invoice..."
                                value={searchNoInvoice}
                                onChange={(e) => setSearchNoInvoice(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">STATUS POSTING</label>
                            <select
                                value={selectedPosting}
                                onChange={(e) => setSelectedPosting(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500 cursor-pointer"
                            >
                                <option value="">-- SEMUA STATUS --</option>
                                <option value="Y">YA (POSTING)</option>
                                <option value="N">TIDAK (UNPOSTED)</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={handleResetFilter}
                            className="px-5 py-2 border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold rounded-xl uppercase transition cursor-pointer flex items-center gap-1.5"
                        >
                            <RotateCcw size={14} /> RESET
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl uppercase transition shadow-md cursor-pointer flex items-center gap-1.5"
                        >
                            <RefreshCw size={14} /> TAMPILKAN TRANSAKSI
                        </button>
                    </div>
                </form>
            )}

            {/* 🌟 DATA TABLE TEMPLATE DENGAN PROP onFilter */}
            <DataTableTemplate
                title="PEMBAYARAN VENDOR"
                columns={columns}
                data={data}
                loading={loading}
                isDarkMode={isDarkMode}
                onAdd={handleAdd}
                onFilter={() => setShowFilter(prev => !prev)}
            />

            {modalElement && ReactDOM.createPortal(modalElement, document.body)}
            {invoicePickerModal && ReactDOM.createPortal(invoicePickerModal, document.body)}
        </div>
    );
};

export default PembayaranVendor;