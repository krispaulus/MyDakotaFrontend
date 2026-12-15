import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import {
    RefreshCw, X as XIcon, Trash2, Fuel as FuelIcon, Printer, Edit3,
    Truck, Gauge, MapPin, Ticket, Send, RotateCcw, FileSpreadsheet, Receipt, Users
} from 'lucide-react';
import Swal from 'sweetalert2';
import logoDakota from '../assets/new_logo 2.png';

// Helper Terbilang Rupiah Otomatis (Sesuai js/terbilang.js di gl_t_cashbank_print.asp)
const angkaTerbilang = (nilai) => {
    const n = Math.floor(Math.abs(Number(nilai) || 0));
    if (n === 0) return 'Nol Rupiah';
    const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
    const konversi = (x) => {
        if (x < 12) return satuan[x];
        if (x < 20) return konversi(x - 10) + ' Belas';
        if (x < 100) return konversi(Math.floor(x / 10)) + ' Puluh ' + konversi(x % 10);
        if (x < 200) return 'Seratus ' + konversi(x - 100);
        if (x < 1000) return konversi(Math.floor(x / 100)) + ' Ratus ' + konversi(x % 100);
        if (x < 2000) return 'Seribu ' + konversi(x - 1000);
        if (x < 1000000) return konversi(Math.floor(x / 1000)) + ' Ribu ' + konversi(x % 1000);
        if (x < 1000000000) return konversi(Math.floor(x / 1000000)) + ' Juta ' + konversi(x % 1000000);
        return konversi(Math.floor(x / 1000000000)) + ' Miliar ' + konversi(x % 1000000000);
    };
    return konversi(n).replace(/\s+/g, ' ').trim() + ' Rupiah';
};

const PengisianBBM = () => {
    const { isDarkMode } = useDarkMode();
    const [bbmList, setBbmList] = useState([]);
    const [sopirList, setSopirList] = useState([]);
    const [kendaraanList, setKendaraanList] = useState([]);
    const [loading, setLoading] = useState(false);

    // Filter States
    const today = new Date().toISOString().split('T')[0];
    const [filterTgla, setFilterTgla] = useState('2020-01-01');
    const [filterTgle, setFilterTgle] = useState(today);
    const [filterAgen, setFilterAgen] = useState('');
    const [filterNoMobil, setFilterNoMobil] = useState('');
    const [chkTgl, setChkTgl] = useState(false);
    const [globalSearch, setGlobalSearch] = useState('');

    // Modal Print States: 'bukti' | 'jurnal' | 'kaskeluar'
    const [printItem, setPrintItem] = useState(null);
    const [printType, setPrintType] = useState('bukti');
    const [suratTugasList, setSuratTugasList] = useState([]);
    const [showStDropdown, setShowStDropdown] = useState(false);
    const [paperSize, setPaperSize] = useState('A5'); // 'A5' | 'A4'
    const [voucherPrintData, setVoucherPrintData] = useState(null);

    // Modal Entry/Edit States
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);

    // Modal Konfirmasi Posting (Sesuai #postingModal di opr_t_isibbm_e.asp)
    const [isPostingModalOpen, setIsPostingModalOpen] = useState(false);
    const [postingLoading, setPostingLoading] = useState(false);

    const getActiveAgen = () => ({
        id: (localStorage.getItem('active_agen_id') || localStorage.getItem('agen_id') || '').trim(),
        nama: (localStorage.getItem('active_agen_nama') || '').trim()
    });

    const defaultForm = {
        bbm_id: '',
        bbm_agenid: '',
        agen_nama: '',
        bbm_date: today,
        bbm_kendid: '',
        bbm_km: 0,
        bbm_isi: 0,
        bbm_harga: 0,
        bbm_jenis: 'D',
        bbm_voucherid: '',
        bbm_lokasipengisian: '',
        bbm_nipsopir1: '',
        bbm_nipsopir2: '',
        no_surat_tugas: '',
        nama_trayek: '',
        cb_id: '',
        cb_nojurnal: ''
    };

    const [formData, setFormData] = useState(defaultForm);
    const [hargaPerLiter, setHargaPerLiter] = useState(0);

    useEffect(() => {
        fetchIsiBbmData();
        fetchSopirList();
        fetchKendaraanList();
        fetchSuratTugasList();
    }, []);

    const fetchSuratTugasList = async () => {
        try {
            const token = localStorage.getItem('token');
            const agen = getActiveAgen();

            const res = await api.get('/operasional/surattugas-list', {
                params: { agen_id: agen.id },
                headers: { Authorization: `Bearer ${token}` }
            });
            const raw = Array.isArray(res.data?.data) ? res.data.data : [];

            const mapped = raw.slice(0, 300).map(s => {
                const entries = Object.entries(s || {});
                const strVals = entries
                    .map(([k, v]) => [k, v !== null && v !== undefined ? String(v).trim() : ''])
                    .filter(([, v]) => v !== '' && v !== '-');

                // 1. Cari No. Surat Tugas berdasarkan pola nilai (misal: 001JC2026...) atau nama key
                const stHit =
                    strVals.find(([, v]) => /^[0-9]{3}[A-Z]{2}[0-9]{6,}$/i.test(v)) ||
                    strVals.find(([k]) => /(surat|tugas|nomor|no_st|esj_id|sj_id|id)/i.test(k));

                // 2. Cari Nomor Kendaraan berdasarkan pola plat nomor (B9302KXS / B 9302 KXS) atau nama key
                const mobilHit =
                    strVals.find(([k, v]) => !/surat|tugas|id$/i.test(k) && /^[A-Z]{1,2}\s*[0-9]{1,4}\s*[A-Z]{0,3}$/i.test(v)) ||
                    strVals.find(([k]) => /(mobil|kend|nopol|plat)/i.test(k));

                // 3. Cari Trayek / Tugas (hindari nilai status seperti BERJALAN / SELESAI / Y / N)
                const trayekHit =
                    strVals.find(([k]) => /(trayek|tugas|rute|tujuan|ket)/i.test(k)) ||
                    strVals.find(([k, v]) =>
                        !/(id|tgl|tanggal|date|nip|status|aktif|uang|nominal|biaya|mobil|kend|sopir|driver)/i.test(k) &&
                        !/^(BERJALAN|SELESAI|BATAL|DRAFT|YA|TIDAK|Y|N|[0-9.\-:/\s]+)$/i.test(v) &&
                        v.length >= 3
                    );

                // 4. Cari NIP & Nama Sopir
                const nip1Hit = strVals.find(([k]) => /(nip.*1|nipsopir1|sopir1_nip)/i.test(k));
                const nip2Hit = strVals.find(([k]) => /(nip.*2|nipsopir2|sopir2_nip)/i.test(k));
                const nama1Hit = strVals.find(([k]) => /(sopir.*1|driver.*1|pengemudi.*1)/i.test(k) && !/nip/i.test(k));
                const nama2Hit = strVals.find(([k]) => /(sopir.*2|driver.*2|pengemudi.*2)/i.test(k) && !/nip/i.test(k));

                return {
                    no_surat_tugas: (stHit?.[1] || '').toUpperCase(),
                    no_mobil: (mobilHit?.[1] || '').replace(/\s+/g, '').toUpperCase(),
                    nama_trayek: (trayekHit?.[1] || '').toUpperCase(),
                    nip_sopir1: nip1Hit?.[1] || '',
                    nip_sopir2: nip2Hit?.[1] || '',
                    sopir1_nama: (nama1Hit?.[1] || '').toUpperCase(),
                    sopir2_nama: (nama2Hit?.[1] || '').toUpperCase()
                };
            }).filter(x => x.no_surat_tugas);

            console.log('Sample mapped surat tugas:', mapped[0], 'raw[0]:', raw[0]);
            setSuratTugasList(mapped);
        } catch (err) {
            console.error('Gagal load surat tugas:', err);
            setSuratTugasList([]);
        }
    };

    const handleSelectSuratTugas = (stItem) => {
        let nip1 = stItem.nip_sopir1 || '';
        let nip2 = stItem.nip_sopir2 || '';

        if (!nip1 && stItem.sopir1_nama) {
            const found1 = sopirList.find(s => (s.kry_nama || '').trim().toUpperCase() === stItem.sopir1_nama.toUpperCase());
            if (found1) nip1 = found1.kry_nip;
        }
        if (!nip2 && stItem.sopir2_nama) {
            const found2 = sopirList.find(s => (s.kry_nama || '').trim().toUpperCase() === stItem.sopir2_nama.toUpperCase());
            if (found2) nip2 = found2.kry_nip;
        }

        setFormData(prev => ({
            ...prev,
            no_surat_tugas: (stItem.no_surat_tugas || '').toUpperCase(),
            bbm_kendid: stItem.no_mobil ? stItem.no_mobil.toUpperCase() : prev.bbm_kendid,
            nama_trayek: stItem.nama_trayek ? stItem.nama_trayek.toUpperCase() : prev.nama_trayek,
            bbm_nipsopir1: nip1 || prev.bbm_nipsopir1,
            bbm_nipsopir2: nip2 || prev.bbm_nipsopir2
        }));
        setShowStDropdown(false);
    };

    const fetchSopirList = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/pengisian-bbm/sopir-list', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSopirList(res.data?.data || []);
        } catch {
            setSopirList([]);
        }
    };

    const fetchKendaraanList = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/pengisian-bbm/kendaraan-list', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setKendaraanList(res.data?.data || []);
        } catch {
            setKendaraanList([]);
        }
    };

    const fetchNextVoucher = async (tgl) => {
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/pengisian-bbm/next-voucher', {
                params: { tanggal: tgl },
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.data?.voucher_id) {
                setFormData(prev => ({ ...prev, bbm_voucherid: res.data.voucher_id }));
            }
        } catch {
            // Abaikan jika gagal preview, backend tetap generate otomatis saat Simpan
        }
    };

    const fetchSuratTugasInfo = async (kendId, tgl) => {
        const cleanKend = (kendId || '').trim();
        // Jangan timpa jika user sudah mengisi No. Surat Tugas atau Trayek secara manual
        if (!cleanKend || formData.no_surat_tugas.trim() || formData.nama_trayek.trim()) return;

        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/pengisian-bbm/surat-tugas-info', {
                params: { kend_id: cleanKend, tanggal: tgl },
                headers: { Authorization: `Bearer ${token}` }
            });
            const info = res.data?.data;
            if (info) {
                setFormData(prev => ({
                    ...prev,
                    no_surat_tugas: prev.no_surat_tugas || info.no_surat_tugas || '',
                    nama_trayek: prev.nama_trayek || info.nama_trayek || '',
                    bbm_nipsopir1: prev.bbm_nipsopir1 || info.nip_sopir1 || '',
                    bbm_nipsopir2: prev.bbm_nipsopir2 || info.nip_sopir2 || ''
                }));
            }
        } catch {
            // Tetap bisa lanjut isi manual
        }
    };

    const fetchIsiBbmData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const agen = getActiveAgen();

            const res = await api.get('/operasional/pengisian-bbm/list', {
                params: {
                    tgla: filterTgla,
                    tgle: filterTgle,
                    agen_id: agen.id,
                    agen_nama: filterAgen || agen.nama,
                    no_mobil: filterNoMobil,
                    chktgl: chkTgl
                },
                headers: { Authorization: `Bearer ${token}` }
            });

            const data = res.data?.data || [];
            setBbmList(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Gagal memuat data Pengisian BBM:", err);
            setBbmList([]);
            Swal.fire('Gagal', err.response?.data?.message || 'Terjadi kesalahan sistem', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleAdd = () => {
        const tglNow = new Date().toISOString().split('T')[0];
        const agen = getActiveAgen();
        setIsEditMode(false);
        setHargaPerLiter(0);
        setFormData({
            ...defaultForm,
            bbm_agenid: agen.id,
            agen_nama: agen.nama,
            bbm_date: tglNow,
            bbm_voucherid: 'MEMUAT...'
        });
        setIsModalOpen(true);
        fetchNextVoucher(tglNow);
        fetchSuratTugasList();
    };

    const handleEdit = (item) => {
        const agen = getActiveAgen();
        const initIsi = Number(item.bbm_isi) || 0;
        const initTotal = Number(item.bbm_harga) || 0;

        setIsEditMode(true);
        setHargaPerLiter(initIsi > 0 ? Math.round(initTotal / initIsi) : 0);
        setFormData({
            bbm_id: item.bbm_id || '',
            bbm_agenid: item.bbm_agenid || agen.id,
            agen_nama: item.agen_nama || agen.nama,
            bbm_date: item.bbm_date ? item.bbm_date.slice(0, 10) : today,
            bbm_kendid: item.bbm_kendid || '',
            bbm_km: item.bbm_km || 0,
            bbm_isi: item.bbm_isi || 0,
            bbm_harga: item.bbm_harga || 0,
            bbm_jenis: item.bbm_jenis && item.bbm_jenis !== '-' ? item.bbm_jenis : 'D',
            bbm_voucherid: item.bbm_voucherid !== '-' ? item.bbm_voucherid : '',
            bbm_lokasipengisian: item.bbm_lokasipengisian !== '-' ? item.bbm_lokasipengisian : '',
            bbm_nipsopir1: item.bbm_nipsopir1 || '',
            bbm_nipsopir2: item.bbm_nipsopir2 || '',
            cb_id: item.cb_id || '',
            no_surat_tugas: item.no_surat_tugas || '',
            nama_trayek: item.nama_trayek || '',
            cb_nojurnal: item.cb_nojurnal || ''
        });
        setIsModalOpen(true);
    };

    const handleDelete = (item) => {
        Swal.fire({
            title: 'Hapus Transaksi BBM?',
            text: `Apakah Anda yakin ingin menghapus nomor transaksi BBM ${item.bbm_id}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#EF4444',
            cancelButtonColor: '#6B7280',
            confirmButtonText: 'Ya, Hapus!'
        }).then(async (res) => {
            if (res.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    await api.delete('/operasional/pengisian-bbm/delete', {
                        params: { bbm_id: item.bbm_id },
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    Swal.fire('Terhapus!', 'Data pengisian BBM berhasil dihapus.', 'success');
                    fetchIsiBbmData();
                } catch (err) {
                    Swal.fire('Gagal', err.response?.data?.message || 'Gagal menghapus record', 'error');
                }
            }
        });
    };

    const handleSubmitForm = async (e) => {
        e.preventDefault();
        if (!formData.bbm_kendid.trim()) {
            Swal.fire('Peringatan', 'No. Kendaraan / Plat Mobil Wajib Diisi!', 'warning');
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const endpoint = isEditMode ? '/operasional/pengisian-bbm/update' : '/operasional/pengisian-bbm/create';
            const method = isEditMode ? api.put : api.post;
            const agen = getActiveAgen();

            await method(endpoint, {
                ...formData,
                bbm_agenid: formData.bbm_agenid || agen.id,
                bbm_km: parseFloat(formData.bbm_km) || 0,
                bbm_isi: parseFloat(formData.bbm_isi) || 0,
                bbm_harga: parseFloat(formData.bbm_harga) || 0
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            Swal.fire('Sukses!', isEditMode ? 'Data pengisian BBM berhasil diperbarui.' : 'Data pengisian BBM berhasil direkam.', 'success');
            setIsModalOpen(false);
            fetchIsiBbmData();
        } catch (err) {
            Swal.fire('Gagal', err.response?.data?.message || 'Gagal menyimpan data', 'error');
        }
    };

    // =========================================================================
    // 🚀 PROSES POSTING KE JURNAL & KAS KELUAR (proceedPosting di ASP Lawas)
    // =========================================================================
    const handleProceedPosting = async () => {
        setPostingLoading(true);
        try {
            const token = localStorage.getItem('token');
            const agen = getActiveAgen();
            const res = await api.post('/operasional/pengisian-bbm/posting', {
                bbm_id: formData.bbm_id,
                bbm_date: formData.bbm_date,
                bbm_kendid: formData.bbm_kendid,
                bbm_km: parseFloat(formData.bbm_km) || 0,
                bbm_harga: parseFloat(formData.bbm_harga) || 0,
                bbm_agenid: formData.bbm_agenid || agen.id
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const cbId = res.data?.cb_id || '';
            const noJur = res.data?.cb_nojurnal || '';

            setFormData(prev => ({ ...prev, cb_id: cbId, cb_nojurnal: noJur }));
            setIsPostingModalOpen(false);
            fetchIsiBbmData();

            Swal.fire({
                icon: 'success',
                title: 'Berhasil Diposting!',
                html: `No. Jurnal: <b>${noJur}</b><br/>No. Kas Keluar: <b>${cbId}</b>`,
                confirmButtonColor: '#1e1b4b',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
        } catch (err) {
            Swal.fire('Gagal Posting', err.response?.data?.message || 'Gagal memposting transaksi BBM', 'error');
        } finally {
            setPostingLoading(false);
        }
    };

    // =========================================================================
    // 🔄 PROSES UNPOSTING (unposting di ASP Lawas)
    // =========================================================================
    const handleUnposting = () => {
        Swal.fire({
            title: 'Batalkan Posting (Unposting)?',
            text: `Jurnal ${formData.cb_nojurnal} dan Kas Keluar ${formData.cb_id} akan dibatalkan.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            confirmButtonText: 'Ya, Unposting!',
            cancelButtonText: 'Batal'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    await api.post('/operasional/pengisian-bbm/unposting', {
                        cb_id: formData.cb_id,
                        cb_nojurnal: formData.cb_nojurnal
                    }, {
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    setFormData(prev => ({ ...prev, cb_id: '', cb_nojurnal: '' }));
                    fetchIsiBbmData();
                    Swal.fire('Berhasil Unposting!', 'Transaksi kembali ke status belum diposting.', 'success');
                } catch (err) {
                    Swal.fire('Gagal Unposting', err.response?.data?.message || 'Gagal membatalkan posting', 'error');
                }
            }
        });
    };

    // =========================================================================
    // 🖨️ BUKA CETAK JURNAL / CETAK KAS KELUAR (IMAGE 3 & IMAGE 4)
    // =========================================================================
    const handleOpenPrintVoucher = async (type, targetItem = formData) => {
        if (!targetItem.cb_id) {
            Swal.fire('Info', 'Transaksi ini belum diposting ke Jurnal / Kas Keluar!', 'info');
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const res = await api.get('/operasional/pengisian-bbm/print-voucher', {
                params: { cb_id: targetItem.cb_id, no_jurnal: targetItem.cb_nojurnal },
                headers: { Authorization: `Bearer ${token}` }
            });
            setVoucherPrintData(res.data);
            setPrintType(type);
            setPrintItem(targetItem);
        } catch (err) {
            Swal.fire('Gagal', err.response?.data?.message || 'Gagal memuat data cetakan', 'error');
        }
    };

    const isPosted = Boolean(formData.cb_id && formData.cb_nojurnal);

    const columns = [
        {
            header: 'NO. SURAT TUGAS',
            accessor: 'no_surat_tugas',
            render: (i) => <span className="font-mono text-xs font-semibold text-indigo-800">{i.no_surat_tugas || '-'}</span>
        },
        {
            header: 'TRAYEK',
            accessor: 'nama_trayek',
            render: (i) => <span className="text-xs font-semibold text-slate-700 uppercase">{i.nama_trayek || '-'}</span>
        },
        {
            header: 'PENGEMUDI',
            accessor: 'sopir1_nama',
            render: (i) => (
                <span className="text-xs font-semibold text-slate-700 uppercase">
                    {[i.sopir1_nama, i.sopir2_nama].filter(Boolean).join(' - ') || '-'}
                </span>
            )
        },
        {
            header: 'No. ISI',
            accessor: 'bbm_id',
            render: (i) => (
                <button
                    type="button"
                    onClick={() => handleEdit(i)}
                    className="font-mono font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                    ⛽ {i.bbm_id || '-'}
                </button>
            )
        },
        {
            header: 'TANGGAL',
            accessor: 'bbm_date',
            render: (i) => <span className="font-mono text-slate-600">{i.bbm_date || '-'}</span>
        },
        {
            header: 'NO. KENDARAAN',
            accessor: 'bbm_kendid',
            render: (i) => <span className="font-bold text-slate-900 font-mono bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{i.bbm_kendid || '-'}</span>
        },
        {
            header: 'KM ODOMETER',
            accessor: 'bbm_km',
            render: (i) => <span className="font-mono text-slate-700 font-semibold">{Number(i.bbm_km).toLocaleString('en-US')} KM</span>
        },
        {
            header: 'ISI (LITER)',
            accessor: 'bbm_isi',
            render: (i) => <span className="font-bold text-emerald-700">{Number(i.bbm_isi).toLocaleString('en-US', { minimumFractionDigits: 2 })} L</span>
        },
        {
            header: 'HARGA (RP)',
            accessor: 'bbm_harga',
            render: (i) => <span className="font-bold text-slate-800">Rp {Number(i.bbm_harga).toLocaleString('en-US')}</span>
        },
        {
            header: 'STATUS JURNAL',
            accessor: 'cb_nojurnal',
            render: (i) => i.cb_nojurnal ? (
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    ✓ {i.cb_nojurnal}
                </span>
            ) : (
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    DRAFT
                </span>
            )
        },
        {
            header: 'AKTIF',
            accessor: 'bbm_aktifyn',
            render: (i) => (
                <span className={`px-2 py-0.5 rounded text-xs font-bold ${i.bbm_aktifyn === 'Y' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {i.bbm_aktifyn === 'Y' ? 'YA' : 'TIDAK'}
                </span>
            )
        },
        {
            header: 'ACTION',
            accessor: 'bbm_id',
            render: (i) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => { setPrintType('bukti'); setPrintItem(i); }}
                        className="p-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg transition cursor-pointer"
                        title="Print Bukti Pengisian BBM"
                    >
                        <Printer size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleEdit(i)}
                        className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg transition cursor-pointer"
                        title="Edit / Posting Transaksi BBM"
                    >
                        <Edit3 size={14} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(i)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition cursor-pointer"
                        title="Hapus Data BBM"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
            )
        }
    ];

    const filteredList = bbmList.filter(item => {
        if (!globalSearch.trim()) return true;
        const q = globalSearch.toLowerCase();
        return (
            (item.bbm_id && item.bbm_id.toLowerCase().includes(q)) ||
            (item.bbm_kendid && item.bbm_kendid.toLowerCase().includes(q)) ||
            (item.bbm_voucherid && item.bbm_voucherid.toLowerCase().includes(q)) ||
            (item.cb_nojurnal && item.cb_nojurnal.toLowerCase().includes(q))
        );
    });

    return (
        <div className="space-y-4 font-sans">
            {/* PANEL FILTER ATAS */}
            <div className="p-4 bg-white rounded-2xl shadow-xs border border-slate-200 space-y-3 text-xs font-bold text-slate-600">
                <div className="grid grid-cols-12 gap-3">
                    <div className="col-span-12 md:col-span-4">
                        <div className="flex items-center gap-1 mb-1">
                            <input
                                type="checkbox"
                                id="chkTgl"
                                checked={chkTgl}
                                onChange={e => setChkTgl(e.target.checked)}
                                className="w-3.5 h-3.5 text-indigo-600 rounded cursor-pointer"
                            />
                            <label htmlFor="chkTgl" className="text-slate-600 uppercase cursor-pointer">FILTER PERIODE TANGGAL</label>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="date"
                                disabled={!chkTgl}
                                className={`w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium ${!chkTgl ? 'bg-slate-100 text-slate-400' : 'bg-white'}`}
                                value={filterTgla}
                                onChange={e => setFilterTgla(e.target.value)}
                            />
                            <input
                                type="date"
                                disabled={!chkTgl}
                                className={`w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium ${!chkTgl ? 'bg-slate-100 text-slate-400' : 'bg-white'}`}
                                value={filterTgle}
                                onChange={e => setFilterTgle(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="col-span-6 md:col-span-4">
                        <label className="block mb-1 text-slate-500 uppercase">CABANG / AGEN</label>
                        <input
                            type="text"
                            placeholder="NAMA AGEN CABANG..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium uppercase bg-white"
                            value={filterAgen}
                            onChange={e => setFilterAgen(e.target.value)}
                        />
                    </div>

                    <div className="col-span-6 md:col-span-4">
                        <label className="block mb-1 text-slate-500 uppercase">NO. KENDARAAN / MOBIL</label>
                        <input
                            type="text"
                            placeholder="PLAT NOMOR..."
                            className="w-full p-2.5 border border-slate-200 rounded-lg outline-none font-medium uppercase bg-white"
                            value={filterNoMobil}
                            onChange={e => setFilterNoMobil(e.target.value.toUpperCase())}
                        />
                    </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <button
                        onClick={fetchIsiBbmData}
                        className="px-5 py-2.5 bg-indigo-900 hover:bg-indigo-800 text-white rounded-lg flex items-center gap-2 font-black transition cursor-pointer text-xs uppercase shadow-md"
                    >
                        <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> REFRESH PENGISIAN BBM
                    </button>
                </div>
            </div>

            <DataTableTemplate
                title="PENGISIAN BBM ARMADA (OPR_T_IsiBBM)"
                columns={columns}
                data={filteredList}
                loading={loading}
                isDarkMode={isDarkMode}
                searchValue={globalSearch}
                onSearchChange={(e) => setGlobalSearch(e.target.value)}
                onAdd={handleAdd}
            />

            {/* MODAL MODERN ENTRY & EDIT + POSTING / UNPOSTING / CETAK JURNAL & KAS KELUAR */}
            {isModalOpen && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 max-h-[94vh]">
                        {/* Header Modern Gradient */}
                        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-indigo-900 px-6 py-4 flex items-center justify-between text-white">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 bg-amber-400/20 border border-amber-400/30 rounded-xl">
                                    <FuelIcon size={20} className="text-amber-300" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-sm font-black tracking-wide uppercase">
                                            {isEditMode ? 'EDIT DATA PENGISIAN BBM' : 'FORM PENGISIAN BBM ARMADA'}
                                        </h2>
                                        <span className="px-2.5 py-0.5 text-[10px] font-mono font-bold rounded-full bg-white/15 text-amber-200">
                                            {isEditMode ? formData.bbm_id : 'AUTO-ID'}
                                        </span>
                                        {isEditMode && (
                                            <span className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full ${isPosted ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40' : 'bg-amber-500/25 text-amber-200 border border-amber-400/40'}`}>
                                                {isPosted ? `POSTED (${formData.cb_nojurnal})` : 'BELUM POSTING'}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-slate-300 mt-0.5">
                                        Pencatatan Odometer, Volume Liter, Biaya BBM &amp; Integrasi Jurnal Kas Keluar
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                            >
                                <XIcon size={18} />
                            </button>
                        </div>

                        {/* Form Body */}
                        <form onSubmit={handleSubmitForm} className="p-6 overflow-y-auto space-y-5 text-xs bg-slate-50/70">
                            {/* CARD 1: IDENTITAS ARMADA & PENGEMUDI */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center gap-2 text-indigo-800 font-black uppercase tracking-wider text-[11px] border-b border-slate-100 pb-2.5">
                                    <Truck size={15} />
                                    <span>1. Identitas Armada, Voucher &amp; Pengemudi</span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Nomor Pengisian :
                                        </label>
                                        <input
                                            type="text"
                                            disabled
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-bold uppercase bg-slate-100 text-slate-600"
                                            placeholder="AUTO-GENERATE"
                                            value={formData.bbm_id}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Cabang Pengisian :
                                        </label>
                                        <input
                                            type="text"
                                            readOnly
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-bold uppercase bg-slate-100 text-slate-600"
                                            value={formData.agen_nama}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Tanggal Pengisian :
                                        </label>
                                        <input
                                            type="date"
                                            readOnly={isEditMode}
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-bold bg-sky-50/50 text-slate-800"
                                            value={formData.bbm_date}
                                            onChange={e => {
                                                const newDate = e.target.value;
                                                setFormData({ ...formData, bbm_date: newDate });
                                                if (!isEditMode && newDate) fetchNextVoucher(newDate);
                                            }}
                                        />
                                    </div>

                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="relative">
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            No. Surat Tugas Driver :
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                autoComplete="off"
                                                className="w-full px-3 py-2.5 pr-8 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 bg-white font-mono font-bold uppercase text-slate-900"
                                                placeholder="Pilih dari daftar atau ketik manual..."
                                                value={formData.no_surat_tugas}
                                                onFocus={() => setShowStDropdown(true)}
                                                onBlur={(e) => {
                                                    setTimeout(() => setShowStDropdown(false), 180);
                                                    const val = e.target.value.trim().toUpperCase();
                                                    if (!val) return;
                                                    const exactMatch = suratTugasList.find(st => st.no_surat_tugas === val);
                                                    if (exactMatch) handleSelectSuratTugas(exactMatch);
                                                }}
                                                onChange={e => {
                                                    const val = e.target.value.toUpperCase();
                                                    const exactMatch = suratTugasList.find(st => st.no_surat_tugas === val.trim());
                                                    if (exactMatch) {
                                                        handleSelectSuratTugas(exactMatch);
                                                    } else {
                                                        setFormData(prev => ({ ...prev, no_surat_tugas: val }));
                                                        setShowStDropdown(true);
                                                    }
                                                }}
                                            />
                                            {formData.no_surat_tugas && (
                                                <button
                                                    type="button"
                                                    onClick={() => setFormData(prev => ({ ...prev, no_surat_tugas: '' }))}
                                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 cursor-pointer"
                                                    title="Kosongkan No. Surat Tugas"
                                                >
                                                    <XIcon size={14} />
                                                </button>
                                            )}
                                        </div>

                                        {showStDropdown && suratTugasList.length > 0 && (() => {
                                            const q = (formData.no_surat_tugas || '').trim().toUpperCase();
                                            const filtered = suratTugasList.filter(st =>
                                                !q ||
                                                st.no_surat_tugas.toUpperCase().includes(q) ||
                                                st.no_mobil.includes(q) ||
                                                st.nama_trayek.toUpperCase().includes(q) ||
                                                st.sopir1_nama.toUpperCase().includes(q)
                                            ).slice(0, 15);

                                            if (filtered.length === 0) return null;

                                            return (
                                                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white border border-indigo-200 rounded-xl shadow-xl max-h-56 overflow-y-auto divide-y divide-slate-100">
                                                    {filtered.map((st, idx) => (
                                                        <button
                                                            key={idx}
                                                            type="button"
                                                            onMouseDown={() => handleSelectSuratTugas(st)}
                                                            className="w-full text-left px-3 py-2 hover:bg-indigo-50 transition flex items-center justify-between gap-2 cursor-pointer"
                                                        >
                                                            <div>
                                                                <div className="font-mono font-black text-indigo-900 text-xs">
                                                                    {st.no_surat_tugas}
                                                                </div>
                                                                <div className="text-[11px] text-slate-600 font-semibold">
                                                                    {st.nama_trayek || '-'} {st.sopir1_nama ? `• ${st.sopir1_nama}` : ''}
                                                                </div>
                                                            </div>
                                                            {st.no_mobil && (
                                                                <span className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-mono font-black text-[11px] text-slate-800 shrink-0">
                                                                    {st.no_mobil}
                                                                </span>
                                                            )}
                                                        </button>
                                                    ))}
                                                </div>
                                            );
                                        })()}
                                    </div>


                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Nomor Kendaraan <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            list="kendaraan-bbm-options"
                                            autoComplete="off"
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 uppercase bg-white font-mono font-black text-slate-900"
                                            placeholder="Ketik / pilih plat..."
                                            value={formData.bbm_kendid}
                                            onChange={e => {
                                                const val = e.target.value.toUpperCase();
                                                setFormData({ ...formData, bbm_kendid: val });
                                                if (kendaraanList.some(k => k.no_pol === val)) {
                                                    fetchSuratTugasInfo(val, formData.bbm_date);
                                                }
                                            }}
                                            onBlur={e => fetchSuratTugasInfo(e.target.value, formData.bbm_date)}
                                        />
                                        <datalist id="kendaraan-bbm-options">
                                            {kendaraanList.map((k, idx) => (
                                                <option key={idx} value={k.no_pol}>
                                                    {k.ket ? `${k.no_pol} — ${k.ket}` : k.no_pol}
                                                </option>
                                            ))}
                                        </datalist>
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Trayek Pengiriman :
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 bg-white font-semibold uppercase text-slate-900"
                                            placeholder="Otomatis dari Trayek / ketik manual..."
                                            value={formData.nama_trayek}
                                            onChange={e => setFormData({ ...formData, nama_trayek: e.target.value.toUpperCase() })}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <Ticket size={13} className="text-amber-600" /> Kode Voucher BBM :
                                        </label>
                                        <input
                                            type="text"
                                            disabled
                                            readOnly
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-mono font-black uppercase bg-amber-50/70 text-amber-900 cursor-not-allowed"
                                            placeholder="AUTO-GENERATE (VB...)"
                                            value={formData.bbm_voucherid}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <MapPin size={13} className="text-rose-500" /> Lokasi Pengisian :
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 bg-white font-semibold uppercase"
                                            placeholder="Contoh: JATI ASIH"
                                            value={formData.bbm_lokasipengisian}
                                            onChange={e => setFormData({ ...formData, bbm_lokasipengisian: e.target.value.toUpperCase() })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <Users size={13} className="text-indigo-600" /> Pengemudi 1 :
                                        </label>
                                        <select
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 bg-white font-semibold"
                                            value={formData.bbm_nipsopir1}
                                            onChange={e => setFormData({ ...formData, bbm_nipsopir1: e.target.value })}
                                        >
                                            <option value="">-- Pilih Pengemudi 1 --</option>
                                            {sopirList.map((s, i) => (
                                                <option key={i} value={s.kry_nip}>{s.kry_nip} | {s.kry_nama}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5 flex items-center gap-1">
                                            <Users size={13} className="text-slate-500" /> Pengemudi 2 :
                                        </label>
                                        <select
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-indigo-600 bg-white font-semibold"
                                            value={formData.bbm_nipsopir2}
                                            onChange={e => setFormData({ ...formData, bbm_nipsopir2: e.target.value })}
                                        >
                                            <option value="">-- Pilih Pengemudi 2 --</option>
                                            {sopirList.map((s, i) => (
                                                <option key={i} value={s.kry_nip}>{s.kry_nip} | {s.kry_nama}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* CARD 2: ODOMETER, VOLUME & BIAYA */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200/90 shadow-xs space-y-4">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                                    <div className="flex items-center gap-2 text-emerald-700 font-black uppercase tracking-wider text-[11px]">
                                        <Gauge size={15} />
                                        <span>2. Kilometer, Isi Liter, Harga/L &amp; Total Harga</span>
                                    </div>
                                    {Number(formData.bbm_isi) > 0 && Number(formData.bbm_harga) > 0 && (
                                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold text-[11px]">
                                            {Number(formData.bbm_isi)} L × Rp {Number(hargaPerLiter).toLocaleString('id-ID')} = Rp {Number(formData.bbm_harga).toLocaleString('id-ID')}
                                        </span>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Kilometer : <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            required
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-bold text-slate-900"
                                            value={formData.bbm_km}
                                            onChange={e => setFormData({ ...formData, bbm_km: e.target.value })}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Isi (Liter) : <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            required
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-bold text-emerald-700 text-right"
                                            value={formData.bbm_isi}
                                            onChange={e => {
                                                const literVal = e.target.value;
                                                const numLiter = parseFloat(literVal) || 0;
                                                const numSatuan = parseFloat(hargaPerLiter) || 0;
                                                setFormData(prev => ({
                                                    ...prev,
                                                    bbm_isi: literVal,
                                                    bbm_harga: numSatuan > 0 ? Math.round(numLiter * numSatuan) : prev.bbm_harga
                                                }));
                                            }}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Harga / Liter (Rp) : <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            required
                                            placeholder="Contoh: 6800"
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-mono font-bold text-indigo-800 text-right"
                                            value={hargaPerLiter}
                                            onChange={e => {
                                                const satuanVal = e.target.value;
                                                setHargaPerLiter(satuanVal);
                                                const numSatuan = parseFloat(satuanVal) || 0;
                                                const numLiter = parseFloat(formData.bbm_isi) || 0;
                                                if (numLiter > 0) {
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        bbm_harga: Math.round(numLiter * numSatuan)
                                                    }));
                                                }
                                            }}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Total Harga (Rp) : <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            required
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-emerald-50/40 font-mono font-black text-slate-900 text-right"
                                            value={formData.bbm_harga}
                                            onChange={e => {
                                                const totalVal = e.target.value;
                                                const numTotal = parseFloat(totalVal) || 0;
                                                const numLiter = parseFloat(formData.bbm_isi) || 0;
                                                setFormData(prev => ({ ...prev, bbm_harga: totalVal }));
                                                if (numLiter > 0) {
                                                    setHargaPerLiter(Math.round(numTotal / numLiter));
                                                }
                                            }}
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 text-[11px] mb-1.5">
                                            Jenis BBM : <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl outline-none focus:border-emerald-600 bg-white font-bold text-slate-800 cursor-pointer"
                                            value={formData.bbm_jenis}
                                            onChange={e => setFormData({ ...formData, bbm_jenis: e.target.value })}
                                            required
                                        >
                                            <option value="P">Premium</option>
                                            <option value="U">Pertalite</option>
                                            <option value="L">Pertamax</option>
                                            <option value="T">Pertamax Turbo</option>
                                            <option value="D">Solar</option>
                                            <option value="X">Dexlite</option>
                                            <option value="S">Pertamina Dex</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* FOOTER TOMBOL AKSI (SIMPAN | POSTING / UNPOSTING | CETAK JURNAL | CETAK KAS KELUAR | BATAL) */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="submit"
                                        className="px-5 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-950 font-black rounded-xl shadow-xs transition uppercase tracking-wider text-xs cursor-pointer"
                                    >
                                        SIMPAN
                                    </button>

                                    {isEditMode && !isPosted && (
                                        <button
                                            type="button"
                                            onClick={() => setIsPostingModalOpen(true)}
                                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl shadow-sm transition uppercase tracking-wider text-xs flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Send size={14} /> POSTING
                                        </button>
                                    )}

                                    {isEditMode && isPosted && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={handleUnposting}
                                                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-xl shadow-sm transition uppercase tracking-wider text-xs flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <RotateCcw size={14} /> UNPOSTING
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenPrintVoucher('jurnal', formData)}
                                                className="px-4 py-2.5 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-xl shadow-sm transition uppercase tracking-wider text-xs flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <FileSpreadsheet size={14} /> CETAK JURNAL
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenPrintVoucher('kaskeluar', formData)}
                                                className="px-4 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl shadow-sm transition uppercase tracking-wider text-xs flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <Receipt size={14} /> CETAK KAS KELUAR
                                            </button>
                                        </>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-5 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl transition uppercase tracking-wider text-xs cursor-pointer"
                                >
                                    BATAL
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL KONFIRMASI POSTING (SESUAI #postingModal DI opr_t_isibbm_e.asp) */}
            {isPostingModalOpen && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[999999] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 bg-indigo-950 text-white text-center">
                            <h3 className="text-sm font-black uppercase tracking-wider">Konfirmasi Posting</h3>
                        </div>
                        <div className="p-6 space-y-4 text-xs">
                            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                                <div className="flex justify-between"><span className="text-slate-500">No. Pengisian BBM:</span><b className="font-mono">{formData.bbm_id}</b></div>
                                <div className="flex justify-between"><span className="text-slate-500">Kode Biaya:</span><b className="font-mono">E101050050 (Biaya BBM)</b></div>
                                <div className="flex justify-between"><span className="text-slate-500">Nominal:</span><b className="text-emerald-700">Rp {Number(formData.bbm_harga || 0).toLocaleString('id-ID')}</b></div>
                            </div>

                            <div>
                                <p className="font-bold text-slate-700 mb-2">Pilih Sumber Dana:</p>
                                <label className="flex items-center gap-2.5 p-3 border-2 border-indigo-600 bg-indigo-50/60 rounded-xl font-black text-indigo-950 cursor-pointer">
                                    <input type="radio" name="sumberDana" value="kas operasional dk" checked readOnly className="w-4 h-4 text-indigo-600" />
                                    <span>Kas Ops DK (A101010001 - Kas Operasional DK)</span>
                                </label>
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsPostingModalOpen(false)}
                                    className="px-5 py-2 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl uppercase cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    disabled={postingLoading}
                                    onClick={handleProceedPosting}
                                    className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl uppercase shadow cursor-pointer"
                                >
                                    {postingLoading ? 'Memposting...' : 'Posting'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL CETAK MODERN UKURAN A5 / A4 PORTRAIT */}
            {printItem && ReactDOM.createPortal(
                <div className="fixed inset-0 z-[999999] bg-slate-950/75 backdrop-blur-xs overflow-y-auto p-4 print:p-0 print:bg-white">
                    <style>{`
                        @media print {
                            @page {
                                size: ${paperSize === 'A4' ? 'A4 portrait' : 'A5 portrait'};
                                margin: ${paperSize === 'A4' ? '10mm' : '5mm'};
                            }
                            body * {
                                visibility: hidden !important;
                            }
                            #bbm-print-area, #bbm-print-area * {
                                visibility: visible !important;
                            }
                            #bbm-print-area {
                                position: fixed !important;
                                left: 0 !important;
                                top: 0 !important;
                                width: 100% !important;
                                max-width: 100% !important;
                                margin: 0 !important;
                                padding: 0 !important;
                                box-shadow: none !important;
                                border: none !important;
                                background: #ffffff !important;
                            }
                        }
                    `}</style>

                    {/* Toolbar Preview (Sembunyi saat Print) */}
                    <div className={`w-full ${paperSize === 'A4' ? 'max-w-[210mm]' : 'max-w-[148mm]'} mx-auto bg-white/95 rounded-xl px-4 py-2.5 mb-3 flex items-center justify-between shadow-lg border border-slate-200 print:hidden transition-all`}>
                        <button
                            type="button"
                            onClick={() => { setPrintItem(null); setVoucherPrintData(null); }}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-xs cursor-pointer"
                        >
                            ← Tutup
                        </button>
                        <div className="text-center">
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">
                                Format Kertas {paperSize} Portrait
                            </span>
                            <span className="font-mono font-black text-xs text-indigo-900 uppercase">
                                {printType === 'jurnal' ? 'Voucher Pengeluaran Kas' : printType === 'kaskeluar' ? 'Tanda Bukti Kas Keluar' : 'Bukti Pengisian BBM'}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setPaperSize('A5');
                                    setTimeout(() => window.print(), 80);
                                }}
                                className={`px-3.5 py-1.5 font-bold rounded-lg text-xs flex items-center gap-1.5 shadow cursor-pointer transition ${paperSize === 'A5'
                                    ? 'bg-indigo-900 hover:bg-indigo-800 text-white'
                                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200'
                                    }`}
                            >
                                <Printer size={14} /> Cetak A5
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setPaperSize('A4');
                                    setTimeout(() => window.print(), 80);
                                }}
                                className={`px-3.5 py-1.5 font-bold rounded-lg text-xs flex items-center gap-1.5 shadow cursor-pointer transition ${paperSize === 'A4'
                                    ? 'bg-sky-600 hover:bg-sky-700 text-white'
                                    : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200'
                                    }`}
                            >
                                <Printer size={14} /> Cetak A4
                            </button>
                        </div>
                    </div>

                    {/* KONTAINER UTAMA A5 (148mm) / A4 (210mm) PORTRAIT */}
                    <div
                        id="bbm-print-area"
                        className={`w-full ${paperSize === 'A4' ? 'max-w-[210mm]' : 'max-w-[148mm]'} mx-auto transition-all`}
                    >
                        {/* FORMAT 1: VOUCHER PENGELUARAN KAS / JURNAL (A5 PORTRAIT - LARGE FONT) */}
                        {printType === 'jurnal' && voucherPrintData && (() => {
                            const cb = voucherPrintData.cashbank || {};
                            const jDetails = voucherPrintData.jurnal_details || [];
                            const totalDebet = jDetails.reduce((acc, r) => acc + (Number(r.debet) || 0), 0);
                            const totalKredit = jDetails.reduce((acc, r) => acc + (Number(r.kredit) || 0), 0);
                            const totalNominal = Number(cb.cb_total) || totalDebet || Number(printItem.bbm_harga) || 0;

                            return (
                                <div className="bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 overflow-hidden print:rounded-none print:shadow-none print:border-none font-sans text-xs leading-normal">
                                    <div className="h-1.5 bg-gradient-to-r from-indigo-900 via-blue-700 to-amber-500"></div>
                                    <div className="p-4 space-y-3.5">
                                        {/* Kop */}
                                        <div className="flex justify-between items-start border-b-2 border-slate-200 pb-3">
                                            <div className="space-y-0.5">
                                                <div className="font-black text-sm text-indigo-950 uppercase">
                                                    {cb.pt_nama || printItem.pt_nama || ''}
                                                </div>
                                                {(cb.agen_nama || printItem.agen_nama) && (
                                                    <div className="font-bold text-xs text-slate-800 uppercase">{cb.agen_nama || printItem.agen_nama}</div>
                                                )}
                                                {(cb.agen_alamat || printItem.agen_alamat) && (
                                                    <div className="text-[11px] text-slate-600">{cb.agen_alamat || printItem.agen_alamat}</div>
                                                )}
                                                {(cb.agen_kota || printItem.agen_kota) && (
                                                    <div className="text-[11px] text-slate-600">{cb.agen_kota || printItem.agen_kota}</div>
                                                )}
                                                {(cb.agen_phone || printItem.agen_phone) && (
                                                    <div className="text-[11px] text-slate-600">{cb.agen_phone || printItem.agen_phone}</div>
                                                )}
                                            </div>
                                            <div className="text-right">
                                                <img src={logoDakota} alt="Dakota" className="h-8 object-contain ml-auto mb-1.5" />
                                                <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-950 border border-indigo-200 rounded font-mono font-black text-xs">
                                                    {cb.cb_nojurnal || printItem.cb_nojurnal || '-'}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Judul */}
                                        <div className="text-center">
                                            <h2 className="text-[15px] font-black text-slate-900 tracking-wide uppercase">VOUCHER PENGELUARAN KAS</h2>
                                        </div>

                                        {/* Info Transaksi */}
                                        <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 text-xs">
                                            <div className="flex justify-between">
                                                <span className="text-slate-600">No. Transaksi : <b className="font-mono text-slate-950">{cb.cb_nojurnal || printItem.cb_nojurnal || '-'}</b></span>
                                                <span className="text-slate-600">Tanggal : <b className="font-mono text-slate-950">{cb.cb_tanggal || (printItem.bbm_date ? printItem.bbm_date.slice(0, 10) : '-')}</b></span>
                                            </div>
                                            <div>
                                                <span className="text-slate-600">Keterangan : </span>
                                                <b className="text-slate-900">{cb.cb_ket || `${printItem.bbm_id} - ${printItem.bbm_kendid} - ${printItem.bbm_km} - BBM`}</b>
                                            </div>
                                        </div>

                                        {/* Tabel Jurnal */}
                                        <table className="w-full border-collapse border border-slate-400 text-[11px]">
                                            <thead>
                                                <tr className="bg-slate-900 text-white uppercase">
                                                    <th className="py-2 px-2 text-left">Account</th>
                                                    <th className="py-2 px-1 text-center">CC</th>
                                                    <th className="py-2 px-2 text-left">Keterangan</th>
                                                    <th className="py-2 px-2 text-right">Debet</th>
                                                    <th className="py-2 px-2 text-right">Kredit</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {jDetails.map((jd, idx) => (
                                                    <tr key={idx}>
                                                        <td className="py-2 px-2 font-mono font-bold text-indigo-950">{jd.acc_code}</td>
                                                        <td className="py-2 px-1 text-center font-mono">{jd.cc}</td>
                                                        <td className="py-2 px-2"><b>{jd.acc_name}</b> : {jd.keterangan}</td>
                                                        <td className="py-2 px-2 text-right font-mono font-semibold">{Number(jd.debet || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                                        <td className="py-2 px-2 text-right font-mono font-semibold">{Number(jd.kredit || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                            <tfoot>
                                                <tr className="bg-indigo-50 font-black border-t-2 border-slate-500 text-xs">
                                                    <td colSpan={3} className="py-2 px-2">TOTAL</td>
                                                    <td className="py-2 px-2 text-right font-mono">{(totalDebet || totalNominal).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                                    <td className="py-2 px-2 text-right font-mono">{(totalKredit || totalNominal).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                                                </tr>
                                            </tfoot>
                                        </table>

                                        {/* Tanda Tangan */}
                                        <div className="grid grid-cols-3 gap-2.5 text-center pt-2 text-xs">
                                            <div className="p-2.5 rounded border border-dashed border-slate-400">
                                                <p className="text-slate-600 font-bold mb-11">Diterima</p>
                                                <p className="font-bold">( Keuangan )</p>
                                            </div>
                                            <div className="p-2.5 rounded border border-dashed border-slate-400">
                                                <p className="text-slate-600 font-bold mb-11">Disetujui</p>
                                                <p className="font-bold">( Direksi )</p>
                                            </div>
                                            <div className="p-2.5 rounded border border-dashed border-slate-400">
                                                <p className="text-slate-600 font-bold mb-11">Diketahui</p>
                                                <p className="font-bold">( Akunting )</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}

                        {/* FORMAT 2: TANDA BUKTI KAS / BANK KELUAR (A5 PORTRAIT - LARGE FONT) */}
                        {printType === 'kaskeluar' && voucherPrintData && (() => {
                            const cb = voucherPrintData.cashbank || {};
                            const cbDetails = voucherPrintData.cb_details || [];
                            const jDetails = voucherPrintData.jurnal_details || [];
                            const totalBiaya = Number(cb.cb_total) || cbDetails.reduce((s, d) => s + (Number(d.cbd_hargasatuan) || 0), 0) || Number(printItem.bbm_harga) || 0;

                            return (
                                <div className="bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 overflow-hidden print:rounded-none print:shadow-none print:border-none font-sans text-xs leading-normal">
                                    <div className="h-1.5 bg-gradient-to-r from-slate-900 via-indigo-800 to-emerald-600"></div>
                                    <div className="p-4 space-y-3">
                                        {/* Kop */}
                                        <div className="flex justify-between items-start gap-2 border-b-2 border-slate-200 pb-3">
                                            <div className="w-1/2 space-y-0.5">
                                                <img src={logoDakota} alt="Dakota" className="h-8 object-contain mb-1" />
                                                <div className="font-black text-[13px] text-indigo-950 uppercase">
                                                    {cb.pt_nama || printItem.pt_nama || ''}
                                                </div>
                                                {(cb.agen_nama || printItem.agen_nama) && (
                                                    <div className="font-bold text-xs text-slate-800 uppercase">{cb.agen_nama || printItem.agen_nama}</div>
                                                )}
                                                {(cb.agen_alamat || printItem.agen_alamat) && (
                                                    <div className="text-[10.5px] text-slate-600">{cb.agen_alamat || printItem.agen_alamat}</div>
                                                )}
                                                {(cb.agen_kota || printItem.agen_kota) && (
                                                    <div className="text-[10.5px] text-slate-600">{cb.agen_kota || printItem.agen_kota}</div>
                                                )}
                                                {(cb.agen_phone || printItem.agen_phone) && (
                                                    <div className="text-[10.5px] text-slate-600">{cb.agen_phone || printItem.agen_phone}</div>
                                                )}
                                            </div>

                                            <div className="w-1/2 space-y-2">
                                                <div className="bg-slate-900 text-white font-black text-center py-2 px-2 rounded text-xs tracking-wide uppercase">
                                                    TANDA BUKTI KAS / BANK KELUAR
                                                </div>
                                                <div className="bg-slate-50 p-2.5 rounded border border-slate-300 space-y-1 text-[11px]">
                                                    <div className="flex justify-between"><span className="text-slate-600">No Jurnal :</span><b className="font-mono text-indigo-950">{cb.cb_nojurnal || printItem.cb_nojurnal || '-'}</b></div>
                                                    <div className="flex justify-between"><span className="text-slate-600">No Kas/Bank :</span><b className="font-mono">{cb.cb_id || printItem.cb_id || '-'}</b></div>
                                                    <div className="flex justify-between"><span className="text-slate-600">Tanggal :</span><b className="font-mono">{cb.cb_tanggal || (printItem.bbm_date ? printItem.bbm_date.slice(0, 10) : '-')}</b></div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Dibayar Kepada */}
                                        <div className="bg-indigo-50/70 border border-indigo-200 px-3 py-2 rounded text-xs">
                                            <span className="font-bold text-indigo-950">Dibayar Kepada : </span>
                                            <span className="font-bold text-slate-900">{cb.cb_ket || `${printItem.bbm_id} - ${printItem.bbm_kendid} - ${printItem.bbm_km} - BBM`}</span>
                                        </div>

                                        {/* Tabel Rincian */}
                                        <table className="w-full border-collapse border border-slate-400 text-[11px]">
                                            <thead>
                                                <tr className="bg-slate-800 text-white uppercase">
                                                    <th className="py-1.5 px-2 text-center w-8">No</th>
                                                    <th className="py-1.5 px-2 text-left">Keterangan Singkat</th>
                                                    <th className="py-1.5 px-2 text-center w-24">Perkiraan</th>
                                                    <th className="py-1.5 px-2 text-right w-28">Jumlah</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {cbDetails.length > 0 ? cbDetails.map((d, idx) => (
                                                    <tr key={idx} className="border-b border-slate-300">
                                                        <td className="py-2 px-2 text-center font-bold">{idx + 1}</td>
                                                        <td className="py-2 px-2 font-medium">{d.cbd_ket}</td>
                                                        <td className="py-2 px-2 text-center font-mono font-bold text-indigo-900">{d.cbd_itemid}</td>
                                                        <td className="py-2 px-2 text-right font-mono font-bold">{Number(d.cbd_hargasatuan || 0).toLocaleString('en-US')}</td>
                                                    </tr>
                                                )) : (
                                                    <tr className="border-b border-slate-300">
                                                        <td className="py-2 px-2 text-center font-bold">1</td>
                                                        <td className="py-2 px-2 font-medium">{cb.cb_ket || `${printItem.bbm_id} - ${printItem.bbm_kendid} - ${printItem.bbm_km} - BBM`}</td>
                                                        <td className="py-2 px-2 text-center font-mono font-bold text-indigo-900">E101050050</td>
                                                        <td className="py-2 px-2 text-right font-mono font-bold">{totalBiaya.toLocaleString('en-US')}</td>
                                                    </tr>
                                                )}
                                            </tbody>
                                            <tfoot>
                                                <tr className="bg-slate-100 font-black text-xs">
                                                    <td colSpan={3} className="py-2 px-2 text-right uppercase">Total Biaya</td>
                                                    <td className="py-2 px-2 text-right font-mono text-[13px] text-emerald-700">Rp {totalBiaya.toLocaleString('en-US')}</td>
                                                </tr>
                                            </tfoot>
                                        </table>

                                        {/* Terbilang */}
                                        <div className="px-3 py-2 bg-amber-50 border border-amber-300 rounded text-[11px]">
                                            <span className="font-bold">Terbilang : </span>
                                            <span className="italic font-bold text-amber-950">{angkaTerbilang(totalBiaya)}</span>
                                        </div>

                                        {/* Detail Jurnal (Font Diperbesar) */}
                                        <div>
                                            <div className="text-xs font-black text-slate-700 uppercase mb-1.5">Detail Jurnal :</div>
                                            <div className="bg-slate-50 p-3 rounded-lg border border-slate-300">
                                                <table className="w-full text-xs font-mono">
                                                    <tbody className="divide-y divide-slate-200/70">
                                                        {jDetails.map((jd, idx) => (
                                                            <tr key={idx}>
                                                                <td className="py-1 pr-2 font-bold text-indigo-950">{jd.acc_code}</td>
                                                                <td className="py-1 px-2 text-center font-bold">{jd.cc}</td>
                                                                <td className="py-1 px-2 font-sans font-bold text-slate-800">{jd.acc_name}</td>
                                                                <td className="py-1 px-2 text-right font-semibold">{Number(jd.debet || 0).toLocaleString('en-US')}</td>
                                                                <td className="py-1 pl-2 text-right font-semibold">{Number(jd.kredit || 0).toLocaleString('en-US')}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* Tanda Tangan */}
                                        <div className="grid grid-cols-12 gap-2.5 pt-1.5 items-stretch text-[11px]">
                                            <div className="col-span-6">
                                                <table className="w-full border-collapse border border-slate-400 text-center">
                                                    <thead>
                                                        <tr className="bg-slate-200 font-bold">
                                                            <th className="border border-slate-400 py-1.5">DIREKSI</th>
                                                            <th className="border border-slate-400 py-1.5">Fiat Byr</th>
                                                            <th className="border border-slate-400 py-1.5">Pembk</th>
                                                            <th className="border border-slate-400 py-1.5">Kabag</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        <tr>
                                                            <td className="border border-slate-400 h-14"></td>
                                                            <td className="border border-slate-400 h-14"></td>
                                                            <td className="border border-slate-400 h-14"></td>
                                                            <td className="border border-slate-400 h-14"></td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                            <div className="col-span-3 p-2 rounded border border-dashed border-slate-400 text-center flex flex-col justify-between">
                                                <div>
                                                    <p className="font-bold">Kasir / Keu.</p>
                                                    <p className="text-[10px] text-slate-500">Pembuat Bukti</p>
                                                </div>
                                                <p className="font-mono font-bold mt-7 uppercase">
                                                    {cb.kasir_nama && String(cb.kasir_nama).trim() !== ''
                                                        ? `[ ${cb.kasir_nama} ]`
                                                        : '[ ____________ ]'}
                                                </p>
                                            </div>
                                            <div className="col-span-3 p-2 rounded border border-dashed border-slate-400 text-center flex flex-col justify-between">
                                                <div>
                                                    <p className="text-[10px] font-mono text-slate-600">[{cb.cb_tanggal || '-'}]</p>
                                                    <p className="font-bold">Penerima</p>
                                                </div>
                                                <p className="font-mono mt-7">[ _________ ]</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}

                        {/* FORMAT 3: BUKTI PENGISIAN BBM ARMADA (A5 PORTRAIT - LARGE FONT) */}
                        {printType === 'bukti' && (
                            <div className="bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 overflow-hidden print:rounded-none print:shadow-none print:border-none font-sans text-xs leading-normal">
                                <div className="h-1.5 bg-gradient-to-r from-amber-500 via-indigo-800 to-slate-900"></div>
                                <div className="p-4 space-y-3.5">
                                    {/* Kop */}
                                    <div className="flex justify-between items-start border-b-2 border-slate-200 pb-3">
                                        <div className="space-y-0.5">
                                            <h2 className="font-black text-sm text-indigo-950 uppercase">
                                                {printItem.pt_nama || ''}
                                            </h2>
                                            {printItem.agen_nama && <p className="font-bold text-xs text-slate-800 uppercase">{printItem.agen_nama}</p>}
                                            {printItem.agen_alamat && <p className="text-[11px] text-slate-600">{printItem.agen_alamat}</p>}
                                            {printItem.agen_kota && <p className="text-[11px] text-slate-600">{printItem.agen_kota}</p>}
                                            {printItem.agen_phone && <p className="text-[11px] text-slate-600">{printItem.agen_phone}</p>}
                                        </div>
                                        <img src={logoDakota} alt="Dakota Cargo" className="h-9 w-auto object-contain" />
                                    </div>

                                    {/* Judul */}
                                    <div className="text-center">
                                        <h3 className="font-black text-[15px] uppercase tracking-wide text-slate-900">BUKTI PENGISIAN BBM ARMADA</h3>
                                        <span className="inline-block mt-1 px-3 py-0.5 bg-slate-100 border border-slate-300 rounded-full font-mono font-bold text-xs text-indigo-950">
                                            NO. TRANSAKSI : {printItem.bbm_id || '-'}
                                        </span>
                                    </div>

                                    {/* Info Kendaraan, Surat Tugas, Trayek & Pengemudi */}
                                    <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-300 p-3 rounded-lg text-[11px]">
                                        <div className="space-y-1.5">
                                            <div className="flex"><span className="w-24 text-slate-600 shrink-0">Cabang</span><span className="font-bold">: {printItem.agen_nama || '-'}</span></div>
                                            <div className="flex"><span className="w-24 text-slate-600 shrink-0">Tgl. Isi</span><span className="font-mono font-bold">: {printItem.bbm_date || '-'}</span></div>
                                            <div className="flex"><span className="w-24 text-slate-600 shrink-0">Voucher</span><span className="font-mono font-bold">: {printItem.bbm_voucherid && printItem.bbm_voucherid !== '-' ? printItem.bbm_voucherid : '-'}</span></div>
                                            <div className="flex"><span className="w-24 text-slate-600 shrink-0">Trayek</span><span className="font-bold uppercase">: {printItem.nama_trayek || '-'}</span></div>
                                        </div>
                                        <div className="space-y-1.5">
                                            <div className="flex"><span className="w-24 text-slate-600 shrink-0">No. Mobil</span><span className="font-mono font-black">: {printItem.bbm_kendid || '-'}</span></div>
                                            <div className="flex"><span className="w-24 text-slate-600 shrink-0">No. Surat Tugas</span><span className="font-mono font-bold">: {printItem.no_surat_tugas || '-'}</span></div>
                                            <div className="flex"><span className="w-24 text-slate-600 shrink-0">KM / SPBU</span><span className="font-mono font-bold">: {Number(printItem.bbm_km || 0).toLocaleString('en-US')} KM ({printItem.bbm_lokasipengisian || '-'})</span></div>
                                            <div className="flex"><span className="w-24 text-slate-600 shrink-0">Pengemudi</span><span className="font-bold uppercase">: {[printItem.sopir1_nama, printItem.sopir2_nama].filter(Boolean).join(' - ') || '-'}</span></div>
                                        </div>
                                    </div>

                                    {/* Tabel BBM */}
                                    <table className="w-full border-collapse border border-slate-400 text-xs">
                                        <thead>
                                            <tr className="bg-slate-900 text-white font-bold uppercase">
                                                <th className="p-2 text-left">Jenis BBM</th>
                                                <th className="p-2 text-right">Liter</th>
                                                <th className="p-2 text-right">Harga/L</th>
                                                <th className="p-2 text-right">Total (Rp)</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(() => {
                                                const jenisMap = { P: 'PREMIUM', U: 'PERTALITE', L: 'PERTAMAX', T: 'PERTAMAX TURBO', D: 'SOLAR', X: 'DEXLITE', S: 'PERTAMINA DEX' };
                                                const liter = Number(printItem.bbm_isi) || 0;
                                                const harga = Number(printItem.bbm_harga) || 0;
                                                const satuan = liter > 0 ? Math.round(harga / liter) : 0;
                                                return (
                                                    <tr>
                                                        <td className="p-2.5 font-bold uppercase">{jenisMap[printItem.bbm_jenis] || printItem.bbm_jenis || 'SOLAR'}</td>
                                                        <td className="p-2.5 text-right font-mono font-bold">{liter.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} L</td>
                                                        <td className="p-2.5 text-right font-mono">Rp {satuan.toLocaleString('en-US')}</td>
                                                        <td className="p-2.5 text-right font-mono font-black text-[13px] text-emerald-700">Rp {harga.toLocaleString('en-US')}</td>
                                                    </tr>
                                                );
                                            })()}
                                        </tbody>
                                    </table>

                                    {/* Tanda Tangan 4 Kolom */}
                                    <div className="grid grid-cols-4 gap-2 text-center pt-2 text-[10.5px]">
                                        <div className="p-2 rounded border border-dashed border-slate-400 flex flex-col justify-between">
                                            <p className="text-slate-600 font-bold mb-11">Operasional</p>
                                            <p className="font-bold uppercase">
                                                ( {printItem.operasional_nama && String(printItem.operasional_nama).trim() !== ''
                                                    ? printItem.operasional_nama
                                                    : (localStorage.getItem('realname') || localStorage.getItem('username') || '................')} )
                                            </p>
                                        </div>
                                        <div className="p-2 rounded border border-dashed border-slate-400 flex flex-col justify-between">
                                            <p className="text-slate-600 font-bold mb-11">Pengemudi</p>
                                            <p className="font-bold uppercase">( {printItem.sopir1_nama || '................'} )</p>
                                        </div>
                                        <div className="p-2 rounded border border-dashed border-slate-400 flex flex-col justify-between">
                                            <p className="text-slate-600 font-bold mb-11">Petugas SPBU</p>
                                            <p className="font-bold">( ................ )</p>
                                        </div>
                                        <div className="p-2 rounded border border-dashed border-slate-400 flex flex-col justify-between">
                                            <p className="text-slate-600 font-bold mb-11">Disetujui</p>
                                            <p className="font-bold">( {printItem.disetujui_nama || 'Deni Arjianto'} )</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default PengisianBBM;