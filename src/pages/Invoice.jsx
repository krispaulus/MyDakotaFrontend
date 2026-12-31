import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import {
    Filter, CheckCircle2, XCircle, Search, RefreshCw, Printer,
    X, Plus, Trash2, FileText, Calendar, CheckSquare, Square,
    Download, Lock, Unlock, ArrowRight, Edit3
} from 'lucide-react';
import Swal from 'sweetalert2';
import dakotaLogo from '../assets/logo.png';

function terbilangIndonesia(angka) {
    const bilangan = Math.floor(Math.abs(Number(angka) || 0));
    const kata = ['', 'SATU', 'DUA', 'TIGA', 'EMPAT', 'LIMA', 'ENAM', 'TUJUH', 'DELAPAN', 'SEMBILAN', 'SEPULUH', 'SEBELAS'];

    if (bilangan < 12) {
        return kata[bilangan];
    } else if (bilangan < 20) {
        return terbilangIndonesia(bilangan - 10) + ' BELAS';
    } else if (bilangan < 100) {
        return terbilangIndonesia(Math.floor(bilangan / 10)) + ' PULUH ' + kata[bilangan % 10];
    } else if (bilangan < 200) {
        return 'SERATUS ' + terbilangIndonesia(bilangan - 100);
    } else if (bilangan < 1000) {
        return terbilangIndonesia(Math.floor(bilangan / 100)) + ' RATUS ' + terbilangIndonesia(bilangan % 100);
    } else if (bilangan < 2000) {
        return 'SERIBU ' + terbilangIndonesia(bilangan - 1000);
    } else if (bilangan < 1000000) {
        return terbilangIndonesia(Math.floor(bilangan / 1000)) + ' RIBU ' + terbilangIndonesia(bilangan % 1000);
    } else if (bilangan < 1000000000) {
        return terbilangIndonesia(Math.floor(bilangan / 1000000)) + ' JUTA ' + terbilangIndonesia(bilangan % 1000000);
    } else if (bilangan < 1000000000000) {
        return terbilangIndonesia(Math.floor(bilangan / 1000000000)) + ' MILYAR ' + terbilangIndonesia(bilangan % 1000000000);
    }
    return '';
}

// Helper format tanggal Indonesia formal (contoh: 29 September 2026)
function formatTanggalIndonesia(dateStr) {
    if (!dateStr) return '-';
    const dateObj = new Date(dateStr);
    if (isNaN(dateObj.getTime())) return dateStr;

    const bulanIndo = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const d = String(dateObj.getDate()).padStart(2, '0');
    const m = bulanIndo[dateObj.getMonth()];
    const y = dateObj.getFullYear();

    return `${d} ${m} ${y}`;
}

// Helper standarisasi Nomor Kwitansi Resmi: [urut 4 digit]/DLI/[agen 3 digit]/[bulan 2 digit]/[tahun 2 digit]
function formatNomorKwitansiResmi(rawNoKW, rawInvoiceId, rawDate) {
    if (rawNoKW && String(rawNoKW).trim() !== '' && String(rawNoKW).trim() !== '-') {
        return String(rawNoKW).trim().replace(/\/OTA\//g, '/001/');
    }
    if (!rawInvoiceId) return '-';

    const clean = String(rawInvoiceId).trim();
    const d = rawDate ? new Date(rawDate) : new Date();
    let mm = String(d.getMonth() + 1).padStart(2, '0');
    let yy = String(d.getFullYear()).slice(-2);
    let agen = '001';
    let urut = '0001';

    if (clean.includes('/FP')) {
        const parts = clean.split('/');
        if (parts[0].length >= 7) {
            agen = parts[0].slice(0, 3);
            urut = parts[0].slice(3);
        }
        if (parts.length >= 3) {
            mm = parts[1];
            yy = parts[2].slice(-2);
        }
    } else {
        const digits = clean.replace(/\D/g, '');
        if (digits.length >= 11) {
            agen = digits.slice(0, 3);
            mm = digits.slice(3, 5);
            yy = digits.slice(5, 7);
            urut = digits.slice(7);
        } else if (digits.length >= 7) {
            agen = digits.slice(0, 3);
            urut = digits.slice(3, 7);
        }
    }

    return `${urut.padStart(4, '0')}/DLI/${agen}/${mm}/${yy}`;
}

// Helper standarisasi Nomor Invoice: pertahankan ID asli dari DB agar tidak bentrok antara migrasi 11-digit dan format /FP
// Helper kunci format Nomor Invoice resmi: [agen3digit][urut4digit]/[MM]/[YYYY]/FP
function formatNomorInvoiceResmi(rawId, rawDate, fallbackAgenId = '') {
    if (!rawId) return '-';
    const clean = String(rawId).trim();

    if (clean.includes('/FP')) return clean;

    const digits = clean.replace(/\D/g, '');
    if (digits.length === 11) {
        const agen = digits.slice(0, 3);
        const mm = digits.slice(3, 5);
        const yy = digits.slice(5, 7);
        const urut = digits.slice(7, 11);
        return `${agen}${urut}/${mm}/20${yy}/FP`;
    }

    if (digits.length >= 7) {
        const d = rawDate ? new Date(rawDate) : new Date();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yyyy = String(d.getFullYear());
        const agen = digits.slice(0, 3);
        const urut = digits.slice(-4);
        return `${agen}${urut}/${mm}/${yyyy}/FP`;
    }

    return clean;
}

const UnbilledBTTRow = React.memo(({ btt, isChecked, isAlreadyPosted, onToggle }) => {
    const cleanId = String(btt.bttt_id || '').trim();
    return (
        <tr className={`transition-colors ${isChecked ? 'bg-emerald-50/70 font-semibold' : 'hover:bg-sky-50/50'}`}>
            <td className="p-2 font-mono text-sky-700">{btt.bttt_id}</td>
            <td className="p-2 font-mono text-slate-700">{String(btt.bttt_tanggal).split('T')[0]}</td>
            <td className="p-2 text-slate-800">{btt.bttt_asalname}</td>
            <td className="p-2 text-slate-700">{btt.bttt_namabarang || '-'}</td>
            <td className="p-2 text-slate-700">{btt.bttt_tujuankota}</td>
            <td className="p-2 text-center font-mono">{btt.bttt_berat}</td>
            <td className="p-2 text-center font-mono">0</td>
            <td className="p-2 text-right font-mono">{Number(btt.bttt_harga || 0).toLocaleString('en-US')}</td>
            <td className="p-2 text-right font-mono">{Number(btt.bttt_biayapenerus || 0).toLocaleString('en-US')}</td>
            <td className="p-2 text-right font-mono font-bold text-rose-600">
                {Number(btt.subtotal || btt.bttt_harga || 0).toLocaleString('en-US')}
            </td>
            <td className="p-2 text-center">
                <input
                    type="checkbox"
                    disabled={isAlreadyPosted}
                    checked={isChecked}
                    onChange={() => onToggle(cleanId, isChecked)}
                    className={`w-4 h-4 rounded ${isAlreadyPosted ? 'cursor-not-allowed opacity-40' : 'text-emerald-600 cursor-pointer accent-emerald-600'}`}
                />
            </td>
        </tr>
    );
});

const Invoice = () => {
    const { isDarkMode } = useDarkMode();
    const now = new Date();
    const threeDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3).toISOString().split('T')[0];
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const today = now.toISOString().split('T')[0];

    const [cabangList, setCabangList] = useState([]);
    const [custList, setCustList] = useState([]);
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showFilter, setShowFilter] = useState(true);

    const handleToggleSelectBTT = React.useCallback((cleanId, currentlyChecked) => {
        setNewInvoiceForm(prev => ({
            ...prev,
            selected_btts: currentlyChecked
                ? prev.selected_btts.filter(id => String(id).trim() !== cleanId)
                : [...prev.selected_btts, cleanId]
        }));
    }, []);

    // Dropdown Cetak di Kolom Aksi
    const [activePrintMenuId, setActivePrintMenuId] = useState(null);
    const [postedJournalId, setPostedJournalId] = useState('');

    // =========================================================================
    // HELPER: DETEKSI CABANG & STATUS HOLDING / PUSAT
    // =========================================================================
    function getActiveAgen() {
        const activeAgenId = localStorage.getItem('active_agen_id') || localStorage.getItem('agen_id') || '';
        const activeCabangId = localStorage.getItem('active_cabang_id') || localStorage.getItem('cabang_id') || '';
        const sessionCabangNama = localStorage.getItem('active_cabang_nama')
            || localStorage.getItem('cabang_nama')
            || localStorage.getItem('active_agen_nama')
            || '';

        if (sessionCabangNama) {
            return {
                id: activeCabangId || activeAgenId || '001',
                nama: sessionCabangNama.toUpperCase()
            };
        }

        const found = cabangList.find(c => {
            const cId = String(c.agen_id || c.AgenID || '').trim().toLowerCase();
            const cKode = String(c.agen_kode || c.AgenKode || '').trim().toLowerCase();
            const cNama = String(c.agen_nama || c.AgenNama || '').trim().toLowerCase();
            const targetAgen = activeAgenId.trim().toLowerCase();
            const targetCabang = activeCabangId.trim().toLowerCase();

            return (
                (targetAgen && (cId === targetAgen || cKode === targetAgen || cNama.includes(targetAgen))) ||
                (targetCabang && (cId === targetCabang || cKode === targetCabang || cNama.includes(targetCabang)))
            );
        });

        if (found) {
            return {
                id: String(found.agen_id || found.AgenID).padStart(3, '0'),
                nama: String(found.agen_nama || found.AgenNama).toUpperCase()
            };
        }

        if (activeAgenId && activeAgenId.toUpperCase().includes('PUSAT')) {
            return { id: '001', nama: 'PUSAT DAKOTA' };
        }

        return {
            id: (activeCabangId || activeAgenId || '001').padStart(3, '0'),
            nama: activeAgenId ? `AGEN ${activeAgenId.toUpperCase()}` : 'PUSAT DAKOTA'
        };
    }

    function canAccessAllCabangInvoice() {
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

        // Daftar akun/jabatan yang diizinkan akses semua cabang (sesuaikan dengan username/role di DB)
        const allowedUsernames = ['TRI', 'TRISUGIARTI', 'KEPALA_KEUANGAN', 'KEPALAKET', 'KADEP_KEUANGAN'];
        const isTri = allowedUsernames.some(u => username === u) || username.includes('TRI') || nama.includes('TRI SUGIARTI');
        const isKepalaKeuangan =
            allowedUsernames.some(u => username === u) ||
            role.includes('KEPALA KEUANGAN') ||
            role.includes('HEAD OF FINANCE') ||
            role.includes('MANAGER KEUANGAN') ||
            nama.includes('KEPALA KEUANGAN');

        return isTri || isKepalaKeuangan;
    }

    const currentActiveAgen = getActiveAgen();
    const isHoldingUser =
        String(currentActiveAgen.nama || '').toUpperCase().includes('HOLDING') ||
        (!currentActiveAgen.id && !currentActiveAgen.nama) ||
        canAccessAllCabangInvoice();

    // Filter Utama Dashboard
    // const [startDate, setStartDate] = useState(firstDay);
    const [startDate, setStartDate] = useState(firstDay);
    const [endDate, setEndDate] = useState(today);
    const [bypassTanggal, setBypassTanggal] = useState(false);
    const [selectedCabang, setSelectedCabang] = useState(isHoldingUser ? '' : currentActiveAgen.id);
    const [selectedJenis, setSelectedJenis] = useState('');
    const [selectedTerbayar, setSelectedTerbayar] = useState('');
    const [searchCustomer, setSearchCustomer] = useState('');
    const [showFilterCustDropdown, setShowFilterCustDropdown] = useState(false);
    const [filterCustSuggestions, setFilterCustSuggestions] = useState([]);
    const [searchInvoice, setSearchInvoice] = useState('');
    const [searchKwitansi, setSearchKwitansi] = useState('');
    const [searchBTT, setSearchBTT] = useState('');
    const [searchCustQuery, setSearchCustQuery] = useState('');
    const [showCustDropdown, setShowCustDropdown] = useState(false);
    const [searchingCust, setSearchingCust] = useState(false);

    useEffect(() => {
        const query = searchCustQuery.trim();
        if (query.length < 2) return;

        const delayDebounce = setTimeout(async () => {
            setSearchingCust(true);
            try {
                const token = localStorage.getItem('token');
                // Bersihkan titik agar "PT." dan "PT " sama-sama terbaca
                const cleanKeyword = query.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();

                const res = await api.get(`/customer?search=${encodeURIComponent(cleanKeyword)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });

                const resultList = res.data?.data || [];
                setCustList(resultList);
            } catch (err) {
                console.warn("Gagal live search customer:", err);
            } finally {
                setSearchingCust(false);
            }
        }, 300);

        return () => clearTimeout(delayDebounce);
    }, [searchCustQuery]);

    useEffect(() => {
        if (!isHoldingUser && currentActiveAgen.id) {
            setSelectedCabang(currentActiveAgen.id);
        }
    }, [isHoldingUser, currentActiveAgen.id, cabangList]);

    useEffect(() => {
        const handleOutsideClick = () => setActivePrintMenuId(null);
        window.addEventListener('click', handleOutsideClick);
        return () => window.removeEventListener('click', handleOutsideClick);
    }, []);

    useEffect(() => {
        const query = searchCustomer.trim();
        if (query.length < 2) {
            setFilterCustSuggestions([]);
            return;
        }

        // Filter instan dari cache custList yang sudah ada
        const cleanQ = query.replace(/\./g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
        const localMatches = custList
            .filter(c => {
                const name = String(c.cust_name || c.CustName || '').toLowerCase();
                const id = String(c.cust_id || c.CustID || '').toLowerCase();
                return name.includes(cleanQ) || id.includes(cleanQ);
            })
            .slice(0, 15);
        setFilterCustSuggestions(localMatches);

        // Lengkapi dengan live search ke server
        const delayDebounce = setTimeout(async () => {
            try {
                const token = localStorage.getItem('token');
                const cleanKeyword = query.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
                const res = await api.get(`/customer?search=${encodeURIComponent(cleanKeyword)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const resultList = res.data?.data || [];
                if (resultList.length > 0) {
                    setFilterCustSuggestions(resultList.slice(0, 20));
                }
            } catch (err) {
                console.warn("Gagal live search filter customer:", err);
            }
        }, 300);

        return () => clearTimeout(delayDebounce);
    }, [searchCustomer]);

    // =========================================================================
    // STATE MODAL BUAT INVOICE BARU
    // =========================================================================
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [addStep, setAddStep] = useState(1);
    const [bttStartDate, setBttStartDate] = useState(firstDay);
    const [bttEndDate, setBttEndDate] = useState(today);
    const [bttBypassTanggal, setBttBypassTanggal] = useState(true);
    const [bttDisplayType, setBttDisplayType] = useState('KREDIT');

    // Penanda invoice aktif yang baru tersimpan
    const [savedInvoiceId, setSavedInvoiceId] = useState(null);
    const [savedKwitansiNo, setSavedKwitansiNo] = useState(null);
    const [persistedSelectedBtts, setPersistedSelectedBtts] = useState([]);
    const [removedBttIds, setRemovedBttIds] = useState([]);

    const [newInvoiceForm, setNewInvoiceForm] = useState({
        artih_tanggal: today,
        artih_tgltempo: today,
        artih_custid: '',
        artih_custname: '',
        artih_agenid: currentActiveAgen.id,
        artih_agenname: currentActiveAgen.nama,
        artih_jenis: 'K',
        artih_fktpajak: '010.',
        artih_keterangan: '',
        selected_btts: []
    });

    const [unbilledBTTList, setUnbilledBTTList] = useState([]);
    const [loadingUnbilled, setLoadingUnbilled] = useState(false);

    // Modal Edit Invoice dari List
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [activeInvoice, setActiveInvoice] = useState(null);
    const [activeBTTList, setActiveBTTList] = useState([]);

    const fetchOptions = async () => {
        try {
            const token = localStorage.getItem('token');
            const resCabang = await api.get('/gl/agen-ca?stt=', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCabangList(resCabang.data?.data || []);
        } catch (err) {
            console.error("Gagal load opsi filter:", err);
        }
    };

    const fetchInvoiceList = async (overrideCabang = null) => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const limitRows = (searchInvoice || searchKwitansi || searchBTT || searchCustomer) ? 500 : 200;
            let url = `/piutang/invoice?pt_id=${ptId}&bypass_tanggal=${bypassTanggal}&limit=${limitRows}`;

            const activeAgen = getActiveAgen();
            const holding =
                String(activeAgen.nama || '').toUpperCase().includes('HOLDING') ||
                (!activeAgen.id && !activeAgen.nama) ||
                canAccessAllCabangInvoice();
            const effectiveCabang = overrideCabang !== null
                ? overrideCabang
                : (!holding ? activeAgen.id : selectedCabang);

            if (!bypassTanggal) {
                url += `&start_date=${startDate}&end_date=${endDate}`;
            }
            if (effectiveCabang) url += `&agen_id=${encodeURIComponent(effectiveCabang)}`;
            if (selectedJenis) url += `&jenis=${encodeURIComponent(selectedJenis)}`;
            if (selectedTerbayar) url += `&terbayar=${encodeURIComponent(selectedTerbayar)}`;
            if (searchCustomer) url += `&customer=${encodeURIComponent(searchCustomer)}`;
            if (searchInvoice) url += `&no_invoice=${encodeURIComponent(searchInvoice)}`;
            if (searchKwitansi) url += `&no_kwitansi=${encodeURIComponent(searchKwitansi)}`;
            if (searchBTT) url += `&no_btt=${encodeURIComponent(searchBTT)}`;

            const res = await api.get(url, { headers: { Authorization: `Bearer ${token}` } });
            setData(res.data?.data || []);
        } catch (err) {
            console.error("Gagal load daftar invoice:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOptions();
        fetchInvoiceList();

        const handleAgenSync = () => {
            const latestAgen = getActiveAgen();
            const holding =
                String(latestAgen.nama || '').toUpperCase().includes('HOLDING') ||
                (!latestAgen.id && !latestAgen.nama) ||
                canAccessAllCabangInvoice();
            const nextCabang = holding ? '' : latestAgen.id;
            setSelectedCabang(nextCabang);
            fetchInvoiceList(nextCabang);
        };

        window.addEventListener('storage', handleAgenSync);
        window.addEventListener('agen_changed', handleAgenSync);
        return () => {
            window.removeEventListener('storage', handleAgenSync);
            window.removeEventListener('agen_changed', handleAgenSync);
        };
    }, []);

    const handleApplyFilter = (e) => {
        if (e) e.preventDefault();
        fetchInvoiceList();
    };

    const handleResetFilter = () => {
        setStartDate(firstDay);
        setEndDate(today);
        setBypassTanggal(false);
        setSelectedCabang(isHoldingUser ? '' : currentActiveAgen.id);
        setSelectedJenis('');
        setSelectedTerbayar('');
        setSearchCustomer('');
        setSearchInvoice('');
        setSearchKwitansi('');
        setSearchBTT('');
        fetchInvoiceList();
    };

    // =========================================================================
    // MODAL BUAT INVOICE BARU (LANGKAH 1)
    // =========================================================================
    const handleAdd = () => {
        setPostedJournalId('');
        setActiveInvoice(null);
        setSavedInvoiceId(null);
        setSavedKwitansiNo(null);
        setPersistedSelectedBtts([]);
        setUnbilledBTTList([]);
        setSearchCustQuery('');
        setRemovedBttIds([]);
        setBttBypassTanggal(false);

        setNewInvoiceForm({
            artih_tanggal: today,
            artih_tgltempo: today,
            artih_custid: '',
            artih_custname: '',
            artih_agenid: currentActiveAgen.id,
            artih_agenname: currentActiveAgen.nama,
            artih_jenis: 'K',
            artih_fktpajak: '010.',
            artih_keterangan: '',
            selected_btts: []
        });

        setAddStep(1);
        setIsAddModalOpen(true);
    };
    // =========================================================================
    // 🖨️ CETAK SUMMARY REKAP FAKTUR
    // =========================================================================
    const handlePrintRekapRingkas = () => {
        const activeInvoices = data.filter(item => item.artih_delete !== 'Y');
        if (!activeInvoices || activeInvoices.length === 0) {
            Swal.fire('Peringatan', 'Tidak ada data invoice aktif untuk dicetak.', 'warning');
            return;
        }

        const printWindow = window.open('', '_blank', 'width=1200,height=800');
        if (!printWindow) return;

        let totalKoli = 0;
        let totalBerat = 0;
        let totalPacking = 0;
        let totalPenerus = 0;
        let totalBiayaKirim = 0;
        let grandTotal = 0;

        const rowsHtml = activeInvoices.map((item, idx) => {
            const total = Number(item.artih_total || 0);
            const berat = Number(item.artih_berat || item.total_berat || 0);
            const koli = Number(item.artih_koli || item.total_koli || 1);
            const penerus = Number(item.artih_penerus || item.total_penerus || 0);
            const packing = Number(item.artih_packing || item.total_packing || 0);
            const biayaKirim = total - penerus - packing;

            totalKoli += koli;
            totalBerat += berat;
            totalPenerus += penerus;
            totalPacking += packing;
            totalBiayaKirim += biayaKirim;
            grandTotal += total;

            return `
                <tr style=" font-size: 10px;">
                    <td style="border: 1px solid #333; padding: 4px; text-align: center;">${idx + 1}</td>
                    <td style="border: 1px solid #333; padding: 4px;">${formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal)}</td>
                    <td style="border: 1px solid #333; padding: 4px;">${item.cust_name || item.artih_custname || '-'}</td>
                    <td style="border: 1px solid #333; padding: 4px; font-weight: bold;">${item.bttt_id || item.artih_nobtt || '-'}</td>
                    <td style="border: 1px solid #333; padding: 4px; text-align: center;">${String(item.artih_tanggal || '').substring(0, 10)}</td>
                    <td style="border: 1px solid #333; padding: 4px;">${item.tujuan || item.artih_tujuan || '-'}</td>
                    <td style="border: 1px solid #333; padding: 4px;">${item.penerima || item.artih_penerima || '-'}</td>
                    <td style="border: 1px solid #333; padding: 4px; text-align: center;">${(item.bttt_via || '-').toUpperCase()}</td>
                    <td style="border: 1px solid #333; padding: 4px; text-align: center;">${koli}</td>
                    <td data-raw="${berat}" style="border: 1px solid #333; padding: 4px; text-align: right;">${berat.toLocaleString('en-US')}</td>
                    <td style="border: 1px solid #333; padding: 4px; text-align: right;">0</td>
                    <td style="border: 1px solid #333; padding: 4px; text-align: right;">${packing.toLocaleString('en-US')}</td>
                    <td style="border: 1px solid #333; padding: 4px; text-align: right;">${penerus.toLocaleString('en-US')}</td>
                    <td data-raw="${biayaKirim}" style="border: 1px solid #333; padding: 4px; text-align: right;">${biayaKirim.toLocaleString('en-US')}</td>
                    <td style="border: 1px solid #333; padding: 4px; text-align: right; font-weight: bold;">${total.toLocaleString('en-US')}</td>
                </tr>
            `;
        }).join('');

        //const headerFakturNo = activeInvoices[0]?.artih_id || '-';
        const headerFakturNo = formatNomorInvoiceResmi(activeInvoices[0]?.artih_id, activeInvoices[0]?.artih_tanggal);
        const headerKwitansiNo = activeInvoices[0]?.artih_nokw || '-';
        const headerCustomer = activeInvoices.length === 1 ? (activeInvoices[0]?.cust_name || activeInvoices[0]?.artih_custname) : 'SEMUA CUSTOMER (TERFILTER)';

        printWindow.document.open();
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>FAKTUR PENAGIHAN - DAKOTA LOGISTIK INDONESIA</title>
                <style>
                    @page { size: A4 landscape; margin: 8mm; }
                    body { font-family: Arial, sans-serif; font-size: 11px; margin: 0; padding: 10px; color: #000; }
                    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                    th { border: 1px solid #000; padding: 6px 3px; background-color: #cbd5e1; font-size: 9px; text-align: center; }
                    .btn-ctrl { padding: 7px 18px; font-weight: bold; border-radius: 6px; border: none; cursor: pointer; text-transform: uppercase; margin: 0 4px; }
                    @media print { .no-print { display: none !important; } }
                </style>
            </head>
            <body>
                <div class="no-print" style="margin-bottom: 12px; text-align: right;">
                    <button class="btn-ctrl" style="background:#16a34a; color:white;" onclick="window.print()">PRINT</button>
                    <button class="btn-ctrl" style="background:#e11d48; color:white;" onclick="window.close()">TUTUP</button>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #000; padding-bottom:6px;">
                    <div style="display:flex; align-items:center; gap:12px;">
                        <img src="${dakotaLogo}" alt="Logo Dakota" style="height:42px; object-fit:contain;" />
                        <div>
                            <h2 style="margin:0; font-size:14px; font-weight:900;">PT DAKOTA LOGISTIK INDONESIA</h2>
                            <div style="font-size:10px; color:#444;">Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi</div>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <h2 style="margin:0; font-size:15px; font-weight:900; text-decoration:underline;">FAKTUR PENAGIHAN</h2>
                        <div style="font-size:10px; font-weight:bold; margin-top:2px;">NO. FAKTUR: ${headerFakturNo}</div>
                        <div style="font-size:10px; color:#444;">NO. KWITANSI: ${headerKwitansiNo}</div>
                        <div style="font-size:10px; color:#444;">CUSTOMER: ${headerCustomer}</div>
                    </div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th style="width:3%;">NO</th>
                            <th style="width:11%;">NO. INVOICE</th>
                            <th style="width:14%;">NAMA CUSTOMER</th>
                            <th style="width:9%;">NO. BTT</th>
                            <th style="width:8%;">TANGGAL</th>
                            <th style="width:9%;">KOTA TUJUAN</th>
                            <th style="width:12%;">PENERIMA</th>
                            <th style="width:5%;">SERVICE</th>
                            <th style="width:4%;">KOLI</th>
                            <th style="width:5%;">BERAT</th>
                            <th style="width:4%;">UKURAN</th>
                            <th style="width:5%;">PACKING</th>
                            <th style="width:5%;">PENERUS</th>
                            <th style="width:6%;">BIAYA KIRIM</th>
                            <th style="width:8%;">TOTAL BIAYA</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                    <tfoot>
                        <tr style="background-color:#f1f5f9; font-weight:bold; font-family:monospace; font-size:10px;">
                            <td colspan="8" style="border:1px solid #333; padding:6px; text-align:center;">JUMLAH TOTAL :</td>
                            <td style="border:1px solid #333; padding:6px; text-align:center;">${totalKoli}</td>
                            <td style="border:1px solid #333; padding:6px; text-align:right;">${totalBerat.toLocaleString('en-US')}</td>
                            <td style="border:1px solid #333; padding:6px; text-align:right;">0</td>
                            <td style="border:1px solid #333; padding:6px; text-align:right;">${totalPacking.toLocaleString('en-US')}</td>
                            <td style="border:1px solid #333; padding:6px; text-align:right;">${totalPenerus.toLocaleString('en-US')}</td>
                            <td style="border:1px solid #333; padding:6px; text-align:right;">${totalBiayaKirim.toLocaleString('en-US')}</td>
                            <td style="border:1px solid #333; padding:6px; text-align:right; font-weight:900; color:#b91c1c;">${grandTotal.toLocaleString('en-US')}</td>
                        </tr>
                    </tfoot>
                </table>
            </body>
            </html>
        `);
        printWindow.document.close();
    };

    // =========================================================================
    // 🖨️ CETAK REKAP FAKTUR PAJAK (100% SESUAI KWITANSI PENAGIHAN)
    // =========================================================================
    const handlePrintRekapFakturPajak = () => {
        const activeInvoices = data.filter(item => item.artih_delete !== 'Y');
        if (!activeInvoices || activeInvoices.length === 0) {
            Swal.fire('Peringatan', 'Tidak ada data invoice aktif untuk dicetak.', 'warning');
            return;
        }

        if (!data || data.length === 0) {
            Swal.fire('Peringatan', 'Tidak ada data faktur untuk membuat rekap.', 'warning');
            return;
        }


        const printWindow = window.open('', '_blank', 'width=1350,height=850');
        if (!printWindow) return;

        let totalJasaKirim = 0;
        let totalPenerus = 0;
        let totalPacking = 0;
        let totalAsuransi = 0;
        let totalHargaJual = 0;
        let totalPPN = 0;
        let totalPiutang = 0;

        const rowsHtml = activeInvoices.map((item, idx) => {
            const piutangUsaha = Number(item.artih_total || 0);

            const rawFktPajak = String(item.artih_fktpajak || item.faktur_pajak_lengkap || '').trim();
            const noFakturPajakDisplay = (rawFktPajak && rawFktPajak !== '-')
                ? rawFktPajak
                : '-';

            const namaPelangganResmi = (
                (item.cust_npwp_name && String(item.cust_npwp_name).trim() !== '' && String(item.cust_npwp_name).trim() !== '-')
                    ? String(item.cust_npwp_name).trim()
                    : (item.cust_name || item.artih_custname || '-')
            );

            let hargaJual = Number(item.artih_dpp || 0);
            if (hargaJual <= 0 && piutangUsaha > 0) {
                hargaJual = Math.round((piutangUsaha / 1.011) * 100) / 100;
            }

            // 🌟 2. UTANG PPN (Persis Kwitansi Penagihan: 1.1% dari DPP)
            let utangPPN = Number(item.artih_ppn || 0);
            if (utangPPN <= 0 && hargaJual > 0) {
                utangPPN = Math.round((hargaJual * 0.011) * 100) / 100;
            }

            const penerus = Number(item.total_penerus || 0);
            const packing = Number(item.total_packing || 0);
            const asuransi = Number(item.total_asuransi || 0);
            const jasaKirim = Math.max(hargaJual - penerus - packing, 0);

            totalJasaKirim += jasaKirim;
            totalPenerus += penerus;
            totalPacking += packing;
            totalAsuransi += asuransi;
            totalHargaJual += hargaJual;
            totalPPN += utangPPN;
            totalPiutang += piutangUsaha;

            const noKwitansiDisplay = formatNomorKwitansiResmi(item.artih_nokw, item.artih_id, item.artih_tanggal);
            const noInvoiceDisplay = formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal, item.artih_agenid);

            // 🌟 3. ALAMAT LENGKAP (ALAMAT 1 + ALAMAT 2 DARI MASTER CUSTOMER)
            const a1 = (item.cust_alamat || item.cust_alamat1 || '').trim();
            const a2 = (item.cust_alamat2 || '').trim();
            const npwpCustomer = item.cust_npwp || '-';

            let alamatCustomer = a1;
            if (a2 !== '' && a2 !== '-') {
                alamatCustomer = a1 ? `${a1}, ${a2}` : a2;
            }
            if (!alamatCustomer) alamatCustomer = '-';


            return `
                <tr style="font-size: 10px; ">
                    <td style="border:1px solid #444; padding:3px; text-align:center;">${idx + 1}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:center; font-weight:bold; color:#0f172a;">${noFakturPajakDisplay}</td>
                    <td style="border:1px solid #444; padding:3px; font-weight:bold; color:#004b84;">${noKwitansiDisplay}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:center;">${String(item.artih_tanggal || '').substring(0, 10)}</td>
                    <td style="border:1px solid #444; padding:3px; font-weight:bold; color:#0284c7;">${noInvoiceDisplay}</td>
                    <td style="border:1px solid #444; padding:3px;">${namaPelangganResmi}</td>
                    <td style="border:1px solid #444; padding:3px; font-size:9px;">${alamatCustomer}</td>
                    <td style="border:1px solid #444; padding:3px; font-size:9px; text-align:center;">${npwpCustomer}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right;">${jasaKirim.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right;">0,00</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right;">${penerus.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right;">${packing.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right; font-weight:bold;">${hargaJual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right; font-weight:bold;">${hargaJual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right; color:#0f172a;">${utangPPN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right; font-weight:bold; color:#b91c1c;">${piutangUsaha.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right;">${hargaJual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="border:1px solid #444; padding:3px;">${item.cust_name || item.artih_custname || '-'}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:center;">${item.tgl_tukar_faktur || '-'}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:center;">${item.nama_tukar_faktur || '-'}</td>
                    <td style="border:1px solid #444; padding:3px; text-align:right;">${asuransi.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
            `;
        }).join('');

        printWindow.document.open();
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>REKAP FAKTUR PAJAK - DAKOTA LOGISTIK INDONESIA</title>
                <style>
                    @page { size: A3 landscape; margin: 8mm; }
                    body { font-family: Arial, sans-serif; font-size: 10px; margin: 10px; color: #000; }
                    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                    th { border: 1px solid #000; background: #cbd5e1; padding: 5px 2px; text-align:center; font-size:9px; }
                    .btn-print { background:#16a34a; color:#fff; border:none; padding:8px 18px; font-weight:bold; border-radius:6px; cursor:pointer; }
                    @media print { .no-print { display:none !important; } }
                </style>
            </head>
            <body>
                <div class="no-print" style="margin-bottom:12px; text-align:right;">
                    <button class="btn-print" onclick="window.print()">PRINT REKAP FAKTUR</button>
                    <button class="btn-print" style="background:#e11d48;" onclick="window.close()">TUTUP</button>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #000; padding-bottom:6px; margin-bottom:8px;">
                    <div style="display:flex; align-items:center; gap:12px;">
                        <img src="${dakotaLogo}" alt="Logo Dakota" style="height:42px; object-fit:contain;" />
                        <div>
                            <h2 style="margin:0; font-size:14px; font-weight:900;">PT DAKOTA LOGISTIK INDONESIA</h2>
                            <div style="font-size:10px; color:#444;">Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi</div>
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <h2 style="margin:0; font-size:16px; font-weight:900; letter-spacing:0.5px;">REKAP FAKTUR PAJAK</h2>
                        <div style="font-size:10px; font-weight:bold; color:#444; margin-top:2px;">Periode : ${startDate} - ${endDate}</div>
                    </div>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th rowspan="2" style="width:2%;">No</th>
                            <th colspan="4">FAKTUR PAJAK</th>
                            <th rowspan="2" style="width:12%;">CUSTOMER</th>
                            <th rowspan="2" style="width:14%;">ALAMAT</th>
                            <th rowspan="2" style="width:9%;">NPWP</th>
                            <th colspan="5">RINCIAN</th>
                            <th rowspan="2" style="width:6%;">Harga Jual</th>
                            <th rowspan="2" style="width:5%;">UTANG PPN</th>
                            <th rowspan="2" style="width:6%;">PIUTANG USAHA</th>
                            <th style="width:5%;">PPN</th>
                            <th rowspan="2" style="width:11%;">Nama di BTT</th>
                            <th colspan="2">TUKAR FAKTUR</th>
                            <th rowspan="2" style="width:3%;">Asuransi</th>
                        </tr>
                        <tr>
                            <th style="width:4%;">No. Faktur</th>
                            <th style="width:8%;">Kwitansi</th>
                            <th style="width:5%;">Tanggal</th>
                            <th style="width:8%;">No. Invoice</th>
                            <th style="width:5%;">Jasa Kirim</th>
                            <th style="width:3%;">Diskon</th>
                            <th style="width:3%;">Penerus</th>
                            <th style="width:3%;">Packing</th>
                            <th style="width:5%;">JUMLAH</th>
                            <th>DPP</th>
                            <th style="width:4%;">Tanggal</th>
                            <th style="width:5%;">Nama</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                    <tfoot>
                        <tr style="background:#cbd5e1; font-weight:bold; font-size:10px; font-family:monospace;">
                            <td colspan="8" style="border:1px solid #444; padding:5px; text-align:right;">TOTAL KESELURUHAN</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">${totalJasaKirim.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">0,00</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">${totalPenerus.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">${totalPacking.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">${totalHargaJual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">${totalHargaJual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">${totalPPN.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right; color:#b91c1c;">${totalPiutang.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">${totalHargaJual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td colspan="3" style="border:1px solid #444;"></td>
                            <td style="border:1px solid #444; padding:5px; text-align:right;">${totalAsuransi.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
                    </tfoot>
                </table>
            </body>
            </html>
        `);
        printWindow.document.close();
    };

    const loadUnbilledBTTByDate = async (custId, start, end, bypass, displayType, custNameParam, jenisParam) => {
        if (!custId) return;
        setLoadingUnbilled(true);
        setUnbilledBTTList([]); // Kosongkan daftar lama agar tidak pernah nyampur
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const activeName = custNameParam || newInvoiceForm.artih_custname || '';
            const activeJenis = jenisParam || newInvoiceForm.artih_jenis || 'K';

            let url = `/piutang/invoice/unbilled-btt?pt_id=${ptId}&cust_id=${encodeURIComponent(custId)}&cust_name=${encodeURIComponent(activeName)}&jenis=${activeJenis}&display_type=${displayType || 'KREDIT'}`;
            url += `&bypass_tanggal=${bypass}`;
            if (!bypass && start && end) {
                url += `&start_date=${start}&end_date=${end}`;
            }

            const res = await api.get(url, { headers: { Authorization: `Bearer ${token}` } });
            const rawList = res.data?.data || [];
            setUnbilledBTTList(rawList);
        } catch (err) {
            console.error("Gagal load unbilled BTT:", err);
            setUnbilledBTTList([]);
        } finally {
            setLoadingUnbilled(false);
        }
    };

    const calculateDueDateFromTOP = (baseDateStr, topDays) => {
        const d = baseDateStr ? new Date(baseDateStr) : new Date();
        if (isNaN(d.getTime())) return baseDateStr || today;
        const days = parseInt(topDays, 10) || 0;
        d.setDate(d.getDate() + days);
        return d.toISOString().split('T')[0];
    };

    const handleSelectCustomerForNewInvoice = (custId) => {
        const cust = custList.find(c => String(c.cust_id) === String(custId));
        const topHari = Number(cust?.cust_kredit || cust?.cust_top || cust?.top || 0);
        const autoTglTempo = calculateDueDateFromTOP(newInvoiceForm.artih_tanggal, topHari);

        setNewInvoiceForm(prev => ({
            ...prev,
            artih_custid: custId,
            artih_custname: cust ? (cust.cust_name || cust.CustName) : '',
            artih_tgltempo: autoTglTempo,
            cust_top: topHari,
            selected_btts: []
        }));
    };

    const handleProceedToDetails = () => {
        // 1. Validasi Customer wajib dipilih
        if (!newInvoiceForm.artih_custid) {
            Swal.fire({
                title: 'Peringatan',
                text: 'Silakan pilih Customer terlebih dahulu!',
                icon: 'warning',
                confirmButtonColor: '#eab308'
            });
            return;
        }

        // 2. Validasi Keterangan Wajib Diisi (Mandatory)
        if (!newInvoiceForm.artih_keterangan || newInvoiceForm.artih_keterangan.trim() === '') {
            Swal.fire({
                title: 'Keterangan Wajib Diisi!',
                text: 'Silakan isi Keterangan terlebih dahulu sebelum melanjutkan ke tambah rincian BTT.',
                icon: 'warning',
                confirmButtonColor: '#e11d48'
            });
            return;
        }

        // Lanjut ke Langkah 2 jika valid
        setAddStep(2);
        loadUnbilledBTTByDate(
            newInvoiceForm.artih_custid,
            bttStartDate,
            bttEndDate,
            bttBypassTanggal,
            bttDisplayType,
            newInvoiceForm.artih_custname,
            newInvoiceForm.artih_jenis
        );
    };

    const handleFilterBTTChange = (newStart, newEnd, newBypass, newType) => {
        setBttStartDate(newStart);
        setBttEndDate(newEnd);
        setBttBypassTanggal(newBypass);
        setBttDisplayType(newType);

        loadUnbilledBTTByDate(
            newInvoiceForm.artih_custid,
            newStart,
            newEnd,
            newBypass,
            newType,
            newInvoiceForm.artih_custname,
            newInvoiceForm.artih_jenis
        );
    };

    // =========================================================================
    // 💾 SIMPAN INVOICE (DRAFT BARU ATAU UPDATE INVOICE LAMA)
    // =========================================================================
    const handleSaveNewInvoice = async (e) => {
        if (e) e.preventDefault();

        const token = localStorage.getItem('token');
        const ptId = localStorage.getItem('pt_id') || 'C';

        // Helper muat ulang detail resmi invoice yang baru disimpan/diupdate agar tabel atas 100% sinkron dengan DB
        const syncSavedInvoiceFromDB = async (invId, fallbackChosen = []) => {
            try {
                const detailRes = await api.get(`/piutang/invoice/detail?id=${encodeURIComponent(invId)}&pt_id=${ptId}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const hdr = detailRes.data?.data?.header || detailRes.data?.header;
                const btts = detailRes.data?.data?.btt_list || detailRes.data?.btt_list || [];

                if (hdr) {
                    setActiveInvoice(hdr);
                    setSavedInvoiceId(hdr.artih_id || invId);
                    if (hdr.artih_nokw) {
                        setSavedKwitansiNo(String(hdr.artih_nokw).trim().replace(/\/OTA\//g, '/001/'));
                    }
                }
                if (btts.length > 0) {
                    setPersistedSelectedBtts(btts);
                    setNewInvoiceForm(prev => ({
                        ...prev,
                        selected_btts: btts.map(b => String(b.bttt_id).trim())
                    }));
                } else if (fallbackChosen.length > 0) {
                    setPersistedSelectedBtts(fallbackChosen);
                }
            } catch (syncErr) {
                console.warn("Gagal sync detail invoice setelah simpan:", syncErr);
                if (fallbackChosen.length > 0) {
                    setPersistedSelectedBtts(fallbackChosen);
                }
            }
        };

        // 🌟 1. MODE EDIT: Jika sedang mengedit invoice yang sudah tersimpan
        if (savedInvoiceId || activeInvoice?.artih_id) {
            const currentInvId = savedInvoiceId || activeInvoice?.artih_id;

            const newlyAddedIds = newInvoiceForm.selected_btts.filter(id =>
                !persistedSelectedBtts.some(b => String(b.bttt_id).trim() === String(id).trim())
            );

            try {
                const res = await api.post(`/piutang/invoice/update?pt_id=${ptId}`, {
                    artih_id: currentInvId,
                    artih_tanggal: newInvoiceForm.artih_tanggal,
                    artih_tgltempo: newInvoiceForm.artih_tgltempo,
                    artih_fktpajak: newInvoiceForm.artih_fktpajak,
                    artih_keterangan: newInvoiceForm.artih_keterangan,
                    remove_btt_list: removedBttIds,
                    add_btt_list: newlyAddedIds
                }, {
                    headers: { Authorization: `Bearer ${token}` }
                });

                Swal.fire({
                    title: 'BERHASIL DIPERBARUI!',
                    text: res.data?.message || `Invoice ${currentInvId} berhasil diperbarui.`,
                    icon: 'success',
                    timer: 1500,
                    showConfirmButton: false
                });

                setRemovedBttIds([]);
                setPersistedSelectedBtts([]); // Kosongkan dulu sebelum sync agar jika 0 resi, tabel atas langsung bersih
                await syncSavedInvoiceFromDB(currentInvId);
                fetchInvoiceList();

                loadUnbilledBTTByDate(
                    newInvoiceForm.artih_custid,
                    bttStartDate,
                    bttEndDate,
                    bttBypassTanggal,
                    bttDisplayType,
                    newInvoiceForm.artih_custname,
                    newInvoiceForm.artih_jenis
                );
            } catch (err) {
                Swal.fire('Gagal Update!', err.response?.data?.message || 'Gagal memperbarui invoice.', 'error');
            }
            return;
        }

        // 🌟 2. MODE BUAT BARU: Jika pembuatan invoice baru dari awal
        const validUnbilledSet = new Set(unbilledBTTList.map(b => String(b.bttt_id || '').trim()));
        const cleanSelectedIds = [...new Set(
            newInvoiceForm.selected_btts
                .map(id => String(id).trim())
                .filter(id => id && validUnbilledSet.has(id))
        )];

        const currentChosen = unbilledBTTList.filter(b => {
            const cleanId = String(b.bttt_id || '').trim();
            return cleanSelectedIds.includes(cleanId);
        });

        try {
            const dateObj = new Date(newInvoiceForm.artih_tanggal);
            const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
            const yyyy = String(dateObj.getFullYear());
            const yy = yyyy.substring(2);
            const agenKode = String(newInvoiceForm.artih_agenid || '001').padStart(3, '0');

            const payload = {
                artih_tanggal: newInvoiceForm.artih_tanggal,
                artih_tgltempo: newInvoiceForm.artih_tgltempo,
                artih_custid: newInvoiceForm.artih_custid,
                artih_custname: newInvoiceForm.artih_custname,
                artih_agenid: agenKode,
                artih_jenis: newInvoiceForm.artih_jenis,
                artih_fktpajak: newInvoiceForm.artih_fktpajak || '010.',
                artih_keterangan: newInvoiceForm.artih_keterangan,
                btt_list: cleanSelectedIds,
                format_meta: {
                    corp: 'DLI',
                    agen: agenKode,
                    month: mm,
                    year_full: yyyy,
                    year_short: yy
                }
            };

            const res = await api.post(`/piutang/invoice/save?pt_id=${ptId}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const newInvoiceId = res.data?.invoice_id || res.data?.id || res.data?.data?.artih_id;
            const newNoKW = res.data?.no_kw || res.data?.nokw || res.data?.artih_nokw;

            Swal.fire({
                title: 'BERHASIL DISIMPAN!',
                text: `Invoice ${newInvoiceId || ''} berhasil disimpan sebagai Draft.`,
                icon: 'success',
                timer: 1500,
                showConfirmButton: false
            });

            if (newInvoiceId) setSavedInvoiceId(newInvoiceId);
            if (newNoKW) setSavedKwitansiNo(newNoKW);
            setPersistedSelectedBtts(currentChosen);
            setRemovedBttIds([]);

            // Tarik ulang detail resmi dari DB agar tabel atas langsung menampilkan resi yang tersimpan
            if (newInvoiceId) {
                await syncSavedInvoiceFromDB(newInvoiceId, currentChosen);
            }

            fetchInvoiceList();
            loadUnbilledBTTByDate(
                newInvoiceForm.artih_custid,
                bttStartDate,
                bttEndDate,
                bttBypassTanggal,
                bttDisplayType,
                newInvoiceForm.artih_custname,
                newInvoiceForm.artih_jenis
            );

        } catch (err) {
            Swal.fire('Gagal!', err.response?.data?.message || 'Gagal menyimpan invoice.', 'error');
        }
    };

    const handleOpenEditInvoice = async (item) => {
        try {
            setActiveInvoice(item);

            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get(`/piutang/invoice/detail?id=${encodeURIComponent(item.artih_id)}&pt_id=${ptId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const header = res.data?.data?.header || res.data?.header || item;
            const btts = res.data?.data?.btt_list || res.data?.btt_list || [];

            // 🎯 Normalisasi nomor kwitansi: ganti /OTA/ menjadi /001/
            const rawKW = String(header.artih_nokw || '').trim();
            const cleanKW = rawKW.replace(/\/OTA\//g, '/001/');

            //tambahan 
            const tglInvoiceRaw = String(header.artih_tanggal || '').split('T')[0] || today;
            const dbTempoRaw = String(header.artih_tgltempo || header.artih_jatuhtempo || header.tgl_jatuh_tempo || '').split('T')[0];
            const custTopDays = Number(header.cust_top || 0);

            const tglTempoRaw = (dbTempoRaw && dbTempoRaw !== '0001-01-01')
                ? dbTempoRaw
                : calculateDueDateFromTOP(tglInvoiceRaw, custTopDays);
            // Masukkan data ke form state

            // 1. Simpan nomor faktur & nomor kwitansi yang sudah dinormalisasi
            setSavedInvoiceId(header.artih_id);
            setSavedKwitansiNo(cleanKW);

            // 🎯 2. ISI NOMOR JURNAL (JIKA FAKTUR SUDAH PERNAH DIPOSTING)
            setPostedJournalId(header.artih_journalid || item.artih_journalid || '');

            // 3. Kunci data BTT yang ada
            const existingBttIds = btts.map(b => String(b.bttt_id).trim());
            setPersistedSelectedBtts(btts);

            // 4. Masukkan data ke form state
            setNewInvoiceForm({
                artih_tanggal: tglInvoiceRaw,
                artih_tgltempo: tglTempoRaw,
                artih_custid: header.artih_custid || '',
                artih_custname: header.cust_name || header.artih_custname || '',
                artih_agenid: header.artih_agenid || '001',
                artih_agenname: header.agen_nama || 'PUSAT DAKOTA',
                artih_jenis: header.artih_jenis || 'K',
                artih_fktpajak: header.artih_fktpajak || '010.',
                artih_keterangan: header.artih_keterangan || '',
                selected_btts: existingBttIds
            });

            // 5. Buka modal langkah 2
            setAddStep(2);
            setIsAddModalOpen(true);

            // 6. Muat daftar BTT unbilled lain
            loadUnbilledBTTByDate(
                header.artih_custid,
                bttStartDate,
                bttEndDate,
                true,
                header.artih_jenis === 'B' ? 'TUNAI' : 'KREDIT',
                header.cust_name || header.artih_custname,
                header.artih_jenis
            );

        } catch (err) {
            Swal.fire('Error', 'Gagal mengambil detail invoice: ' + (err.message || err), 'error');
        }
        setRemovedBttIds([]);
    };

    const handlePostingInvoice = (invoiceId) => {
        const id = invoiceId || activeInvoice?.artih_id || savedInvoiceId;
        if (!id) {
            Swal.fire('Peringatan', 'Nomor invoice tidak valid untuk diposting.', 'warning');
            return;
        }

        // 🎯 Format nomor invoice resmi bebas OTA (contoh: 0009001/09/2026/FP)
        const tglInvoice = activeInvoice?.artih_tanggal || newInvoiceForm.artih_tanggal || today;
        const noInvoiceResmi = typeof formatNomorInvoiceResmi === 'function'
            ? formatNomorInvoiceResmi(id, tglInvoice)
            : id.replace(/^OTA/i, '001');

        Swal.fire({
            title: 'Posting Invoice?',
            text: `Invoice ${noInvoiceResmi} akan diposting dan jurnal memorial otomatis terbentuk. Lanjutkan?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#16a34a',
            confirmButtonText: 'Ya, POSTING SEKARANG',
            cancelButtonText: 'Batal'
        }).then(async (res) => {
            if (res.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    const ptId = localStorage.getItem('pt_id') || 'C';
                    const currentAgen = getActiveAgen();

                    // Kirim ID asli ke backend agar query SQL WHERE artih_id tetap cocok
                    const response = await api.post(`/piutang/invoice/posting?pt_id=${ptId}`, {
                        invoice_id: id,
                        agen_id: currentAgen.id
                    }, {
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    const newJournalId = response.data?.journal_id || response.data?.no_jurnal || response.data?.data?.artih_journalid || '';

                    Swal.fire({
                        title: 'BERHASIL DIPOSTING!',
                        text: `Jurnal Memorial: ${newJournalId || 'Telah terbentuk'}`,
                        icon: 'success',
                        timer: 2000,
                        showConfirmButton: false
                    });

                    // 1. Simpan ID Jurnal di state form
                    if (newJournalId) {
                        setPostedJournalId(newJournalId);
                    }

                    // 2. Update state activeInvoice lokal agar flag isAlreadyPosted langsung true
                    setActiveInvoice(prev => prev ? ({
                        ...prev,
                        artih_postingyn: 'Y',
                        artih_journalid: newJournalId
                    }) : prev);

                    // 3. Tutup modal jika sedang terbuka & refresh data tabel utama
                    setIsAddModalOpen(false);
                    fetchInvoiceList();

                } catch (err) {
                    Swal.fire('Gagal!', err.response?.data?.message || 'Gagal memposting invoice.', 'error');
                }
            }
        });
    };

    // =========================================================================
    // 🔄 UNPOSTING INVOICE (KEMBALIKAN KE DRAFT UNTUK DIEDIT)
    // =========================================================================
    const handleUnpostingInvoice = (invoiceId) => {
        const id = invoiceId || activeInvoice?.artih_id || savedInvoiceId;
        if (!id) {
            Swal.fire('Peringatan', 'Nomor invoice tidak valid untuk di-unposting.', 'warning');
            return;
        }

        const tglInvoice = activeInvoice?.artih_tanggal || newInvoiceForm.artih_tanggal || today;
        const noInvoiceResmi = typeof formatNomorInvoiceResmi === 'function'
            ? formatNomorInvoiceResmi(id, tglInvoice)
            : id.replace(/^OTA/i, '001');

        Swal.fire({
            title: 'Batalkan Posting (Unposting)?',
            text: `Invoice ${noInvoiceResmi} akan dikembalikan ke status DRAFT dan Jurnal Memorial terkait akan dihapus. Lanjutkan?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ea580c',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, UNPOSTING SEKARANG',
            cancelButtonText: 'Batal'
        }).then(async (res) => {
            if (res.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    const ptId = localStorage.getItem('pt_id') || 'C';

                    await api.post(`/piutang/invoice/unposting?pt_id=${ptId}`, {
                        invoice_id: id
                    }, {
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    Swal.fire({
                        title: 'BERHASIL DI-UNPOSTING!',
                        text: 'Invoice kembali berstatus Draft dan dapat diedit kembali.',
                        icon: 'success',
                        timer: 2000,
                        showConfirmButton: false
                    });

                    // Kosongkan penanda nomor jurnal pada modal yang sedang terbuka
                    setPostedJournalId('');
                    if (activeInvoice) {
                        setActiveInvoice({
                            ...activeInvoice,
                            artih_postingyn: 'N',
                            artih_journalid: ''
                        });
                    }

                    // Muat ulang daftar invoice utama
                    fetchInvoiceList();
                } catch (err) {
                    Swal.fire('Gagal!', err.response?.data?.message || 'Gagal melakukan unposting invoice.', 'error');
                }
            }
        });
    };

    const handleDeleteInvoice = (item) => {
        if (!item) return;

        if (item.artih_delete === 'Y') {
            Swal.fire('Info', `Invoice ${formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal)} sudah berstatus BATAL.`, 'info');
            return;
        }

        if (item.artih_postingyn === 'Y') {
            Swal.fire({
                title: 'Invoice Sudah Diposting!',
                text: `Invoice ${formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal)} sudah membentuk Jurnal Memorial. Silakan lakukan UNPOSTING terlebih dahulu sebelum membatalkan invoice.`,
                icon: 'warning',
                confirmButtonColor: '#ea580c',
                confirmButtonText: 'Mengerti'
            });
            return;
        }

        const noInvDisplay = formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal, item.artih_agenid);

        Swal.fire({
            title: 'Batalkan Invoice?',
            html: `
            <div class="text-left text-xs space-y-2 p-1 text-slate-700">
                <p>Anda akan membatalkan Invoice <b class="font-mono text-rose-600">${noInvDisplay}</b>.</p>
                <p class="text-[11px] text-slate-500">
                    • Status invoice akan berubah menjadi <b>BATAL (YA)</b> dan tetap tersimpan di riwayat sistem.<br/>
                    • Nomor invoice <b>${noInvDisplay}</b> tidak dapat digunakan kembali.<br/>
                    • Resi BTT terkait otomatis bebas kembali ke daftar BTT belum difakturkan.
                </p>
            </div>
        `,
            input: 'text',
            inputPlaceholder: 'Masukkan alasan pembatalan (opsional)...',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Batalkan Invoice',
            cancelButtonText: 'Tutup'
        }).then(async (res) => {
            if (res.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    const ptId = localStorage.getItem('pt_id') || 'C';
                    const alasanParam = res.value ? `&alasan=${encodeURIComponent(res.value)}` : '';

                    await api.delete(`/piutang/invoice?id=${encodeURIComponent(item.artih_id)}&pt_id=${ptId}${alasanParam}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    Swal.fire({
                        title: 'Invoice Dibatalkan!',
                        text: `Nomor ${noInvDisplay} telah ditandai BATAL di riwayat sistem.`,
                        icon: 'success',
                        timer: 1800,
                        showConfirmButton: false
                    });

                    fetchInvoiceList();
                } catch (err) {
                    Swal.fire('Gagal!', err.response?.data?.message || 'Gagal membatalkan invoice.', 'error');
                }
            }
        });
    };

    // =========================================================================
    // 🖨️ FUNGSI CETAK DOKUMEN (FAKTUR, KWITANSI TIPE 1, TIPE 2, SUMMARY)
    // =========================================================================
    const handlePrintDocument = async (invoiceItem, docType = 'FAKTUR') => {
        const item = invoiceItem || activeInvoice;

        if (docType === 'JURNAL' || docType === 'VOUCHER') {
            const rawNo = String(postedJournalId || item?.artih_journalid || '').trim();
            const noJurnal = rawNo.replace(/OTA/gi, '001');

            if (!noJurnal) {
                Swal.fire('Peringatan', 'Nomor jurnal belum terbentuk atau tidak valid.', 'warning');
                return;
            }

            const printWindow = window.open('', '_blank', 'width=1150,height=850,scrollbars=yes');
            if (!printWindow) {
                Swal.fire('Popup Diblokir', 'Izinkan popup browser untuk mencetak dokumen ini.', 'warning');
                return;
            }
            printWindow.document.open();
            printWindow.document.write(`<html><head><title>Memuat Dokumen...</title></head><body style="font-family:sans-serif;text-align:center;padding-top:60px;"><h3>Sedang memuat dokumen cetak...</h3></body></html>`);
            printWindow.document.close();

            try {
                const token = localStorage.getItem('token');
                const ptId = localStorage.getItem('pt_id') || 'C';

                const res = await api.get(`/gl/jurnal/detail/${encodeURIComponent(noJurnal)}?pt_id=${ptId}`, {
                    headers: { Authorization: `Bearer ${token}` }
                }).catch(() => null);

                const jurHeader = res?.data?.header;
                const jurDetails = res?.data?.details || [];

                if (!jurHeader || jurDetails.length === 0) {
                    printWindow.close();
                    Swal.fire({
                        icon: 'warning',
                        title: 'Rincian Jurnal Belum Ada',
                        text: `Jurnal ${noJurnal} belum memiliki baris rincian di tabel gl_t_jurnald database.`
                    });
                    return;
                }

                let totD = 0, totK = 0;
                const rows = jurDetails.map(d => {
                    const db = Number(d.tjurd_debet || 0);
                    const kr = Number(d.tjurd_kredit || 0);
                    totD += db;
                    totK += kr;
                    return `
                    <tr style="font-size:10.5px;">
                        <td style="border:1px solid #cbd5e1;padding:6px;font-family:monospace;font-weight:bold;color:#0284c7;">${d.tjurd_acccode || '-'}</td>
                        <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;font-family:monospace;">1</td>
                        <td style="border:1px solid #cbd5e1;padding:6px;"><b>${d.sakun_nama || d.tjurd_acccode}</b> : <span style="color:#475569;">${d.tjurd_keterangan || '-'}</span></td>
                        <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-family:monospace;">${db > 0 ? db.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '0.00'}</td>
                        <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-family:monospace;">${kr > 0 ? kr.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '0.00'}</td>
                    </tr>
                `;
                }).join('');

                const logo = typeof dakotaLogo !== 'undefined' ? dakotaLogo : '';

                printWindow.document.open();
                printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>VOUCHER MEMORIAL - ${jurHeader.tjurh_no}</title>
                        <style>
                            @page { size: A4 landscape; margin: 10mm; }
                            body { font-family: Arial, sans-serif; font-size: 11px; margin: 0; padding: 12px; color: #1e293b; }
                            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
                            th { border: 1px solid #94a3b8; padding: 6px 8px; background-color: #e2e8f0; font-size: 9.5px; text-align: center; font-weight: bold; color: #0f172a; text-transform: uppercase; }
                            @media print { .no-print { display: none !important; } }
                        </style>
                    </head>
                    <body>
                        <div class="no-print" style="text-align:right; margin-bottom:12px;">
                            <button style="background:#16a34a;color:#fff;border:none;padding:6px 16px;border-radius:4px;font-weight:bold;cursor:pointer;" onclick="window.print()">PRINT</button>
                            <button style="background:#e11d48;color:#fff;border:none;padding:6px 16px;border-radius:4px;font-weight:bold;cursor:pointer;margin-left:4px;" onclick="window.close()">TUTUP</button>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div style="display:flex; align-items:center; gap:10px;">
                                ${logo ? `<img src="${logo}" style="height:42px; object-fit:contain;" />` : ''}
                                <div>
                                    <h2 style="margin:0; font-size:15px; font-weight:900; color:#004b84;">PT DAKOTA LOGISTIK INDONESIA</h2>
                                    <div style="font-size:10px; color:#64748b;">Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi - Jawa Barat</div>
                                    <div style="font-size:10px; color:#64748b;">(021) 8603278 / (021) 86608589</div>
                                </div>
                            </div>
                            <div style="text-align:right;">
                                <h1 style="margin:0; font-size:20px; font-weight:900; color:#004b84;">VOUCHER MEMORIAL</h1>
                                <div style="font-size:11px; font-weight:bold; color:#0284c7;">NO: ${jurHeader.tjurh_no}</div>
                            </div>
                        </div>
                        <div style="height:3px; background:#004b84; margin:8px 0 10px 0;"></div>
                        <div style="background:#f8fafc; padding:8px 12px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:8px;">
                            <table style="width:100%; border:none;">
                                <tr><td style="width:14%;font-weight:bold;color:#475569;">No. Transaksi</td><td style="width:2%;">:</td><td style="font-weight:bold;color:#0284c7;font-family:monospace;">${jurHeader.tjurh_no}</td></tr>
                                <tr><td style="font-weight:bold;color:#475569;">Tanggal</td><td>:</td><td style="font-weight:bold;">${String(jurHeader.tjurh_tanggal).split('T')[0]}</td></tr>
                                <tr><td style="font-weight:bold;color:#475569;">Keterangan</td><td>:</td><td>${jurHeader.tjurh_keterangan || '-'}</td></tr>
                            </table>
                        </div>
                        <table>
                            <thead>
                                <tr><th style="width:14%;">Account</th><th style="width:6%;">CC</th><th style="width:50%;text-align:left;padding-left:8px;">Keterangan</th><th style="width:15%;text-align:right;padding-right:8px;">Debet</th><th style="width:15%;text-align:right;padding-right:8px;">Kredit</th></tr>
                            </thead>
                            <tbody>${rows}</tbody>
                            <tfoot>
                                <tr style="background:#f1f5f9;font-weight:bold;">
                                    <td colspan="3" style="border:1px solid #94a3b8;padding:6px;text-align:center;color:#004b84;">TOTAL :</td>
                                    <td style="border:1px solid #94a3b8;padding:6px;text-align:right;font-family:monospace;">Rp ${totD.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                    <td style="border:1px solid #94a3b8;padding:6px;text-align:right;font-family:monospace;">Rp ${totK.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                </tr>
                            </tfoot>
                        </table>
                        <div style="display:flex; justify-content:space-between; margin-top:35px; text-align:center; padding:0 30px;">
                            <div><div style="margin-bottom:45px;font-weight:bold;color:#475569;">Diterima</div><b>( Keuangan )</b></div>
                            <div><div style="margin-bottom:45px;font-weight:bold;color:#475569;">Disetujui</div><b>( Direksi )</b></div>
                            <div><div style="margin-bottom:45px;font-weight:bold;color:#475569;">Diketahui</div><b>( Akunting )</b></div>
                        </div>
                    </body>
                    </html>
                `);
                printWindow.document.close();
            } catch (e) {
                printWindow.close();
                Swal.fire('Error', 'Gagal mencetak voucher memorial: ' + e.message, 'error');
            }
            return;
        }

        if (!item || !item.artih_id) {
            Swal.fire('Peringatan', 'Data invoice tidak valid untuk dicetak.', 'warning');
            return;
        }

        const printWindow = window.open('', '_blank', 'width=1150,height=850,scrollbars=yes');
        if (!printWindow) {
            Swal.fire('Popup Diblokir', 'Izinkan popup browser untuk mencetak dokumen ini.', 'warning');
            return;
        }
        printWindow.document.open();
        printWindow.document.write(`<html><head><title>Memuat Dokumen...</title></head><body style="font-family:sans-serif;text-align:center;padding-top:60px;"><h3>Sedang memuat dokumen cetak...</h3></body></html>`);
        printWindow.document.close();

        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';

            const res = await api.get(`/piutang/invoice/detail?id=${encodeURIComponent(item.artih_id)}&pt_id=${ptId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const header = res.data?.data?.header || res.data?.header || item;
            const btts = res.data?.data?.btt_list || res.data?.btt_list || persistedSelectedBtts || [];

            // Cek murni dari cabang penerbit INVOICE (kode '001' = DLI PUSAT, cabang lain dikosongkan)
            const invKodeCabang = String(
                header.artih_agenid ||
                String(header.artih_id || '').trim().slice(0, 3) ||
                ''
            ).trim().padStart(3, '0');

            const isDliPusat = invKodeCabang === '001';
            const dbAccHead = String(res.data?.acc_head || res.data?.data?.acc_head || '').trim();
            const pejabatAccounting = isDliPusat ? dbAccHead : '';

            const invNamaCabang = `${header.agen_nama || ''} ${btts[0]?.bttt_asalagennama || ''}`.toUpperCase();

            const rawNoKW = header.artih_nokw || savedKwitansiNo || '';
            const kwitansiDisplayNo = String(rawNoKW).trim().replace(/\/OTA\//g, '/001/');

            // Scope variabel umum dokumen
            const nomorPOCustomer = String(
                header.nopo ||
                header.no_po ||
                header.Cust_NoPo ||
                header.NoPo ||
                header.cust_nopo ||
                ''
            ).trim();

            const tglKwitansiIndo = formatTanggalIndonesia(header.artih_tanggal);
            const tglJatuhTempoIndo = formatTanggalIndonesia(header.artih_tgltempo || header.artih_jatuhtempo || header.artih_tanggal);
            const tglCetakIndo = formatTanggalIndonesia(header.artih_tanggal);
            const noInvoiceResmi = formatNomorInvoiceResmi(header.artih_id, header.artih_tanggal);
            const hasNomorPO = nomorPOCustomer !== '' && nomorPOCustomer !== '-';

            let noFakturPajak = String(header.artih_fktpajak || '').trim();
            if (!noFakturPajak || noFakturPajak === '010.' || noFakturPajak === '010') {
                noFakturPajak = '-';
            }

            const namaPelangganResmi = (
                (header.cust_npwp_name && String(header.cust_npwp_name).trim() !== '' && String(header.cust_npwp_name).trim() !== '-')
                    ? String(header.cust_npwp_name).trim()
                    : (header.cust_name || header.artih_custname || '-')
            );

            // 1. KWITANSI TIPE 1
            if (docType === 'KWITANSI_1') {
                let totalBiayaKirim = 0;
                let totalDiskon = 0;
                let totalAsuransi = 0;
                let totalPenerus = 0;
                let totalPacking = 0;
                let totalBerat = 0;

                const kwitansiRowsHtml = btts.map((b, idx) => {
                    const biayaKirim = Number(b.bttt_harga || 0);
                    const penerus = Number(b.bttt_biayapenerus || 0);
                    const diskon = Number(b.bttt_disc || 0);
                    const asuransi = Number(b.biaya_asuransi || 0);
                    const packing = Number(b.biaya_packing || 0);
                    const berat = Number(b.bttt_berat || 0);
                    const kodepos = b.bttt_tujuankodepos || b.bttt_kodepos || b.kodepos || '-';
                    const viaTransport = (b.bttt_via || b.bttt_angkutankode || b.via || '').toUpperCase();
                    const rawKet = String(b.bttt_ket || '').trim();

                    const suratJalanList = String(b.bttt_nosuratjalan || '')
                        .split(',')
                        .map(s => s.trim())
                        .filter(Boolean);
                    const suratJalanHtml = suratJalanList.length > 0
                        ? suratJalanList.map(sj => `${sj},`).join('<br/>')
                        : '-';

                    totalBiayaKirim += biayaKirim;
                    totalPenerus += penerus;
                    totalDiskon += diskon;
                    totalAsuransi += asuransi;
                    totalPacking += packing;
                    totalBerat += berat;

                    return `
                        <tr style="font-size: 9.5px; font-family: Arial, sans-serif; page-break-inside: avoid; break-inside: avoid;">
                            <td style="border: 1px solid #94a3b8; padding: 4px 2px; text-align: center;">${idx + 1}</td>
                            <td style="border: 1px solid #94a3b8; padding: 4px; font-weight: bold; color: #0284c7;">${b.bttt_id}</td>
                            <td style="border: 1px solid #94a3b8; padding: 4px 2px; text-align: center;">${formatTanggalIndonesia(b.bttt_tanggal)}</td>
                            <td style="border: 1px solid #94a3b8; padding: 4px;">${b.bttt_tujuankota || '-'}</td>
                            <td style="border: 1px solid #94a3b8; padding: 4px 2px; text-align: center;">${kodepos}</td>
                            <td style="border: 1px solid #94a3b8; padding: 4px; font-weight: 500;">${b.bttt_tujuannama || '-'}</td>
                            <td style="border: 1px solid #94a3b8; padding: 4px 2px; text-align: center; line-height: 1.3;">${suratJalanHtml}</td>
                            <td style="border: 1px solid #94a3b8; padding: 4px 2px; text-align: center; font-size: 8.5px; color: #0f172a;">${viaTransport}</td>
                            <td style="border: 1px solid #94a3b8; padding: 4px; color: #475569;">${rawKet}</td>
                            <td data-raw="${berat}" style="border: 1px solid #94a3b8; padding: 4px; text-align: right;">${berat.toLocaleString('en-US')}</td>
                            <td data-raw="${biayaKirim}" style="border: 1px solid #94a3b8; padding: 4px; text-align: right; font-weight: normal;">${biayaKirim.toLocaleString('en-US')}</td>
                        </tr>
                    `;
                }).join('');

                // Rumus paten: Nilai Jual = Jumlah - Diskon + Asuransi + Packing/BM/Lain
                const packingDanLainDisplay = totalPenerus + totalPacking;
                const nilaiJual = totalBiayaKirim - totalDiskon + totalAsuransi + packingDanLainDisplay;
                const dpp = nilaiJual;
                const ppn = Math.round(dpp * 0.011 * 100) / 100;
                const totalTagihan = nilaiJual + ppn;

                // const nilaiJual = totalBiayaKirim - totalDiskon + totalAsuransi + totalPacking;
                // const dpp = nilaiJual;
                // const ppn = dpp * 0.011;
                // const totalTagihan = Number(header.artih_total || (nilaiJual + ppn));

                // 🌟 2. VALIDASI MERCK: HANYA TAMPILKAN BARIS NOMOR PO JIKA CUSTOMER ADALAH MERCK
                const customerFullName = `${header.cust_name || ''} ${header.artih_custname || ''} ${header.CustName || ''}`.toUpperCase();
                const isCustomerMerck = customerFullName.includes('MERCK');

                printWindow.document.open();
                printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>KWITANSI - ${kwitansiDisplayNo || noInvoiceResmi}</title>
                        <style>
                            @page { size: A4 portrait; margin: 8mm; }
                            body { font-family: Arial, sans-serif; font-size: 10.5px; margin: 0; padding: 8px; color: #1e293b; }
                            table { width: 100%; border-collapse: collapse; }
                            th { border: 1px solid #94a3b8; padding: 5px 2px; background-color: #e2e8f0; font-size: 8.5px; text-align: center; font-weight: bold; color: #0f172a; text-transform: uppercase; }
                            tr { page-break-inside: avoid; break-inside: avoid; }
                            thead { display: table-header-group; }
                            .no-print { margin-bottom: 10px; text-align: right; }
                            .btn-print { padding: 6px 16px; font-weight: bold; border-radius: 6px; border: none; cursor: pointer; color: white; margin: 0 4px; font-size: 11px; text-transform: uppercase; }
                            @media print { .no-print { display: none !important; } }
                        </style>
                    </head>
                    <body>
                        <div class="no-print">
                            <button class="btn-print" style="background:#0284c7;" onclick="exportKwitansiToExcel()">EXPORT TO EXCEL</button>
                            <button class="btn-print" style="background:#16a34a;" onclick="window.print()">PRINT</button>
                            <button class="btn-print" style="background:#e11d48;" onclick="window.close()">TUTUP</button>
                        </div>
                        
                        <!-- HEADER LOGO & PERUSAHAAN -->
                        <table style="width: 100%; margin-bottom: 6px; border: none;">
                            <tr>
                                <td style="width: 60%; vertical-align: middle;">
                                    <table style="border: none;">
                                        <tr>
                                            <td style="width: 50px; vertical-align: middle;">
                                                <img src="${dakotaLogo}" alt="Logo" style="height: 42px; object-fit: contain;" />
                                            </td>
                                            <td style="padding-left: 10px; vertical-align: middle;">
                                                <div style="font-size: 14px; font-weight: 900; color: #004b84; letter-spacing: 0.3px;">PT DAKOTA LOGISTIK INDONESIA</div>
                                                <div style="font-size: 9.5px; color: #64748b; margin-top: 1px;">Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi - Jawa Barat</div>
                                            </td>
                                        </tr>
                                    </table>
                                </td>
                                <td style="width: 40%; text-align: right; vertical-align: middle;">
                                    <div style="font-size: 17px; font-weight: 900; letter-spacing: 0.5px; color: #004b84;">KWITANSI PENAGIHAN</div>
                                </td>
                            </tr>
                        </table>

                        <div style="height: 2px; background: #004b84; margin-bottom: 8px;"></div>
                        
                        <!-- INFORMASI PELANGGAN & DETAIL KWITANSI -->
                        <table style="width: 100%; word-wrap: break-word; margin-bottom: 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px;">
                            <tr>
                                <td style="width: 48%; vertical-align: top; padding: 4px;">
                                    <div style="color: #64748b; font-size: 9px; text-transform: uppercase; font-weight: bold;">Nama Pelanggan :</div>
                                    <div style="font-weight: 900; font-size: 12px; color: #0f172a; text-transform: uppercase; margin-top: 2px;">${namaPelangganResmi}</div>
                                    <div style="font-size: 9.5px; color: #475569; margin-top: 2px;">
                                        ${header.cust_alamat || header.cust_alamat1 || 'KANTOR PUSAT OPERASIONAL'}
                                        ${header.cust_alamat2 && header.cust_alamat2.trim() !== '' ? `<br/>${header.cust_alamat2.trim()}` : ''}
                                    </div>
                                </td>
                                <td style="width: 52%; vertical-align: top; padding: 4px;">
                                    <table style="width: 100%; border: none; font-size: 10px;">
                                        <tr>
                                            <td style="padding: 1.5px 0; width: 38%; color: #475569;">Tanggal Kwitansi</td>
                                            <td style="padding: 1.5px 0; width: 4%;">:</td>
                                            <td style="padding: 1.5px 0;  color: #0f172a;">${tglKwitansiIndo}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 1.5px 0; color: #475569;">Nomor Kwitansi</td>
                                            <td style="padding: 1.5px 0;">:</td>
                                            <td style="padding: 1.5px 0;   color: #004b84;">${kwitansiDisplayNo || '-'}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 1.5px 0; color: #475569;">Nomor Invoice</td>
                                            <td style="padding: 1.5px 0;">:</td>
                                            <td style="padding: 1.5px 0;   color: #0284c7;">${noInvoiceResmi}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 1.5px 0; color: #475569;">Nomor Faktur Pajak</td>
                                            <td style="padding: 1.5px 0;">:</td>
                                            <td style="padding: 1.5px 0;   color: #0f172a;">${noFakturPajak}</td>
                                        </tr>
                                        <tr>
                                            <td style="color:#334155; padding: 4px 0;">Tanggal Jatuh Tempo</td>
                                            <td style="text-align: center;">:</td>
                                            <td style="font-weight: 500; color:#1e293b;">
                                                ${tglJatuhTempoIndo}
                                            </td>
                                        </tr>
                                        ${hasNomorPO ? `
                                        <tr>
                                            <td style="font-weight: 600; padding: 2px 0;">Nomor PO</td>
                                            <td style="padding: 2px 4px;">:</td>
                                            <td style="font-weight: bold; color: #0f172a; padding: 2px 0;">
                                                ${nomorPOCustomer}
                                            </td>
                                        </tr>
                                        ` : ''}
                                    </table>
                                </td>
                            </tr>
                        </table>

                            <!-- TABEL RESI BTT MENYATU DENGAN FOOTER -->
                            <table id="tblKwitansi1" style="width: 100%; table-layout: fixed; word-wrap: break-word; border: 1px solid #94a3b8; border-collapse: collapse;">
                                <thead>
                                    <tr>
                                        <th style="width: 3%;">NO</th>
                                        <th style="width: 13%;">NO RESI PENGIRIMAN</th>
                                        <th style="width: 10%;">TANGGAL KIRIM</th>
                                        <th style="width: 9%;">KOTA TUJUAN</th>
                                        <th style="width: 6%;">KODEPOS</th>
                                        <th style="width: 16%;">PENERIMA</th>
                                        <th style="width: 11%;">NO SURAT JALAN / POD</th>
                                        <th style="width: 5%;">VIA</th>
                                        <th style="width: 14%;">KETERANGAN</th>
                                        <th style="width: 5%;">BERAT</th>
                                        <th style="width: 8%;">BIAYA KIRIM</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${kwitansiRowsHtml || '<tr><td colspan="11" style="text-align: center; padding: 8px;">Tidak ada rincian resi</td></tr>'}
                                </tbody>
                            </table>
                            
                            <!-- FOOTER REKAPITULASI BIAYA & TANDA TANGAN (HANYA MUNCUL DI HALAMAN TERAKHIR) -->
                            <table id="tblFooterKwitansi1" style="width: 100%; border: 1px solid #94a3b8; border-top: none; border-collapse: collapse; page-break-inside: avoid; break-inside: avoid;">
                                <tr style="background: #ffffff;">
                                    <td style="width: 35%; border: 1px solid #94a3b8; padding: 8px; vertical-align: top; font-size: 9.5px; line-height: 1.4;">
                                        <div style="font-weight: bold; color: #004b84; margin-bottom: 3px; font-size: 9.5px;">Transfer ke :</div>
                                        <div style="font-weight: bold; color: #0f172a; font-size: 10px;">DAKOTA LOGISTIK INDONESIA PT</div>
                                        <div style="color: #334155; font-weight: bold; font-size: 9.5px;">BANK CENTRAL ASIA (BCA)</div>
                                        <div style="color: #334155; font-weight: bold; font-size: 9.5px;">KCU KALIMALANG</div>
                                        <div style="font-weight: bold; color: #0284c7; font-size: 10.5px; margin-top: 4px;">
                                            NO REKENING : 2303937226
                                        </div>
                                    </td>
                                    
                                    <td style="width: 38%; border: 1px solid #94a3b8; padding: 0; vertical-align: top; font-size: 10px;">
                                        <table style="width: 100%; height: 100%; min-height: 140px; border-collapse: collapse; border: none;">
                                            <tr>
                                                <td style="text-align: center; vertical-align: top; padding-top: 8px; font-weight: bold; color: #0f172a; font-size: 10px; height: 20px;">
                                                    PT. DAKOTA LOGISTIK INDONESIA
                                                </td>
                                            </tr>
                                            <tr>
                                                <td style="text-align: center; vertical-align: bottom; padding-bottom: 8px;">
                                                    <div style="font-weight: bold; text-decoration: underline; color: #0f172a; font-size: 10px; text-transform: uppercase;">
                                                        ${pejabatAccounting}
                                                    </div>
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                    
                                    <td style="width: 27%; border: 1px solid #94a3b8; padding: 0; vertical-align: top;">
                                        <table style="width: 100%; border-collapse: collapse; font-size: 9.5px;">
                                            <tr>
                                                <td style="padding: 2.5px 5px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #334155;">JUMLAH</td>
                                                <td style="padding: 2.5px 5px; text-align: right;  font-weight: bold; border-bottom: 1px solid #e2e8f0;">${totalBiayaKirim.toLocaleString('en-US')}.00</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 1.5px 5px; border-bottom: 1px solid #e2e8f0; color: #64748b;">(-) DISKON</td>
                                                <td style="padding: 1.5px 5px; text-align: right;  border-bottom: 1px solid #e2e8f0;">0.00</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 1.5px 5px; border-bottom: 1px solid #e2e8f0; color: #64748b;">(+) ASURANSI/LOLO</td>
                                                <td style="padding: 1.5px 5px; text-align: right;  border-bottom: 1px solid #e2e8f0;">0.00</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 1.5px 5px; border-bottom: 1px solid #e2e8f0; color: #64748b;">(+) PACKING/BM/LAIN</td>
                                                <td style="padding: 1.5px 5px; text-align: right;  border-bottom: 1px solid #e2e8f0;">${packingDanLainDisplay.toLocaleString('en-US')}.00</td>
                                            </tr>
                                            <tr style="background: #f8fafc;">
                                                <td style="padding: 2.5px 5px; font-weight: bold; border-bottom: 1px solid #e2e8f0; color: #0f172a;">NILAI JUAL</td>
                                                <td style="padding: 2.5px 5px; text-align: right;  font-weight: bold; border-bottom: 1px solid #e2e8f0;">${nilaiJual.toLocaleString('en-US')}.00</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 1.5px 5px; border-bottom: 1px solid #e2e8f0; color: #64748b;">DPP</td>
                                                <td style="padding: 1.5px 5px; text-align: right;  border-bottom: 1px solid #e2e8f0;">${dpp.toLocaleString('en-US')}.00</td>
                                            </tr>
                                            <tr>
                                                <td style="padding: 1.5px 5px; border-bottom: 1px solid #e2e8f0; color: #64748b;">PPN 1.1%</td>
                                                <td style="padding: 1.5px 5px; text-align: right;  border-bottom: 1px solid #e2e8f0;">${ppn.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            </tr>
                                            <tr style="background: #f1f5f9; font-weight: bold;">
                                                <td style="padding: 3.5px 5px; color: #004b84; font-size: 10px;">TOTAL TAGIHAN</td>
                                                <td style="padding: 3.5px 5px; text-align: right;  font-weight: 900; font-size: 11px; color: #b91c1c;">${totalTagihan.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                            <script>
                                function getLogoInfo(cb) {
                                    var imgEl = document.querySelector('img[alt="Logo"]');
                                    if (!imgEl || !imgEl.src) {
                                        cb({ b64: '', width: 58, height: 42 });
                                        return;
                                    }
                                    function convert(imageObj) {
                                        try {
                                            var natW = imageObj.naturalWidth || 160;
                                            var natH = imageObj.naturalHeight || 115;
                                            var targetH = 42;
                                            var targetW = Math.round((natW / natH) * targetH);

                                            var canvas = document.createElement('canvas');
                                            canvas.width = natW;
                                            canvas.height = natH;
                                            var ctx = canvas.getContext('2d');
                                            ctx.drawImage(imageObj, 0, 0);
                                            var dataUrl = canvas.toDataURL('image/png');
                                            cb({ b64: dataUrl.split(',')[1] || '', width: targetW, height: targetH });
                                        } catch (e) {
                                            cb({ b64: '', width: 58, height: 42 });
                                        }
                                    }
                                    if (imgEl.complete && imgEl.naturalWidth > 0) {
                                        convert(imgEl);
                                    } else {
                                        var tmp = new Image();
                                        tmp.crossOrigin = 'Anonymous';
                                        tmp.onload = function() { convert(tmp); };
                                        tmp.onerror = function() { cb({ b64: '', width: 58, height: 42 }); };
                                        tmp.src = imgEl.src;
                                    }
                                }

                                function exportKwitansiToExcel() {
                                    getLogoInfo(function(logoInfo) {
                                        var logoB64 = logoInfo.b64;
                                        var custNameEsc = '${namaPelangganResmi.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}';
                                        var custAlamat1Esc = '${(header.cust_alamat || header.cust_alamat1 || 'KANTOR PUSAT OPERASIONAL').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}';
                                        var custAlamat2Esc = '${(header.cust_alamat2 || '').trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'")}';
                                        var pejabatEsc = '${pejabatAccounting.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}';
                                        var hasPO = ${hasNomorPO ? 'true' : 'false'};
                                        var noPOEsc = '${nomorPOCustomer.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}';

                                        var logoCellHtml = logoB64
                                            ? '<td colspan="2" style="text-align:left; vertical-align:middle; border-bottom:2px solid #004b84; padding:4px;">' +
                                                  '<img src="http://dakota.local/logo.png" width="' + logoInfo.width + '" height="' + logoInfo.height + '" />' +
                                              '</td>'
                                            : '';

                                        var kopColSpanLeft = logoB64 ? 4 : 6;

                                        var kopHtml =
                                            '<table style="width:100%; border-collapse:collapse; font-family:Arial,sans-serif;">' +
                                                '<tr style="height:52px;">' +
                                                    logoCellHtml +
                                                    '<td colspan="' + kopColSpanLeft + '" style="font-size:14pt; font-weight:bold; color:#004b84; vertical-align:middle; border-bottom:2px solid #004b84; padding:6px 6px;">' +
                                                        'PT DAKOTA LOGISTIK INDONESIA<br/>' +
                                                        '<span style="font-size:8.5pt; font-weight:normal; color:#64748b;">Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi - Jawa Barat</span>' +
                                                    '</td>' +
                                                    '<td colspan="5" style="font-size:15pt; font-weight:bold; color:#004b84; text-align:right; vertical-align:middle; border-bottom:2px solid #004b84; padding:6px 4px;">' +
                                                        'KWITANSI PENAGIHAN' +
                                                    '</td>' +
                                                '</tr>' +
                                                '<tr><td colspan="11" style="height:6px;"></td></tr>' +
                                            '</table>';

                                        var infoRows =
                                            '<tr>' +
                                                '<td colspan="6" rowspan="' + (hasPO ? 6 : 5) + '" style="background:#f8fafc; border:1px solid #cbd5e1; padding:6px; vertical-align:top; font-family:Arial,sans-serif;">' +
                                                    '<span style="font-size:8pt; font-weight:bold; color:#64748b;">NAMA PELANGGAN :</span><br/>' +
                                                    '<span style="font-size:11pt; font-weight:bold; color:#0f172a;">' + custNameEsc + '</span><br/>' +
                                                    '<span style="font-size:8.5pt; color:#475569;">' + custAlamat1Esc + (custAlamat2Esc ? '<br/>' + custAlamat2Esc : '') + '</span>' +
                                                '</td>' +
                                                '<td colspan="2" style="background:#f8fafc; border-top:1px solid #cbd5e1; padding:2px 6px; font-size:9pt; color:#475569;">Tanggal Kwitansi</td>' +
                                                '<td colspan="3" style="background:#f8fafc; border-top:1px solid #cbd5e1; border-right:1px solid #cbd5e1; padding:2px 6px; font-size:9pt; color:#0f172a;">: ${tglKwitansiIndo}</td>' +
                                            '</tr>' +
                                            '<tr>' +
                                                '<td colspan="2" style="background:#f8fafc; padding:2px 6px; font-size:9pt; color:#475569;">Nomor Kwitansi</td>' +
                                                '<td colspan="3" style="background:#f8fafc; border-right:1px solid #cbd5e1; padding:2px 6px; font-size:9pt; color:#004b84;">: ${kwitansiDisplayNo || '-'}</td>' +
                                            '</tr>' +
                                            '<tr>' +
                                                '<td colspan="2" style="background:#f8fafc; padding:2px 6px; font-size:9pt; color:#475569;">Nomor Invoice</td>' +
                                                '<td colspan="3" style="background:#f8fafc; border-right:1px solid #cbd5e1; padding:2px 6px; font-size:9pt; color:#0284c7;">: ${noInvoiceResmi}</td>' +
                                            '</tr>' +
                                            '<tr>' +
                                                '<td colspan="2" style="background:#f8fafc; padding:2px 6px; font-size:9pt; color:#475569;">Nomor Faktur Pajak</td>' +
                                                '<td colspan="3" style="background:#f8fafc; border-right:1px solid #cbd5e1; padding:2px 6px; font-size:9pt; color:#0f172a; mso-number-format:\\@;">: ${noFakturPajak}</td>' +
                                            '</tr>' +
                                            '<tr>' +
                                                '<td colspan="2" style="background:#f8fafc; ' + (!hasPO ? 'border-bottom:1px solid #cbd5e1;' : '') + ' padding:2px 6px; font-size:9pt; color:#334155;">Tanggal Jatuh Tempo</td>' +
                                                '<td colspan="3" style="background:#f8fafc; border-right:1px solid #cbd5e1; ' + (!hasPO ? 'border-bottom:1px solid #cbd5e1;' : '') + ' padding:2px 6px; font-size:9pt; color:#1e293b;">: ${tglJatuhTempoIndo}</td>' +
                                            '</tr>' +
                                            (hasPO ?
                                                '<tr>' +
                                                    '<td colspan="2" style="background:#f8fafc; border-bottom:1px solid #cbd5e1; padding:2px 6px; font-size:9pt; font-weight:bold;">Nomor PO</td>' +
                                                    '<td colspan="3" style="background:#f8fafc; border-right:1px solid #cbd5e1; border-bottom:1px solid #cbd5e1; padding:2px 6px; font-size:9pt; font-weight:bold;">: ' + noPOEsc + '</td>' +
                                                '</tr>'
                                            : '');

                                        var infoBoxHtml =
                                            '<table style="width:100%; border-collapse:collapse; font-family:Arial,sans-serif;">' +
                                                infoRows +
                                                '<tr><td colspan="11" style="height:6px;"></td></tr>' +
                                            '</table>';

                                        var tblClone = document.getElementById('tblKwitansi1').cloneNode(true);
                                        var rawCells = tblClone.querySelectorAll('td[data-raw]');
                                        for (var i = 0; i < rawCells.length; i++) {
                                            var rawVal = rawCells[i].getAttribute('data-raw') || '0';
                                            rawCells[i].textContent = rawVal;
                                            rawCells[i].style.msoNumberFormat = "'#,##0'";
                                        }
                                        var tblUtama = document.getElementById('tblKwitansi1').outerHTML;

                                        var footerBoxHtml =
                                            '<table style="width:100%; border-collapse:collapse; font-family:Arial,sans-serif; font-size:9pt;">' +
                                                '<tr>' +
                                                    '<td colspan="4" rowspan="8" style="border:1px solid #94a3b8; padding:8px; vertical-align:top; line-height:1.4;">' +
                                                        '<b style="color:#004b84;">Transfer ke :</b><br/>' +
                                                        '<b style="color:#0f172a;">DAKOTA LOGISTIK INDONESIA PT</b><br/>' +
                                                        '<b style="color:#334155;">BANK CENTRAL ASIA (BCA)</b><br/>' +
                                                        '<b style="color:#334155;">KCU KALIMALANG</b><br/><br/>' +
                                                        '<b style="color:#0284c7; font-size:10pt;">NO REKENING : 2303937226</b>' +
                                                    '</td>' +
                                                    '<td colspan="4" rowspan="8" style="border:1px solid #94a3b8; padding:8px; text-align:center; vertical-align:top;">' +
                                                        '<b style="color:#0f172a;">PT. DAKOTA LOGISTIK INDONESIA</b>' +
                                                        '<br/><br/><br/><br/><br/>' +
                                                        '<b style="text-decoration:underline; color:#0f172a;">' + pejabatEsc + '</b>' +
                                                    '</td>' +
                                                    '<td colspan="2" style="border:1px solid #94a3b8; padding:3px 6px; font-weight:bold; color:#334155;">JUMLAH</td>' +
                                                    '<td style="border:1px solid #94a3b8; padding:3px 6px; text-align:right; font-weight:bold;">${totalBiayaKirim.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>' +
                                                '</tr>' +
                                                '<tr>' +
                                                    '<td colspan="2" style="border:1px solid #94a3b8; padding:3px 6px; color:#64748b;">(-) DISKON</td>' +
                                                    '<td style="border:1px solid #94a3b8; padding:3px 6px; text-align:right;">0.00</td>' +
                                                '</tr>' +
                                                '<tr>' +
                                                    '<td colspan="2" style="border:1px solid #94a3b8; padding:3px 6px; color:#64748b;">(+) ASURANSI/LOLO</td>' +
                                                    '<td style="border:1px solid #94a3b8; padding:3px 6px; text-align:right;">0.00</td>' +
                                                '</tr>' +
                                                '<tr>' +
                                                    '<td colspan="2" style="border:1px solid #94a3b8; padding:3px 6px; color:#64748b;">(+) PACKING/BM/LAIN</td>' +
                                                    '<td style="border:1px solid #94a3b8; padding:3px 6px; text-align:right;">${packingDanLainDisplay.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>' +
                                                '</tr>' +
                                                '<tr>' +
                                                    '<td colspan="2" style="border:1px solid #94a3b8; padding:3px 6px; font-weight:bold; background:#f8fafc; color:#0f172a;">NILAI JUAL</td>' +
                                                    '<td style="border:1px solid #94a3b8; padding:3px 6px; text-align:right; font-weight:bold; background:#f8fafc;">${nilaiJual.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>' +
                                                '</tr>' +
                                                '<tr>' +
                                                    '<td colspan="2" style="border:1px solid #94a3b8; padding:3px 6px; color:#64748b;">DPP</td>' +
                                                    '<td style="border:1px solid #94a3b8; padding:3px 6px; text-align:right;">${dpp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>' +
                                                '</tr>' +
                                                '<tr>' +
                                                    '<td colspan="2" style="border:1px solid #94a3b8; padding:3px 6px; color:#64748b;">PPN 1.1%</td>' +
                                                    '<td style="border:1px solid #94a3b8; padding:3px 6px; text-align:right;">${ppn.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>' +
                                                '</tr>' +
                                                '<tr>' +
                                                    '<td colspan="2" style="border:1px solid #94a3b8; padding:4px 6px; font-weight:bold; background:#f1f5f9; color:#004b84;">TOTAL TAGIHAN</td>' +
                                                    '<td style="border:1px solid #94a3b8; padding:4px 6px; text-align:right; font-weight:bold; background:#f1f5f9; color:#b91c1c;">${totalTagihan.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>' +
                                                '</tr>' +
                                            '</table>';

                                        var htmlBody =
                                            '<!DOCTYPE html>' +
                                            '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">' +
                                            '<head><meta charset="UTF-8">' +
                                            '<style>' +
                                                'body { font-family: Arial, sans-serif; }' +
                                                'table { border-collapse: collapse; }' +
                                                '#tblKwitansi1 th { background-color: #e2e8f0; color: #0f172a; font-weight: bold; border: 1px solid #94a3b8; padding: 5px; text-align: center; }' +
                                                '#tblKwitansi1 td { border: 1px solid #94a3b8; padding: 4px; }' +
                                            '</style>' +
                                            '</head><body>' +
                                            kopHtml + infoBoxHtml + tblUtama + footerBoxHtml +
                                            '</body></html>';

                                        var boundary = "----=_NextPart_DAKOTA_XLS_001";
                                        var b64Wrapped = logoB64 ? logoB64.replace(/(.{76})/g, "$1\\r\\n") : "";
                                        var mhtml =
                                            "MIME-Version: 1.0\\r\\n" +
                                            "Content-Type: multipart/related; boundary=\\"" + boundary + "\\"\\r\\n\\r\\n" +
                                            "--" + boundary + "\\r\\n" +
                                            "Content-Type: text/html; charset=\\"utf-8\\"\\r\\n" +
                                            "Content-Transfer-Encoding: 8bit\\r\\n\\r\\n" +
                                            htmlBody + "\\r\\n\\r\\n" +
                                            (b64Wrapped ? (
                                                "--" + boundary + "\\r\\n" +
                                                "Content-Location: http://dakota.local/logo.png\\r\\n" +
                                                "Content-Type: image/png\\r\\n" +
                                                "Content-Transfer-Encoding: base64\\r\\n\\r\\n" +
                                                b64Wrapped + "\\r\\n\\r\\n"
                                            ) : "") +
                                            "--" + boundary + "--";

                                        var blob = new Blob([mhtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
                                        var url = URL.createObjectURL(blob);
                                        var a = document.createElement('a');
                                        a.href = url;
                                        a.download = 'Kwitansi_${(kwitansiDisplayNo || noInvoiceResmi).replace(/\//g, '_')}.xls';
                                        document.body.appendChild(a);
                                        a.click();
                                        document.body.removeChild(a);
                                        URL.revokeObjectURL(url);
                                    });
                                }
                            <\/script>
                    </body>
                    </html>
                `);
                printWindow.document.close();
                return;
            }

            // 2. KWITANSI TIPE 2
            if (docType === 'KWITANSI_2') {
                const totalBiayaKirim = btts.reduce((s, b) => s + Number(b.bttt_harga || 0), 0);
                const totalDiskon = btts.reduce((s, b) => s + Number(b.bttt_disc || 0), 0);
                const totalAsuransi = btts.reduce((s, b) => s + Number(b.biaya_asuransi || 0), 0);
                const totalPacking = btts.reduce((s, b) => s + Number(b.biaya_packing || 0), 0);

                const nilaiJual = totalBiayaKirim - totalDiskon + totalAsuransi + totalPacking;
                const ppn = nilaiJual * 0.011;
                const grandTotal = Number(header.artih_total || (nilaiJual + ppn));
                const textTerbilang = (terbilangIndonesia(Math.round(grandTotal)).trim() + ' RUPIAH').replace(/\s+/g, ' ');

                printWindow.document.open();
                printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>KWITANSI - ${kwitansiDisplayNo || noInvoiceResmi}</title>
                        <style>
                            @page { size: A4 portrait; margin: 12mm 14mm; }
                            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #1e293b; margin: 0; padding: 10px 12px; }
                            .no-print { margin-bottom: 15px; text-align: right; }
                            .btn-print { padding: 7px 18px; font-weight: bold; border-radius: 6px; border: none; cursor: pointer; color: white; margin: 0 4px; font-size: 11px; text-transform: uppercase; }
                            @media print { .no-print { display: none !important; } }
                        </style>
                    </head>
                    <body>
                        <div class="no-print">
                            <button class="btn-print" style="background:#16a34a;" onclick="window.print()">PRINT</button>
                            <button class="btn-print" style="background:#e11d48;" onclick="window.close()">TUTUP</button>
                        </div>
                        <div style="display:flex; justify-content:center; align-items:center; gap:16px; margin-bottom:12px;">
                            <img src="${dakotaLogo}" alt="Logo Dakota Cargo" style="height:44px; object-fit:contain;" />
                            <div style="text-align:left;">
                                <h2 style="margin:0; font-size:15px; font-weight:900; color:#004b84; letter-spacing:0.3px;">PT DAKOTA LOGISTIK INDONESIA</h2>
                                <div style="font-size:10.5px; color:#475569; margin-top:2px;">Jl. Wibawa Mukti II No. 99, Jatiasih</div>
                                <div style="font-size:10.5px; color:#475569;">Kota Bekasi - Jawa Barat</div>
                            </div>
                        </div>
                        <div style="border-top: 1px solid #004b84; border-bottom: 2px solid #004b84; height: 2px; margin: 0 0 20px 0;"></div>
                        <div style="text-align:center; margin-bottom:24px;">
                            <span style="font-size:32px; font-weight:900; color:#004b84; letter-spacing:3px; display:inline-block; border-bottom:3px solid #004b84; padding-bottom:2px;">
                                KWITANSI
                            </span>
                        </div>
                        <div style="max-width: 95%; margin: 0 auto; line-height: 1.8; font-size: 12px;">
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td style="width: 20%; color:#334155; padding: 4px 0;">Nomor Kwitansi</td>
                                    <td style="width: 3%; text-align: center;">:</td>
                                    <td style="width: 77%;  font-weight: bold; font-size: 12.5px; color:#004b84;">
                                        ${kwitansiDisplayNo || '-'}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="color:#334155; padding: 4px 0;">Sudah Terima Dari</td>
                                    <td style="text-align: center;">:</td>
                                    <td style="font-weight: 900; text-transform: uppercase; color:#0f172a; font-size: 12.5px;">
                                        ${namaPelangganResmi}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="color:#334155; padding: 4px 0; vertical-align: top;">Banyaknya Uang</td>
                                    <td style="text-align: center; vertical-align: top;">:</td>
                                    <td style="font-style: italic; font-weight: 700; color:#1e293b; background: #f8fafc; padding: 5px 10px; border-radius: 4px;">
                                        ${textTerbilang}
                                    </td>
                                </tr>
                                <tr>
                                    <td style="color:#334155; padding: 6px 0 2px 0; vertical-align: top;">Untuk Pembayaran</td>
                                    <td style="text-align: center; vertical-align: top; padding-top: 6px;">:</td>
                                    <td style="padding-top: 6px; color:#1e293b;">
                                        <div style="font-weight: 800; color:#0f172a;">BIAYA PENGIRIMAN BARANG</div>
                                        <div style="color: #475569; font-size: 11px; margin-top: 2px;">
                                            Sesuai Faktur Penagihan : <span style=" font-weight: bold; color:#0284c7;">${noInvoiceResmi}</span>
                                        </div>
                                    </td>
                                    <tr>
                                        <td style="color:#334155; padding: 4px 0;">Tanggal Jatuh Tempo</td>
                                        <td style="text-align: center;">:</td>
                                        <td style="font-weight: 500; color:#1e293b;">
                                            ${tglJatuhTempoIndo}
                                        </td>
                                    </tr>
                                    ${hasNomorPO ? `
                                    <tr>
                                        <td style="font-weight: 600; padding: 2px 0;">Nomor PO</td>
                                        <td style="padding: 2px 4px;">:</td>
                                        <td style="font-weight: bold; color: #0f172a; padding: 2px 0;">
                                            ${nomorPOCustomer}
                                        </td>
                                    </tr>
                                    ` : ''}
                            </table>
                            <div style="margin-top: 20px; display: flex; align-items: center;">
                                <div style="border: 2px solid #004b84; background: #f0fdf4; border-radius: 8px; padding: 10px 20px; min-width: 250px;">
                                    <div style="font-size: 9.5px; color:#15803d; font-weight: 800; text-transform: uppercase; margin-bottom: 2px;">JUMLAH TAGIHAN :</div>
                                    <div style=" font-size: 23px; font-weight: 900; color: #0f172a; letter-spacing: 0.5px;">
                                        Rp ${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div style="margin-top: 35px; border-top: 1px dashed #cbd5e1; padding-top: 15px; display:flex; justify-content:space-between; align-items:flex-end;">
                            <div style="width: 44%; background:#f8fafc; padding: 8px 12px; border-radius: 6px; border: 1px solid #e2e8f0; font-size: 10.5px;">
                                <div style="font-weight:bold; color:#004b84; margin-bottom: 2px;">Pembayaran Transfer ke:</div>
                                <div style="font-weight:bold; color:#0f172a;">DAKOTA LOGISTIK INDONESIA PT</div>
                                <div style="color:#334155;">BANK CENTRAL ASIA (BCA) - KCU KALIMALANG</div>
                                <div style="font-weight:900;  color:#0284c7; font-size: 11.5px; margin-top: 2px;">
                                    NO REKENING : 2303937226
                                </div>
                            </div>
                            <div style="width: 40%; text-align: center;">
                                <div style="font-size: 11px; color:#475569; margin-bottom: 2px;">
                                    Bekasi, ${tglCetakIndo}
                                </div>
                                <div style="font-weight: 800; color:#0f172a; font-size: 11.5px;">PT. DAKOTA LOGISTIK INDONESIA</div>
                                <div style="height: 95px;"></div>
                                <div>
                                    <div style="font-weight: 900; text-decoration: underline; color:#0f172a; font-size: 12px; letter-spacing: 0.3px; text-transform:uppercase;">
                                        ${pejabatAccounting}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </body>
                    </html>
                `);
                printWindow.document.close();
                return;
            }

            // 3. FAKTUR TIPE 2
            if (docType === 'FAKTUR_2') {
                let totalBiayaKirim = 0;
                let totalDiskon = 0;
                let totalPacking = 0;
                let totalKoli = 0;
                let totalBeratReal = 0;
                let totalBeratVol = 0;
                let totalBiayaPenerus = 0;

                const faktur2RowsHtml = btts.map((b, idx) => {
                    const harga = Number(b.bttt_harga || 0);
                    const disc = Number(b.bttt_disc || 0);
                    const penerus = Number(b.bttt_biayapenerus || 0);
                    const packing = Number(b.biaya_packing || 0);
                    const koli = Number(b.bttt_jmlunit || 1);
                    const berat = Number(b.bttt_berat || 0);
                    const beratVol = Number(b.bttt_ukuran || 0);

                    const diskonNominal = (harga * (disc / 100.0));
                    const biayaKirimBersih = (harga - diskonNominal) + penerus;

                    const cleanKetFaktur = String(b.bttt_ket || '')
                        .replace(/\[B\.PACKING:.*?\]/gi, '')
                        .replace(/^.*?\(\d+\s*KOLI\)\s*-\s*CABANG:\s*[^\s-]+(?:\s*-\s*CARTER:\s*[^\n]+)?\s*/i, '')
                        .trim();

                    totalBiayaKirim += biayaKirimBersih;
                    totalDiskon += diskonNominal;
                    totalPacking += packing;
                    totalKoli += koli;
                    totalBeratReal += berat;
                    totalBeratVol += beratVol;
                    totalBiayaPenerus += penerus;

                    return `
                        <tr style="font-size: 9.5px; font-family: Arial, sans-serif;">
                            <td style="border: 1px solid #cbd5e1; padding: 5px 3px; text-align: center;">${idx + 1}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 4px;  font-weight: bold; color: #0284c7;">${b.bttt_id}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 3px; text-align: center;">${String(b.bttt_tanggal || '').substring(0, 10)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 4px; text-align: center;">DKI JAKARTA</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 4px;">${b.bttt_tujuankota || '-'}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 4px; font-weight: 500;">${b.bttt_tujuannama || '-'}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 3px; text-align: center;">${b.bttt_nosuratjalan || '-'}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 3px; text-align: center;">-</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 3px; text-align: center;">${(b.bttt_via || '-').toUpperCase()}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 3px; text-align: center; ">${koli}</td>
                            <td data-raw="${berat}" style="border: 1px solid #cbd5e1; padding: 5px 4px; text-align: right; ">${berat.toLocaleString('en-US')}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 4px; text-align: right; ">0</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 4px; text-align: right; ">${beratVol}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 3px; text-align: center; ">-</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 3px; text-align: center; ">-</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 4px; text-align: right;  font-weight: 600;">${biayaKirimBersih.toLocaleString('en-US')}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 5px 4px; font-size: 8.5px; color: #475569;">${cleanKetFaktur || '-'}</td>
                        </tr>
                    `;
                }).join('');

                const subtotalNilaiJual = totalBiayaKirim + totalPacking;
                const dpp = subtotalNilaiJual;
                const ppn = dpp * 0.011;
                const grandTotal = Number(header.artih_total || (subtotalNilaiJual + ppn));
                const textTerbilang = (terbilangIndonesia(Math.round(grandTotal)).trim() + ' RUPIAH').replace(/\s+/g, ' ');

                printWindow.document.open();
                printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>FAKTUR PENAGIHAN - ${noInvoiceResmi}</title>
                        <style>
                            @page { size: A4 landscape; margin: 8mm; }
                            body { font-family: Arial, sans-serif; font-size: 11px; margin: 0; padding: 12px; color: #1e293b; }
                            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
                            th { border: 1px solid #94a3b8; padding: 5px 3px; background-color: #e2e8f0; font-size: 9px; text-align: center; font-weight: bold; color: #0f172a; text-transform: uppercase; }
                            .no-print { margin-bottom: 12px; text-align: right; }
                            .btn-print { padding: 7px 18px; font-weight: bold; border-radius: 6px; border: none; cursor: pointer; color: white; margin: 0 4px; font-size: 11px; text-transform: uppercase; }
                            @media print { .no-print { display: none !important; } }
                        </style>
                    </head>
                    <body>
                        <div class="no-print">
                            <button class="btn-print" style="background:#16a34a;" onclick="window.print()">PRINT</button>
                            <button class="btn-print" style="background:#e11d48;" onclick="window.close()">TUTUP</button>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div style="display:flex; align-items:center; gap:12px;">
                                <img src="${dakotaLogo}" alt="Logo Dakota Cargo" style="height:44px; object-fit:contain;" />
                                <div>
                                    <h2 style="margin:0; font-size:15px; font-weight:900; color:#004b84; letter-spacing:0.3px;">PT DAKOTA LOGISTIK INDONESIA</h2>
                                    <div style="font-size:10px; color:#64748b; margin-top:2px;">Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi - Jawa Barat</div>
                                </div>
                            </div>
                            <div style="text-align:right;">
                                <h1 style="margin:0; font-size:20px; font-weight:900; letter-spacing:0.5px; color:#004b84;">FAKTUR PENAGIHAN</h1>
                                <div style="font-size:10px; font-weight:bold; color:#0284c7; margin-top:2px;">NO. KWITANSI: ${kwitansiDisplayNo || '-'}</div>
                            </div>
                        </div>
                        <div style="height:3px; background:#004b84; margin:8px 0 10px 0; border-radius:2px;"></div>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; font-size:10.5px; background:#f8fafc; padding:8px 10px; border-radius:6px; border:1px solid #e2e8f0;">
                            <div style="width: 52%;">
                                <div style="color:#64748b; font-size:10px; font-weight:bold; text-transform:uppercase;">NAMA PELANGGAN :</div>
                                <div style="font-weight:900; font-size:13px; color:#0f172a; text-transform:uppercase; margin-top:1px;">${namaPelangganResmi}</div>
                                <div style="font-size:10px; color:#475569; margin-top:2px;">
                                    ${header.cust_alamat || header.cust_alamat1 || 'KANTOR PUSAT OPERASIONAL'}
                                    ${header.cust_alamat2 && header.cust_alamat2.trim() !== '' ? `<br/>${header.cust_alamat2.trim()}` : ''}
                                </div>
                            </div>
                            <div style="width: 44%;">
                                <table style="width: 100%; border: none; margin: 0; font-size: 10.5px;">
                                    <tr>
                                        <td style="padding: 1px 0; width: 44%; color:#475569;">Tanggal Kwitansi</td>
                                        <td style="padding: 1px 0; width: 3%;">:</td>
                                        <td style="padding: 1px 0; font-weight: bold; color:#0f172a;">${tglCetakIndo}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 1px 0; color:#475569;">Nomor Invoice</td>
                                        <td style="padding: 1px 0;">:</td>
                                        <td style="padding: 1px 0; font-weight: 800;  color:#0284c7;">${noInvoiceResmi}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 1px 0; color:#475569;">Nomor Faktur Pajak</td>
                                        <td style="padding: 1px 0;">:</td>
                                        <td style="padding: 1px 0;  font-weight: 600;">${noFakturPajak}</td>
                                    </tr>
                                    <tr>
                                        <td style="color:#334155; padding: 4px 0;">Tanggal Jatuh Tempo</td>
                                        <td style="text-align: center;">:</td>
                                        <td style="font-weight: 500; color:#1e293b;">
                                            ${tglJatuhTempoIndo}
                                        </td>
                                    </tr>
                                    ${hasNomorPO ? `
                                    <tr>
                                        <td style="font-weight: 600; padding: 2px 0;">Nomor PO</td>
                                        <td style="padding: 2px 4px;">:</td>
                                        <td style="font-weight: bold; color: #0f172a; padding: 2px 0;">
                                            ${nomorPOCustomer}
                                        </td>
                                    </tr>
                                    ` : ''}
                                </table>
                            </div>
                        </div>
                        <table>
                            <thead>
                                <tr>
                                    <th rowspan="3" style="width:2.5%;">No</th>
                                    <th rowspan="3" style="width:11%;">Nomor<br/>STKB/AWB</th>
                                    <th rowspan="3" style="width:7%;">TANGGAL</th>
                                    <th rowspan="3" style="width:6%;">PROVINSI</th>
                                    <th rowspan="3" style="width:8%;">KOTA<br/>TUJUAN</th>
                                    <th rowspan="3" style="width:12%;">PENERIMA</th>
                                    <th rowspan="3" style="width:12%;">NOMOR SURAT</th>
                                    <th rowspan="3" style="width:7%;">NOMOR PI<br/>/KET LAIN</th>
                                    <th rowspan="3" style="width:5%;">SERVICE</th>
                                    <th colspan="4" style="width:15%;">JUMLAH DIKIRIM</th>
                                    <th colspan="2" style="width:7%;">TARIF PENGIRIMAN</th>
                                    <th rowspan="3" style="width:8%;">JUMLAH<br/>TAGIHAN<br/>(Rp.)</th>
                                    <th rowspan="3" style="width:8%;">KETERANGAN</th>
                                </tr>
                                <tr>
                                    <th rowspan="2" style="width:3%;">KOLI<br/>/PALET</th>
                                    <th colspan="2">BERAT REAL</th>
                                    <th rowspan="2" style="width:3%;">BERAT<br/>VOL</th>
                                    <th rowspan="2" style="width:4%;">MINIMUM<br/>/CARTER</th>
                                    <th rowspan="2" style="width:3%;">LANJUTAN</th>
                                </tr>
                                <tr>
                                    <th style="width:4%;">(KG)</th>
                                    <th style="width:3%;">(M3)</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${faktur2RowsHtml || '<tr><td colspan="17" style="text-align:center; padding:10px;">Tidak ada data resi</td></tr>'}
                                <tr>
                                    <td colspan="13" rowspan="7" style="border: 1px solid #94a3b8; padding: 10px 12px; vertical-align: bottom; font-size: 10.5px; background:#f8fafc;">
                                        <span style="color:#64748b;">Terbilang: </span> <span style="font-weight:bold; font-style:italic; color:#0f172a;">${textTerbilang}</span>
                                    </td>
                                    <td colspan="3" style="border: 1px solid #94a3b8; padding: 3px 6px; font-size: 9.5px; color:#64748b; border-bottom: 1px solid #cbd5e1;">Diskon</td>
                                    <td style="border: 1px solid #94a3b8; padding: 3px 6px; text-align: right;  font-size: 9.5px; border-bottom: 1px solid #cbd5e1;">${totalDiskon.toLocaleString('en-US')}.00</td>
                                </tr>
                                <tr>
                                    <td colspan="3" style="border: 1px solid #94a3b8; padding: 3px 6px; font-weight: bold; font-size: 9.5px; color:#334155; border-bottom: 1px solid #cbd5e1;">JUMLAH BIAYA KIRIM</td>
                                    <td style="border: 1px solid #94a3b8; padding: 3px 6px; text-align: right;  font-weight: bold; font-size: 9.5px; border-bottom: 1px solid #cbd5e1;">${totalBiayaKirim.toLocaleString('en-US')}.00</td>
                                </tr>
                                <tr>
                                    <td colspan="3" style="border: 1px solid #94a3b8; padding: 3px 6px; font-size: 9.5px; color:#64748b; border-bottom: 1px solid #cbd5e1;">Ditambah Packing</td>
                                    <td style="border: 1px solid #94a3b8; padding: 3px 6px; text-align: right;  font-size: 9.5px; border-bottom: 1px solid #cbd5e1;">${totalPacking.toLocaleString('en-US')}.00</td>
                                </tr>
                                <tr style="background:#f8fafc;">
                                    <td colspan="3" style="border: 1px solid #94a3b8; padding: 3px 6px; font-weight: bold; font-size: 9.5px; color:#0f172a; border-bottom: 1px solid #cbd5e1;">NILAI JUAL</td>
                                    <td style="border: 1px solid #94a3b8; padding: 3px 6px; text-align: right;  font-weight: bold; border-bottom: 1px solid #cbd5e1;">${subtotalNilaiJual.toLocaleString('en-US')}.00</td>
                                </tr>
                                <tr>
                                    <td colspan="3" style="border: 1px solid #94a3b8; padding: 3px 6px; font-size: 9.5px; color:#64748b; border-bottom: 1px solid #cbd5e1;">DPP</td>
                                    <td style="border: 1px solid #94a3b8; padding: 3px 6px; text-align: right;  border-bottom: 1px solid #cbd5e1;">${dpp.toLocaleString('en-US')}.00</td>
                                </tr>
                                <tr>
                                    <td colspan="3" style="border: 1px solid #94a3b8; padding: 3px 6px; font-size: 9.5px; color:#64748b; border-bottom: 1px solid #cbd5e1;">PPN 1.1%</td>
                                    <td style="border: 1px solid #94a3b8; padding: 3px 6px; text-align: right;  border-bottom: 1px solid #cbd5e1;">${ppn.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                </tr>
                                <tr style="background:#f1f5f9; font-weight: bold;">
                                    <td colspan="3" style="border: 1px solid #94a3b8; padding: 4px 6px; color:#004b84; font-size: 10px;">TOTAL TAGIHAN</td>
                                    <td style="border: 1px solid #94a3b8; padding: 4px 6px; text-align: right;  font-weight: 900; font-size: 11px; color:#b91c1c;">${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                </tr>
                            </tbody>
                        </table>
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-top:16px; font-size:10px;">
                            <div style="width: 32%; background:#f8fafc; padding: 8px 12px; border-radius: 6px; border: 1px solid #e2e8f0;">
                                <div style="font-weight:bold; color:#004b84; margin-bottom:2px; font-size:10.5px;">Pembayaran Transfer ke:</div>
                                <div style="font-weight:bold; color:#0f172a;">DAKOTA LOGISTIK INDONESIA PT</div>
                                <div style="color:#334155;">BANK CENTRAL ASIA (BCA)</div>
                                <div style="color:#334155;">KCU KALIMALANG</div>
                                <div style="font-weight:900; font-family:monospace; color:#0284c7; font-size:11.5px; margin-top:2px;">
                                    NO REKENING : 2303937226
                                </div>
                            </div>
                            <div style="width: 32%; background:#f8fafc; padding: 8px 12px; border-radius: 6px; border: 1px solid #e2e8f0;">
                                <div style="font-weight:bold; color:#004b84; margin-bottom:2px; font-size:10.5px;">Bukti Pembayaran Mohon:</div>
                                <div style="color:#334155;">FAX KE : (021) 82401076</div>
                                <div style="color:#334155; margin-top:1px;">Atau Email Ke :</div>
                                <div style="font-weight:bold; color:#0284c7; font-size:10.5px; margin-top:2px;">marketing.pusat@dakotacargo.co.id</div>
                            </div>
                            <div style="width: 30%; text-align: center;">
                                <div style="font-size: 10.5px; color:#475569; margin-bottom: 2px;">Bekasi, ${tglCetakIndo}</div>
                                <div style="font-weight:bold; color:#0f172a; font-size:11px;">PT DAKOTA LOGISTIK INDONESIA</div>
                                <div style="height: 55px;"></div>
                                <div>
                                    <div style="font-weight:bold; text-decoration:underline; color:#0f172a; font-size:11px; text-transform:uppercase;">${pejabatAccounting}</div>
                                </div>
                            </div>
                        </div>
                    </body>
                    </html>
                `);
                printWindow.document.close();
                return;
            }

            // 4. SUMMARY BILLING
            if (docType === 'SUMMARY') {
                let totalKoli = 0;
                let totalVolume = 0;
                let totalBerat = 0;
                let totalTagihan = 0;

                const summaryRowsHtml = btts.map((b, idx) => {
                    const koli = Number(b.bttt_jmlunit || 1);
                    const volume = Number(b.bttt_ukuran || 0);
                    const berat = Number(b.bttt_berat || 0);
                    const harga = Number(b.subtotal || b.bttt_harga || 0);

                    const cleanRemark = String(b.bttt_ket || '')
                        .replace(/\[B\.PACKING:.*?\]/gi, '')
                        .replace(/^.*?\(\d+\s*KOLI\)\s*-\s*CABANG:\s*[^\s-]+(?:\s*-\s*CARTER:\s*[^\n]+)?\s*/i, '')
                        .trim();

                    totalKoli += koli;
                    totalVolume += volume;
                    totalBerat += berat;
                    totalTagihan += harga;

                    const tglKirim = b.bttt_tanggal ? String(b.bttt_tanggal).substring(0, 10) : '-';

                    return `
                        <tr style="font-size: 9px; font-family: Arial, sans-serif;">
                            <td style="border: 1px solid #cbd5e1; padding: 4px 2px; text-align: center;">${idx + 1}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 3px; text-align: center;">${String(header.artih_tanggal || '').substring(0, 10)}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 4px;  font-weight: bold; color: #0284c7;">${noInvoiceResmi}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 4px; ">${kwitansiDisplayNo || '-'}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 4px;  font-weight: bold; color: #0f172a;">${b.bttt_id}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 3px; text-align: center;">${tglKirim}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 3px;">${b.bttt_asalname || header.cust_name || '-'}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 3px; text-align: center;">${b.no_skb || b.bttt_nosuratjalan || '-'}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 2px; text-align: center;">LAND REGULER</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 3px;">${b.bttt_tujuannama || b.bttt_tujuankota || '-'}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 2px; text-align: center;">REGULER</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 2px; text-align: center; ">${koli}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 3px; text-align: right; ">${volume}</td>
                            <td data-raw="${berat}" style="border: 1px solid #cbd5e1; padding: 4px 3px; text-align: right; ">${berat.toLocaleString('en-US')}</td>
                            <td colspan="4" style="border: 1px solid #cbd5e1; text-align: center;">-</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 4px; text-align: right;  font-weight: bold; color: #0f172a;">${harga.toLocaleString('en-US')}</td>
                            <td style="border: 1px solid #cbd5e1; padding: 4px 3px; font-size: 8.5px; color: #475569;">${cleanRemark || '-'}</td>
                        </tr>
                    `;
                }).join('');

                printWindow.document.open();
                printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>SUMMARY BILLING - ${noInvoiceResmi}</title>
                        <style>
                            @page { size: A3 landscape; margin: 8mm; }
                            body { font-family: Arial, sans-serif; font-size: 11px; margin: 0; padding: 10px; color: #1e293b; }
                            table { width: 100%; border-collapse: collapse; margin-top: 6px; }
                            th { border: 1px solid #94a3b8; padding: 5px 2px; background-color: #e2e8f0; font-size: 8.5px; text-align: center; font-weight: bold; color: #0f172a; text-transform: uppercase; }
                            .no-print { margin-bottom: 12px; text-align: right; }
                            .btn-print { padding: 7px 18px; font-weight: bold; border-radius: 6px; border: none; cursor: pointer; color: white; margin: 0 4px; font-size: 11px; text-transform: uppercase; }
                            @media print { .no-print { display: none !important; } }
                        </style>
                    </head>
                    <body>
                        <div class="no-print">
                            <button class="btn-print" style="background:#16a34a;" onclick="window.print()">PRINT</button>
                            <button class="btn-print" style="background:#e11d48;" onclick="window.close()">TUTUP</button>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div style="display:flex; align-items:center; gap:12px;">
                                <img src="${dakotaLogo}" alt="Logo Dakota Cargo" style="height:44px; object-fit:contain;" />
                                <div>
                                    <h2 style="margin:0; font-size:15px; font-weight:900; color:#004b84; letter-spacing:0.3px;">PT DAKOTA LOGISTIK INDONESIA</h2>
                                    <div style="font-size:10px; color:#64748b; margin-top:2px;">Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi - Jawa Barat</div>
                                </div>
                            </div>
                            <div style="text-align:right;">
                                <h1 style="margin:0; font-size:20px; font-weight:900; letter-spacing:0.5px; color:#004b84;">SUMMARY BILLING</h1>
                                <div style="font-size:10px; font-weight:bold; color:#0f172a; margin-top:2px;">
                                    NO. FAKTUR: <span style="font-family:monospace; color:#0284c7;">${noInvoiceResmi}</span>
                                </div>
                                <div style="font-size:10px; color:#64748b;">
                                    NO. KWITANSI: <span style="font-family:monospace;">${kwitansiDisplayNo || '-'}</span> | CUSTOMER: <b>${namaPelangganResmi}</b>
                                </div>
                            </div>
                        </div>
                        <div style="height:3px; background:#004b84; margin:8px 0 10px 0; border-radius:2px;"></div>
                        <table>
                            <thead>
                                <tr>
                                    <th style="width:2%;">No</th>
                                    <th style="width:5%;">Tanggal<br/>Invoice</th>
                                    <th style="width:9%;">Invoice<br/>Number</th>
                                    <th style="width:8%;">No.<br/>Kwitansi</th>
                                    <th style="width:8%;">No Resi</th>
                                    <th style="width:5%;">Tanggal<br/>Pengiriman</th>
                                    <th style="width:10%;">Pengirim</th>
                                    <th style="width:5%;">No.<br/>SKB</th>
                                    <th style="width:5%;">Jenis<br/>Pengiriman</th>
                                    <th style="width:9%;">Tujuan</th>
                                    <th style="width:4%;">Jenis<br/>Angkutan</th>
                                    <th style="width:3%;">Koli</th>
                                    <th style="width:3%;">Volume<br/>(Cbm)</th>
                                    <th style="width:4%;">Berat<br/>(Kg)</th>
                                    <th colspan="4" style="width:12%;">Rincian Biaya</th>
                                    <th style="width:5%;">Total<br/>Tagihan</th>
                                    <th style="width:6%;">REMARK</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${summaryRowsHtml || '<tr><td colspan="20" style="text-align:center; padding:10px;">Tidak ada rincian data</td></tr>'}
                            </tbody>
                            <tfoot>
                                <tr style="background:#f1f5f9; font-weight:bold; font-size:9.5px;">
                                    <td colspan="11" style="border:1px solid #94a3b8; padding:5px; text-align:center; color:#004b84;">TOTAL KESELURUHAN :</td>
                                    <td style="border:1px solid #94a3b8; padding:5px; text-align:center; font-family:monospace;">${totalKoli}</td>
                                    <td style="border:1px solid #94a3b8; padding:5px; text-align:right; font-family:monospace;">${totalVolume}</td>
                                    <td style="border:1px solid #94a3b8; padding:5px; text-align:right; font-family:monospace;">${totalBerat.toLocaleString('en-US')}</td>
                                    <td colspan="4" style="border:1px solid #94a3b8; text-align:center;">-</td>
                                    <td style="border:1px solid #94a3b8; padding:5px; text-align:right; font-family:monospace; color:#b91c1c; font-size:10.5px;">${totalTagihan.toLocaleString('en-US')}</td>
                                    <td style="border:1px solid #94a3b8;"></td>
                                </tr>
                            </tfoot>
                        </table>
                    </body>
                    </html>
                `);
                printWindow.document.close();
                return;
            }

            // 5. DEFAULT FAKTUR PENAGIHAN
            let totalBerat = 0;
            let totalUkuran = 0;
            let totalPacking = 0;
            let totalBiayaKirim = 0;
            let totalBiayaPenerus = 0;
            let grandTotal = 0;

            const rowsHtml = btts.map((b, idx) => {
                const sub = Number(b.subtotal || b.bttt_harga || 0);
                totalBerat += Number(b.bttt_berat || 0);
                totalUkuran += Number(b.bttt_ukuran || 0);
                totalPacking += Number(b.biaya_packing || 0);
                totalBiayaKirim += Number(b.bttt_harga || 0);
                totalBiayaPenerus += Number(b.bttt_biayapenerus || 0);
                grandTotal += sub;

                return `
                    <tr style=" font-size: 10px;">
                        <td style="border: 1px solid #333; padding: 4px; text-align: center;">${idx + 1}</td>
                        <td style="border: 1px solid #333; padding: 4px;">${noInvoiceResmi}</td>
                        <td style="border: 1px solid #333; padding: 4px;">${namaPelangganResmi}</td>
                        <td style="border: 1px solid #333; padding: 4px; font-weight: bold;">${b.bttt_id}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: center;">${String(b.bttt_tanggal).substring(0, 10)}</td>
                        <td style="border: 1px solid #333; padding: 4px;">${b.bttt_tujuankota || '-'}</td>
                        <td style="border: 1px solid #333; padding: 4px;">${b.bttt_tujuannama || '-'}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: center;">${(b.bttt_via || '-').toUpperCase()}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: right;">${Number(b.bttt_jmlunit || 1)}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: right;">${Number(b.bttt_berat || 0).toLocaleString('en-US')}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: right;">${Number(b.bttt_ukuran || 0)}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: right;">${Number(b.biaya_packing || 0).toLocaleString('en-US')}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: right;">${Number(b.bttt_biayapenerus || 0).toLocaleString('en-US')}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: right;">${Number(b.bttt_harga || 0).toLocaleString('en-US')}</td>
                        <td style="border: 1px solid #333; padding: 4px; text-align: right; font-weight: bold;">${sub.toLocaleString('en-US')}</td>
                    </tr>
                `;
            }).join('');

            const titleHeader = 'FAKTUR PENAGIHAN';

            printWindow.document.open();
            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>${titleHeader} - ${header.artih_id}</title>
                    <style>
                        @page { size: A4 landscape; margin: 8mm; }
                        body { font-family: Arial, sans-serif; font-size: 11px; margin: 0; padding: 10px; color: #000; }
                        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                        th { border: 1px solid #000; padding: 5px 3px; background-color: #cbd5e1; font-size: 9px; text-align: center; }
                        .btn-ctrl { padding: 7px 18px; font-weight: bold; border-radius: 6px; border: none; cursor: pointer; text-transform: uppercase; margin: 0 4px; }
                        @media print { .no-print { display: none !important; } }
                    </style>
                </head>
                <body>
                    <div class="no-print" style="margin-bottom: 12px; text-align: right;">
                        <button class="btn-ctrl" style="background:#16a34a; color:white;" onclick="window.print()">PRINT</button>
                        <button class="btn-ctrl" style="background:#e11d48; color:white;" onclick="window.close()">TUTUP</button>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #000; padding-bottom:6px;">
                        <div style="display:flex; align-items:center; gap:10px;">
                            <img src="${dakotaLogo}" alt="Logo" style="height:38px;" />
                            <div>
                                <h2 style="margin:0; font-size:14px; font-weight:900;">PT DAKOTA LOGISTIK INDONESIA</h2>
                                <div style="font-size:10px; color:#444;">Jl. Wibawa Mukti II No. 99, Jatiasih, Bekasi</div>
                            </div>
                        </div>
                        <div style="text-align:right;">
                            <h2 style="margin:0; font-size:15px; font-weight:900; text-decoration:underline;">${titleHeader}</h2>
                            <div style="font-size:10px; font-weight:bold; margin-top:2px;">NO. FAKTUR: ${noInvoiceResmi}</div>
                            <div style="font-size:10px; color:#555;">NO. KWITANSI: ${kwitansiDisplayNo || '-'}</div>
                            <div style="font-size:10px; color:#555;">CUSTOMER: ${namaPelangganResmi}</div>
                        </div>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th style="width:3%;">NO</th>
                                <th style="width:10%;">NO. INVOICE</th>
                                <th style="width:16%;">NAMA CUSTOMER</th>
                                <th style="width:10%;">NO. BTT</th>
                                <th style="width:8%;">TANGGAL</th>
                                <th style="width:9%;">KOTA TUJUAN</th>
                                <th style="width:12%;">PENERIMA</th>
                                <th style="width:5%;">SERVICE</th>
                                <th style="width:4%;">KOLI</th>
                                <th style="width:5%;">BERAT</th>
                                <th style="width:4%;">UKURAN</th>
                                <th style="width:6%;">PACKING</th>
                                <th style="width:6%;">PENERUS</th>
                                <th style="width:7%;">BIAYA KIRIM</th>
                                <th style="width:8%;">TOTAL BIAYA</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                        <tfoot>
                            <tr style="background-color:#f1f5f9; font-weight:bold; font-family:monospace; font-size:10px;">
                                <td colspan="8" style="border:1px solid #333; padding:5px; text-align:center;">JUMLAH TOTAL :</td>
                                <td style="border:1px solid #333; padding:5px; text-align:right;">-</td>
                                <td style="border:1px solid #333; padding:5px; text-align:right;">${totalBerat.toLocaleString('en-US')}</td>
                                <td style="border:1px solid #333; padding:5px; text-align:right;">${totalUkuran}</td>
                                <td style="border:1px solid #333; padding:5px; text-align:right;">${totalPacking.toLocaleString('en-US')}</td>
                                <td style="border:1px solid #333; padding:5px; text-align:right;">${totalBiayaPenerus.toLocaleString('en-US')}</td>
                                <td style="border:1px solid #333; padding:5px; text-align:right;">${totalBiayaKirim.toLocaleString('en-US')}</td>
                                <td style="border:1px solid #333; padding:5px; text-align:right; font-weight:900; color:#b91c1c;">${grandTotal.toLocaleString('en-US')}</td>
                            </tr>
                        </tfoot>
                    </table>
                </body>
                </html>
            `);
            printWindow.document.close();
        } catch (err) {
            printWindow.close();
            console.error("Detail Error Print:", err);
            Swal.fire('Error', 'Gagal memuat dokumen cetak faktur: ' + (err.message || err), 'error');
        }
    };

    const handleDownloadRTF = (item) => {
        if (!item) return;

        const content = `{\\rtf1\\ansi\\deff0
            {\\fonttbl{\\f0\\fnil\\fcharset0 Arial;}}
            \\viewkind4\\uc1\\pard\\qc\\b\\fs24 PT DAKOTA LOGISTIK INDONESIA\\par
            \\fs20 TANDA TERIMA TAGIHAN\\par\\b0\\par
            \\pard\\fs18
            Nomor Invoice : ${formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal)}\\par
            Nomor Kwitansi: ${item.artih_nokw || '-'}\\par
            Pelanggan     : ${item.cust_name || item.artih_custname}\\par
            Tanggal       : ${String(item.artih_tanggal || '').substring(0, 10)}\\par
            Total Tagihan : ${Number(item.artih_total || 0).toLocaleString('en-US')}\\par\\par
            \\pard\\qc ( Lembar Asli Untuk Pembawa Tagihan )\\par
            }`;

        const blob = new Blob([content], { type: 'application/rtf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `TandaTerimaTagihan-${formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal)}.rtf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    // =========================================================================
    // 🖨️ 1. PRINT BTT ALL (TAMPILAN MODERN BTT 3 RANGKAP IDENTIK BttPrintPage)
    // =========================================================================
    const handlePrintAllBTT = async (invoiceItem) => {
        const item = invoiceItem || activeInvoice;
        if (!item || !item.artih_id) {
            Swal.fire('Peringatan', 'Data invoice tidak valid.', 'warning');
            return;
        }

        const printWin = window.open('', '_blank', 'width=1050,height=920,scrollbars=yes');
        if (!printWin) {
            Swal.fire('Popup Diblokir', 'Izinkan popup browser untuk mencetak BTT.', 'warning');
            return;
        }
        printWin.document.write(`<html><head><title>Memuat BTT...</title></head><body style="font-family:sans-serif;text-align:center;padding-top:60px;"><h3>Sedang memuat seluruh BTT untuk Invoice ${formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal)}...</h3></body></html>`);

        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get(`/piutang/invoice/detail?id=${encodeURIComponent(item.artih_id)}&pt_id=${ptId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const header = res.data?.data?.header || res.data?.header || item;
            const btts = res.data?.data?.btt_list || res.data?.btt_list || [];

            if (btts.length === 0) {
                printWin.close();
                Swal.fire('Info', 'Tidak ditemukan daftar BTT pada invoice ini.', 'info');
                return;
            }

            const resolveWilayah = (kotaRaw, alamatRaw) => {
                const full = `${alamatRaw || ''} ${kotaRaw || ''}`.toUpperCase();
                const provs = [
                    'DKI JAKARTA', 'JAWA BARAT', 'BANTEN', 'JAWA TENGAH', 'DI YOGYAKARTA', 'YOGYAKARTA', 'JAWA TIMUR',
                    'ACEH', 'SUMATERA UTARA', 'SUMATERA BARAT', 'RIAU', 'KEPULAUAN RIAU', 'JAMBI', 'SUMATERA SELATAN',
                    'BENGKULU', 'LAMPUNG', 'KEPULAUAN BANGKA BELITUNG', 'BALI', 'NUSA TENGGARA BARAT', 'NUSA TENGGARA TIMUR',
                    'KALIMANTAN BARAT', 'KALIMANTAN TENGAH', 'KALIMANTAN SELATAN', 'KALIMANTAN TIMUR', 'KALIMANTAN UTARA',
                    'SULAWESI UTARA', 'SULAWESI TENGAH', 'SULAWESI SELATAN', 'SULAWESI TENGGARA', 'GORONTALO', 'SULAWESI BARAT',
                    'MALUKU', 'MALUKU UTARA', 'PAPUA', 'PAPUA BARAT'
                ];
                const hit = provs.find(p => full.includes(p));
                if (hit) return hit;
                const k = (kotaRaw || '').toUpperCase();
                if (/BEKASI|BOGOR|DEPOK|BANDUNG|CIMAHI|CIKARANG|KARAWANG|PURWAKARTA|SUBANG|SUKABUMI|CIANJUR|GARUT|TASIKMALAYA|CIREBON/.test(k)) return 'JAWA BARAT';
                if (/JAKARTA/.test(k)) return 'DKI JAKARTA';
                if (/TANGERANG|SERANG|CILEGON/.test(k)) return 'BANTEN';
                if (/SEMARANG|SOLO|SURAKARTA|MAGELANG|PEKALONGAN|TEGAL|SALATIGA|BANYUMAS|PURWOKERTO|CILACAP|KUDUS|JEPARA|PATI|KLATEN|SUKOHARJO/.test(k)) return 'JAWA TENGAH';
                if (/SURABAYA|SIDOARJO|GRESIK|MALANG|PASURUAN|PROBOLINGGO|MOJOKERTO|JOMBANG|KEDIRI|BLITAR|MADIUN|JEMBER|BANYUWANGI/.test(k)) return 'JAWA TIMUR';
                if (/MEDAN|BINJAI|DELI SERDANG|PEMATANGSIANTAR|TEBING TINGGI/.test(k)) return 'SUMATERA UTARA';
                if (/PADANG|BUKITTINGGI|PAYAKUMBUH/.test(k)) return 'SUMATERA BARAT';
                if (/PALEMBANG|PEKANBARU|BATAM|BANDAR LAMPUNG/.test(k)) return 'SUMATERA';
                if (/DENPASAR|BADUNG|GIANYAR/.test(k)) return 'BALI';
                if (/MAKASSAR|BALIKPAPAN|SAMARINDA|BANJARMASIN|PONTIANAK/.test(k)) return 'KALIMANTAN / SULAWESI';
                return '-';
            };

            const tipeLembaran = [
                { label: 'UNTUK PENGIRIM', kasta: 'Lembar 1 dari 3', isHarga: true, isStempel: false },
                { label: 'KEMBALI KE CAB. PENGIRIM', kasta: 'Lembar 2 dari 3', isHarga: false, isStempel: true },
                { label: 'UNTUK ARSIP', kasta: 'Lembar 3 dari 3', isHarga: false, isStempel: false }
            ];

            const noInvoiceDisplay = formatNomorInvoiceResmi(header.artih_id, header.artih_tanggal);

            const allBttSheetsHtml = btts.map((b, bIdx) => {
                const resiNo = String(b.bttt_id || '').trim();
                const tglObj = b.bttt_tanggal ? new Date(b.bttt_tanggal) : new Date();
                const validDate = !isNaN(tglObj.getTime()) ? tglObj : new Date();
                const tglKirimStr = `${String(validDate.getDate()).padStart(2, '0')}/${String(validDate.getMonth() + 1).padStart(2, '0')}/${validDate.getFullYear()} ${String(validDate.getHours()).padStart(2, '0')}:${String(validDate.getMinutes()).padStart(2, '0')}:${String(validDate.getSeconds()).padStart(2, '0')}`;

                const estDate = new Date(validDate);
                estDate.setDate(estDate.getDate() + 2);
                const estTerimaStr = estDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
                const wajibKembaliStr = estDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

                const rawKet = String(b.bttt_ket || '').trim();
                const matchBarangKoli = rawKet.match(/^([A-Z0-9\s/&-]+?)\s*\((\d+)\s*KOLI\)/i);

                let isiKiriman = String(b.bttt_namabarang || '').trim();
                if ((!isiKiriman || isiKiriman.toUpperCase() === 'OBAT' || isiKiriman.toUpperCase() === 'PRODUK FARMASI / KESEHATAN') && matchBarangKoli) {
                    isiKiriman = matchBarangKoli[1].trim().toUpperCase();
                }
                if (!isiKiriman) isiKiriman = 'PRODUK FARMASI / KESEHATAN';

                let jmlKoli = parseInt(b.bttt_jmlunit, 10) || 0;
                if (jmlKoli <= 1 && matchBarangKoli) {
                    jmlKoli = parseInt(matchBarangKoli[2], 10) || 1;
                }
                if (jmlKoli < 1) jmlKoli = 1;

                const cleanKet = rawKet
                    .replace(/\[B\.PACKING:.*?\]/gi, '')
                    .replace(/^.*?\(\d+\s*KOLI\)\s*-\s*CABANG:\s*[^\s-]+(?:\s*-\s*CARTER:\s*[^\n]+)?\s*/i, '')
                    .trim();

                const isDangerousGoods = isiKiriman.toUpperCase().includes('CHEMICAL');
                const layananText = b.bttt_paketyn === 'N' ? 'CARTER' : 'REGULER';
                const kodeBayar = String(b.bttt_pembayaran || b.bttt_jenisharga || '0').trim();
                const pembayaranText = kodeBayar === '0' ? 'TUNAI' : kodeBayar === '2' ? 'KREDIT' : '';
                const viaText = (b.bttt_via || '').toUpperCase();
                const tujuanWilayah = resolveWilayah(b.bttt_tujuankota, b.bttt_tujuanalamat);

                const alamatPenerima = [
                    b.bttt_tujuanalamat || '',
                    [
                        b.bttt_tujuankelurahan ? `KEL. ${b.bttt_tujuankelurahan}` : '',
                        b.bttt_tujuankecamatan ? `KEC. ${b.bttt_tujuankecamatan}` : ''
                    ].filter(Boolean).join(', '),
                    [b.bttt_tujuankota, b.bttt_tujuankodepos && b.bttt_tujuankodepos !== '-' ? b.bttt_tujuankodepos : ''].filter(Boolean).join(' ')
                ].filter(Boolean).join('<br/>');

                const biayaKirim = Math.round(Number(b.bttt_harga || 0));
                const biayaPenerus = Math.round(Number(b.bttt_biayapenerus || 0));
                const biayaPacking = Math.round(Number(b.biaya_packing || 0));
                const totalBiaya = biayaKirim + biayaPenerus + biayaPacking;
                const marketingUser = (b.bttt_updateid || 'SUPERDLI').toUpperCase();

                const lembarHtml = tipeLembaran.map((lembar, lIdx) => {
                    const barcodeId = `bc_${bIdx}_${lIdx}`;
                    const qrId = `qr_${bIdx}_${lIdx}`;

                    return `
                        <div class="btt-card">
                            ${lIdx === 0 && isDangerousGoods ? `
                                <div class="stamp-overlay">
                                    <div class="stamp-dg">
                                        <div style="font-size:26px; letter-spacing:3px; line-height:1;">DANGEROUS GOODS</div>
                                        <div style="font-size:13px; letter-spacing:1.5px; margin-top:3px;">[ B3 - CHEMICALS HAZARDOUS ]</div>
                                    </div>
                                </div>
                            ` : ''}

                            ${lembar.isStempel ? `
                                <div class="stamp-overlay">
                                    <div class="stamp-return">
                                        <div style="font-size:22px; letter-spacing:2.5px; line-height:1;">DOKUMEN WAJIB KEMBALI</div>
                                        <div style="font-size:12px; letter-spacing:1px; margin-top:3px;">SEBELUM : ${wajibKembaliStr.toUpperCase()}</div>
                                    </div>
                                </div>
                            ` : ''}

                            <!-- HEADER -->
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1.5px solid #1e293b; padding-bottom:4px;">
                                <div style="display:flex; gap:10px; align-items:center; max-width:62%;">
                                    <img src="${dakotaLogo}" alt="Logo" style="width:72px; height:auto; object-fit:contain;" />
                                    <div>
                                        <div style="font-size:11px; font-weight:900; color:#0f172a; line-height:1.1;">DAKOTA LOGISTIK INDONESIA (DLI)</div>
                                        <div style="font-size:9px; font-weight:800; color:#1e293b;">${(b.bttt_asalagennama || 'DLI PUSAT').toUpperCase()}</div>
                                        <div style="font-size:7.5px; color:#475569;">Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi</div>
                                        <div style="font-size:7.5px; color:#475569;">BEKASI KOTA - Telp: (021) 8603278 / (021) 86608589</div>
                                    </div>
                                </div>
                                <div style="text-align:right;">
                                    <div style="font-family:monospace; font-size:7px; font-weight:bold; color:#64748b;">[ NOMOR RESI PENGIRIMAN ]</div>
                                    <svg id="${barcodeId}" class="btt-bc" data-val="${resiNo}" style="height:22px;"></svg>
                                    <div style="font-family:monospace; font-weight:900; font-size:11px; letter-spacing:1.5px; color:#0f172a;">${resiNo}</div>
                                </div>
                            </div>

                            <!-- TRACKING BAR 5 KOLOM -->
                            <div style="display:grid; grid-template-columns:repeat(5, 1fr); gap:6px; background:#f8fafc; padding:4px 6px; border:1px solid #e2e8f0; border-radius:6px; font-size:7.5px; font-weight:bold;">
                                <div><span style="color:#94a3b8; display:block; font-size:6.5px;">TGL KIRIM :</span><span style="font-family:monospace; color:#0f172a; font-weight:900;">${tglKirimStr}</span></div>
                                <div><span style="color:#94a3b8; display:block; font-size:6.5px;">EST. TGL TERIMA :</span><span style="color:#4338ca; font-weight:900;">${estTerimaStr}</span></div>
                                <div><span style="color:#94a3b8; display:block; font-size:6.5px;">CAB. PENGIRIM :</span><span style="color:#0f172a; font-weight:800;">${(b.bttt_asalagennama || 'DLI PUSAT').toUpperCase()}</span></div>
                                <div><span style="color:#94a3b8; display:block; font-size:6.5px;">CAB. PENERIMA :</span><span style="color:#0f172a; font-weight:800;">${(b.bttt_tujuankota || '-').toUpperCase()}</span></div>
                                <div><span style="color:#94a3b8; display:block; font-size:6.5px;">TUJUAN WILAYAH :</span><span style="color:#b45309; font-weight:900;">${tujuanWilayah}</span></div>
                            </div>

                            <!-- STATUS MANIFEST -->
                            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:4px; background:#fff; padding:4px 6px; border:1px solid #e2e8f0; border-radius:6px; font-size:7.5px; font-weight:bold; color:#475569;">
                                <div>
                                    Layanan: <span style="color:#4f46e5; font-weight:900;">${layananText}</span><br/>
                                    Pembayaran: <span style="color:#059669; font-weight:900;">${pembayaranText}</span>
                                </div>
                                <div>
                                    Kiriman: <span style="color:#0f172a; font-weight:900; text-transform:uppercase;">${isiKiriman}</span><br/>
                                    Via: <span style="color:#d97706; font-weight:900;">${viaText}</span>
                                </div>
                                <div style="text-align:right;">
                                    ${lembar.kasta}<br/>
                                    <span style="color:#7e22ce; font-family:monospace; font-size:7px; font-weight:900; background:#faf5ff; padding:1px 5px; border-radius:4px; border:1px solid #e9d5ff;">${lembar.label}</span>
                                </div>
                            </div>

                            <!-- PENGIRIM & PENERIMA -->
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                                <div style="padding:4px 6px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px;">
                                    <div style="font-weight:900; color:#dc2626; font-size:7px;">[ PENGIRIM ]</div>
                                    <div style="font-weight:900; color:#0f172a; font-size:8.5px;">${(b.bttt_asalname || header.cust_name || '-').toUpperCase()}</div>
                                    <div style="font-family:monospace; color:#334155; font-weight:bold; font-size:7px;">${b.bttt_asaltelp || '-'}</div>
                                    <div style="color:#64748b; font-size:7px; text-transform:uppercase; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${b.bttt_asalalamat || '-'}</div>
                                </div>
                                <div style="padding:4px 6px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px;">
                                    <div style="font-weight:900; color:#2563eb; font-size:7px;">[ PENERIMA ]</div>
                                    <div style="font-weight:900; color:#0f172a; font-size:8.5px;">
                                        ${(b.bttt_tujuannama || '-').toUpperCase()}
                                        ${b.bttt_up && b.bttt_up !== '-' ? `<span style="color:#334155; font-weight:bold; font-size:7.5px;"> (UP: ${b.bttt_up})</span>` : ''}
                                    </div>
                                    <div style="font-family:monospace; color:#334155; font-weight:bold; font-size:7px;">${b.bttt_tujuantelp || '-'}</div>
                                    <div style="color:#475569; font-size:7px; text-transform:uppercase; line-height:1.25;">${alamatPenerima || '-'}</div>
                                </div>
                            </div>

                            <!-- TABEL FISIK & RINCIAN BIAYA / TANDA TERIMA -->
                            <div style="display:grid; grid-template-columns:7fr 5fr; gap:8px; align-items:start;">
                                <div>
                                    <table style="width:100%; text-align:center; border-collapse:collapse; border:1px solid #cbd5e1; font-size:7.5px;">
                                        <thead>
                                            <tr style="background:#f1f5f9; font-weight:bold; color:#475569;">
                                                <th style="padding:2px; border:1px solid #cbd5e1;">Jumlah Koli</th>
                                                <th style="padding:2px; border:1px solid #cbd5e1;">Berat Asli</th>
                                                <th style="padding:2px; border:1px solid #cbd5e1;">Berat Volume</th>
                                                <th style="padding:2px; border:1px solid #cbd5e1;">Volume Total</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            <tr style="font-weight:900; color:#1e293b;">
                                                <td style="padding:2px; border:1px solid #cbd5e1; background:#f8fafc;">${jmlKoli} Koli</td>
                                                <td style="padding:2px; border:1px solid #cbd5e1;">${Number(b.bttt_berat || 0)} kg</td>
                                                <td style="padding:2px; border:1px solid #cbd5e1;">${Number(b.bttt_beratvol || 0)} kg</td>
                                                <td style="padding:2px; border:1px solid #cbd5e1;">${Number(b.bttt_ukuran || 0)} m³</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                    <div style="margin-top:3px; padding:3px 6px; border:1px solid #e2e8f0; border-radius:5px; background:#f8fafc; font-size:7px; color:#334155; line-height:1.25;">
                                        <div><b>Isi Kiriman :</b> ${isiKiriman}</div>
                                        <div><b>Keterangan :</b> ${cleanKet || '-'}</div>
                                        <div><b>Jenis Harga :</b> BERAT</div>
                                    </div>
                                </div>

                                ${lembar.isHarga ? `
                                    <div style="background:#f8fafc; padding:5px 8px; border-radius:6px; border:1px solid #e2e8f0; font-size:7.5px; font-weight:bold; color:#475569;">
                                        <div data-raw="${biayaKirim}" style="display:flex; justify-content:space-between;"><span>Biaya Kirim :</span><span style="font-family:monospace; color:#0f172a;">Rp ${biayaKirim.toLocaleString('en-US')}</span></div>
                                        <div style="display:flex; justify-content:space-between;"><span>Biaya Penerus :</span><span style="font-family:monospace; color:#0f172a;">Rp ${biayaPenerus.toLocaleString('en-US')}</span></div>
                                        <div style="display:flex; justify-content:space-between;"><span>Packing :</span><span style="font-family:monospace; color:#0f172a;">Rp ${biayaPacking.toLocaleString('en-US')}</span></div>
                                        <div style="display:flex; justify-content:space-between; font-weight:900; font-size:9px; color:#0f172a; margin-top:3px; padding-top:3px; border-top:1px dashed #cbd5e1;">
                                            <span>Total Biaya :</span><span style="font-family:monospace; color:#4338ca;">Rp ${totalBiaya.toLocaleString('en-US')}</span>
                                        </div>
                                    </div>
                                ` : `
                                    <div style="background:#f8fafc; padding:5px 8px; border-radius:6px; border:1px solid #cbd5e1; text-align:center; min-height:56px; display:flex; flex-direction:column; justify-content:space-between;">
                                        <div style="font-weight:bold; color:#1e293b; font-size:7px;">DENGAN INI BARANG / PAKET KIRIMAN SUDAH DITERIMA DALAM KONDISI BAIK OLEH :</div>
                                        <div style="font-size:6.5px; font-weight:bold; color:#64748b;">PARAF & NAMA JELAS PENERIMA</div>
                                        <div style="border-bottom:1px dashed #94a3b8; width:120px; margin:12px auto 0 auto;"></div>
                                        <div style="font-size:6.5px; color:#94a3b8;">[ ............................................. ]</div>
                                    </div>
                                `}
                            </div>

                            <!-- LAMPIRAN -->
                            <div style="padding:3px 6px; border:1px dashed #cbd5e1; border-radius:5px; background:#f8fafc; font-size:7px; font-weight:bold; color:#334155;">
                                <div><span style="color:#64748b;">Lampiran Surat Jalan :</span> <span style="font-family:monospace; color:#4338ca;">${b.bttt_nosuratjalan || '-'}</span></div>
                                <div><span style="color:#64748b;">Lampiran Keterangan :</span> <span style="color:#0f172a; font-weight:800;">${cleanKet || '-'}</span> | <span style="color:#64748b;">Layanan:</span> <span style="color:#4338ca; font-weight:800;">${layananText}</span></div>
                            </div>

                            <!-- FOOTER SIGNATURE & QR -->
                            <div style="display:flex; justify-content:space-between; align-items:flex-end; font-size:6.5px; font-weight:600; color:#94a3b8;">
                                <div style="max-width:38%;">
                                    <div>Pelacakan kiriman secara live: <span style="color:#2563eb; text-decoration:underline;">www.dakotacargo.co.id</span></div>
                                    <div style="font-size:6px;">Terima kasih telah mempercayakan jasa layanan kami.</div>
                                </div>
                                <div style="display:flex; align-items:center; gap:4px; border:1px solid #e2e8f0; padding:2px 4px; border-radius:4px; background:#fff;">
                                    <div id="${qrId}" class="btt-qr" data-val="https://www.dakotacargo.co.id/tracking?id=${resiNo}"></div>
                                    <span style="font-family:monospace; font-size:5.5px; color:#64748b; font-weight:bold; line-height:1.1;">SCAN<br/>TRACKING</span>
                                </div>
                                ${lembar.isHarga ? `
                                    <div style="display:flex; gap:10px; text-align:center; font-weight:bold; color:#475569; font-size:7px;">
                                        <div>MARKETING<div style="height:10px;"></div><div style="border-bottom:1px solid #cbd5e1; width:62px; font-family:monospace; font-size:6px; color:#4f46e5;">[${marketingUser}]</div></div>
                                        <div>CUSTOMER<div style="height:10px;"></div><div style="border-bottom:1px solid #cbd5e1; width:62px;"></div></div>
                                        <div>PENERIMA<div style="height:10px;"></div><div style="border-bottom:1px solid #cbd5e1; width:62px;"></div></div>
                                    </div>
                                ` : `
                                    <div style="display:flex; gap:14px; text-align:center; font-weight:bold; color:#475569; font-size:6.5px;">
                                        <div>PENGANTAR PAKET<div style="height:10px;"></div><div style="border-bottom:1px solid #cbd5e1; width:76px; font-size:5.5px; color:#94a3b8;">(Paraf & Nama Kurir)</div></div>
                                        <div>CUSTOMER<div style="height:10px;"></div><div style="border-bottom:1px solid #cbd5e1; width:76px; font-size:5.5px; color:#94a3b8;">(Paraf & Nama Pengirim)</div></div>
                                    </div>
                                `}
                            </div>
                        </div>
                        ${lIdx < 2 ? `<div class="cut-line"><span>✂️ GUNTING BATAS POTONGAN LEMBARAN RANGKAP</span></div>` : ''}
                    `;
                }).join('');

                return `
                    <div class="a4-sheet" style="${bIdx < btts.length - 1 ? 'page-break-after: always;' : ''}">
                        ${lembarHtml}
                    </div>
                `;
            }).join('');

            printWin.document.open();
            printWin.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>PRINT ALL BTT - ${noInvoiceDisplay}</title>
                    <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script>
                    <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script>
                    <style>
                        @page { size: A4 portrait; margin: 4mm 6mm; }
                        * { box-sizing: border-box; }
                        body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 8px; background: #fff; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                        .no-print { max-width: 850px; margin: 0 auto 10px auto; padding: 10px 14px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 12px; display: flex; justify-content: space-between; align-items: center; }
                        .btn-print { padding: 7px 16px; background: #2563eb; color: #fff; font-weight: bold; border: none; border-radius: 8px; cursor: pointer; font-size: 11px; }
                        .btn-close { padding: 7px 14px; background: #e11d48; color: #fff; font-weight: bold; border: none; border-radius: 8px; cursor: pointer; font-size: 11px; margin-left: 6px; }
                        .a4-sheet { width: 100%; max-width: 850px; margin: 0 auto 14px auto; height: 286mm; display: flex; flex-direction: column; justify-content: space-between; }
                        .btt-card { border: 1px solid #cbd5e1; border-radius: 12px; padding: 8px 10px; height: 91mm; position: relative; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden; background: #fff; page-break-inside: avoid; }
                        .cut-line { border-top: 1px dashed #94a3b8; position: relative; margin: 2px 0; text-align: center; }
                        .cut-line span { position: relative; top: -6px; background: #fff; padding: 0 8px;  font-size: 6.5px; color: #94a3b8; }
                        .stamp-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 20; }
                        .stamp-dg { transform: rotate(-16deg); border: 5px solid #d97706; border-radius: 14px; padding: 8px 28px; text-align: center; color: #d97706;  font-weight: 900; opacity: 0.28; }
                        .stamp-return { transform: rotate(-16deg); border: 4px solid #dc2626; border-radius: 14px; padding: 8px 24px; text-align: center; color: #dc2626;  font-weight: 900; opacity: 0.28; }
                        @media print { .no-print { display: none !important; } body { padding: 0; } .a4-sheet { margin: 0 auto; } }
                    </style>
                </head>
                <body>
                    <div class="no-print">
                        <span style="font-weight:bold; color:#1e40af; font-size:12px;">Invoice: ${noInvoiceDisplay} 📄 Mode Cetak Semua BTT (${btts.length} Resi × 3 Rangkap)</span>
                        <div>
                            <button class="btn-print" onclick="window.print()">Cetak Semua Dokumen BTT</button>
                            <button class="btn-close" onclick="window.close()">Tutup</button>
                        </div>
                    </div>

                    ${allBttSheetsHtml}

                    <script>
                        window.onload = function() {
                            if (window.JsBarcode) {
                                document.querySelectorAll('.btt-bc').forEach(function(svg) {
                                    var val = svg.getAttribute('data-val');
                                    if (val) {
                                        JsBarcode(svg, val, { format: "CODE128", width: 1.2, height: 20, displayValue: false, margin: 0 });
                                    }
                                });
                            }
                            if (window.QRCode) {
                                document.querySelectorAll('.btt-qr').forEach(function(el) {
                                    var val = el.getAttribute('data-val');
                                    if (val) {
                                        new QRCode(el, { text: val, width: 24, height: 24, correctLevel: QRCode.CorrectLevel.M });
                                    }
                                });
                            }
                        };
                    <\/script>
                </body>
                </html>
            `);
            printWin.document.close();
        } catch (err) {
            printWin.close();
            Swal.fire('Error', 'Gagal memuat seluruh BTT: ' + (err.message || err), 'error');
        }
    };

    // =========================================================================
    // 📥 2. PREVIEW DOWNLOAD FAKTUR (MODERN DESIGN: PRINT | ExpToXLS | PRINTallBTT)
    // =========================================================================
    const handlePreviewDownloadInvoice = async (invoiceItem) => {
        const item = invoiceItem || activeInvoice;
        if (!item || !item.artih_id) {
            Swal.fire('Peringatan', 'Data invoice tidak valid untuk dicetak.', 'warning');
            return;
        }

        const previewWin = window.open('', '_blank', 'width=1320,height=880,scrollbars=yes');
        if (!previewWin) {
            Swal.fire('Popup Diblokir', 'Izinkan popup browser untuk membuka preview.', 'warning');
            return;
        }
        previewWin.document.write(`<html><head><title>Memuat Preview...</title></head><body style="font-family:sans-serif;text-align:center;padding-top:60px;"><h3>Sedang menyiapkan Preview Faktur ${formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal)}...</h3></body></html>`);

        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';
            const res = await api.get(`/piutang/invoice/detail?id=${encodeURIComponent(item.artih_id)}&pt_id=${ptId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const header = res.data?.data?.header || res.data?.header || item;
            const btts = res.data?.data?.btt_list || res.data?.btt_list || [];

            const noInvoiceResmi = formatNomorInvoiceResmi(header.artih_id, header.artih_tanggal);
            const safeFileName = noInvoiceResmi.replace(/\//g, '_');
            const kwitansiDisplayNo = formatNomorKwitansiResmi(header.artih_nokw, header.artih_id, header.artih_tanggal);
            const tglCetakIndo = formatTanggalIndonesia(header.artih_tanggal);
            const custName = (
                (header.cust_npwp_name && String(header.cust_npwp_name).trim() !== '' && String(header.cust_npwp_name).trim() !== '-')
                    ? String(header.cust_npwp_name).trim()
                    : (header.cust_name || header.artih_custname || '-')
            ).toUpperCase();
            const custID = header.artih_custid || '-';
            const custAlamat = [header.cust_alamat || header.cust_alamat1, header.cust_alamat2]
                .map(v => String(v || '').trim())
                .filter(v => v && v !== '-')
                .join(', ') || 'KANTOR PUSAT OPERASIONAL';

            let totalKoli = 0, totalBerat = 0, totalUkuran = 0, totalPacking = 0, totalPenerus = 0, totalBiayaKirim = 0, grandTotal = 0;

            const rowsHtml = btts.map((b, idx) => {
                const koli = Number(b.bttt_jmlunit || 1);
                const berat = Number(b.bttt_berat || 0);
                const ukuran = Number(b.bttt_ukuran || 0);
                const packing = Number(b.biaya_packing || 0);
                const penerus = Number(b.bttt_biayapenerus || 0);
                const biayaKirim = Number(b.bttt_harga || 0);
                const sub = Number(b.subtotal || (biayaKirim + penerus + packing));

                const tglBttObj = b.bttt_tanggal ? new Date(b.bttt_tanggal) : null;
                const tglBttStr = tglBttObj && !isNaN(tglBttObj.getTime())
                    ? `${String(tglBttObj.getDate()).padStart(2, '0')}/${String(tglBttObj.getMonth() + 1).padStart(2, '0')}/${tglBttObj.getFullYear()}`
                    : String(b.bttt_tanggal || '').substring(0, 10);

                totalKoli += koli;
                totalBerat += berat;
                totalUkuran += ukuran;
                totalPacking += packing;
                totalPenerus += penerus;
                totalBiayaKirim += biayaKirim;
                grandTotal += sub;

                return `
                    <tr>
                        <td style="text-align:center; color:#64748b;">${idx + 1}</td>
                        <td style="font-family:monospace; color:#0284c7; font-weight:600;">${noInvoiceResmi}</td>
                        <td style="font-weight:600;">${custName}</td>
                        <td style="font-family:monospace; font-weight:700; color:#0f172a;">${b.bttt_id}</td>
                        <td style="text-align:center; font-family:monospace;">${tglBttStr}</td>
                        <td>${(b.bttt_tujuankota || '-').toUpperCase()}</td>
                        <td>${(b.bttt_tujuannama || '-').toUpperCase()}</td>
                        <td style="font-family:monospace; font-size:9px;">${b.bttt_nosuratjalan || '-'}</td>
                        <td style="text-align:center;"><span class="badge-via">${(b.bttt_via || '').toUpperCase()}</span></td>
                        <td style="text-align:right; font-family:monospace;">${koli}</td>
                        <td data-raw="${berat}" style="text-align:right; font-family:monospace;">${berat.toLocaleString('en-US')}</td>
                        <td style="text-align:right; font-family:monospace;">${ukuran}</td>
                        <td style="text-align:right; font-family:monospace;">${packing.toLocaleString('en-US')}</td>
                        <td style="text-align:right; font-family:monospace;">${penerus.toLocaleString('en-US')}</td>
                        <td data-raw="${biayaKirim}" style="text-align:right; font-family:monospace;">${biayaKirim.toLocaleString('en-US')}</td>
                        <td style="text-align:right; font-family:monospace; font-weight:700; color:#0f172a;">${sub.toLocaleString('en-US')}</td>
                    </tr>
                `;
            }).join('');

            const textTerbilang = (terbilangIndonesia(Math.round(grandTotal)).trim() + ' RUPIAH').replace(/\s+/g, ' ');

            window.__triggerPrintAllBTTFromPreview = () => handlePrintAllBTT(item);

            previewWin.document.open();
            previewWin.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>FAKTUR PENAGIHAN - ${noInvoiceResmi}</title>
                    <style>
                        @page { size: A4 landscape; margin: 8mm; }
                        * { box-sizing: border-box; }
                        body {
                            font-family: 'Segoe UI', Roboto, Arial, sans-serif;
                            font-size: 11px;
                            margin: 0;
                            padding: 14px 18px;
                            color: #1e293b;
                            background: #f1f5f9;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }
                        .sheet-container {
                            max-width: 1240px;
                            margin: 0 auto;
                            background: #ffffff;
                            border-radius: 14px;
                            padding: 18px 22px;
                            box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.08);
                            border: 1px solid #e2e8f0;
                        }
                        .toolbar-modern {
                            max-width: 1240px;
                            margin: 0 auto 12px auto;
                            background: linear-gradient(135deg, #004b84 0%, #0369a1 100%);
                            color: #ffffff;
                            padding: 10px 16px;
                            border-radius: 12px;
                            display: flex;
                            flex-wrap: wrap;
                            justify-content: space-between;
                            align-items: center;
                            gap: 10px;
                            box-shadow: 0 4px 12px rgba(0, 75, 132, 0.25);
                        }
                        .toolbar-actions { display: flex; flex-wrap: wrap; gap: 8px; }
                        .btn-mod {
                            border: none;
                            padding: 7px 14px;
                            border-radius: 8px;
                            font-size: 11px;
                            font-weight: 700;
                            cursor: pointer;
                            display: inline-flex;
                            align-items: center;
                            gap: 5px;
                            letter-spacing: 0.3px;
                            transition: all 0.15s ease;
                        }
                        .btn-mod:hover { transform: translateY(-1px); filter: brightness(1.05); }
                        .btn-print { background: #16a34a; color: #fff; }
                        .btn-xls { background: #f59e0b; color: #0f172a; }
                        .btn-btt { background: #e11d48; color: #fff; }
                        .btn-cancel { background: rgba(255,255,255,0.16); color: #fff; border: 1px solid rgba(255,255,255,0.35); }
                        .valid-badge {
                            font-size: 10.5px;
                            background: rgba(255,255,255,0.14);
                            padding: 5px 10px;
                            border-radius: 8px;
                            border: 1px solid rgba(255,255,255,0.22);
                        }
                        .info-grid {
                            display: grid;
                            grid-template-columns: 1.35fr 1fr;
                            gap: 14px;
                            margin: 12px 0;
                        }
                        .info-card {
                            background: #f8fafc;
                            border: 1px solid #e2e8f0;
                            border-radius: 10px;
                            padding: 10px 14px;
                        }
                        table.data-table { width: 100%; border-collapse: collapse; margin-top: 6px; }
                        table.data-table th {
                            background: #004b84;
                            color: #ffffff;
                            border: 1px solid #003b69;
                            padding: 6px 4px;
                            font-size: 9px;
                            text-align: center;
                            font-weight: 700;
                            text-transform: uppercase;
                            letter-spacing: 0.2px;
                        }
                        table.data-table td {
                            border: 1px solid #cbd5e1;
                            padding: 5px 5px;
                            font-size: 9.5px;
                        }
                        table.data-table tbody tr:nth-child(even) { background: #f8fafc; }
                        table.data-table tbody tr:hover { background: #eff6ff; }
                        .badge-via {
                            background: #e0f2fe;
                            color: #0369a1;
                            padding: 1.5px 5px;
                            border-radius: 4px;
                            font-size: 8.5px;
                            font-weight: 700;
                        }
                        .terbilang-box {
                            margin-top: 10px;
                            background: #f0f9ff;
                            border-left: 4px solid #0284c7;
                            border-top: 1px solid #bae6fd;
                            border-right: 1px solid #bae6fd;
                            border-bottom: 1px solid #bae6fd;
                            padding: 7px 12px;
                            border-radius: 0 8px 8px 0;
                            font-size: 10.5px;
                        }
                        .footer-grid {
                            display: grid;
                            grid-template-columns: 1.6fr 0.8fr;
                            gap: 14px;
                            margin-top: 12px;
                        }
                        .bank-card {
                            background: #f8fafc;
                            border: 1px solid #e2e8f0;
                            border-radius: 10px;
                            padding: 9px 14px;
                            font-size: 10px;
                            line-height: 1.45;
                        }
                        .sign-card {
                            background: #f8fafc;
                            border: 1px solid #e2e8f0;
                            border-radius: 10px;
                            padding: 9px 14px;
                            text-align: center;
                            font-size: 10px;
                        }
                        @media print {
                            body { background: #fff; padding: 0; }
                            .no-print { display: none !important; }
                            .sheet-container { box-shadow: none; border: none; padding: 0; max-width: 100%; }
                        }
                    </style>
                </head>
                <body>
                    <!-- TOOLBAR KONTROL MODERN -->
                    <div class="no-print toolbar-modern">
                        <div>
                            <div style="font-size:12.5px; font-weight:800; letter-spacing:0.3px;">PREVIEW FAKTUR PENAGIHAN — ${noInvoiceResmi}</div>
                            <div style="font-size:10px; opacity:0.85; margin-top:2px;">Dokumen ini sah/valid apabila dicetak melalui tombol Print</div>
                        </div>
                        <div class="toolbar-actions">
                            <button class="btn-mod btn-print" onclick="window.print()">🖨️ PRINT</button>
                            <button class="btn-mod btn-xls" onclick="exportTableToExcel()">📊 ExpToXLS</button>
                            <button class="btn-mod btn-btt" onclick="if(window.opener && window.opener.__triggerPrintAllBTTFromPreview){ window.opener.__triggerPrintAllBTTFromPreview(); }">📑 PRINTallBTT</button>
                            <button class="btn-mod btn-cancel" onclick="window.close()">✕ BATAL</button>
                        </div>
                    </div>

                    <div class="sheet-container">
                        <!-- HEADER KOP SURAT -->
                        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2.5px solid #004b84; padding-bottom:10px;">
                            <div style="display:flex; align-items:center; gap:12px;">
                                <img src="${dakotaLogo}" alt="Logo Dakota" style="height:44px; object-fit:contain;" />
                                <div>
                                    <div style="font-size:15px; font-weight:900; color:#004b84; letter-spacing:0.3px;">PT. DAKOTA LOGISTIK INDONESIA</div>
                                    <div style="font-size:10px; color:#64748b; margin-top:2px;">Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi • www.dakotacargo.co.id • cc@dakotacargo.co.id</div>
                                </div>
                            </div>
                            <div style="text-align:right;">
                                <div style="display:inline-block; background:#e0f2fe; color:#004b84; font-weight:900; font-size:15px; padding:4px 12px; border-radius:8px; letter-spacing:0.6px; border:1px solid #bae6fd;">
                                    FAKTUR PENAGIHAN
                                </div>
                            </div>
                        </div>

                        <!-- KARTU INFO PELANGGAN & NOMOR DOKUMEN -->
                        <div class="info-grid">
                            <div class="info-card">
                                <div style="font-size:9px; font-weight:800; color:#64748b; text-transform:uppercase; letter-spacing:0.4px;">Tagihan Kepada (Pelanggan) :</div>
                                <div style="font-size:13px; font-weight:900; color:#0f172a; margin-top:2px;">${custName}</div>
                                <div style="font-size:10px; color:#475569; margin-top:2px;">${custAlamat}</div>
                                <div style="margin-top:4px; font-family:monospace; font-size:10px; color:#0284c7; font-weight:700;">ID Pelanggan: ${custID}</div>
                            </div>
                            <div class="info-card">
                                <table style="width:100%; border-collapse:collapse; font-size:10.5px;">
                                    <tr><td style="color:#64748b; padding:2px 0; width:38%;">Tanggal Cetak</td><td style="width:4%;">:</td><td style="font-weight:700; color:#0f172a;">${tglCetakIndo}</td></tr>
                                    <tr><td style="color:#64748b; padding:2px 0;">No. Faktur</td><td>:</td><td style="font-family:monospace; font-weight:800; color:#0284c7;">${noInvoiceResmi}</td></tr>
                                    <tr><td style="color:#64748b; padding:2px 0;">No. Kwitansi</td><td>:</td><td style="font-family:monospace; font-weight:800; color:#059669;">${kwitansiDisplayNo}</td></tr>
                                    <tr><td style="color:#64748b; padding:2px 0;">Total Resi BTT</td><td>:</td><td style="font-weight:700; color:#0f172a;">${btts.length} Resi</td></tr>
                                </table>
                            </div>
                        </div>

                        <!-- TABEL RINCIAN BTT -->
                        <table id="tblFaktur" class="data-table">
                            <thead>
                                <tr>
                                    <th>NO</th>
                                    <th>NO. INVOICE</th>
                                    <th>NAMA CUSTOMER</th>
                                    <th>NO. BTT</th>
                                    <th>TANGGAL BTT</th>
                                    <th>KOTA TUJUAN</th>
                                    <th>PENERIMA</th>
                                    <th>NO. SURAT JALAN</th>
                                    <th>SERVICE</th>
                                    <th>KOLI</th>
                                    <th>BERAT</th>
                                    <th>UKURAN</th>
                                    <th>BIAYA PACKING</th>
                                    <th>BIAYA PENERUS</th>
                                    <th>BIAYA KIRIM</th>
                                    <th>TOTAL BIAYA</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml || '<tr><td colspan="16" style="text-align:center; padding:12px; color:#64748b;">Tidak ada rincian BTT</td></tr>'}
                            </tbody>
                            <tfoot>
                                <tr style="background:#e2e8f0; font-weight:800; color:#0f172a;">
                                    <td colspan="9" style="text-align:right; padding:6px 8px; color:#004b84;">JUMLAH TOTAL :</td>
                                    <td style="text-align:right; font-family:monospace;">${totalKoli}</td>
                                    <td style="text-align:right; font-family:monospace;">${totalBerat.toLocaleString('en-US')}</td>
                                    <td style="text-align:right; font-family:monospace;">${totalUkuran}</td>
                                    <td style="text-align:right; font-family:monospace;">${totalPacking.toLocaleString('en-US')}</td>
                                    <td style="text-align:right; font-family:monospace;">${totalPenerus.toLocaleString('en-US')}</td>
                                    <td style="text-align:right; font-family:monospace;">${totalBiayaKirim.toLocaleString('en-US')}</td>
                                    <td style="text-align:right; font-family:monospace; color:#b91c1c; font-size:10.5px;">${grandTotal.toLocaleString('en-US')}</td>
                                </tr>
                            </tfoot>
                        </table>

                        <!-- TERBILANG -->
                        <div class="terbilang-box">
                            <span style="color:#0369a1; font-weight:700;">Terbilang :</span>
                            <span style="font-weight:800; font-style:italic; color:#0f172a; margin-left:4px;">${textTerbilang}</span>
                        </div>

                        <!-- FOOTER REKENING & OTORISASI -->
                        <div class="footer-grid">
                            <div class="bank-card">
                                <div style="font-weight:800; color:#004b84; margin-bottom:3px;">Harap Pembayaran Giro/Cek atau Transfer ke Rekening :</div>
                                <div style="font-weight:800; color:#0f172a;">PT. DAKOTA LOGISTIK INDONESIA</div>
                                <div style="color:#334155;">Bank Central Asia (BCA) — KCU Kalimalang</div>
                                <div style="font-family:monospace; font-weight:900; color:#0284c7; font-size:11.5px; margin-top:2px;">No. Rekening : 2303937226</div>
                                <div style="color:#64748b; font-size:9.5px; margin-top:2px;">Bukti Transfer harap di-fax ke no : (021) 82401076 atau email ke marketing.pusat@dakotacargo.co.id</div>
                            </div>
                            <div class="sign-card">
                                <div style="color:#475569; font-weight:600;">Bekasi, ${tglCetakIndo}</div>
                                <div style="font-weight:800; color:#0f172a; margin-top:1px;">Dibuat oleh,</div>
                                <div style="height:44px;"></div>
                                <div style="font-weight:900; text-decoration:underline; color:#0f172a; letter-spacing:0.3px;">${(header.artih_updateid || 'STAFF').toUpperCase()}</div>
                            </div>
                        </div>
                    </div>

                    <script>
                        function exportTableToExcel() {
                            var tbl = document.getElementById('tblFaktur').outerHTML;
                            var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>' + tbl + '</body></html>';
                            var blob = new Blob(['\\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
                            var url = URL.createObjectURL(blob);
                            var a = document.createElement('a');
                            a.href = url;
                            a.download = 'Faktur_${safeFileName}.xls';
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                        }
                    <\/script>
                </body>
                </html>
            `);
            previewWin.document.close();
        } catch (err) {
            previewWin.close();
            Swal.fire('Error', 'Gagal membuka preview faktur: ' + (err.message || err), 'error');
        }
    };

    // =========================================================================
    // DEFINISI KOLOM GRID DASHBOARD
    // =========================================================================
    const columns = [
        {
            header: 'NO. INVOICE',
            accessor: 'artih_id',
            render: (item) => {
                const isBatal = item.artih_delete === 'Y';
                return (
                    <span className={`font-mono font-bold select-all ${isBatal ? 'text-rose-600 line-through' : 'text-sky-600'}`}>
                        {formatNomorInvoiceResmi(item.artih_id, item.artih_tanggal, item.artih_agenid)}
                    </span>
                );
            }
        },
        {
            header: 'TANGGAL',
            accessor: 'artih_tanggal',
            render: (item) => <span className="font-mono font-bold text-slate-800">{String(item.artih_tanggal || '').split('T')[0]}</span>
        },
        {
            header: 'KODE CUSTOMER',
            accessor: 'artih_custid',
            render: (item) => (
                <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 select-all">
                    {item.artih_custid || '-'}
                </span>
            )
        },
        {
            header: 'PELANGGAN',
            accessor: 'cust_name',
            render: (item) => (
                <span className={`font-bold block ${item.artih_delete === 'Y' ? 'text-slate-400' : 'text-slate-900'}`}>
                    {item.cust_name || item.artih_custname}
                </span>
            )
        },
        {
            header: 'KETERANGAN',
            accessor: 'artih_keterangan',
            render: (item) => (
                <span className={`text-[11px] block max-w-[220px] whitespace-normal leading-snug ${item.artih_delete === 'Y' ? 'text-rose-600 font-semibold' : 'text-slate-600'}`}>
                    {item.artih_keterangan || '-'}
                </span>
            )
        },
        {
            header: 'BATAL',
            accessor: 'artih_delete',
            render: (item) => item.artih_delete === 'Y' ? (
                <span className="inline-flex items-center justify-center font-black text-rose-700 bg-rose-100 border border-rose-300 px-2.5 py-0.5 rounded text-[10px] tracking-wider">
                    YA
                </span>
            ) : (
                <span className="text-slate-300 font-bold text-[10px]">-</span>
            )
        },
        {
            header: 'NO. KWITANSI',
            accessor: 'artih_nokw',
            render: (item) => {
                const kwitansiDisplay = formatNomorKwitansiResmi(item.artih_nokw, item.artih_id, item.artih_tanggal);
                return <span className="font-mono font-bold text-emerald-700 select-all">{kwitansiDisplay}</span>;
            }
        },
        {
            header: 'FAKTUR PAJAK',
            accessor: 'artih_fktpajak',
            render: (item) => {
                const fkt = String(item.artih_fktpajak || '').trim();
                const displayFkt = (fkt && fkt !== '010.' && fkt !== '010') ? fkt : '-';
                return (
                    <span className="font-mono text-[11px] font-semibold text-slate-700 select-all">
                        {displayFkt}
                    </span>
                );
            }
        },
        {
            header: 'TOTAL TAGIHAN (RP)',
            accessor: 'artih_total',
            render: (item) => <span className="font-mono font-black text-rose-600">Rp {Number(item.artih_total || 0).toLocaleString('en-US')}</span>
        },
        {
            header: 'TERBAYAR (RP)',
            accessor: 'terbayar',
            render: (item) => <span className="font-mono font-bold text-slate-800">Rp {Number(item.terbayar || 0).toLocaleString('en-US')}</span>
        },
        {
            header: 'JENIS',
            accessor: 'artih_jenis',
            render: (item) => {
                if (item.artih_jenis === 'K') return <span className="font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded text-[10px] border border-sky-200">KREDIT</span>;
                if (item.artih_jenis === 'B') return <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[10px] border border-emerald-200">TUNAI</span>;
                return <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-[10px] border border-amber-200">TAGIH</span>;
            }
        },
        {
            header: 'STATUS POSTING',
            accessor: 'artih_postingyn',
            render: (item) => {
                if (item.artih_delete === 'Y') {
                    return (
                        <span className="inline-flex items-center gap-1 font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded text-[10px]">
                            <XCircle size={12} /> DIBATALKAN
                        </span>
                    );
                }
                return item.artih_postingyn === 'Y' ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[10px]">
                        <CheckCircle2 size={12} /> POSTED
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[10px]">
                        <XCircle size={12} /> DRAFT
                    </span>
                );
            }
        },
        {
            header: 'ACTION',
            accessor: 'artih_id',
            render: (item) => {
                const isBatal = item.artih_delete === 'Y';
                if (isBatal) {
                    return (
                        <div className="flex items-center justify-center">
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded border border-rose-200">
                                TERKUNCI (BATAL)
                            </span>
                        </div>
                    );
                }
                return (
                    <div className="flex items-center gap-1 justify-center relative" onClick={(e) => e.stopPropagation()}>
                        {/* 1. CETAK DOKUMEN */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setActivePrintMenuId(activePrintMenuId === item.artih_id ? null : item.artih_id);
                                }}
                                className="p-1.5 text-sky-600 hover:bg-sky-50 border border-sky-200 rounded-lg transition cursor-pointer shadow-2xs"
                                title="Pilihan Cetak Dokumen"
                            >
                                <Printer size={13} />
                            </button>

                            {activePrintMenuId === item.artih_id && (
                                <div className="absolute right-0 top-8 w-44 bg-white border border-slate-200 shadow-2xl rounded-xl py-1.5 z-[999] text-left text-xs font-bold divide-y divide-slate-100 animate-in fade-in">
                                    <button
                                        type="button"
                                        onClick={() => { setActivePrintMenuId(null); handlePrintDocument(item, 'FAKTUR'); }}
                                        className="w-full px-3 py-1.5 text-slate-700 hover:bg-sky-50 hover:text-sky-600 text-left cursor-pointer flex items-center gap-1.5"
                                    >
                                        <Printer size={12} className="text-sky-600" /> Faktur Penagihan
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setActivePrintMenuId(null); handlePrintDocument(item, 'KWITANSI_1'); }}
                                        className="w-full px-3 py-1.5 text-slate-700 hover:bg-amber-50 hover:text-amber-600 text-left cursor-pointer flex items-center gap-1.5"
                                    >
                                        <FileText size={12} className="text-amber-500" /> Kwitansi Tipe 1
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setActivePrintMenuId(null); handlePrintDocument(item, 'KWITANSI_2'); }}
                                        className="w-full px-3 py-1.5 text-slate-700 hover:bg-sky-50 hover:text-sky-600 text-left cursor-pointer flex items-center gap-1.5"
                                    >
                                        <FileText size={12} className="text-sky-500" /> Kwitansi Tipe 2
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setActivePrintMenuId(null); handlePrintDocument(item, 'FAKTUR_2'); }}
                                        className="w-full px-3 py-1.5 text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 text-left cursor-pointer flex items-center gap-1.5"
                                    >
                                        <Printer size={12} className="text-indigo-600" /> Faktur Tipe 2
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setActivePrintMenuId(null); handlePrintDocument(item, 'SUMMARY'); }}
                                        className="w-full px-3 py-1.5 text-slate-700 hover:bg-emerald-50 hover:text-emerald-600 text-left cursor-pointer flex items-center gap-1.5"
                                    >
                                        <CheckSquare size={12} className="text-emerald-600" /> Summary Billing
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { setActivePrintMenuId(null); handlePrintAllBTT(item); }}
                                        className="w-full px-3 py-1.5 text-rose-700 hover:bg-rose-50 hover:text-rose-800 text-left cursor-pointer flex items-center gap-1.5"
                                    >
                                        <Printer size={12} className="text-rose-600" /> Print BTT All
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* 2. PREVIEW DOWNLOAD FAKTUR */}
                        <button
                            type="button"
                            onClick={() => handlePreviewDownloadInvoice(item)}
                            className="p-1.5 text-amber-600 hover:bg-amber-50 border border-amber-200 rounded-lg transition cursor-pointer shadow-2xs"
                            title="Preview & Download Faktur (Print / Export XLS / Print All BTT)"
                        >
                            <Download size={13} />
                        </button>

                        {/* 3. EDIT RINCIAN INVOICE */}
                        <button
                            type="button"
                            onClick={() => handleOpenEditInvoice(item)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 border border-emerald-200 rounded-lg transition cursor-pointer shadow-2xs"
                            title="Buka / Edit Rincian Invoice"
                        >
                            <Edit3 size={13} />
                        </button>

                        {/* 4. POSTING / UNPOSTING BUTTON */}
                        {item.artih_postingyn === 'Y' ? (
                            <button
                                type="button"
                                onClick={() => handleUnpostingInvoice(item.artih_id)}
                                className="p-1.5 text-amber-600 hover:bg-amber-50 border border-amber-200 rounded-lg transition cursor-pointer shadow-2xs"
                                title="Unposting Invoice (Kembalikan ke Draft)"
                            >
                                <Unlock size={13} />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => handlePostingInvoice(item.artih_id)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 border border-blue-200 rounded-lg transition cursor-pointer shadow-2xs"
                                title="Posting Invoice"
                            >
                                <Lock size={13} />
                            </button>
                        )}

                        {/* 5. TOMBOL BATALKAN INVOICE */}
                        <button
                            type="button"
                            onClick={() => handleDeleteInvoice(item)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg transition cursor-pointer shadow-2xs"
                            title="Batalkan Invoice (Simpan Histori Batal)"
                        >
                            <Trash2 size={13} />
                        </button>
                    </div>
                );
            }
        }
    ];

    // =========================================================================
    // ELEMEN MODAL EDIT INVOICE DARI LIST
    // =========================================================================
    const editModalElement = isEditModalOpen && activeInvoice ? (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs transition-opacity z-[1000]">
            <div className={`w-full max-w-7xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] ${isDarkMode ? 'bg-gray-900 text-white' : 'bg-white text-slate-800'}`}>
                <div className="px-6 py-3 bg-[#004b84] text-white flex items-center justify-between">
                    <div className="font-black uppercase tracking-wider text-sm flex items-center gap-2">
                        <FileText size={18} className="text-sky-300" />
                        EDIT INVOICE — {activeInvoice.artih_id}
                    </div>
                    <button type="button" onClick={() => setIsEditModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 space-y-5 overflow-y-auto text-xs flex-1">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div>
                            <label className="font-bold text-slate-500 block mb-1">CABANG / AGEN :</label>
                            <input type="text" readOnly value={activeInvoice.agen_nama || 'DLI PUSAT'} className="w-full p-2 bg-slate-100 border border-slate-200 rounded font-bold text-slate-700" />
                        </div>
                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NO. FAKTUR :</label>
                            <input type="text" readOnly value={activeInvoice.artih_id} className="w-full p-2 bg-slate-100 border border-slate-200 rounded font-mono font-bold text-sky-700" />
                        </div>
                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NO. KWITANSI :</label>
                            <input type="text" readOnly value={activeInvoice.artih_nokw || '-'} className="w-full p-2 bg-slate-100 border border-slate-200 rounded font-mono font-bold text-emerald-700" />
                        </div>
                        <div>
                            <label className="font-bold text-slate-500 block mb-1">JENIS INVOICE :</label>
                            <input type="text" readOnly value={activeInvoice.artih_jenis === 'K' ? 'Kredit' : activeInvoice.artih_jenis === 'B' ? 'Tunai' : 'Tagih Turun'} className="w-full p-2 bg-slate-100 border border-slate-200 rounded font-bold text-slate-700" />
                        </div>
                        <div className="md:col-span-2">
                            <label className="font-bold text-slate-500 block mb-1">CUSTOMER :</label>
                            <input type="text" readOnly value={`${activeInvoice.cust_name || activeInvoice.artih_custname} [${activeInvoice.artih_custid}]`} className="w-full p-2 bg-slate-100 border border-slate-200 rounded font-bold text-slate-800" />
                        </div>
                        <div>
                            <label className="font-bold text-slate-500 block mb-1">TANGGAL INVOICE :</label>
                            <input type="date" readOnly value={activeInvoice.artih_tanggal} className="w-full p-2 bg-slate-100 border border-slate-200 rounded font-bold text-slate-800" />
                        </div>
                        <div>
                            <label className="font-bold text-slate-500 block mb-1">STATUS :</label>
                            <span className={`inline-block p-2 text-center w-full font-black rounded ${activeInvoice.artih_postingyn === 'Y' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                                {activeInvoice.artih_postingyn === 'Y' ? 'POSTED' : 'OPEN / DRAFT'}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-100 p-4 rounded-xl border border-slate-200 font-bold text-xs">
                        <div>
                            <span className="text-slate-500 block text-[10px]">TOTAL BIAYA KIRIM:</span>
                            <span className="font-mono text-slate-800">
                                Rp {activeBTTList.reduce((s, b) => s + Number(b.bttt_harga || 0), 0).toLocaleString('en-US')}
                            </span>
                        </div>
                        <div>
                            <span className="text-slate-500 block text-[10px]">TOTAL BIAYA PENERUS:</span>
                            <span className="font-mono text-slate-800">
                                Rp {activeBTTList.reduce((s, b) => s + Number(b.bttt_biayapenerus || 0), 0).toLocaleString('en-US')}
                            </span>
                        </div>
                        <div>
                            <span className="text-slate-500 block text-[10px]">TOTAL PACKING:</span>
                            <span className="font-mono text-slate-800">
                                Rp {activeBTTList.reduce((s, b) => s + Number(b.biaya_packing || 0), 0).toLocaleString('en-US')}
                            </span>
                        </div>
                        <div className="text-right border-l pl-4 border-slate-300">
                            <span className="text-slate-500 block text-[10px]">TOTAL TAGIHAN INVOICE:</span>
                            <span className="font-mono font-black text-rose-600 text-base">
                                Rp {Number(activeInvoice.artih_total || 0).toLocaleString('en-US')}
                            </span>
                        </div>
                    </div>

                    <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                        <div className="flex items-center gap-2">
                            {activeInvoice?.artih_postingyn !== 'Y' && (
                                <button
                                    type="button"
                                    onClick={() => handlePostingInvoice(activeInvoice.artih_id)}
                                    className="px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl uppercase transition cursor-pointer shadow-lg text-xs flex items-center gap-2"
                                >
                                    <Lock size={15} /> POSTING
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => setIsEditModalOpen(false)}
                            className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl uppercase transition cursor-pointer shadow-sm text-xs"
                        >
                            BATAL / KELUAR
                        </button>
                    </div>
                </div>
            </div>
        </div>
    ) : null;

    // =========================================================================
    // ELEMEN MODAL TAMBAH INVOICE
    // =========================================================================
    const currentSelectedTotal = unbilledBTTList
        .filter(b => newInvoiceForm.selected_btts.includes(b.bttt_id))
        .reduce((sum, b) => sum + Number(b.subtotal || b.bttt_harga || 0), 0);

    const addModalElement = isAddModalOpen ? (
        <div className="fixed inset-0 flex items-center justify-center p-3 bg-slate-950/75 backdrop-blur-xs transition-opacity z-[1000]">
            <div className={`w-full max-w-7xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[96vh] ${isDarkMode ? 'bg-gray-900 text-white' : 'bg-white text-slate-800'}`}>
                {/* Header Modal */}
                <div className="px-6 py-2.5 bg-[#004b84] text-white flex items-center justify-between">
                    <div className="font-black uppercase tracking-wider text-xs flex items-center gap-2">
                        <Plus size={16} />
                        {savedInvoiceId || activeInvoice?.artih_id
                            ? `EDIT INVOICE — ${formatNomorInvoiceResmi(savedInvoiceId || activeInvoice?.artih_id, activeInvoice?.artih_tanggal || newInvoiceForm.artih_tanggal, newInvoiceForm.artih_agenid)}`
                            : (addStep === 1 ? 'PEMBUATAN INVOICE (LANGKAH 1 DARI 2)' : 'BUAT INVOICE BARU')}
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setIsAddModalOpen(false);
                            setSavedInvoiceId(null);
                            setSavedKwitansiNo(null);
                            setPersistedSelectedBtts([]);
                            setPostedJournalId('');
                        }}
                        className="text-white/80 hover:text-white cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* LANGKAH 1: PILIH CUSTOMER */}
                {addStep === 1 && (
                    <div className="p-6 space-y-5 overflow-y-auto text-xs flex-1">
                        <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                                <label className="font-bold text-slate-600 block mb-1">TANGGAL INVOICE :</label>
                                <input
                                    type="date"
                                    value={newInvoiceForm.artih_tanggal}
                                    onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_tanggal: e.target.value })}
                                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-blue-500 cursor-pointer"
                                />
                            </div>

                            <div>
                                <label className="font-bold text-slate-600 block mb-1">CABANG / AGEN :</label>
                                <input
                                    type="text"
                                    readOnly
                                    value={newInvoiceForm.artih_agenname || getActiveAgen().nama}
                                    className="w-full p-2.5 bg-slate-100 border border-slate-200 rounded-lg font-bold text-slate-700 cursor-not-allowed select-none"
                                />
                            </div>

                            <div className="md:col-span-2 relative">
                                <label className="font-bold text-slate-600 block mb-1">
                                    CUSTOMER : <span className="text-slate-400 font-normal">(Ketik Nama / ID)</span>
                                </label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Ketik minimal 2 huruf (contoh: WIRA)..."
                                        value={searchCustQuery || (newInvoiceForm.artih_custname ? `${newInvoiceForm.artih_custname} [${newInvoiceForm.artih_custid}]` : '')}
                                        onFocus={() => setShowCustDropdown(true)}
                                        onChange={(e) => {
                                            setSearchCustQuery(e.target.value);
                                            setShowCustDropdown(true);
                                        }}
                                        className="w-full p-2.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-blue-500 uppercase"
                                    />
                                    {(searchCustQuery || newInvoiceForm.artih_custid) && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearchCustQuery('');
                                                setNewInvoiceForm(prev => ({ ...prev, artih_custid: '', artih_custname: '' }));
                                            }}
                                            className="absolute right-2.5 top-3 text-slate-400 hover:text-rose-600 font-bold"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>

                                {/* Dropdown Menu Hasil Pencarian */}
                                {showCustDropdown && (
                                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-xl shadow-2xl max-h-56 overflow-y-auto z-50 divide-y divide-slate-100 text-xs">
                                        {searchingCust ? (
                                            <div className="p-3 text-center text-slate-400 font-bold italic animate-pulse">
                                                Mencari customer di database...
                                            </div>
                                        ) : custList.length > 0 ? (
                                            custList.map((cust, i) => (
                                                <div
                                                    key={i}
                                                    onClick={() => {
                                                        handleSelectCustomerForNewInvoice(cust.cust_id || cust.CustID);
                                                        setSearchCustQuery('');
                                                        setShowCustDropdown(false);
                                                    }}
                                                    className="p-2.5 hover:bg-sky-50 cursor-pointer font-bold text-slate-800 flex justify-between items-center transition"
                                                >
                                                    <span>{cust.cust_name || cust.CustName}</span>
                                                    <span className="font-mono text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200 text-[10px]">
                                                        {cust.cust_id || cust.CustID}
                                                    </span>
                                                </div>
                                            ))
                                        ) : (
                                            <div className="p-3 text-center text-slate-400 italic">
                                                Customer tidak ditemukan
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="font-bold text-slate-600 block mb-1">CUST ID :</label>
                                <input
                                    type="text"
                                    readOnly
                                    value={newInvoiceForm.artih_custid || '-'}
                                    className="w-full p-2.5 bg-slate-100 border border-slate-200 rounded-lg font-mono font-bold text-indigo-600 cursor-not-allowed select-none"
                                />
                            </div>

                            <div>
                                <label className="font-bold text-slate-600 block mb-1">NAMA :</label>
                                <input
                                    type="text"
                                    readOnly
                                    value={newInvoiceForm.artih_custname || '-'}
                                    className="w-full p-2.5 bg-slate-100 border border-slate-200 rounded-lg font-bold text-slate-700 cursor-not-allowed select-none"
                                />
                            </div>

                            <div>
                                <label className="font-bold text-slate-600 block mb-1">JENIS INVOICE :</label>
                                <div className="flex items-center gap-4 mt-2">
                                    <label className="flex items-center gap-1 font-bold cursor-pointer">
                                        <input
                                            type="radio"
                                            name="add_jenis"
                                            value="B"
                                            checked={newInvoiceForm.artih_jenis === 'B'}
                                            onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_jenis: e.target.value })}
                                        /> Tunai
                                    </label>
                                    <label className="flex items-center gap-1 font-bold cursor-pointer">
                                        <input
                                            type="radio"
                                            name="add_jenis"
                                            value="K"
                                            checked={newInvoiceForm.artih_jenis === 'K'}
                                            onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_jenis: e.target.value })}
                                        /> Kredit
                                    </label>
                                    <label className="flex items-center gap-1 font-bold cursor-pointer">
                                        <input
                                            type="radio"
                                            name="add_jenis"
                                            value="T"
                                            checked={newInvoiceForm.artih_jenis === 'T'}
                                            onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_jenis: e.target.value })}
                                        /> Tagih Turun
                                    </label>
                                </div>
                            </div>

                            <div>
                                <label className="font-bold text-slate-600 block mb-1">
                                    KETERANGAN <span className="text-rose-600 font-black">*</span> :
                                </label>
                                <input
                                    type="text"
                                    placeholder="Contoh: Pembayaran resi kargo..."
                                    value={newInvoiceForm.artih_keterangan}
                                    onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_keterangan: e.target.value })}
                                    className={`w-full p-2.5 bg-white border rounded-lg font-bold text-slate-800 outline-none transition ${!newInvoiceForm.artih_keterangan.trim()
                                        ? 'border-rose-300 focus:border-rose-500 bg-rose-50/20'
                                        : 'border-slate-300 focus:border-blue-500'
                                        }`}
                                />
                            </div>
                        </div>

                        <div className="flex justify-between items-center pt-4 border-t border-slate-200">
                            <button
                                type="button"
                                onClick={handleProceedToDetails}
                                className="px-6 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-900 font-black rounded-xl uppercase transition cursor-pointer shadow-sm flex items-center gap-2"
                            >
                                TAMBAH RINCIAN <ArrowRight size={16} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsAddModalOpen(false)}
                                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl uppercase transition cursor-pointer"
                            >
                                BATAL
                            </button>
                        </div>
                    </div>
                )}

                {/* LANGKAH 2: FORM LENGKAP IDENTIK DUA TABEL APLIKASI LAWAS */}
                {addStep === 2 && (() => {
                    // 1. Filter BTT yang sudah dipilih oleh user (O(1) lookup dengan Set)
                    const selectedIdSet = new Set(newInvoiceForm.selected_btts.map(id => String(id).trim()));

                    const selectedBTTObjects = (() => {
                        const persistedMap = new Map(
                            persistedSelectedBtts.map(b => [String(b.bttt_id || '').trim(), b])
                        );
                        const unbilledMap = new Map(
                            unbilledBTTList.map(b => [String(b.bttt_id || '').trim(), b])
                        );
                        return newInvoiceForm.selected_btts
                            .map(id => {
                                const clean = String(id).trim();
                                return persistedMap.get(clean) || unbilledMap.get(clean);
                            })
                            .filter(Boolean);
                    })();

                    const totBiayaKirim = selectedBTTObjects.reduce((sum, b) => sum + Number(b.bttt_harga || 0), 0);
                    const totPenerus = selectedBTTObjects.reduce((sum, b) => sum + Number(b.bttt_biayapenerus || 0), 0);
                    const totPacking = selectedBTTObjects.reduce((sum, b) => sum + Number(b.biaya_packing || 0), 0);
                    const grandTotalSelected = selectedBTTObjects.reduce((sum, b) => sum + Number(b.subtotal || b.bttt_harga || 0), 0);

                    // 🎯 2. CEK STATUS POSTING DI ATAS SINI (SEBELUM RETURN JSX)
                    const isAlreadyPosted =
                        Boolean(postedJournalId) ||
                        activeInvoice?.artih_postingyn === 'Y' ||
                        activeInvoice?.artih_postingyn === 'true' ||
                        Boolean(activeInvoice?.artih_journalid);

                    return (
                        <div className="p-5 space-y-4 overflow-y-auto text-[11px] flex-1">
                            {/* 1. KOTAK INFORMASI HEADER INVOICE */}
                            <div className="border border-slate-300 rounded-xl p-4 bg-white space-y-3 shadow-xs">
                                {/* Baris 1 */}
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">CABANG/AGEN :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={newInvoiceForm.artih_agenname || 'PUSAT DAKOTA'}
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-semibold text-slate-700"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">NO. FAKTUR :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={
                                                savedInvoiceId || activeInvoice?.artih_id
                                                    ? formatNomorInvoiceResmi(
                                                        savedInvoiceId || activeInvoice?.artih_id,
                                                        activeInvoice?.artih_tanggal || newInvoiceForm.artih_tanggal,
                                                        newInvoiceForm.artih_agenid
                                                    )
                                                    : "[Otomatis Saat Disimpan]"
                                            }
                                            className="w-full p-2 bg-slate-100 border border-slate-200 rounded font-mono font-bold text-sky-700"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">NO. KWITANSI :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={savedKwitansiNo || activeInvoice?.artih_nokw || "[Otomatis Saat Disimpan]"}
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-emerald-700"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">JENIS INVOICE :</label>
                                        <div className="flex items-center gap-3 pt-1 font-bold text-slate-700">
                                            <label className="flex items-center gap-1 cursor-pointer">
                                                <input type="radio" checked readOnly className="text-blue-600" />
                                                {newInvoiceForm.artih_jenis === 'B' ? 'Tunai' : newInvoiceForm.artih_jenis === 'T' ? 'Tagih Turun' : 'Kredit'}
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                {/* Baris 2 */}
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">CUSTOMER :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={newInvoiceForm.artih_custname || '-'}
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-bold text-slate-800"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">CUST ID :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={newInvoiceForm.artih_custid || '-'}
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-slate-700"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">TGL JATUH TEMPO :</label>
                                        <input
                                            type="date"
                                            value={newInvoiceForm.artih_tgltempo || newInvoiceForm.artih_tanggal}
                                            onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_tgltempo: e.target.value })}
                                            className="w-full p-1.5 bg-white border border-slate-300 rounded font-bold text-slate-800 outline-none focus:border-sky-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">NO JURNAL :</label>
                                        <div className="flex items-center gap-1.5">
                                            <input
                                                type="text"
                                                readOnly
                                                value={String(postedJournalId || activeInvoice?.artih_journalid || '').replace(/OTA/gi, '001')}
                                                placeholder="[Terbentuk Saat Posting]"
                                                className={`w-full p-1.5 border rounded font-mono font-bold text-xs ${(postedJournalId || activeInvoice?.artih_journalid)
                                                    ? 'bg-sky-50 border-sky-300 text-sky-700'
                                                    : 'bg-slate-50 border-slate-300 text-slate-400'
                                                    }`}
                                            />
                                            {(postedJournalId || activeInvoice?.artih_journalid) && (
                                                <button
                                                    type="button"
                                                    onClick={() => handlePrintDocument(activeInvoice, 'JURNAL')}
                                                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black rounded text-[10px] tracking-wider uppercase transition shadow-sm cursor-pointer whitespace-nowrap"
                                                    title="Cetak Voucher Memorial"
                                                >
                                                    CETAK
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Baris 3 */}
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">NAMA :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={newInvoiceForm.artih_custname || '-'}
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-bold text-slate-800"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">TANGGAL :</label>
                                        <input
                                            type="date"
                                            value={newInvoiceForm.artih_tanggal}
                                            onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_tanggal: e.target.value })}
                                            className="w-full p-1.5 bg-white border border-slate-300 rounded font-bold text-slate-800 outline-none focus:border-sky-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">KETERANGAN :</label>
                                        <input
                                            type="text"
                                            value={newInvoiceForm.artih_keterangan}
                                            onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_keterangan: e.target.value })}
                                            placeholder="Keterangan faktur..."
                                            className="w-full p-1.5 bg-white border border-slate-300 rounded font-medium text-slate-800 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">FAKTUR PAJAK :</label>
                                        <input
                                            type="text"
                                            value={newInvoiceForm.artih_fktpajak || '010.'}
                                            onChange={(e) => setNewInvoiceForm({ ...newInvoiceForm, artih_fktpajak: e.target.value })}
                                            className="w-full p-1.5 bg-white border border-slate-300 rounded font-mono font-bold text-slate-800 outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Baris 4: Perhitungan Nilai Finansial */}
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1 border-t border-slate-200">
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">TOTAL TAGIHAN :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={`Rp ${grandTotalSelected.toLocaleString('en-US')}`}
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-mono font-black text-rose-600"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">DPP (%) :</label>
                                        <select
                                            defaultValue="100"
                                            className="w-full p-1.5 bg-white border border-slate-300 rounded font-bold text-slate-800 outline-none"
                                        >
                                            <option value="100">100 %</option>
                                            <option value="11">11 %</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block mb-1">PPN (%) :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value="1.1 %"
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-bold text-slate-700"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* 2. TABEL ATAS: BTT YANG SUDAH DIPILIH */}
                            <div className="border border-emerald-400 rounded-xl p-3 bg-emerald-50/20 space-y-2">
                                <div className="text-center font-bold text-emerald-800 uppercase tracking-wider text-xs">
                                    BTT YANG SUDAH DIPILIH ({selectedBTTObjects.length} RESI)
                                </div>
                                <div className="border border-slate-300 rounded-lg max-h-48 overflow-y-auto bg-white shadow-inner">
                                    <table className="w-full text-left border-collapse text-[10px]">
                                        <thead className="bg-[#004b84] text-white uppercase font-bold sticky top-0 z-10 text-[9px]">
                                            <tr>
                                                <th className="p-2">NO. BTT</th>
                                                <th className="p-2">TANGGAL</th>
                                                <th className="p-2">PENGIRIM</th>
                                                <th className="p-2">PENERIMA</th>
                                                <th className="p-2">ISI KIRIMAN</th>
                                                <th className="p-2">KOTA TUJUAN</th>
                                                <th className="p-2 text-center">BERAT</th>
                                                <th className="p-2 text-center">UKURAN</th>
                                                <th className="p-2 text-right">HARGA</th>
                                                <th className="p-2 text-right">DISKON</th>
                                                <th className="p-2 text-right">PENERUS</th>
                                                <th className="p-2 text-right">PACKING</th>
                                                <th className="p-2 text-right">JUMLAH</th>
                                                <th className="p-2 text-center w-12">HAPUS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 font-medium">
                                            {selectedBTTObjects.map((btt) => {
                                                const targetId = String(btt.bttt_id).trim();
                                                return (
                                                    <tr key={targetId} className="hover:bg-emerald-50/50">
                                                        <td className="p-2 font-mono font-bold text-sky-700">{btt.bttt_id}</td>
                                                        <td className="p-2 font-mono text-slate-700">{String(btt.bttt_tanggal).split('T')[0]}</td>
                                                        <td className="p-2 text-slate-800">{btt.bttt_asalname}</td>
                                                        <td className="p-2 text-slate-700">{btt.bttt_tujuannama || '-'}</td>
                                                        <td className="p-2 text-slate-700">{btt.bttt_namabarang || '-'}</td>
                                                        <td className="p-2 text-slate-700">{btt.bttt_tujuankota}</td>
                                                        <td className="p-2 text-center font-mono">{btt.bttt_berat}</td>
                                                        <td className="p-2 text-center font-mono">0</td>
                                                        <td className="p-2 text-right font-mono">{Number(btt.bttt_harga || 0).toLocaleString('en-US')}</td>
                                                        <td className="p-2 text-right font-mono">0.00</td>
                                                        <td className="p-2 text-right font-mono">{Number(btt.bttt_biayapenerus || 0).toLocaleString('en-US')}</td>
                                                        <td className="p-2 text-right font-mono">{Number(btt.biaya_packing || 0).toLocaleString('en-US')}</td>
                                                        <td className="p-2 text-right font-mono font-bold text-emerald-700">
                                                            {Number(btt.subtotal || btt.bttt_harga || 0).toLocaleString('en-US')}
                                                        </td>
                                                        <td className="p-2 text-center">
                                                            <button
                                                                type="button"
                                                                disabled={isAlreadyPosted}
                                                                onClick={() => {
                                                                    setNewInvoiceForm(prev => ({
                                                                        ...prev,
                                                                        selected_btts: prev.selected_btts.filter(id => String(id).trim() !== targetId)
                                                                    }));
                                                                    setPersistedSelectedBtts(prev => prev.filter(b => String(b.bttt_id).trim() !== targetId));
                                                                    if (savedInvoiceId || activeInvoice?.artih_id) {
                                                                        setRemovedBttIds(prev => [...new Set([...prev, targetId])]);
                                                                    }
                                                                }}
                                                                className={`p-1 ${isAlreadyPosted ? 'text-slate-300 cursor-not-allowed' : 'text-rose-600 hover:text-rose-800 cursor-pointer'}`}
                                                                title={isAlreadyPosted ? 'Invoice sudah diposting' : 'Keluarkan dari invoice'}
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            {selectedBTTObjects.length === 0 && (
                                                <tr>
                                                    <td colSpan={14} className="p-4 text-center text-slate-400 font-bold italic">
                                                        Belum ada resi yang dipilih. Silakan centang nomor BTT pada tabel bawah.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* 3. KOTAK 4 REKAP BIAYA & TOMBOL CETAK KWITANSI DAN FAKTUR */}
                            <div className="space-y-3">
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-white p-3 rounded-xl border border-slate-300 text-xs shadow-xs">
                                    <div>
                                        <label className="font-bold text-slate-700 block text-[10px] mb-1">TOTAL BIAYA KIRIM :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={totBiayaKirim.toLocaleString('en-US')}
                                            className="w-full p-1.5 bg-cyan-50/50 border border-slate-300 rounded font-mono font-bold text-right text-slate-800"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block text-[10px] mb-1">TOTAL DISKON BIAYA KIRIM :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value="0.00"
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-right text-slate-700"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block text-[10px] mb-1">TOTAL BIAYA PENERUS :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={totPenerus.toLocaleString('en-US')}
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-right text-slate-700"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold text-slate-700 block text-[10px] mb-1">TOTAL PACKING :</label>
                                        <input
                                            type="text"
                                            readOnly
                                            value={totPacking.toLocaleString('en-US')}
                                            className="w-full p-1.5 bg-slate-50 border border-slate-300 rounded font-mono font-bold text-right text-slate-700"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2 pt-1">
                                    <div className="inline-block px-2.5 py-0.5 border border-sky-300 bg-sky-50 text-sky-800 font-bold text-[11px] rounded tracking-wide">
                                        CETAK KWITANSI DAN FAKTUR
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={!savedInvoiceId}
                                            onClick={() => handlePrintDocument({ artih_id: savedInvoiceId, artih_nokw: savedKwitansiNo }, 'KWITANSI_1')}
                                            className={`px-5 py-2 font-bold rounded text-xs transition uppercase ${savedInvoiceId
                                                ? 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer shadow-sm'
                                                : 'bg-amber-500/40 text-white/70 cursor-not-allowed'
                                                }`}
                                        >
                                            Kwitansi Tipe 1
                                        </button>

                                        <button
                                            type="button"
                                            disabled={!savedInvoiceId}
                                            onClick={() => handlePrintDocument({ artih_id: savedInvoiceId, artih_nokw: savedKwitansiNo }, 'KWITANSI_2')}
                                            className={`px-5 py-2 font-bold rounded text-xs transition uppercase ${savedInvoiceId
                                                ? 'bg-sky-500 hover:bg-sky-600 text-white cursor-pointer shadow-sm'
                                                : 'bg-sky-500/40 text-white/70 cursor-not-allowed'
                                                }`}
                                        >
                                            Kwitansi Tipe 2
                                        </button>

                                        <button
                                            type="button"
                                            disabled={!savedInvoiceId}
                                            onClick={() => handlePrintDocument({ artih_id: savedInvoiceId, artih_nokw: savedKwitansiNo }, 'FAKTUR_2')}
                                            className={`px-5 py-2 font-bold rounded text-xs transition uppercase ${savedInvoiceId
                                                ? 'bg-[#0088cc] hover:bg-[#0077b3] text-white cursor-pointer shadow-sm'
                                                : 'bg-[#0088cc]/40 text-white/70 cursor-not-allowed'
                                                }`}
                                        >
                                            Faktur Tipe 2
                                        </button>

                                        <button
                                            type="button"
                                            disabled={!savedInvoiceId}
                                            onClick={() => handlePrintDocument({ artih_id: savedInvoiceId, artih_nokw: savedKwitansiNo }, 'SUMMARY')}
                                            className={`px-5 py-2 font-bold rounded text-xs transition uppercase ${savedInvoiceId
                                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-sm'
                                                : 'bg-emerald-600/40 text-white/70 cursor-not-allowed'
                                                }`}
                                        >
                                            Summary Billing
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* 4. TABEL BAWAH: DAFTAR NOMOR BTT */}
                            <div className="border border-sky-300 rounded-xl p-3 bg-slate-50/60 space-y-3">
                                <div className="text-center font-bold text-sky-800 uppercase tracking-wider text-xs">
                                    DAFTAR NOMOR BTT
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-4">
                                    <div className="flex items-center gap-2">
                                        <div>
                                            <label className="font-bold text-slate-700 block text-[10px] mb-1">TANGGAL BTT :</label>
                                            <input
                                                type="date"
                                                value={bttStartDate}
                                                onChange={(e) => handleFilterBTTChange(e.target.value, bttEndDate, bttBypassTanggal, bttDisplayType)}
                                                className="p-1.5 bg-white border border-slate-300 rounded font-bold text-slate-800 outline-none cursor-pointer"
                                            />
                                        </div>
                                        <div>
                                            <label className="font-bold text-slate-700 block text-[10px] mb-1">SAMPAI :</label>
                                            <input
                                                type="date"
                                                value={bttEndDate}
                                                onChange={(e) => handleFilterBTTChange(bttStartDate, e.target.value, bttBypassTanggal, bttDisplayType)}
                                                className="p-1.5 bg-white border border-slate-300 rounded font-bold text-slate-800 outline-none cursor-pointer"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-4">
                                        <label className="flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={bttBypassTanggal}
                                                onChange={(e) => handleFilterBTTChange(bttStartDate, bttEndDate, e.target.checked, bttDisplayType)}
                                                className="w-4 h-4 text-blue-600 rounded"
                                            />
                                            <span>Bypass Filter Tanggal</span>
                                        </label>

                                        <div className="flex items-center gap-3 bg-white px-3 py-1 rounded border border-slate-200">
                                            <span className="text-slate-500 font-bold uppercase text-[10px]">Tampilkan Daftar :</span>
                                            <label className="flex items-center gap-1 cursor-pointer font-bold text-slate-700">
                                                <input
                                                    type="radio"
                                                    name="btt_type_modal"
                                                    checked={bttDisplayType !== 'PI'}
                                                    onChange={() => handleFilterBTTChange(bttStartDate, bttEndDate, bttBypassTanggal, 'UTAMA')}
                                                />
                                                {newInvoiceForm.artih_jenis === 'B' ? 'BTT Tunai' : newInvoiceForm.artih_jenis === 'T' ? 'BTT Tagih' : 'BTT Kredit'}
                                            </label>
                                            <label className="flex items-center gap-1 cursor-pointer font-bold text-slate-700">
                                                <input
                                                    type="radio"
                                                    name="btt_type_modal"
                                                    checked={bttDisplayType === 'PI'}
                                                    onChange={() => handleFilterBTTChange(bttStartDate, bttEndDate, bttBypassTanggal, 'PI')}
                                                />
                                                Proforma Invoice
                                            </label>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => loadUnbilledBTTByDate(newInvoiceForm.artih_custid, bttStartDate, bttEndDate, bttBypassTanggal, bttDisplayType)}
                                            className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded uppercase flex items-center gap-1 cursor-pointer text-xs"
                                        >
                                            <RefreshCw size={12} className={loadingUnbilled ? 'animate-spin' : ''} /> REFRESH BTT
                                        </button>
                                    </div>
                                </div>

                                {/* GRID TABLE DAFTAR RESI BTT UNBILLED (PAKAI UnbilledBTTRow YANG DI-MEMOIZE) */}
                                <div className="border border-slate-300 rounded-lg max-h-56 overflow-y-auto bg-white shadow-inner">
                                    <table className="w-full text-left border-collapse text-[11px]">
                                        <thead className="bg-[#004b84] text-white uppercase font-bold sticky top-0 z-10 text-[10px]">
                                            <tr>
                                                <th className="p-2">NO. BTT</th>
                                                <th className="p-2">TANGGAL</th>
                                                <th className="p-2">PENGIRIM</th>
                                                <th className="p-2">ISI KIRIMAN</th>
                                                <th className="p-2">KOTA TUJUAN</th>
                                                <th className="p-2 text-center">BERAT</th>
                                                <th className="p-2 text-center">UKURAN</th>
                                                <th className="p-2 text-right">HARGA</th>
                                                <th className="p-2 text-right">PENERUS</th>
                                                <th className="p-2 text-right">JUMLAH</th>
                                                <th className="p-2 text-center w-14">PILIH</th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-slate-100 font-medium">
                                            {unbilledBTTList.map((btt) => {
                                                const cleanId = String(btt.bttt_id || '').trim();
                                                return (
                                                    <UnbilledBTTRow
                                                        key={cleanId}
                                                        btt={btt}
                                                        isChecked={selectedIdSet.has(cleanId)}
                                                        isAlreadyPosted={isAlreadyPosted}
                                                        onToggle={handleToggleSelectBTT}
                                                    />
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* 5. FOOTER TOMBOL AKSI PALING BAWAH */}
                            <div className="flex justify-between items-center pt-3 border-t border-slate-200">
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={isAlreadyPosted}
                                        onClick={handleSaveNewInvoice}
                                        className={`px-7 py-2 font-black rounded uppercase transition text-xs ${isAlreadyPosted
                                            ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300 select-none'
                                            : 'bg-yellow-400 hover:bg-yellow-500 text-slate-900 cursor-pointer shadow-sm'
                                            }`}
                                        title={isAlreadyPosted ? 'Invoice sudah diposting. Lakukan UNPOSTING untuk mengedit kembali.' : 'Simpan invoice'}
                                    >
                                        SIMPAN
                                    </button>

                                    {isAlreadyPosted ? (
                                        <button
                                            type="button"
                                            onClick={() => handleUnpostingInvoice(savedInvoiceId || activeInvoice?.artih_id)}
                                            className="px-6 py-2 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white font-black rounded uppercase text-xs transition shadow-sm cursor-pointer"
                                            title="Batalkan status posting agar invoice dapat diedit kembali"
                                        >
                                            UNPOSTING
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={!savedInvoiceId}
                                            onClick={() => handlePostingInvoice(savedInvoiceId)}
                                            className={`px-6 py-2 font-black rounded uppercase text-xs transition ${!savedInvoiceId
                                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300 select-none'
                                                : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-sm'
                                                }`}
                                            title="Posting invoice untuk membentuk jurnal memorial"
                                        >
                                            POSTING
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        disabled={!savedInvoiceId && !activeInvoice?.artih_id}
                                        onClick={() => handlePrintDocument({ artih_id: savedInvoiceId || activeInvoice?.artih_id, artih_nokw: savedKwitansiNo || activeInvoice?.artih_nokw }, 'FAKTUR')}
                                        className={`px-6 py-2 font-black rounded uppercase text-xs transition ${savedInvoiceId || activeInvoice?.artih_id
                                            ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer shadow-sm'
                                            : 'bg-sky-600/40 text-white/70 cursor-not-allowed'
                                            }`}
                                    >
                                        CETAK
                                    </button>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setAddStep(1)}
                                        className="px-6 py-2 bg-slate-600 hover:bg-slate-700 text-white font-bold rounded uppercase transition cursor-pointer text-xs"
                                    >
                                        KEMBALI
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsAddModalOpen(false);
                                            setSavedInvoiceId(null);
                                            setSavedKwitansiNo(null);
                                            setPersistedSelectedBtts([]);
                                            setPostedJournalId('');
                                        }}
                                        className="px-6 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded uppercase transition cursor-pointer text-xs"
                                    >
                                        BATAL
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })()}

            </div>
        </div>
    ) : null;

    const modalRoot = document.getElementById('modal-root') || document.body;

    return (
        <div className="space-y-5">
            {/* Panel Filter */}
            {showFilter && (
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 text-xs transition-all">
                    <div className="flex items-center gap-2 font-black uppercase text-slate-700 tracking-wider">
                        <Filter size={16} className="text-sky-600" />
                        FILTER INVOICE PENAGIHAN PIUTANG
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="flex items-center gap-2">
                            <div className="flex-1">
                                <label className="font-bold text-slate-500 block mb-1">TGL AWAL</label>
                                <input
                                    type="date"
                                    disabled={bypassTanggal}
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className={`w-full p-2 border rounded-lg font-bold outline-none ${bypassTanggal ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-white text-slate-800 border-slate-300 focus:border-sky-500'}`}
                                />
                            </div>
                            <div className="flex-1">
                                <label className="font-bold text-slate-500 block mb-1">TGL AKHIR</label>
                                <input
                                    type="date"
                                    disabled={bypassTanggal}
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className={`w-full p-2 border rounded-lg font-bold outline-none ${bypassTanggal ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-white text-slate-800 border-slate-300 focus:border-sky-500'}`}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">CABANG</label>
                            <select
                                value={selectedCabang}
                                disabled={!isHoldingUser}
                                onChange={(e) => setSelectedCabang(e.target.value)}
                                className={`w-full p-2 border rounded-lg font-bold outline-none ${!isHoldingUser ? 'bg-slate-100 border-slate-200 text-slate-600 cursor-not-allowed select-none' : 'bg-white border-slate-300 text-slate-800 focus:border-sky-500 cursor-pointer'}`}
                            >
                                {isHoldingUser && <option value="">-- SEMUA CABANG --</option>}
                                {!isHoldingUser ? (
                                    <option value={currentActiveAgen.id}>{currentActiveAgen.nama}</option>
                                ) : (
                                    cabangList.map((c, i) => (
                                        <option key={i} value={c.agen_id || c.AgenID}>
                                            {c.agen_nama || c.AgenNama}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">JENIS INVOICE</label>
                            <select
                                value={selectedJenis}
                                onChange={(e) => setSelectedJenis(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            >
                                <option value="">-- SEMUA JENIS --</option>
                                <option value="K">Kredit (Langganan Tempo)</option>
                                <option value="B">Tunai (Cash)</option>
                                <option value="T">Tagih Turun (COD)</option>
                            </select>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">STATUS PEMBAYARAN</label>
                            <select
                                value={selectedTerbayar}
                                onChange={(e) => setSelectedTerbayar(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            >
                                <option value="">-- SEMUA STATUS --</option>
                                <option value="Y">Lunas</option>
                                <option value="N">Belum Lunas</option>
                            </select>
                        </div>

                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <label className="font-bold text-slate-500 block mb-1">CUSTOMER</label>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Ketik minimal 2 huruf (misal: MERCK)..."
                                    value={searchCustomer}
                                    onFocus={() => setShowFilterCustDropdown(true)}
                                    onChange={(e) => {
                                        setSearchCustomer(e.target.value);
                                        setShowFilterCustDropdown(true);
                                    }}
                                    className="w-full p-2 pr-7 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500 uppercase"
                                />
                                {searchCustomer && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchCustomer('');
                                            setFilterCustSuggestions([]);
                                            setShowFilterCustDropdown(false);
                                        }}
                                        className="absolute right-2 top-2 text-slate-400 hover:text-rose-600 font-bold cursor-pointer"
                                        title="Hapus filter customer"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            {showFilterCustDropdown && searchCustomer.trim().length >= 2 && (
                                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-xl shadow-2xl max-h-60 overflow-y-auto z-50 divide-y divide-slate-100 text-xs">
                                    {filterCustSuggestions.length > 0 ? (
                                        filterCustSuggestions.map((cust, i) => {
                                            const cName = cust.cust_name || cust.CustName || '';
                                            const cId = cust.cust_id || cust.CustID || '';
                                            return (
                                                <div
                                                    key={i}
                                                    onClick={() => {
                                                        setSearchCustomer(cName);
                                                        setShowFilterCustDropdown(false);
                                                    }}
                                                    className="p-2.5 hover:bg-sky-50 cursor-pointer font-bold text-slate-800 flex justify-between items-center gap-2 transition"
                                                >
                                                    <span className="truncate">{cName}</span>
                                                    <span className="font-mono text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200 text-[10px] shrink-0">
                                                        {cId}
                                                    </span>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="p-3 text-center text-slate-400 italic">
                                            Customer tidak ditemukan
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NO. INVOICE</label>
                            <input
                                type="text"
                                placeholder="Nomor invoice..."
                                value={searchInvoice}
                                onChange={(e) => setSearchInvoice(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NO. KWITANSI</label>
                            <input
                                type="text"
                                placeholder="Nomor kwitansi..."
                                value={searchKwitansi}
                                onChange={(e) => setSearchKwitansi(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">NO. BTT</label>
                            <input
                                type="text"
                                placeholder="Cari nomor resi BTT..."
                                value={searchBTT}
                                onChange={(e) => setSearchBTT(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>

                        <div className="flex items-center">
                            <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-700 mt-2">
                                <input
                                    type="checkbox"
                                    checked={bypassTanggal}
                                    onChange={(e) => setBypassTanggal(e.target.checked)}
                                    className="w-4 h-4 text-sky-600 rounded"
                                />
                                Bypass Filter Tanggal
                            </label>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handlePrintRekapRingkas}
                                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl uppercase transition shadow-sm cursor-pointer flex items-center gap-1.5"
                                title="Cetak Ringkasan Daftar Faktur Penagihan"
                            >
                                <Printer size={14} /> CETAK
                            </button>
                            <button
                                type="button"
                                onClick={handlePrintRekapFakturPajak}
                                className="px-5 py-2 bg-sky-700 hover:bg-sky-800 text-white font-bold rounded-xl uppercase transition shadow-sm cursor-pointer flex items-center gap-1.5"
                                title="Cetak Rekap Faktur Pajak Komprehensif"
                            >
                                <FileText size={14} /> REKAP FAKTUR
                            </button>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleResetFilter}
                                className="px-5 py-2 border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold rounded-xl uppercase transition cursor-pointer"
                            >
                                RESET
                            </button>
                            <button
                                type="button"
                                disabled={loading}
                                onClick={(e) => {
                                    e.preventDefault();
                                    fetchInvoiceList();
                                }}
                                className="px-6 py-2 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-bold rounded-xl uppercase transition shadow-md cursor-pointer flex items-center gap-1.5"
                            >
                                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                                {loading ? 'MEMUAT...' : 'REFRESH DATA'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <DataTableTemplate
                title="INVOICE PENAGIHAN"
                columns={columns}
                data={data}
                loading={loading}
                isDarkMode={isDarkMode}
                isAddDisabled={false}
                hideAddButton={false}
                onFilter={() => setShowFilter(prev => !prev)}
                onAdd={handleAdd}
            />

            {addModalElement && ReactDOM.createPortal(addModalElement, modalRoot)}

        </div>
    );
};

export default Invoice;