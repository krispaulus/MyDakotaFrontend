import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import { Filter, RotateCcw, Search, Building2, Users, Plus, Trash2, Printer, X, Lock, SquarePen } from 'lucide-react';
import Swal from 'sweetalert2';

const addDays = (dateStr, days) => {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
};

const getLoginAgentCode = () => {
    try {
        const token = localStorage.getItem('token');
        if (token && token.includes('.')) {
            const payload = JSON.parse(atob(token.split('.')[1]));
            return String(payload.agent_code || '1').trim();
        }
    } catch (e) {
        console.error('Gagal decode token:', e);
    }
    return '1';
};

const InvoiceVendor = () => {
    const { isDarkMode } = useDarkMode();
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showFilter, setShowFilter] = useState(true);

    const [agens, setAgens] = useState([]);
    const [vendors, setVendors] = useState([]);

    const todayStr = new Date().toISOString().split('T')[0];
    const firstDayMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    const loginAgentCode = getLoginAgentCode();

    const [filterState, setFilterState] = useState({
        useTanggal: true,
        startDate: firstDayMonth,
        endDate: todayStr,
        cabang: 'ALL',
        vendorName: '',
        noInvoice: '',
        noKW: '',
        postingYN: 'ALL'
    });

    // Modal Form State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState({
        invoice_id: '',
        kode_cabang: loginAgentCode,
        tanggal: todayStr,
        tanggal_jt: addDays(todayStr, 14),
        vend_id: '',
        vend_name: '',
        jenis: '1',
        no_kw: '',
        fkt_pajak: '',
        cb_id: '',
        keterangan: '',
        pph_rate: 0,
        ppn_rate: 0,
        tax_lain_rate: 0,
        no_jurnal: '',
        posting_yn: 'N',
        delete_yn: 'N',
        details: []
    });

    // Autocomplete Biaya / COA
    const [coaSuggestions, setCoaSuggestions] = useState([]);
    const [showCoaDrop, setShowCoaDrop] = useState(false);
    const coaTimer = useRef(null);

    const isLocked = formData.posting_yn === 'Y' || Boolean(formData.no_jurnal && formData.no_jurnal.trim() !== '') || formData.delete_yn === 'Y';

    const fetchOptions = async () => {
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const [resAgen, resVend] = await Promise.all([
                api.get(`/agens?pt_id=${ptId}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: { data: [] } })),
                api.get(`/master/vendor?pt_id=${ptId}`, { headers: { Authorization: `Bearer ${token}` } })
                    .catch(() => api.get(`/master/vendor/list?pt_id=${ptId}`, { headers: { Authorization: `Bearer ${token}` } }))
                    .catch(() => ({ data: { data: [] } }))
            ]);
            setAgens(resAgen.data?.data || []);
            setVendors(resVend.data?.data || []);
        } catch (err) {
            console.error('Gagal load opsi:', err);
        }
    };

    const fetchInvoiceVendor = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const params = { pt_id: ptId };
            if (filterState.useTanggal) {
                params.start_date = filterState.startDate;
                params.end_date = filterState.endDate;
            }
            if (filterState.cabang && filterState.cabang !== 'ALL') params.cabang = filterState.cabang;
            if (filterState.vendorName.trim()) params.vendor_name = filterState.vendorName.trim();
            if (filterState.noInvoice.trim()) params.no_invoice = filterState.noInvoice.trim();
            if (filterState.noKW.trim()) params.no_kw = filterState.noKW.trim();
            if (filterState.postingYN !== 'ALL') params.posting_yn = filterState.postingYN;

            const res = await api.get('/hutang/invoice-vendor/list', {
                params,
                headers: { Authorization: `Bearer ${token}` }
            });
            setData(res.data?.data || []);
        } catch (err) {
            console.error('Gagal tarik data invoice vendor:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOptions();
        fetchInvoiceVendor();
    }, []);

    const handleResetFilter = () => {
        setFilterState({
            useTanggal: true,
            startDate: firstDayMonth,
            endDate: todayStr,
            cabang: 'ALL',
            vendorName: '',
            noInvoice: '',
            noKW: '',
            postingYN: 'ALL'
        });
    };

    const handleAdd = () => {
        setIsEditMode(false);
        setCoaSuggestions([]);
        setShowCoaDrop(false);
        setFormData({
            invoice_id: '',
            kode_cabang: loginAgentCode,
            tanggal: todayStr,
            tanggal_jt: addDays(todayStr, 14),
            vend_id: '',
            vend_name: '',
            jenis: '1',
            no_kw: '',
            fkt_pajak: '',
            cb_id: '',
            keterangan: '',
            pph_rate: 0,
            ppn_rate: 0,
            tax_lain_rate: 0,
            no_jurnal: '',
            posting_yn: 'N',
            delete_yn: 'N',
            details: [{ item_name: '', qty: 1, price: 0, total: 0, keterangan: '' }]
        });
        setIsModalOpen(true);
    };

    const handleEdit = async (item) => {
        setIsEditMode(true);
        setCoaSuggestions([]);
        setShowCoaDrop(false);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get('/hutang/invoice-vendor/detail', {
                params: { pt_id: ptId, invoice_id: item.invoice_id },
                headers: { Authorization: `Bearer ${token}` }
            });
            const h = res.data?.header || item;
            const d = res.data?.details || [];
            setFormData({
                invoice_id: h.invoice_id || item.invoice_id,
                kode_cabang: h.kd_cabang || loginAgentCode,
                tanggal: h.tgl_invoice || todayStr,
                tanggal_jt: h.tgl_jt || addDays(h.tgl_invoice || todayStr, 14),
                vend_id: h.vend_id || '',
                vend_name: h.vend_name || '',
                jenis: h.jenis || '1',
                no_kw: h.no_kw === '-' ? '' : (h.no_kw || ''),
                fkt_pajak: h.fkt_pajak === '-' ? '' : (h.fkt_pajak || ''),
                cb_id: h.cb_id || '',
                keterangan: h.keterangan === '-' ? '' : (h.keterangan || ''),
                pph_rate: Number(h.pph_rate || 0),
                ppn_rate: Number(h.ppn_rate || 0),
                tax_lain_rate: Number(h.tax_lain_rate || 0),
                no_jurnal: h.no_jurnal === '-' ? '' : (h.no_jurnal || ''),
                posting_yn: h.posting_yn || 'N',
                delete_yn: h.delete_yn || 'N',
                details: d.length > 0 ? d.map(r => ({
                    item_name: r.item_name || '',
                    qty: Number(r.qty || 0),
                    price: Number(r.price || 0),
                    total: Number(r.total || 0),
                    keterangan: r.keterangan || ''
                })) : []
            });
            setIsModalOpen(true);
        } catch (err) {
            Swal.fire('Error', err.response?.data?.message || 'Gagal memuat detail invoice vendor', 'error');
        }
    };

    // Autocomplete COA Biaya (filter sesuai Kode Perkiraan + cegah duplikat)
    const handleKeteranganChange = (val) => {
        const keyword = val.trim();
        setFormData(prev => ({
            ...prev,
            keterangan: val,
            cb_id: keyword.length < 3 ? '' : prev.cb_id
        }));
        clearTimeout(coaTimer.current);
        if (keyword.length < 3) {
            setCoaSuggestions([]);
            setShowCoaDrop(false);
            return;
        }
        coaTimer.current = setTimeout(async () => {
            try {
                const token = localStorage.getItem('token');
                const ptId = localStorage.getItem('pt_id') || 'C';
                const res = await api.get('/gl/kode-perkiraan', {
                    params: { pt_id: ptId, q: keyword, search: keyword },
                    headers: { Authorization: `Bearer ${token}` }
                }).catch(() =>
                    api.get('/gl/search-coa', {
                        params: { pt_id: ptId, q: keyword, search: keyword },
                        headers: { Authorization: `Bearer ${token}` }
                    })
                );

                const rawList = Array.isArray(res.data?.data)
                    ? res.data.data
                    : (Array.isArray(res.data) ? res.data : []);

                const kw = keyword.toLowerCase();
                const seen = new Set();

                const filtered = rawList.filter((item) => {
                    const code = String(item.ca_id || item.kode_akun || item.acc_code || item.code || '').trim();
                    const name = String(item.ca_name || item.keterangan || item.nama_akun || item.acc_name || item.name || '').trim();
                    const jenis = String(item.ca_jenis || item.jenis || '').trim().toUpperCase();
                    const aktif = String(item.ca_aktif || item.aktif || item.ca_aktifyn || 'Y').trim().toUpperCase();

                    if (!code || !name) return false;
                    if (aktif === 'N' || aktif === 'TIDAK') return false;
                    if (jenis && jenis !== 'DETAIL' && jenis !== 'D') return false;
                    if (name.toUpperCase() === 'HAPUS') return false;

                    const matches = code.toLowerCase().includes(kw) || name.toLowerCase().includes(kw);
                    if (!matches) return false;

                    if (seen.has(code)) return false;
                    seen.add(code);
                    return true;
                });

                setCoaSuggestions(filtered.slice(0, 30));
                setShowCoaDrop(true);
            } catch {
                setCoaSuggestions([]);
            }
        }, 300);
    };


    // Kalkulasi Detail & Pajak
    const totalDPP = formData.details.reduce((acc, r) => acc + ((parseFloat(r.qty) || 0) * (parseFloat(r.price) || 0)), 0);
    const pphAmt = (totalDPP * (parseFloat(formData.pph_rate) || 0)) / 100;
    const ppnAmt = (totalDPP * (parseFloat(formData.ppn_rate) || 0)) / 100;
    const taxLainAmt = (totalDPP * (parseFloat(formData.tax_lain_rate) || 0)) / 100;
    const totalAfterTax = (totalDPP + ppnAmt) - pphAmt;

    const addDetailRow = () => {
        setFormData(prev => ({
            ...prev,
            details: [...prev.details, { item_name: '', qty: 1, price: 0, total: 0, keterangan: '' }]
        }));
    };

    const removeDetailRow = (idx) => {
        setFormData(prev => ({
            ...prev,
            details: prev.details.filter((_, i) => i !== idx)
        }));
    };

    const updateDetailRow = (idx, field, val) => {
        setFormData(prev => {
            const next = prev.details.map((row, i) => {
                if (i !== idx) return row;
                const updated = { ...row, [field]: val };
                updated.total = (parseFloat(updated.qty) || 0) * (parseFloat(updated.price) || 0);
                return updated;
            });
            return { ...prev, details: next };
        });
    };

    const clampPct = (val) => {
        const n = parseFloat(val);
        if (isNaN(n) || n < 0) return 0;
        if (n > 100) return 100;
        return n;
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.vend_id) return Swal.fire('Peringatan', 'Nama Vendor wajib dipilih', 'warning');
        if (!formData.no_kw.trim()) return Swal.fire('Peringatan', 'No. Kwitansi wajib diisi', 'warning');
        if (!formData.cb_id.trim()) return Swal.fire('Peringatan', 'Cashbank / COA ID wajib diisi (cari via Nama Biaya)', 'warning');

        for (let i = 0; i < formData.details.length; i++) {
            const r = formData.details[i];
            if (!r.item_name.trim() || (parseFloat(r.qty) || 0) <= 0 || (parseFloat(r.price) || 0) <= 0) {
                return Swal.fire('Peringatan', `Baris ${i + 1}: Nama Item, Qty, dan Harga wajib diisi dan > 0`, 'warning');
            }
        }

        setSaving(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.post('/hutang/invoice-vendor/save', {
                pt_id: ptId,
                ...formData,
                total_dpp: totalDPP,
                pph_rate: clampPct(formData.pph_rate),
                ppn_rate: clampPct(formData.ppn_rate),
                tax_lain_rate: clampPct(formData.tax_lain_rate),
                is_edit: isEditMode,
                details: formData.details.map(r => ({
                    item_name: r.item_name.trim(),
                    qty: parseFloat(r.qty) || 0,
                    price: parseFloat(r.price) || 0,
                    total: (parseFloat(r.qty) || 0) * (parseFloat(r.price) || 0),
                    keterangan: (r.keterangan || '').trim()
                }))
            }, { headers: { Authorization: `Bearer ${token}` } });

            Swal.fire('Sukses', res.data?.message || 'Data Invoice Vendor berhasil disimpan', 'success');
            setIsModalOpen(false);
            fetchInvoiceVendor();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.message || 'Gagal menyimpan invoice vendor', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handlePosting = async (invoiceId) => {
        const conf = await Swal.fire({
            title: 'Posting Invoice Vendor?',
            text: `Yakin ingin melakukan POSTING untuk invoice ${invoiceId}?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#059669',
            confirmButtonText: 'Ya, Posting!',
            didOpen: () => {
                const container = document.querySelector('.swal2-container');
                if (container) container.style.zIndex = '9999999';
            }
        });
        if (!conf.isConfirmed) return;
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.post('/hutang/invoice-vendor/posting', { pt_id: ptId, invoice_id: invoiceId }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            Swal.fire('Sukses', res.data?.message || 'Posting berhasil', 'success');
            setIsModalOpen(false);
            fetchInvoiceVendor();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.message || 'Gagal posting invoice', 'error');
        }
    };

    const handleUnposting = async (invoiceId) => {
        const conf = await Swal.fire({
            title: 'Unposting Invoice Vendor?',
            text: `Yakin ingin UNPOSTING invoice ${invoiceId}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d97706',
            confirmButtonText: 'Ya, Unposting!',
            didOpen: () => {
                const container = document.querySelector('.swal2-container');
                if (container) container.style.zIndex = '9999999';
            }
        });
        if (!conf.isConfirmed) return;
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.post('/hutang/invoice-vendor/unposting', { pt_id: ptId, invoice_id: invoiceId }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            Swal.fire({
                title: 'Sukses',
                text: res.data?.message || 'Unposting berhasil',
                icon: 'success',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
            setIsModalOpen(false);
            fetchInvoiceVendor();
        } catch (err) {
            Swal.fire({
                title: 'Error',
                text: err.response?.data?.message || 'Gagal unposting invoice',
                icon: 'error',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
        }
    };

    const handlePrint = async (item) => {
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get('/hutang/invoice-vendor/detail', {
                params: { pt_id: ptId, invoice_id: item.invoice_id },
                headers: { Authorization: `Bearer ${token}` }
            });

            const h = res.data?.header || item;
            const jh = res.data?.jurnal_header || null;
            const jd = res.data?.jurnal_details || [];

            const fmt = (n) => Number(n || 0).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

            const formatTanggalIndo = (tgl) => {
                if (!tgl) return '-';
                if (tgl.includes('/')) return tgl;
                const p = tgl.split('-');
                return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : tgl;
            };

            // Jika belum posting / belum ada jurnal, tampilkan estimasi baris jurnal dari header
            const dpp = Number(h.total_dpp || 0);
            const ppnAmt = (dpp * Number(h.ppn_rate || 0)) / 100;
            const rowsData = jd.length > 0 ? jd : [
                {
                    tjurd_acccode: 'B101010100',
                    tjurd_agenid: Number(String(h.kd_cabang || '1').replace(/^0+/, '')) || 1,
                    acc_name: 'UTANG USAHA',
                    tjurd_keterangan: h.keterangan || '',
                    tjurd_debet: 0,
                    tjurd_kredit: dpp + ppnAmt
                },
                {
                    tjurd_acccode: h.cb_id || '-',
                    tjurd_agenid: Number(String(h.kd_cabang || '1').replace(/^0+/, '')) || 1,
                    acc_name: h.keterangan || 'BIAYA',
                    tjurd_keterangan: h.keterangan || '',
                    tjurd_debet: dpp + ppnAmt,
                    tjurd_kredit: 0
                }
            ];

            let totalDebet = 0;
            let totalKredit = 0;
            const rowsHtml = rowsData.map((r) => {
                const deb = Number(r.tjurd_debet || 0);
                const kre = Number(r.tjurd_kredit || 0);
                totalDebet += deb;
                totalKredit += kre;
                const cc = String(r.tjurd_agenid || '1').replace(/^0+/, '') || '1';
                const accName = r.acc_name ? `<strong>${String(r.acc_name).toUpperCase()}</strong> : ` : '';
                const ket = (r.tjurd_keterangan || '').toUpperCase();
                return `
                    <tr>
                        <td class="mono">${r.tjurd_acccode || '-'}</td>
                        <td class="center mono">${cc}</td>
                        <td>${accName}${ket}</td>
                        <td class="right mono">${fmt(deb)}</td>
                        <td class="right mono">${fmt(kre)}</td>
                    </tr>
                `;
            }).join('');

            const noTransaksi = jh?.tjurh_no || h.no_jurnal || h.invoice_id;
            const tanggalStr = jh?.tjurh_tanggal || formatTanggalIndo(h.tgl_invoice);
            const ketHeader = jh?.tjurh_keterangan || `Terima Invoice Vendor ${h.vend_id || ''} ${h.vend_name || ''}`.trim();
            const isDraft = !jh?.tjurh_no;
            const logoUrl = `${window.location.origin}/logo.png`; // sesuaikan path logo jika berbeda

            const win = window.open('', '_blank', 'width=1000,height=650');
            win.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8" />
                    <title>Voucher Pengeluaran Kas - ${noTransaksi}</title>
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
                            background: #f8fafc;
                        }
                        .sheet {
                            max-width: 960px;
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
                        .company-name {
                            font-size: 14px;
                            font-weight: 800;
                            color: #0f172a;
                            letter-spacing: 0.3px;
                        }
                        .company-addr {
                            font-size: 10px;
                            color: #475569;
                            line-height: 1.45;
                            margin-top: 2px;
                        }
                        .logo-wrap img {
                            height: 44px;
                            object-fit: contain;
                        }
                        .doc-title {
                            text-align: center;
                            font-size: 15px;
                            font-weight: 800;
                            letter-spacing: 1px;
                            color: #0f172a;
                            margin: 14px 0 12px;
                            text-transform: uppercase;
                        }
                        .draft-badge {
                            display: inline-block;
                            margin-left: 8px;
                            font-size: 9px;
                            font-weight: 700;
                            padding: 2px 7px;
                            border-radius: 4px;
                            background: #fef3c7;
                            color: #b45309;
                            border: 1px solid #fcd34d;
                            vertical-align: middle;
                        }
                        .meta-table {
                            width: 100%;
                            border-collapse: collapse;
                            margin-bottom: 14px;
                            font-size: 11px;
                        }
                        .meta-table td {
                            padding: 3px 4px;
                            vertical-align: top;
                        }
                        .meta-label {
                            width: 130px;
                            color: #475569;
                            font-weight: 600;
                        }
                        .meta-sep { width: 12px; text-align: center; color: #64748b; }
                        .meta-val { color: #0f172a; font-weight: 600; }

                        .voucher-table {
                            width: 100%;
                            border-collapse: collapse;
                            font-size: 11px;
                            border: 1px solid #cbd5e1;
                        }
                        .voucher-table thead th {
                            background: #1e293b;
                            color: #ffffff;
                            font-weight: 700;
                            text-transform: uppercase;
                            font-size: 10px;
                            letter-spacing: 0.4px;
                            padding: 8px 10px;
                            border: 1px solid #1e293b;
                            text-align: left;
                        }
                        .voucher-table tbody td {
                            padding: 7px 10px;
                            border-bottom: 1px solid #e2e8f0;
                            border-right: 1px solid #e2e8f0;
                        }
                        .voucher-table tbody tr:nth-child(even) { background: #f8fafc; }
                        .voucher-table tfoot td {
                            background: #f1f5f9;
                            font-weight: 800;
                            padding: 8px 10px;
                            border-top: 2px solid #94a3b8;
                            border-right: 1px solid #cbd5e1;
                            color: #0f172a;
                        }
                        .right { text-align: right !important; }
                        .center { text-align: center !important; }
                        .mono { font-family: 'Consolas', 'Courier New', monospace; }

                        .signatures {
                            display: grid;
                            grid-template-columns: repeat(3, 1fr);
                            gap: 24px;
                            margin-top: 30px;
                            text-align: center;
                            font-size: 11px;
                            color: #334155;
                        }
                        .sig-title { font-weight: 600; margin-bottom: 58px; }
                        .sig-role { font-weight: 700; color: #0f172a; }

                        .actions {
                            text-align: center;
                            margin-top: 18px;
                        }
                        .btn {
                            padding: 8px 18px;
                            border: none;
                            border-radius: 6px;
                            font-size: 12px;
                            font-weight: 700;
                            cursor: pointer;
                            margin: 0 5px;
                        }
                        .btn-print { background: #1e293b; color: #fff; }
                        .btn-close { background: #e2e8f0; color: #334155; }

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
                            <div>
                                <div class="company-name">DAKOTA LOGISTIK INDONESIA</div>
                                <div class="company-addr">
                                    Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi<br />
                                    BEKASI KOTA<br />
                                    (021) 8603278 / (021) 86608589
                                </div>
                            </div>
                            <div class="logo-wrap">
                                <img src="${logoUrl}" alt="DAKOTA" onerror="this.style.display='none'" />
                            </div>
                        </div>

                        <div class="doc-title">
                            VOUCHER PENGELUARAN KAS
                            ${isDraft ? '<span class="draft-badge">DRAFT / BELUM POSTING</span>' : ''}
                        </div>

                        <table class="meta-table">
                            <tr>
                                <td class="meta-label">No. Transaksi</td>
                                <td class="meta-sep">:</td>
                                <td class="meta-val mono">${noTransaksi}</td>
                            </tr>
                            <tr>
                                <td class="meta-label">Tanggal</td>
                                <td class="meta-sep">:</td>
                                <td class="meta-val mono">${tanggalStr}</td>
                            </tr>
                            <tr>
                                <td class="meta-label">Keterangan</td>
                                <td class="meta-sep">:</td>
                                <td class="meta-val">${ketHeader}</td>
                            </tr>
                        </table>

                        <table class="voucher-table">
                            <thead>
                                <tr>
                                    <th style="width:14%">Account</th>
                                    <th class="center" style="width:6%">CC</th>
                                    <th style="width:52%">Keterangan</th>
                                    <th class="right" style="width:14%">Debet</th>
                                    <th class="right" style="width:14%">Kredit</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colspan="3" style="text-align:left">TOTAL</td>
                                    <td class="right mono">${fmt(totalDebet)}</td>
                                    <td class="right mono">${fmt(totalKredit)}</td>
                                </tr>
                            </tfoot>
                        </table>

                        <div class="signatures">
                            <div>
                                <div class="sig-title">Diterima</div>
                                <div class="sig-role">( Keuangan )</div>
                            </div>
                            <div>
                                <div class="sig-title">Disetujui</div>
                                <div class="sig-role">( Direksi )</div>
                            </div>
                            <div>
                                <div class="sig-title">Diketahui</div>
                                <div class="sig-role">( Akunting )</div>
                            </div>
                        </div>
                    </div>

                    <div class="actions no-print">
                        <button id="btn-portrait" class="btn btn-print" onclick="setOrientation('portrait')">PORTRAIT</button>
                        <button id="btn-landscape" class="btn btn-close" onclick="setOrientation('landscape')">LANDSCAPE</button>
                        <button class="btn btn-print" style="background:#0284c7;margin-left:12px;" onclick="window.print()">CETAK</button>
                        <button class="btn btn-close" onclick="window.close()">TUTUP</button>
                    </div>

                    <script>
                        function setOrientation(mode) {
                            var styleEl = document.getElementById('page-orientation');
                            var btnP = document.getElementById('btn-portrait');
                            var btnL = document.getElementById('btn-landscape');
                            var sheet = document.querySelector('.sheet');

                            if (mode === 'landscape') {
                                styleEl.innerHTML = '@page { size: A4; margin: 12mm; }';
                                sheet.style.maxWidth = '960px';
                                btnL.className = 'btn btn-print';
                                btnP.className = 'btn btn-close';
                            } else {
                                styleEl.innerHTML = '@page { size: A4 portrait; margin: 12mm; }';
                                sheet.style.maxWidth = '720px';
                                btnP.className = 'btn btn-print';
                                btnL.className = 'btn btn-close';
                            }
                        }
                    </script>
                </body>
                </html>
            `);
            win.document.close();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.message || 'Gagal memuat data cetak', 'error');
        }
    };

    const handleDelete = async (item) => {
        const confirm = await Swal.fire({
            title: 'Batalkan Invoice Vendor?',
            html: `Apakah Anda yakin ingin membatalkan invoice vendor <b>${item.invoice_id}</b>?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'Ya, Batalkan!'
        });
        if (confirm.isConfirmed) {
            try {
                const token = localStorage.getItem('token');
                const ptId = localStorage.getItem('pt_id') || 'C';
                await api.delete('/hutang/invoice-vendor/delete', {
                    params: { pt_id: ptId, invoice_id: item.invoice_id },
                    headers: { Authorization: `Bearer ${token}` }
                });
                Swal.fire('Dibatalkan', 'Invoice Vendor berhasil dibatalkan', 'success');
                fetchInvoiceVendor();
            } catch (err) {
                Swal.fire('Error', err.response?.data?.message || 'Gagal membatalkan invoice vendor', 'error');
            }
        }
    };

    const columns = [
        { header: 'NO. INVOICE', accessor: 'invoice_id', render: (item) => <span className="font-mono font-black text-blue-600 dark:text-blue-400 text-xs">{item.invoice_id}</span> },
        { header: 'TANGGAL', accessor: 'tgl_invoice', render: (item) => <span className="font-mono text-xs">{item.tgl_invoice || '-'}</span> },
        {
            header: 'NAMA VENDOR',
            accessor: 'vend_name',
            render: (item) => (
                <div className="flex flex-col">
                    <span className="font-bold text-xs">{item.vend_name}</span>
                    <span className="text-[10px] text-slate-500 font-mono font-normal">{item.vend_id}</span>
                </div>
            )
        },
        { header: 'TOTAL (DPP)', accessor: 'total_dpp', render: (item) => <span className="font-mono font-bold text-xs">Rp {Number(item.total_dpp || 0).toLocaleString('id-ID')}</span> },
        { header: 'PPH', accessor: 'pph_rate', render: (item) => <span className="font-mono text-xs">{Number(item.pph_rate || 0).toFixed(2)}%</span> },
        { header: 'PPN', accessor: 'ppn_rate', render: (item) => <span className="font-mono text-xs">{Number(item.ppn_rate || 0).toFixed(2)}%</span> },
        { header: 'TOTAL TAGIHAN', accessor: 'total_tagihan', render: (item) => <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 text-xs">Rp {Number(item.total_tagihan || 0).toLocaleString('id-ID')}</span> },
        { header: 'TERBAYAR', accessor: 'total_bayar', render: (item) => <span className="font-mono font-bold text-blue-600 dark:text-blue-400 text-xs">Rp {Number(item.total_bayar || 0).toLocaleString('id-ID')}</span> },
        { header: 'JENIS', accessor: 'jenis', render: (item) => <span className="text-xs font-mono">{item.jenis || '-'}</span> },
        {
            header: 'STATUS',
            accessor: 'delete_yn',
            render: (item) => {
                if (item.delete_yn === 'Y') return <span className="px-2 py-0.5 text-[10px] font-bold bg-red-100 text-red-600 rounded">BATAL</span>;
                if (item.posting_yn === 'Y') return <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-600 rounded">POSTING</span>;
                return <span className="px-2 py-0.5 text-[10px] font-bold bg-slate-100 text-slate-600 rounded">DRAFT</span>;
            }
        },
        { header: 'NO. KWITANSI', accessor: 'no_kw', render: (item) => <span className="font-mono text-xs">{item.no_kw || '-'}</span> },
        { header: 'NO. JURNAL', accessor: 'no_jurnal', render: (item) => <span className="font-mono text-xs text-purple-600 dark:text-purple-400">{item.no_jurnal || '-'}</span> },
        {
            header: 'ACTION',
            accessor: 'actions',
            render: (item) => (
                <div className="flex items-center justify-center gap-1.5">
                    {item.delete_yn !== 'Y' && (
                        item.posting_yn === 'Y' ? (
                            <button
                                type="button"
                                onClick={() => handleUnposting(item.invoice_id)}
                                className="px-2 py-1 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-100 cursor-pointer"
                            >
                                Unposting
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => handlePosting(item.invoice_id)}
                                className="px-2 py-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 cursor-pointer"
                            >
                                Posting
                            </button>
                        )
                    )}
                    <button
                        type="button"
                        onClick={() => handlePrint(item)}
                        className="p-1.5 bg-sky-50 text-sky-600 border border-sky-200 rounded-lg hover:bg-sky-100 cursor-pointer"
                        title="Cetak"
                    >
                        <Printer size={13} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="p-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
                        title="Edit"
                    >
                        <SquarePen size={13} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer"
                        title="Hapus / Batalkan"
                    >
                        <Trash2 size={13} />
                    </button>
                </div>
            )
        }
    ];

    const inputCls = isDarkMode
        ? 'w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-900 text-white outline-none focus:border-blue-500 transition'
        : 'w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-800 outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition';

    const readOnlyCls = isDarkMode
        ? 'w-full px-3 py-2 border border-gray-700 rounded-lg bg-gray-700 text-gray-300 font-mono'
        : 'w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 text-slate-600 font-mono';

    const labelCls = isDarkMode
        ? 'font-bold text-gray-300 block mb-1'
        : 'font-bold text-slate-700 block mb-1';

    const cardCls = isDarkMode
        ? 'p-2.5 bg-gray-900 border border-gray-700 rounded-lg'
        : 'p-2.5 bg-slate-50 border border-slate-200 rounded-lg';

    const modalElement = isModalOpen ? (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" style={{ zIndex: 99999 }}>
            <div className={`w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl shadow-2xl ${isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-slate-800'}`}>
                {/* Header */}
                <div className={`px-6 py-4 border-b flex items-center justify-between sticky top-0 z-10 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-200'}`}>
                    <div className="flex items-center gap-2">
                        <h2 className="text-sm font-black uppercase tracking-wider">
                            {isEditMode ? `EDIT INVOICE VENDOR — ${formData.invoice_id}` : 'TAMBAH INVOICE VENDOR'}
                        </h2>
                        {isLocked && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200 rounded">
                                <Lock size={11} /> READ-ONLY
                            </span>
                        )}
                    </div>
                    <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSave} className="p-6 space-y-5 text-xs">
                    {/* Header Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <label className={labelCls}>No. Invoice (Auto jika kosong)</label>
                            <input
                                type="text"
                                disabled={isEditMode || isLocked}
                                placeholder="Otomatis dari sistem"
                                value={formData.invoice_id}
                                onChange={(e) => setFormData(p => ({ ...p, invoice_id: e.target.value }))}
                                className={isEditMode || isLocked ? readOnlyCls : `${inputCls} font-mono`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Tanggal Invoice *</label>
                            <input
                                type="date"
                                required
                                disabled={isLocked}
                                value={formData.tanggal}
                                onChange={(e) => setFormData(p => ({ ...p, tanggal: e.target.value, tanggal_jt: addDays(e.target.value, 14) }))}
                                className={`${inputCls} font-mono`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Tanggal Jatuh Tempo *</label>
                            <input
                                type="date"
                                required
                                disabled={isLocked}
                                value={formData.tanggal_jt}
                                onChange={(e) => setFormData(p => ({ ...p, tanggal_jt: e.target.value }))}
                                className={`${inputCls} font-mono`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Jenis *</label>
                            <select
                                required
                                disabled={isLocked}
                                value={formData.jenis}
                                onChange={(e) => setFormData(p => ({ ...p, jenis: e.target.value }))}
                                className={inputCls}
                            >
                                <option value="1">1 - Pembelian</option>
                                <option value="2">2 - Jasa</option>
                                <option value="3">3 - Lainnya</option>
                            </select>
                        </div>

                        <div>
                            <label className={labelCls}>Vendor ID</label>
                            <input type="text" readOnly value={formData.vend_id} className={readOnlyCls} />
                        </div>
                        <div className="md:col-span-2">
                            <label className={labelCls}>Nama Vendor *</label>
                            <select
                                required
                                disabled={isLocked}
                                value={formData.vend_id}
                                onChange={(e) => {
                                    const v = vendors.find(x => x.vend_id === e.target.value);
                                    setFormData(p => ({ ...p, vend_id: e.target.value, vend_name: v ? v.vend_name : '' }));
                                }}
                                className={`${inputCls} font-bold uppercase`}
                            >
                                <option value="">-- Pilih Vendor --</option>
                                {vendors.map(v => (
                                    <option key={v.vend_id} value={v.vend_id}>{v.vend_name}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className={labelCls}>No. Jurnal</label>
                            <input
                                type="text"
                                readOnly
                                value={formData.no_jurnal || '-'}
                                className={`${readOnlyCls} text-indigo-600 font-bold`}
                            />
                        </div>

                        <div>
                            <label className={labelCls}>No. Kwitansi *</label>
                            <input
                                type="text"
                                required
                                disabled={isLocked}
                                maxLength={20}
                                value={formData.no_kw}
                                onChange={(e) => setFormData(p => ({ ...p, no_kw: e.target.value }))}
                                className={`${inputCls} font-mono`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Faktur Pajak</label>
                            <input
                                type="text"
                                disabled={isLocked}
                                maxLength={50}
                                value={formData.fkt_pajak}
                                onChange={(e) => setFormData(p => ({ ...p, fkt_pajak: e.target.value }))}
                                className={`${inputCls} font-mono`}
                            />
                        </div>
                        <div className="relative">
                            <label className={labelCls}>Nama Biaya / Keterangan</label>
                            <input
                                type="text"
                                disabled={isLocked}
                                placeholder="Ketik min. 3 huruf cari COA..."
                                value={formData.keterangan}
                                onChange={(e) => handleKeteranganChange(e.target.value)}
                                className={inputCls}
                            />
                            {showCoaDrop && coaSuggestions.length > 0 && (
                                <div className={`absolute left-0 right-0 mt-1 max-h-48 overflow-y-auto border rounded-lg shadow-lg z-50 ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'}`}>
                                    {coaSuggestions.map((c, idx) => {
                                        const code = c.ca_id || c.kode_akun || c.acc_code || c.code || '';
                                        const name = c.ca_name || c.keterangan || c.nama_akun || c.acc_name || c.name || '';
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => {
                                                    setFormData(p => ({ ...p, cb_id: code, keterangan: name }));
                                                    setShowCoaDrop(false);
                                                }}
                                                className={`w-full text-left px-3 py-2 border-b cursor-pointer ${isDarkMode ? 'border-gray-700 hover:bg-gray-700' : 'border-slate-100 hover:bg-blue-50'}`}
                                            >
                                                <div className="font-mono font-bold text-blue-600">{code}</div>
                                                <div className="text-[11px]">{name}</div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                        <div>
                            <label className={labelCls}>Cashbank / COA ID *</label>
                            <input type="text" readOnly required value={formData.cb_id} className={readOnlyCls} />
                        </div>
                    </div>

                    {/* Pajak Inputs */}
                    <div className={`grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t ${isDarkMode ? 'border-gray-700' : 'border-slate-200'}`}>
                        <div>
                            <label className={labelCls}>PPh (%)</label>
                            <input
                                type="number" step="0.01" min="0" max="100"
                                disabled={isLocked}
                                value={formData.pph_rate}
                                onChange={(e) => setFormData(p => ({ ...p, pph_rate: clampPct(e.target.value) }))}
                                className={`${inputCls} font-mono text-right`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>PPN (%)</label>
                            <input
                                type="number" step="0.01" min="0" max="100"
                                disabled={isLocked}
                                value={formData.ppn_rate}
                                onChange={(e) => setFormData(p => ({ ...p, ppn_rate: clampPct(e.target.value) }))}
                                className={`${inputCls} font-mono text-right`}
                            />
                        </div>
                        <div>
                            <label className={labelCls}>Pajak Lainnya (%)</label>
                            <input
                                type="number" step="0.01" min="0" max="100"
                                disabled={isLocked}
                                value={formData.tax_lain_rate}
                                onChange={(e) => setFormData(p => ({ ...p, tax_lain_rate: clampPct(e.target.value) }))}
                                className={`${inputCls} font-mono text-right`}
                            />
                        </div>
                    </div>

                    {/* Ringkasan Pajak */}
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 font-mono text-right">
                        <div className={cardCls}>
                            <div className="text-[10px] text-slate-500">Subtotal (DPP)</div>
                            <div className="font-bold">{totalDPP.toLocaleString('id-ID', { minimumFractionDigits: 2 })}</div>
                        </div>
                        <div className={cardCls}>
                            <div className="text-[10px] text-slate-500">PPh (Rp)</div>
                            <div className="font-bold text-rose-600">-{pphAmt.toLocaleString('id-ID', { minimumFractionDigits: 2 })}</div>
                        </div>
                        <div className={cardCls}>
                            <div className="text-[10px] text-slate-500">PPN (Rp)</div>
                            <div className="font-bold text-blue-600">+{ppnAmt.toLocaleString('id-ID', { minimumFractionDigits: 2 })}</div>
                        </div>
                        <div className={cardCls}>
                            <div className="text-[10px] text-slate-500">Pajak Lain (Rp)</div>
                            <div className="font-bold">{taxLainAmt.toLocaleString('id-ID', { minimumFractionDigits: 2 })}</div>
                        </div>
                        <div className={`p-2.5 border rounded-lg ${isDarkMode ? 'bg-emerald-950 border-emerald-800' : 'bg-emerald-50 border-emerald-200'}`}>
                            <div className={`text-[10px] ${isDarkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>Total Setelah Pajak</div>
                            <div className={`font-black ${isDarkMode ? 'text-emerald-300' : 'text-emerald-700'}`}>
                                {totalAfterTax.toLocaleString('id-ID', { minimumFractionDigits: 2 })}
                            </div>
                        </div>
                    </div>

                    {/* Detail Invoice Table */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <span className={`font-black uppercase ${isDarkMode ? 'text-gray-200' : 'text-slate-700'}`}>Detail Invoice</span>
                            {!isLocked && (
                                <button type="button" onClick={addDetailRow} className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer">
                                    <Plus size={14} /> Tambah Baris
                                </button>
                            )}
                        </div>
                        <div className={`overflow-x-auto border rounded-xl ${isDarkMode ? 'border-gray-700' : 'border-slate-200'}`}>
                            <table className="w-full text-[11px]">
                                <thead className={`uppercase ${isDarkMode ? 'bg-gray-700 text-gray-200' : 'bg-slate-100 text-slate-700'}`}>
                                    <tr>
                                        <th className="p-2 text-left w-[30%]">Nama Item</th>
                                        <th className="p-2 text-right w-[10%]">Qty</th>
                                        <th className="p-2 text-right w-[15%]">Harga</th>
                                        <th className="p-2 text-right w-[15%]">Subtotal</th>
                                        <th className="p-2 text-left w-[22%]">Keterangan</th>
                                        <th className="p-2 text-center w-[8%]">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {formData.details.length === 0 ? (
                                        <tr><td colSpan={6} className="p-4 text-center text-slate-400">Belum ada baris detail.</td></tr>
                                    ) : (
                                        formData.details.map((row, idx) => (
                                            <tr key={idx} className={`border-t ${isDarkMode ? 'border-gray-700' : 'border-slate-200'}`}>
                                                <td className="p-1.5">
                                                    <input
                                                        type="text" disabled={isLocked} value={row.item_name}
                                                        onChange={(e) => updateDetailRow(idx, 'item_name', e.target.value)}
                                                        className={`w-full px-2 py-1 border rounded outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'}`}
                                                    />
                                                </td>
                                                <td className="p-1.5">
                                                    <input
                                                        type="number" step="0.01" min="0" disabled={isLocked} value={row.qty}
                                                        onChange={(e) => updateDetailRow(idx, 'qty', e.target.value)}
                                                        className={`w-full px-2 py-1 border rounded text-right font-mono outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'}`}
                                                    />
                                                </td>
                                                <td className="p-1.5">
                                                    <input
                                                        type="number" step="0.01" min="0" disabled={isLocked} value={row.price}
                                                        onChange={(e) => updateDetailRow(idx, 'price', e.target.value)}
                                                        className={`w-full px-2 py-1 border rounded text-right font-mono outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'}`}
                                                    />
                                                </td>
                                                <td className="p-1.5 text-right font-mono font-bold">
                                                    {((parseFloat(row.qty) || 0) * (parseFloat(row.price) || 0)).toLocaleString('id-ID', { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="p-1.5">
                                                    <input
                                                        type="text" disabled={isLocked} value={row.keterangan}
                                                        onChange={(e) => updateDetailRow(idx, 'keterangan', e.target.value)}
                                                        className={`w-full px-2 py-1 border rounded outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-800'}`}
                                                    />
                                                </td>
                                                <td className="p-1.5 text-center">
                                                    {!isLocked && (
                                                        <button type="button" onClick={() => removeDetailRow(idx)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer">
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Footer Buttons */}
                    <div className={`flex flex-wrap items-center justify-between gap-3 pt-4 border-t ${isDarkMode ? 'border-gray-700' : 'border-slate-200'}`}>
                        <div className="flex items-center gap-2">
                            {isEditMode && formData.delete_yn !== 'Y' && (
                                isLocked ? (
                                    <button type="button" onClick={() => handleUnposting(formData.invoice_id)} className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg cursor-pointer">
                                        UNPOSTING
                                    </button>
                                ) : (
                                    <button type="button" onClick={() => handlePosting(formData.invoice_id)} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer">
                                        POSTING
                                    </button>
                                )
                            )}
                            {isEditMode && (
                                <button type="button" onClick={() => handlePrint(formData)} className="inline-flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg cursor-pointer">
                                    <Printer size={14} /> CETAK
                                </button>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <button type="button" onClick={() => setIsModalOpen(false)} className={`px-5 py-2 border font-bold rounded-lg cursor-pointer ${isDarkMode ? 'border-gray-600 text-gray-200 hover:bg-gray-700' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
                                {isLocked ? 'TUTUP' : 'BATAL'}
                            </button>
                            {!isLocked && (
                                <button type="submit" disabled={saving} className="px-6 py-2 bg-indigo-900 hover:bg-indigo-950 text-white font-bold rounded-lg shadow-md cursor-pointer disabled:opacity-60">
                                    {saving ? 'MENYIMPAN...' : (isEditMode ? 'UPDATE INVOICE' : 'SIMPAN INVOICE')}
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </div>
    ) : null;

    return (
        <div className="space-y-3">
            {showFilter && (
                <div className={`p-5 rounded-2xl border shadow-sm transition-all ${isDarkMode ? 'bg-gray-800 border-gray-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`}>
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-200 dark:border-gray-700 mb-4">
                        <Filter size={18} className="text-blue-600" />
                        <h3 className="text-xs font-black uppercase tracking-wider">Filter Parameter Invoice Vendor</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-bold">
                        <div className="space-y-1.5 md:col-span-2">
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                                <input type="checkbox" checked={filterState.useTanggal} onChange={(e) => setFilterState(p => ({ ...p, useTanggal: e.target.checked }))} className="w-4 h-4 rounded text-blue-600 cursor-pointer" />
                                <span>TANGGAL INVOICE</span>
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <input type="date" disabled={!filterState.useTanggal} value={filterState.startDate} onChange={(e) => setFilterState(p => ({ ...p, startDate: e.target.value }))} className={`w-full p-2 border rounded-xl font-mono outline-none ${!filterState.useTanggal ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-gray-700' : ''} ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`} />
                                <input type="date" disabled={!filterState.useTanggal} value={filterState.endDate} onChange={(e) => setFilterState(p => ({ ...p, endDate: e.target.value }))} className={`w-full p-2 border rounded-xl font-mono outline-none ${!filterState.useTanggal ? 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-gray-700' : ''} ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`} />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="flex items-center gap-1.5"><Building2 size={14} className="text-slate-400" /><span>CABANG / AGEN</span></label>
                            <select value={filterState.cabang} onChange={(e) => setFilterState(p => ({ ...p, cabang: e.target.value }))} className={`w-full p-2 border rounded-xl outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`}>
                                <option value="ALL">-- SEMUA CABANG --</option>
                                {agens.map(a => <option key={a.agen_id} value={a.agen_id}>{a.agen_nama}</option>)}
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label>STATUS POSTING</label>
                            <select value={filterState.postingYN} onChange={(e) => setFilterState(p => ({ ...p, postingYN: e.target.value }))} className={`w-full p-2 border rounded-xl outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`}>
                                <option value="ALL">-- SEMUA STATUS --</option>
                                <option value="Y">POSTING (Y)</option>
                                <option value="N">BELUM POSTING (N)</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <label>NO. INVOICE</label>
                            <input type="text" placeholder="Ketik No. Invoice..." value={filterState.noInvoice} onChange={(e) => setFilterState(p => ({ ...p, noInvoice: e.target.value }))} className={`w-full p-2 border rounded-xl font-mono outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`} />
                        </div>

                        <div className="space-y-1.5">
                            <label>NO. KWITANSI</label>
                            <input type="text" placeholder="Ketik No. Kwitansi..." value={filterState.noKW} onChange={(e) => setFilterState(p => ({ ...p, noKW: e.target.value }))} className={`w-full p-2 border rounded-xl font-mono outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`} />
                        </div>

                        <div className="space-y-1.5 md:col-span-2">
                            <label className="flex items-center gap-1.5"><Users size={14} className="text-slate-400" /><span>NAMA VENDOR</span></label>
                            <input type="text" placeholder="Cari nama vendor..." value={filterState.vendorName} onChange={(e) => setFilterState(p => ({ ...p, vendorName: e.target.value }))} className={`w-full p-2 border rounded-xl outline-none ${isDarkMode ? 'bg-gray-900 border-gray-600 text-white' : 'bg-white border-slate-300 text-slate-900'}`} />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-4 mt-4 border-t border-slate-200 dark:border-gray-700">
                        <button type="button" onClick={handleResetFilter} className="px-4 py-2 border border-slate-300 rounded-xl font-bold text-xs flex items-center gap-1.5 text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-gray-700 cursor-pointer">
                            <RotateCcw size={14} /> Reset Filter
                        </button>
                        <button type="button" onClick={fetchInvoiceVendor} className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl text-xs flex items-center gap-1.5 shadow-sm cursor-pointer">
                            <Search size={14} /> Terapkan Filter
                        </button>
                    </div>
                </div>
            )}

            <DataTableTemplate
                title="INVOICE VENDOR"
                columns={columns}
                data={data}
                loading={loading}
                isDarkMode={isDarkMode}
                onAdd={handleAdd}
                onFilter={() => setShowFilter(prev => !prev)}
            />

            {modalElement && ReactDOM.createPortal(modalElement, document.body)}
        </div>
    );
};

export default InvoiceVendor;