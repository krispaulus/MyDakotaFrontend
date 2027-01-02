import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import { useDarkMode } from '../context/DarkModeContext';
import { Filter, Printer, X, Plus, Trash2, Search, Edit } from 'lucide-react';
import Swal from 'sweetalert2';
import logoDakota from '../assets/new_logo 2.png';

const Jurnal = () => {
    const { isDarkMode } = useDarkMode();
    const [searchParams, setSearchParams] = useSearchParams();
    const [data, setData] = useState([]);
    const [cabangList, setCabangList] = useState([]);
    const [loading, setLoading] = useState(false);

    // Helper cabang aktif dari session/localStorage
    const getActivePtId = () => localStorage.getItem('pt_id') || localStorage.getItem('selected_pt') || 'C';
    const getActiveAgenId = () => (localStorage.getItem('active_agen_id') || localStorage.getItem('agen_id') || '').trim();
    const getActiveAgenNama = () => (localStorage.getItem('active_agen_nama') || '').trim();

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

    const isPusatOrHolding = () => {
        const id = getActiveAgenId();
        const nama = getActiveAgenNama().toUpperCase();
        return !id || id === 'ALL' || nama === 'ALL' || nama.includes('HOLDING') || canAccessAllCabang();
    };

    const [activeAgenId, setActiveAgenId] = useState(getActiveAgenId);
    const [activeAgenNama, setActiveAgenNama] = useState(getActiveAgenNama);
    const isCabangLocked = !isPusatOrHolding();
    const getDefaultAgenId = () => activeAgenId || '1';

    // 🌟 STATE TOGGLE FILTER (BUKA / TUTUP)
    const [showFilter, setShowFilter] = useState(true);

    // Filter State
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const today = now.toISOString().split('T')[0];

    const [startDate, setStartDate] = useState(firstDay);
    const [endDate, setEndDate] = useState(today);
    const [selectedCabang, setSelectedCabang] = useState(() => (!isPusatOrHolding() ? getActiveAgenNama() : ''));
    const [selectedType, setSelectedType] = useState('');
    const [searchNoJurnal, setSearchNoJurnal] = useState('');
    const [isFilterActive, setIsFilterActive] = useState(false);
    const [editingIndex, setEditingIndex] = useState(null);

    // Modal Form State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [formData, setFormData] = useState({
        tjurh_no: '',
        tjurh_tanggal: today,
        tjurh_type: 'M',
        tjurh_keterangan: '',
        tjurh_cbid: '1'
    });

    // Detail List & Input Baris
    const [details, setDetails] = useState([]);
    const [entryRow, setEntryRow] = useState({
        tjurd_acccode: '',
        ca_name: '',
        tjurd_agenid: '1',
        agen_nama: '',
        tjurd_keterangan: '',
        tjurd_debet: 0,
        tjurd_kredit: 0
    });

    // Autocomplete COA
    const [coaList, setCoaList] = useState([]);
    const [showCoaDropdown, setShowCoaDropdown] = useState(false);
    const [coaKeyword, setCoaKeyword] = useState('');

    const [isPrintOpen, setIsPrintOpen] = useState(false);
    const [printData, setPrintData] = useState(null);

    const fetchCabangList = async () => {
        try {
            const token = localStorage.getItem('token');
            let res = await api.get('/gl/agen-ca?stt=', { headers: { Authorization: `Bearer ${token}` } });
            let list = res.data?.data || [];
            if (list.length === 0) {
                res = await api.get('/agens?limit=1000', { headers: { Authorization: `Bearer ${token}` } });
                list = res.data?.data || res.data || [];
            }
            setCabangList(list);
        } catch (err) {
            console.error("Gagal load cabang options:", err);
        }
    };

    const fetchJurnalData = async (forceFilter = isFilterActive) => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = getActivePtId();
            const effectiveAgenId = isCabangLocked ? getActiveAgenId() : 'ALL';
            const effectiveCabang = isCabangLocked ? (getActiveAgenNama() || selectedCabang) : selectedCabang;

            let queryParams = `/gl/jurnal?limit=500&pt_id=${encodeURIComponent(ptId)}`;
            if (effectiveAgenId) queryParams += `&agen_id=${encodeURIComponent(effectiveAgenId)}`;
            if (effectiveCabang) queryParams += `&cabang_nama=${encodeURIComponent(effectiveCabang)}`;

            if (forceFilter) {
                if (startDate && endDate) queryParams += `&start_date=${startDate}&end_date=${endDate}`;
                if (selectedType) queryParams += `&tipe_jurnal=${encodeURIComponent(selectedType)}`;
                if (searchNoJurnal) queryParams += `&no_jurnal=${encodeURIComponent(searchNoJurnal)}`;
            }

            const res = await api.get(queryParams, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setData(res.data?.data || []);
        } catch (err) {
            console.error("Gagal tarik data Jurnal:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCabangList();

        const syncActiveCabang = () => {
            const latestId = getActiveAgenId();
            const latestNama = getActiveAgenNama();
            setActiveAgenId(latestId);
            setActiveAgenNama(latestNama);

            const locked = !(
                !latestId || latestId === 'ALL' ||
                latestNama.toUpperCase() === 'ALL' || latestNama.toUpperCase().includes('HOLDING') ||
                canAccessAllCabang()
            );
            setSelectedCabang(locked ? latestNama : '');
        };

        window.addEventListener('storage', syncActiveCabang);
        window.addEventListener('agen_changed', syncActiveCabang);
        return () => {
            window.removeEventListener('storage', syncActiveCabang);
            window.removeEventListener('agen_changed', syncActiveCabang);
        };
    }, []);

    useEffect(() => {
        fetchJurnalData();
    }, [isFilterActive, activeAgenId]);

    const handleApplyFilter = (e) => {
        e.preventDefault();
        setIsFilterActive(true);
        fetchJurnalData(true);
    };

    const handleResetFilter = () => {
        setStartDate(firstDay);
        setEndDate(today);
        setSelectedCabang(isCabangLocked ? getActiveAgenNama() : '');
        setSelectedType('');
        setSearchNoJurnal('');
        setIsFilterActive(false);
    };

    // Autocomplete COA
    const handleSearchCOA = async (q) => {
        setCoaKeyword(q);
        if (!q.trim()) {
            setCoaList([]);
            setShowCoaDropdown(false);
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const res = await api.get(`/gl/chart-accounts?q=${encodeURIComponent(q)}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const dataCOA = res.data?.data || [];
            setCoaList(dataCOA);
            setShowCoaDropdown(dataCOA.length > 0);
        } catch (err) {
            console.error("Gagal search COA:", err);
            setShowCoaDropdown(false);
        }
    };

    const handleSelectCOA = (coa) => {
        setEntryRow((prev) => ({
            ...prev,
            tjurd_acccode: coa.ca_id,
            ca_name: coa.ca_name,
            tjurd_keterangan: prev.tjurd_keterangan || formData.tjurh_keterangan || coa.ca_name
        }));
        setCoaKeyword(`${coa.ca_id} - ${coa.ca_name}`);
        setShowCoaDropdown(false);
    };

    // ✏️ Mulai Edit Baris Rincian
    const handleEditRow = (index) => {
        const row = details[index];
        if (!row) return;

        setEditingIndex(index);
        setEntryRow({
            tjurd_acccode: row.tjurd_acccode,
            ca_name: row.ca_name,
            tjurd_agenid: row.tjurd_agenid || formData.tjurh_cbid || '1',
            agen_nama: row.agen_nama || 'DLI PUSAT',
            tjurd_keterangan: row.tjurd_keterangan || '',
            tjurd_debet: row.tjurd_debet || 0,
            tjurd_kredit: row.tjurd_kredit || 0
        });
        setCoaKeyword(`${row.tjurd_acccode} - ${row.ca_name}`);
    };

    // ❌ Batalkan Edit Baris
    const handleCancelEditRow = () => {
        setEditingIndex(null);
        setCoaKeyword('');
        setEntryRow({
            tjurd_acccode: '',
            ca_name: '',
            tjurd_agenid: formData.tjurh_cbid || '1',
            agen_nama: '',
            tjurd_keterangan: formData.tjurh_keterangan || '',
            tjurd_debet: 0,
            tjurd_kredit: 0
        });
    };

    // ➕ Tambah / Simpan Perubahan Baris Rincian
    const handleAddRow = (e) => {
        if (e) e.preventDefault();

        if (!entryRow.tjurd_acccode) {
            Swal.fire({
                title: 'Peringatan',
                text: 'Pilih kode perkiraan (COA) terlebih dahulu!',
                icon: 'warning',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
            return;
        }

        const debet = parseFloat(entryRow.tjurd_debet) || 0;
        const kredit = parseFloat(entryRow.tjurd_kredit) || 0;

        if (debet <= 0 && kredit <= 0) {
            Swal.fire({
                title: 'Peringatan',
                text: 'Isi nominal Debet atau Kredit lebih dari 0!',
                icon: 'warning',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
            return;
        }

        const selectedCab = cabangList.find(c => String(c.agen_id || c.AgenID) === String(entryRow.tjurd_agenid));
        const updatedItem = {
            ...entryRow,
            agen_nama: selectedCab ? (selectedCab.agen_nama || selectedCab.AgenNama) : (entryRow.agen_nama || 'DLI PUSAT'),
            tjurd_debet: debet,
            tjurd_kredit: kredit
        };

        if (editingIndex !== null) {
            setDetails(details.map((item, idx) => (idx === editingIndex ? updatedItem : item)));
            setEditingIndex(null);
        } else {
            const existingIndex = details.findIndex(
                d => d.tjurd_acccode === entryRow.tjurd_acccode &&
                    String(d.tjurd_agenid) === String(entryRow.tjurd_agenid)
            );

            if (existingIndex !== -1) {
                const updatedDetails = [...details];
                updatedDetails[existingIndex] = {
                    ...updatedDetails[existingIndex],
                    tjurd_debet: (parseFloat(updatedDetails[existingIndex].tjurd_debet) || 0) + debet,
                    tjurd_kredit: (parseFloat(updatedDetails[existingIndex].tjurd_kredit) || 0) + kredit,
                    tjurd_keterangan: updatedDetails[existingIndex].tjurd_keterangan || entryRow.tjurd_keterangan
                };
                setDetails(updatedDetails);

                Swal.fire({
                    title: 'Akun Digabungkan',
                    text: `Nominal untuk akun ${entryRow.tjurd_acccode} berhasil diakumulasikan ke baris yang sudah ada.`,
                    icon: 'info',
                    timer: 1500,
                    showConfirmButton: false,
                    didOpen: () => {
                        const container = document.querySelector('.swal2-container');
                        if (container) container.style.zIndex = '9999999';
                    }
                });
            } else {
                setDetails((prevDetails) => [...prevDetails, updatedItem]);
            }
        }

        setCoaKeyword('');
        setEntryRow({
            tjurd_acccode: '',
            ca_name: '',
            tjurd_agenid: formData.tjurh_cbid || '1',
            agen_nama: '',
            tjurd_keterangan: formData.tjurh_keterangan || '',
            tjurd_debet: 0,
            tjurd_kredit: 0
        });
    };

    // 🗑️ Hapus Baris Rincian
    const handleDeleteRow = (index) => {
        const row = details[index];
        const accLabel = row ? `${row.tjurd_acccode} (${row.ca_name})` : 'baris ini';

        Swal.fire({
            title: 'Hapus Baris Rincian?',
            text: `Apakah Anda yakin ingin menghapus rincian akun ${accLabel}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            didOpen: () => {
                const container = document.querySelector('.swal2-container');
                if (container) container.style.zIndex = '9999999';
            }
        }).then((result) => {
            if (result.isConfirmed) {
                if (editingIndex === index) {
                    setEditingIndex(null);
                    setCoaKeyword('');
                    setEntryRow({
                        tjurd_acccode: '',
                        ca_name: '',
                        tjurd_agenid: formData.tjurh_cbid || '1',
                        agen_nama: '',
                        tjurd_keterangan: formData.tjurh_keterangan || '',
                        tjurd_debet: 0,
                        tjurd_kredit: 0
                    });
                }

                setDetails(prevDetails => prevDetails.filter((_, idx) => idx !== index));

                Swal.fire({
                    title: 'Terhapus!',
                    text: 'Baris rincian berhasil dihapus.',
                    icon: 'success',
                    timer: 1000,
                    showConfirmButton: false,
                    didOpen: () => {
                        const container = document.querySelector('.swal2-container');
                        if (container) container.style.zIndex = '9999999';
                    }
                });
            }
        });
    };

    // Buka Modal Tambah
    const handleAdd = () => {
        setIsEditMode(false);
        setFormData({
            tjurh_no: '',
            tjurh_tanggal: today,
            tjurh_type: 'M',
            tjurh_keterangan: '',
            tjurh_cbid: '1'
        });
        setDetails([]);
        setCoaKeyword('');
        setEntryRow({
            tjurd_acccode: '',
            ca_name: '',
            tjurd_agenid: '1',
            agen_nama: '',
            tjurd_keterangan: '',
            tjurd_debet: 0,
            tjurd_kredit: 0
        });
        setIsModalOpen(true);
    };

    // Buka Modal Edit
    const handleEdit = async (item) => {
        setIsEditMode(true);
        const ptId = localStorage.getItem('pt_id') || localStorage.getItem('selected_pt') || 'C';

        setFormData({
            tjurh_no: item.tjurh_no,
            tjurh_tanggal: item.tjurh_tanggal || today,
            tjurh_type: item.tjurh_type || 'M',
            tjurh_keterangan: item.tjurh_keterangan !== '-' ? item.tjurh_keterangan : '',
            tjurh_cbid: '1'
        });

        try {
            const token = localStorage.getItem('token');
            const res = await api.get(`/gl/jurnal/detail/${encodeURIComponent(item.tjurh_no)}?pt_id=${encodeURIComponent(ptId)}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const rawDetails = res.data?.details || [];
            setDetails(rawDetails.map(d => ({
                ...d,
                ca_name: d.ca_name || d.sakun_nama || d.tjurd_acccode,
                tjurd_agenid: d.tjurd_agenid || '1',
                agen_nama: d.agen_nama || 'DLI PUSAT'
            })));
        } catch (err) {
            console.error("Gagal load detail jurnal:", err);
            setDetails([]);
        }

        setCoaKeyword('');
        setEntryRow({
            tjurd_acccode: '',
            ca_name: '',
            tjurd_agenid: '1',
            agen_nama: '',
            tjurd_keterangan: item.tjurh_keterangan !== '-' ? item.tjurh_keterangan : '',
            tjurd_debet: 0,
            tjurd_kredit: 0
        });
        setIsModalOpen(true);
    };

    // Otomatis buka form Edit Jurnal jika diarahkan dari halaman Jurnal Tidak Seimbang (?edit=NO_JURNAL)
    useEffect(() => {
        const editNo = (searchParams.get('edit') || '').trim();
        if (!editNo) return;

        const openEditFromUrl = async () => {
            setSearchNoJurnal(editNo);
            setIsFilterActive(true);
            setIsEditMode(true);

            try {
                const token = localStorage.getItem('token');
                const ptId = getActivePtId();
                const res = await api.get(
                    `/gl/jurnal/detail/${encodeURIComponent(editNo)}?pt_id=${encodeURIComponent(ptId)}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );

                const hdr = res.data?.header || {};
                const agenInfo = res.data?.agen_info || {};
                const rawDetails = res.data?.details || [];
                const tglHeader = hdr.tjurh_tanggal
                    ? String(hdr.tjurh_tanggal).split('T')[0]
                    : today;

                setFormData({
                    tjurh_no: hdr.tjurh_no || editNo,
                    tjurh_tanggal: tglHeader,
                    tjurh_type: hdr.tjurh_type || 'M',
                    tjurh_keterangan: hdr.tjurh_keterangan && hdr.tjurh_keterangan !== '-' ? hdr.tjurh_keterangan : '',
                    tjurh_cbid: agenInfo.agen_id || '1'
                });

                setDetails(rawDetails.map(d => ({
                    ...d,
                    ca_name: d.ca_name || d.sakun_nama || d.tjurd_acccode,
                    tjurd_agenid: d.tjurd_agenid || '1',
                    agen_nama: d.agen_nama || 'DLI PUSAT'
                })));

                setCoaKeyword('');
                setEntryRow({
                    tjurd_acccode: '',
                    ca_name: '',
                    tjurd_agenid: agenInfo.agen_id || '1',
                    agen_nama: agenInfo.agen_nama || '',
                    tjurd_keterangan: hdr.tjurh_keterangan && hdr.tjurh_keterangan !== '-' ? hdr.tjurh_keterangan : '',
                    tjurd_debet: 0,
                    tjurd_kredit: 0
                });

                setIsModalOpen(true);

                // Bersihkan ?edit= dari URL agar modal tidak terbuka lagi saat halaman di-refresh
                const nextParams = new URLSearchParams(searchParams);
                nextParams.delete('edit');
                setSearchParams(nextParams, { replace: true });
            } catch (err) {
                console.error('Gagal membuka edit jurnal dari URL:', err);
                Swal.fire('Info', `Data jurnal ${editNo} tidak ditemukan.`, 'warning');
            }
        };

        openEditFromUrl();
    }, [searchParams]);

    const totalDebet = details.reduce((acc, curr) => acc + (parseFloat(curr.tjurd_debet) || 0), 0);
    const totalKredit = details.reduce((acc, curr) => acc + (parseFloat(curr.tjurd_kredit) || 0), 0);
    const selisih = Math.abs(totalDebet - totalKredit);

    // Simpan Jurnal
    const handleSaveForm = async (e) => {
        e.preventDefault();

        if (!formData.tjurh_keterangan || !formData.tjurh_keterangan.trim()) {
            Swal.fire({
                title: 'Peringatan',
                text: 'Keterangan Jurnal wajib diisi!',
                icon: 'warning',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
            return;
        }

        if (details.length === 0) {
            Swal.fire({
                title: 'Peringatan',
                text: 'Tambahkan rincian jurnal terlebih dahulu!',
                icon: 'warning',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
            return;
        }

        if (selisih !== 0) {
            Swal.fire({
                title: 'Jurnal Tidak Seimbang!',
                text: `Total Debet (Rp ${totalDebet.toLocaleString('en-US')}) dan Total Kredit (Rp ${totalKredit.toLocaleString('en-US')}) harus sama (Selisih: Rp ${selisih.toLocaleString('en-US')}).`,
                icon: 'error',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const headers = { Authorization: `Bearer ${token}` };
            const payload = {
                ...formData,
                details
            };

            const endpoint = isEditMode ? '/gl/jurnal/update' : '/gl/jurnal/create';
            await api.post(endpoint, payload, { headers });

            Swal.fire({
                title: 'BERHASIL!',
                text: `Data Jurnal berhasil ${isEditMode ? 'diperbarui' : 'ditambahkan'}.`,
                icon: 'success',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });

            setIsModalOpen(false);
            fetchJurnalData();
        } catch (err) {
            Swal.fire({
                title: 'GAGAL!',
                text: err.response?.data?.message || 'Gagal menyimpan jurnal.',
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
            title: 'Batalkan Jurnal?',
            text: `Apakah Anda yakin ingin membatalkan/void jurnal ${item.tjurh_no}?`,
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
                    const token = localStorage.getItem('token');
                    await api.delete(`/gl/jurnal/${encodeURIComponent(item.tjurh_no)}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    Swal.fire({
                        title: 'TERHAPUS!',
                        text: 'Jurnal berhasil dibatalkan.',
                        icon: 'success',
                        didOpen: () => {
                            const container = document.querySelector('.swal2-container');
                            if (container) container.style.zIndex = '9999999';
                        }
                    });
                    fetchJurnalData();
                } catch (err) {
                    Swal.fire({
                        title: 'GAGAL!',
                        text: err.response?.data?.message || 'Gagal membatalkan jurnal.',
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
        if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
        return dateString;
    };

    const columns = [
        {
            header: 'NO. JURNAL',
            accessor: 'tjurh_no',
            render: (item) => <span className="font-mono font-bold text-sky-600">{item.tjurh_no}</span>
        },
        {
            header: 'CABANG',
            accessor: 'agen_nama',
            render: (item) => <span className="font-bold text-slate-800 uppercase">{item.agen_nama}</span>
        },
        {
            header: 'TANGGAL',
            accessor: 'tjurh_tanggal',
            render: (item) => <span className="font-mono text-slate-800">{formatDate(item.tjurh_tanggal)}</span>
        },
        {
            header: 'TYPE',
            accessor: 'tjurh_type',
            render: (item) => {
                const typeMap = { B: 'Pembelian', J: 'Penjualan', T: 'Terima Kas', K: 'Keluar Kas', M: 'Memorial' };
                return (
                    <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                        {typeMap[item.tjurh_type] || item.tjurh_type}
                    </span>
                );
            }
        },
        {
            header: 'KETERANGAN',
            accessor: 'tjurh_keterangan',
            render: (item) => <span className="text-slate-600">{item.tjurh_keterangan}</span>
        },
        {
            header: 'STATUS',
            accessor: 'tjurh_deleteyn',
            render: (item) => item.tjurh_deleteyn === 'Y' ? (
                <span className="font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded text-[10px]">BATAL</span>
            ) : (
                <span className="font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[10px]">AKTIF</span>
            )
        },
        {
            header: 'POSTING',
            accessor: 'tjurh_postyn',
            render: (item) => item.tjurh_postyn === 'Y' ? (
                <span className="font-bold text-sky-600 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded text-[10px]">POSTING</span>
            ) : (
                <span className="font-bold text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[10px]">UNPOSTED</span>
            )
        },
        {
            header: 'TOTAL (RP)',
            accessor: 'total_amount',
            render: (item) => <span className="font-mono font-bold text-emerald-600">Rp {(item.total_amount || 0).toLocaleString('en-US')}</span>
        },
        {
            header: 'ACTION',
            accessor: 'tjurh_no',
            render: (item) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => handlePrint(item)}
                        className="p-1.5 bg-sky-50 text-sky-600 border border-sky-200 rounded-md hover:bg-sky-100 transition cursor-pointer"
                        title="Cetak Jurnal"
                    >
                        <Printer size={13} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="p-1.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-md hover:bg-blue-100 transition cursor-pointer"
                        title="Edit Jurnal"
                    >
                        <Edit size={13} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-1.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-md hover:bg-rose-100 transition cursor-pointer"
                        title="Batalkan / Hapus Jurnal"
                    >
                        <Trash2 size={13} />
                    </button>
                </div>
            )
        }
    ];

    // MODAL FORM POPUP
    const modalElement = isModalOpen ? (
        <div
            className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            style={{ zIndex: 99999 }}
            tabIndex={-1}
        >
            <div className={`w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden transition-all transform ${isDarkMode ? 'bg-gray-800 text-white' : 'bg-white text-slate-800'}`}>
                {/* Header Modal */}
                <div className="px-8 py-5 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="text-base font-black uppercase tracking-wider text-slate-800">
                        {isEditMode ? `EDIT DATA JURNAL (${formData.tjurh_no})` : 'TAMBAH DATA JURNAL'}
                    </h2>
                    <button
                        type="button"
                        onClick={() => setIsModalOpen(false)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Form Body */}
                <form onSubmit={handleSaveForm} className="p-8 space-y-6 text-xs max-h-[85vh] overflow-y-auto">
                    {/* Header Info Jurnal */}
                    <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl space-y-4">
                        <div className="font-bold uppercase tracking-wider text-slate-600">INFORMASI JURNAL</div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            {isEditMode && (
                                <div>
                                    <label className="font-bold text-slate-700 block mb-1">NO. JURNAL :</label>
                                    <input
                                        type="text"
                                        disabled
                                        value={formData.tjurh_no}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 font-bold text-slate-700 font-mono"
                                    />
                                </div>
                            )}

                            <div>
                                <label className="font-bold text-slate-700 block mb-1">CABANG :</label>
                                <select
                                    value={formData.tjurh_cbid}
                                    onChange={(e) => setFormData({ ...formData, tjurh_cbid: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold text-slate-800 outline-none focus:border-indigo-600"
                                >
                                    <option value="1">DLI PUSAT</option>
                                    {cabangList.map((cabang, idx) => (
                                        <option key={idx} value={cabang.agen_id || cabang.AgenID}>
                                            {cabang.agen_nama || cabang.AgenNama}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="font-bold text-slate-700 block mb-1">TANGGAL :</label>
                                <input
                                    type="date"
                                    required
                                    value={formData.tjurh_tanggal}
                                    onChange={(e) => setFormData({ ...formData, tjurh_tanggal: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium text-slate-800 outline-none focus:border-indigo-600"
                                />
                            </div>

                            <div>
                                <label className="font-bold text-slate-700 block mb-1">TYPE JURNAL :</label>
                                <select
                                    required
                                    value={formData.tjurh_type}
                                    onChange={(e) => setFormData({ ...formData, tjurh_type: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold text-slate-800 outline-none focus:border-indigo-600"
                                >
                                    <option value="M">Memorial (M)</option>
                                    <option value="K">Keluar Kas (K)</option>
                                    <option value="T">Terima Kas (T)</option>
                                    <option value="B">Pembelian (B)</option>
                                    <option value="J">Penjualan (J)</option>
                                </select>
                            </div>

                            <div className="md:col-span-4">
                                <label className="font-bold text-slate-700 block mb-1">
                                    KETERANGAN <span className="text-rose-600 font-bold">*</span> :
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="Masukkan keterangan header jurnal (wajib diisi)..."
                                    value={formData.tjurh_keterangan}
                                    onChange={(e) => setFormData({ ...formData, tjurh_keterangan: e.target.value })}
                                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg bg-white font-medium text-slate-800 outline-none focus:border-indigo-600"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Tombol Otomatis Hitung PPN 1.1% jika Jurnal Penjualan */}
                    <div className="flex items-center justify-between">
                        <div className="font-bold uppercase tracking-wider text-slate-700">RINCIAN JURNAL</div>
                        {formData.tjurh_type === 'J' && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    // 🌟 1. Lepaskan fokus dari tombol agar tidak bentrok dengan aria-hidden SweetAlert
                                    if (e && e.currentTarget) {
                                        e.currentTarget.blur();
                                    }

                                    // Cari baris piutang (A102010100)
                                    const piutangRow = details.find(d => d.tjurd_acccode?.trim() === 'A102010100');
                                    if (!piutangRow || !piutangRow.tjurd_debet) {
                                        Swal.fire({
                                            title: 'Info',
                                            text: 'Pastikan baris Piutang (A102010100) memiliki nilai Debet.',
                                            icon: 'info',
                                            didOpen: () => {
                                                const container = document.querySelector('.swal2-container');
                                                if (container) container.style.zIndex = '9999999';
                                            }
                                        });
                                        return;
                                    }

                                    const totalPiutang = parseFloat(piutangRow.tjurd_debet);
                                    // Rumus PPN 1.1% include
                                    const dpp = Math.round(totalPiutang / 1.011);
                                    const nominalPPN = totalPiutang - dpp;

                                    const updatedDetails = details.map(item => {
                                        const code = item.tjurd_acccode?.trim();
                                        // Update Utang PPN
                                        if (code === 'B102010600') {
                                            return { ...item, tjurd_debet: 0, tjurd_kredit: nominalPPN };
                                        }
                                        // Update Pendapatan Penjualan
                                        if (code === 'D101010200') {
                                            return { ...item, tjurd_debet: 0, tjurd_kredit: dpp };
                                        }
                                        return item;
                                    });

                                    // Jika akun B102010600 belum ada di tabel, tambahkan otomatis
                                    const hasPPN = updatedDetails.some(d => d.tjurd_acccode?.trim() === 'B102010600');
                                    if (!hasPPN) {
                                        updatedDetails.push({
                                            tjurd_acccode: 'B102010600',
                                            ca_name: 'UTANG PPN KELUARAN',
                                            tjurd_agenid: formData.tjurh_cbid || '1',
                                            agen_nama: 'DLI PUSAT',
                                            tjurd_keterangan: 'UTANG PPN ' + (formData.tjurh_keterangan || ''),
                                            tjurd_debet: 0,
                                            tjurd_kredit: nominalPPN
                                        });
                                    }

                                    setDetails(updatedDetails);

                                    // 🌟 2. Tampilkan notifikasi tanpa mengunci aria-hidden ke elemen aktif
                                    Swal.fire({
                                        title: 'Berhasil',
                                        text: `PPN 1.1% berhasil dihitung: Rp ${nominalPPN.toLocaleString('en-US')}`,
                                        icon: 'success',
                                        timer: 1500,
                                        showConfirmButton: false,
                                        didOpen: () => {
                                            const container = document.querySelector('.swal2-container');
                                            if (container) container.style.zIndex = '9999999';
                                        }
                                    });
                                }}
                                className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-300 rounded-lg font-bold text-xs hover:bg-emerald-100 transition cursor-pointer flex items-center gap-1"
                            >
                                ⚡ Hitung Otomatis PPN 1.1%
                            </button>
                        )}
                    </div>

                    {/* Form Tambah / Edit Baris Rincian Jurnal */}
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                            {/* Autocomplete Kode Perkiraan (COA) */}
                            <div className="md:col-span-4 relative">
                                <label className="font-bold text-slate-700 block mb-1">KODE PERKIRAAN (COA) :</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Ketik kode atau nama akun..."
                                        value={coaKeyword}
                                        onChange={(e) => handleSearchCOA(e.target.value)}
                                        onFocus={() => coaList.length > 0 && setShowCoaDropdown(true)}
                                        className="w-full pl-3 pr-8 py-2 border border-slate-300 rounded-lg bg-white font-bold text-slate-800 outline-none focus:border-indigo-600"
                                    />
                                    <Search size={14} className="absolute right-2.5 top-2.5 text-slate-400" />
                                </div>
                                {showCoaDropdown && (
                                    <div className="absolute left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-white border border-slate-300 rounded-xl shadow-xl z-50">
                                        {coaList.map((coa, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => handleSelectCOA(coa)}
                                                className="w-full text-left px-3 py-2 hover:bg-sky-50 border-b border-slate-100 flex items-center justify-between cursor-pointer"
                                            >
                                                <span className="font-mono font-bold text-sky-700">{coa.ca_id}</span>
                                                <span className="text-slate-700 truncate ml-2">{coa.ca_name}</span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Cabang / Agen Baris */}
                            <div className="md:col-span-2">
                                <label className="font-bold text-slate-700 block mb-1">CABANG / AGEN :</label>
                                <select
                                    value={entryRow.tjurd_agenid}
                                    onChange={(e) => setEntryRow({ ...entryRow, tjurd_agenid: e.target.value })}
                                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white font-bold text-slate-800 outline-none"
                                >
                                    <option value="1">DLI PUSAT</option>
                                    {cabangList.map((c, idx) => (
                                        <option key={idx} value={c.agen_id || c.AgenID}>
                                            {c.agen_nama || c.AgenNama}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Keterangan Baris */}
                            <div className="md:col-span-2">
                                <label className="font-bold text-slate-700 block mb-1">KETERANGAN :</label>
                                <input
                                    type="text"
                                    placeholder="Keterangan baris..."
                                    value={entryRow.tjurd_keterangan}
                                    onChange={(e) => setEntryRow({ ...entryRow, tjurd_keterangan: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium text-slate-800 outline-none"
                                />
                            </div>

                            {/* Debet */}
                            <div className="md:col-span-2">
                                <label className="font-bold text-slate-700 block mb-1">DEBET (RP) :</label>
                                <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={entryRow.tjurd_debet}
                                    onChange={(e) => setEntryRow({
                                        ...entryRow,
                                        tjurd_debet: e.target.value,
                                        tjurd_kredit: parseFloat(e.target.value) > 0 ? 0 : entryRow.tjurd_kredit
                                    })}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-bold text-right text-emerald-700 outline-none"
                                />
                            </div>

                            {/* Kredit */}
                            <div className="md:col-span-2">
                                <label className="font-bold text-slate-700 block mb-1">KREDIT (RP) :</label>
                                <input
                                    type="number"
                                    step="any"
                                    min="0"
                                    value={entryRow.tjurd_kredit}
                                    onChange={(e) => setEntryRow({
                                        ...entryRow,
                                        tjurd_kredit: e.target.value,
                                        tjurd_debet: parseFloat(e.target.value) > 0 ? 0 : entryRow.tjurd_debet
                                    })}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-bold text-right text-rose-700 outline-none"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2">
                            {editingIndex !== null && (
                                <button
                                    type="button"
                                    onClick={handleCancelEditRow}
                                    className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg cursor-pointer"
                                >
                                    Batal Edit Baris
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleAddRow}
                                className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                            >
                                <Plus size={14} /> {editingIndex !== null ? 'Update Baris' : 'Tambah Baris'}
                            </button>
                        </div>
                    </div>

                    {/* Tabel Daftar Rincian Jurnal (Identik Web Lawas + Total & Selisih) */}
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full border-collapse text-left">
                            <thead className="bg-[#004b84] text-white uppercase font-bold text-[11px]">
                                <tr>
                                    <th className="p-2.5">Kode Perkiraan</th>
                                    <th className="p-2.5">Nama Akun</th>
                                    <th className="p-2.5">Cabang/Agen</th>
                                    <th className="p-2.5">Keterangan</th>
                                    <th className="p-2.5 text-right">Debet</th>
                                    <th className="p-2.5 text-right">Kredit</th>
                                    <th className="p-2.5 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {details.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="p-6 text-center text-slate-400 italic">
                                            Belum ada rincian akun pada jurnal ini.
                                        </td>
                                    </tr>
                                ) : (
                                    details.map((row, idx) => (
                                        <tr
                                            key={idx}
                                            className={`${row.is_invalid_coa ? 'bg-rose-50 text-rose-700' : 'hover:bg-slate-50'}`}
                                        >
                                            <td className="p-2.5 font-mono font-bold">
                                                {row.tjurd_acccode}
                                                {row.is_invalid_coa && (
                                                    <span className="block text-[10px] italic text-rose-600">
                                                        (Kode Akun Tidak Valid / Nonaktif)
                                                    </span>
                                                )}
                                            </td>
                                            <td className="p-2.5 font-bold">{row.ca_name || row.sakun_nama || '-'}</td>
                                            <td className="p-2.5">{row.agen_nama || 'DLI PUSAT'}</td>
                                            <td className="p-2.5">{row.tjurd_keterangan || '-'}</td>
                                            <td className="p-2.5 text-right font-mono font-bold text-emerald-700">
                                                {(parseFloat(row.tjurd_debet) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="p-2.5 text-right font-mono font-bold text-rose-700">
                                                {(parseFloat(row.tjurd_kredit) || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="p-2.5 text-center">
                                                <div className="flex items-center justify-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEditRow(idx)}
                                                        className="p-1 text-sky-600 hover:bg-sky-50 rounded cursor-pointer"
                                                        title="Edit Baris"
                                                    >
                                                        <Edit size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteRow(idx)}
                                                        className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                                                        title="Hapus Baris"
                                                    >
                                                        <Trash2 size={13} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                            <tfoot className="bg-slate-100 font-black border-t-2 border-slate-300">
                                <tr>
                                    <td colSpan={4} className="p-2.5 text-right uppercase">Total :</td>
                                    <td className="p-2.5 text-right font-mono text-emerald-700">
                                        {totalDebet.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="p-2.5 text-right font-mono text-rose-700">
                                        {totalKredit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td></td>
                                </tr>
                                <tr className={selisih > 0.01 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-50 text-emerald-800'}>
                                    <td colSpan={4} className="p-2.5 text-right uppercase">Selisih :</td>
                                    <td colSpan={2} className="p-2.5 text-center font-mono text-sm">
                                        {selisih.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                        {selisih > 0.01 ? ' (TIDAK SEIMBANG)' : ' (SEIMBANG)'}
                                    </td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    {/* Tombol Simpan / Keluar */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={() => setIsModalOpen(false)}
                            className="px-8 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition shadow-md uppercase cursor-pointer"
                        >
                            KELUAR
                        </button>
                        <button
                            type="submit"
                            className="px-8 py-2.5 bg-indigo-900 hover:bg-indigo-950 text-white font-bold rounded-lg transition shadow-md uppercase cursor-pointer"
                        >
                            {isEditMode ? 'SIMPAN PERUBAHAN JURNAL' : 'SIMPAN JURNAL'}
                        </button>
                    </div>
                </form>


            </div>
        </div>
    ) : null;

    // Print Voucher Handler
    const handlePrint = async (item, paperFormat = 'A4') => {
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || localStorage.getItem('selected_pt') || 'C';

            const res = await api.get(`/gl/jurnal/detail/${encodeURIComponent(item.tjurh_no)}?pt_id=${encodeURIComponent(ptId)}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const jDetails = res.data?.details || [];
            const agenInfo = res.data?.agen_info || {};

            if (jDetails.length === 0) {
                Swal.fire({
                    title: 'Rincian Kosong',
                    text: `Jurnal ${item.tjurh_no} belum memiliki rincian transaksi di database.`,
                    icon: 'warning',
                    didOpen: () => {
                        const container = document.querySelector('.swal2-container');
                        if (container) container.style.zIndex = '9999999';
                    }
                });
                return;
            }

            const creditRows = jDetails.filter(d => Number(d.tjurd_kredit) > 0);
            const mainCredit = creditRows[0] || {};
            const lawanCode = mainCredit.tjurd_acccode || '-';
            const lawanName = mainCredit.sakun_nama || mainCredit.ca_name || '-';

            const allRows = jDetails.map(d => ({
                code: d.tjurd_acccode,
                cc: d.tjurd_agenid || '1',
                nama: d.sakun_nama || d.ca_name || d.tjurd_acccode,
                keterangan: d.tjurd_keterangan || item.tjurh_keterangan,
                debet: Number(d.tjurd_debet) || 0,
                kredit: Number(d.tjurd_kredit) || 0
            }));

            const totalDebetPrint = allRows.reduce((sum, r) => sum + r.debet, 0);
            const totalKreditPrint = allRows.reduce((sum, r) => sum + r.kredit, 0);

            // Fallback alamat cabang dari cabangList jika agen_info dari backend kosong
            const matchedCabang = cabangList.find(c =>
                String(c.agen_nama || c.AgenNama || '').trim().toUpperCase() === String(item.agen_nama || '').trim().toUpperCase()
            ) || {};

            setPrintData({
                paperFormat,
                ptNama: agenInfo.pt_nama || '',
                agenNama: agenInfo.agen_nama || item.agen_nama || '',
                agenAlamat: agenInfo.agen_alamat || matchedCabang.agen_alamat || matchedCabang.AgenAlamat || '',
                agenKota: agenInfo.agen_kota || matchedCabang.agen_kota || matchedCabang.AgenKota || '',
                agenPhone: agenInfo.agen_phone || matchedCabang.agen_phone1 || matchedCabang.agen_telp || '',
                noTrans: item.tjurh_no,
                tanggal: formatDate(item.tjurh_tanggal),
                keterangan: item.tjurh_keterangan,
                tipe: item.tjurh_type,
                total: totalDebetPrint || totalKreditPrint,
                totalDebet: totalDebetPrint,
                totalKredit: totalKreditPrint,
                lawanCode,
                lawanName,
                allRows
            });
            setIsPrintOpen(true);
        } catch (err) {
            console.error("Gagal load print voucher:", err);
            Swal.fire({
                title: 'GAGAL PRINT',
                text: 'Tidak dapat memuat data rincian jurnal untuk dicetak.',
                icon: 'error',
                didOpen: () => {
                    const container = document.querySelector('.swal2-container');
                    if (container) container.style.zIndex = '9999999';
                }
            });
        }
    };

    return (
        <div className="space-y-4">
            {/* 🌟 PANEL FILTER BERSYARAT (TOGGLE BUKA/TUTUP) */}
            {showFilter && (
                <form onSubmit={handleApplyFilter} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4 text-xs transition-all">
                    <div className="flex items-center gap-2 font-black uppercase text-slate-700 tracking-wider">
                        <Filter size={16} className="text-sky-600" />
                        FILTER JURNAL KEUANGAN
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
                                disabled={isCabangLocked}
                                onChange={(e) => setSelectedCabang(e.target.value)}
                                className={`w-full p-2 border border-slate-300 rounded-lg font-bold outline-none ${isCabangLocked ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : 'text-slate-800 focus:border-sky-500'}`}
                            >
                                {!isCabangLocked && <option value="">-- SEMUA CABANG --</option>}
                                {cabangList.map((cabang, idx) => (
                                    <option key={idx} value={cabang.agen_nama || cabang.AgenNama}>
                                        {cabang.agen_nama || cabang.AgenNama}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">TIPE JURNAL</label>
                            <select
                                value={selectedType}
                                onChange={(e) => setSelectedType(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            >
                                <option value="">-- SEMUA TIPE --</option>
                                <option value="B">Pembelian (B)</option>
                                <option value="J">Penjualan (J)</option>
                                <option value="T">Terima Kas (T)</option>
                                <option value="K">Keluar Kas (K)</option>
                                <option value="M">Memorial (M)</option>
                            </select>
                        </div>

                        <div>
                            <label className="font-bold text-slate-500 block mb-1">CARI NO. JURNAL</label>
                            <input
                                type="text"
                                placeholder="Ketik Nomor Jurnal..."
                                value={searchNoJurnal}
                                onChange={(e) => setSearchNoJurnal(e.target.value)}
                                className="w-full p-2 border border-slate-300 rounded-lg font-bold text-slate-800 outline-none focus:border-sky-500"
                            />
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={handleResetFilter}
                            className="px-5 py-2 border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold rounded-xl uppercase transition cursor-pointer"
                        >
                            RESET
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl uppercase transition shadow-md cursor-pointer"
                        >
                            TAMPILKAN JURNAL
                        </button>
                    </div>
                </form>
            )}

            {/* 🌟 DATA TABLE TEMPLATE DENGAN PROP onFilter */}
            <DataTableTemplate
                title="JURNAL KEUANGAN GENERAL LEDGER"
                columns={columns}
                data={data}
                loading={loading}
                isDarkMode={isDarkMode}
                onAdd={handleAdd}
                onFilter={() => setShowFilter(prev => !prev)}
            />

            {modalElement && ReactDOM.createPortal(modalElement, document.body)}

            {/* MODAL PRINT VOUCHER */}
            {isPrintOpen && printData && ReactDOM.createPortal(
                <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs transition-opacity print:p-0 print:bg-white print:static" style={{ zIndex: 999999 }}>
                    <style>{`
                        @media print {
                            @page {
                                margin: 10mm;
                            }
                            html, body {
                                background: #ffffff !important;
                                margin: 0 !important;
                                padding: 0 !important;
                                height: auto !important;
                                overflow: visible !important;
                            }
                            body * {
                                visibility: hidden !important;
                            }
                            #jurnal-print-area, #jurnal-print-area * {
                                visibility: visible !important;
                            }
                            #jurnal-print-area {
                                position: absolute !important;
                                left: 0 !important;
                                top: 0 !important;
                                width: 100% !important;
                                max-width: 100% !important;
                                box-sizing: border-box !important;
                                border: none !important;
                                border-radius: 0 !important;
                                padding: 4mm 6mm !important;
                                margin: 0 !important;
                                box-shadow: none !important;
                            }
                        }
                    `}</style>

                    <div className="w-full max-w-4xl bg-white text-slate-800 rounded-2xl shadow-2xl overflow-hidden p-8 space-y-6 max-h-[92vh] overflow-y-auto print:max-h-none print:overflow-visible print:p-0 print:shadow-none print:rounded-none">
                        <div className="flex items-center justify-between border-b pb-3 border-slate-200 print:hidden">
                            <button
                                type="button"
                                onClick={() => setIsPrintOpen(false)}
                                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition text-xs cursor-pointer"
                            >
                                ← Tutup
                            </button>
                            <span className="text-[11px] font-bold uppercase text-slate-500">
                                Preview Cetak Voucher (Atur Kertas & Skala di Dialog Print)
                            </span>
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg shadow transition text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                                <Printer size={14} /> Print Voucher
                            </button>
                        </div>

                        {/* Layout Voucher */}
                        <div id="jurnal-print-area" className="border border-slate-300 rounded-xl p-8 space-y-6 bg-white text-xs">
                            <div className="flex justify-between items-start gap-4">
                                <div className="space-y-0.5">
                                    {printData.ptNama && (
                                        <div className="font-black text-sm tracking-wider text-slate-900 uppercase">{printData.ptNama}</div>
                                    )}
                                    {printData.agenNama && (
                                        <div className="font-black text-xs text-slate-800 uppercase">{printData.agenNama}</div>
                                    )}
                                    {printData.agenAlamat && (
                                        <div className="text-slate-600">{printData.agenAlamat}</div>
                                    )}
                                    {printData.agenKota && (
                                        <div className="text-slate-600 uppercase">{printData.agenKota}</div>
                                    )}
                                    {printData.agenPhone && (
                                        <div className="text-slate-600">{printData.agenPhone}</div>
                                    )}
                                </div>
                                <div className="flex flex-col items-end shrink-0">
                                    <img
                                        src={logoDakota}
                                        alt="Dakota Cargo"
                                        className="h-10 w-auto object-contain"
                                    />
                                </div>
                            </div>

                            <div className="text-center">
                                <span className="font-black text-sm uppercase underline tracking-wider text-slate-900">
                                    {printData.tipe === 'T'
                                        ? 'VOUCHER PENERIMAAN KAS / BANK'
                                        : printData.tipe === 'K'
                                            ? 'VOUCHER PENGELUARAN KAS'
                                            : printData.tipe === 'J'
                                                ? 'VOUCHER JURNAL PENJUALAN'
                                                : printData.tipe === 'B'
                                                    ? 'VOUCHER JURNAL PEMBELIAN'
                                                    : 'BUKTI MEMORIAL / JURNAL UMUM'}
                                </span>
                            </div>

                            <div className="space-y-1">
                                <div className="flex"><span className="w-28 font-bold">No. Transaksi</span><span>: {printData.noTrans}</span></div>
                                <div className="flex"><span className="w-28 font-bold">Tanggal</span><span>: {printData.tanggal}</span></div>
                                <div className="flex"><span className="w-28 font-bold">Keterangan</span><span>: {printData.keterangan}</span></div>
                            </div>

                            <table className="w-full border-collapse border border-slate-400 text-left">
                                <thead className="bg-slate-100 font-bold border-b border-slate-400">
                                    <tr>
                                        <th className="p-2 border border-slate-400">Account</th>
                                        <th className="p-2 border border-slate-400 text-center">CC</th>
                                        <th className="p-2 border border-slate-400">Keterangan</th>
                                        <th className="p-2 border border-slate-400 text-right">Debet</th>
                                        <th className="p-2 border border-slate-400 text-right">Kredit</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(printData.allRows || []).map((r, i) => (
                                        <tr key={i}>
                                            <td className="p-2 border border-slate-400 font-mono">{r.code}</td>
                                            <td className="p-2 border border-slate-400 text-center">{r.cc}</td>
                                            <td className="p-2 border border-slate-400 font-bold">{r.nama} : {r.keterangan}</td>
                                            <td className="p-2 border border-slate-400 text-right font-mono">
                                                {r.debet.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td className="p-2 border border-slate-400 text-right font-mono">
                                                {r.kredit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="font-black bg-slate-50 border-t border-slate-400">
                                    <tr>
                                        <td colSpan={3} className="p-2 text-right uppercase border border-slate-400">TOTAL</td>
                                        <td className="p-2 text-right border border-slate-400 font-mono">
                                            {(printData.totalDebet || printData.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                        <td className="p-2 text-right border border-slate-400 font-mono">
                                            {(printData.totalKredit || printData.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>

                            {/* Tanda Tangan */}
                            <div className="grid grid-cols-3 text-center pt-8 font-bold">
                                <div>
                                    <div className="mb-14">Diterima</div>
                                    <div className="underline">( Keuangan )</div>
                                </div>
                                <div>
                                    <div className="mb-14">Disetujui</div>
                                    <div className="underline">( Direksi )</div>
                                </div>
                                <div>
                                    <div className="mb-14">Diketahui</div>
                                    <div className="underline">( Akunting )</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default Jurnal;