import React, { useState, useEffect } from 'react';
import {
    Search, Calendar, FileText, User, Layers, RefreshCw,
    Trash2, Edit3, Printer, Mail
} from 'lucide-react';
import api from '../api/axios';
import DataTableTemplate from '../components/organisms/DataTableTemplate';
import TambahPengembalianSuratJalan from './TambahPengembalianSuratJalan';
import PrintKembaliSJModal from '../components/organisms/PrintKembaliSJModal';
import Swal from 'sweetalert2';

const PengembalianSuratJalanCustomer = ({ isDarkMode = false }) => {
    const getTanggalBawaan = () => {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const lastDay = String(new Date(y, d.getMonth() + 1, 0).getDate()).padStart(2, '0');
        return { awal: `${y}-${m}-01`, akhir: `${y}-${m}-${lastDay}` };
    };

    const defaultTanggal = getTanggalBawaan();

    const [dataList, setDataList] = useState([]);
    const [customerOptions, setCustomerOptions] = useState([]);
    const [loading, setLoading] = useState(false);

    // 1. Default Filter selalu terbuka (true), diklik baru tertutup
    const [showFilter, setShowFilter] = useState(true);

    // State Modal Tambah / Edit & Modal Print
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editDocId, setEditDocId] = useState(null);
    const [printDocId, setPrintDocId] = useState(null);

    const [globalSearch, setGlobalSearch] = useState('');

    const [filter, setFilter] = useState({
        tgl_awal: defaultTanggal.awal,
        tgl_akhir: defaultTanggal.akhir,
        customer_name: '',
        document_id: '',
        no_sj: ''
    });

    useEffect(() => {
        const fetchCustomers = async () => {
            try {
                const token = localStorage.getItem('token');
                const res = await api.get('/master/customer/active-list', {
                    headers: { Authorization: `Bearer ${token}` }
                }).catch(() => api.get('/customer', {
                    headers: { Authorization: `Bearer ${token}` }
                }));

                const list = res.data?.data || res.data || [];
                setCustomerOptions(Array.isArray(list) ? list : []);
            } catch (err) {
                console.error("Gagal memuat opsi customer:", err);
            }
        };
        fetchCustomers();
    }, []);

    const fetchDataPengembalian = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const response = await api.get('/marketing/kembali-sj', {
                params: filter,
                headers: { Authorization: `Bearer ${token}` }
            });

            if (response.data && response.data.status === "success") {
                setDataList(response.data.data || []);
            } else {
                setDataList([]);
            }
        } catch (err) {
            console.error("Gagal memuat list pengembalian SJ:", err);
            setDataList([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDataPengembalian();
    }, []);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFilter(prev => ({ ...prev, [name]: value }));
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        fetchDataPengembalian();
    };

    const handleResetFilter = () => {
        setFilter({
            tgl_awal: defaultTanggal.awal,
            tgl_akhir: defaultTanggal.akhir,
            customer_name: '',
            document_id: '',
            no_sj: ''
        });
    };

    // Action 1: Edit
    const handleOpenEdit = (item) => {
        setEditDocId(item.mkt_t_kembalisj_id);
        setIsFormOpen(true);
    };

    // Action 2: Print / Preview
    const handleOpenPrint = (item) => {
        setPrintDocId(item.mkt_t_kembalisj_id);
    };

    // Action 3: Send Email langsung dari grid (Modal Modern + Loading + Notifikasi Jelas)
    const handleSendEmailDirect = async (item) => {
        const idSJ = item.mkt_t_kembalisj_id;
        try {
            const token = localStorage.getItem('token');

            // Tampilkan loading singkat saat menarik config email tujuan
            Swal.fire({
                title: 'Memuat Konfigurasi Email...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            const detailRes = await api.get(`/marketing/kembali-sj/detail/${encodeURIComponent(idSJ)}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const defaultEmail = detailRes.data?.default_email_to || detailRes.data?.header?.cust_email || '';
            const defaultCC = detailRes.data?.default_email_cc || '';
            const custEmailRef = detailRes.data?.header?.cust_email || '-';

            const { value: formValues } = await Swal.fire({
                title: '',
                width: 520,
                padding: '1.5rem',
                html: `
                    <div style="text-align:left;font-family:Inter,sans-serif;">
                        <div style="display:flex;align-items:center;gap:12px;border-bottom:1px solid #e2e8f0;padding-bottom:12px;margin-bottom:14px;">
                            <div style="width:42px;height:42px;border-radius:12px;background:#eef2ff;color:#4f46e5;display:flex;align-items:center;justify-content:center;font-size:20px;">
                                ✉️
                            </div>
                            <div>
                                <div style="font-size:15px;font-weight:800;color:#0f172a;">KIRIM DOKUMEN PENGEMBALIAN SJ</div>
                                <div style="font-size:11px;color:#64748b;">Pengecekan internal / pengiriman laporan manifest SJ</div>
                            </div>
                        </div>

                        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;margin-bottom:14px;font-size:12px;">
                            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                                <span style="color:#64748b;">No. Pengembalian</span>
                                <span style="font-family:monospace;font-weight:800;color:#1d4ed8;">${idSJ}</span>
                            </div>
                            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                                <span style="color:#64748b;">Customer</span>
                                <span style="font-weight:700;color:#0f172a;text-align:right;">${item.cust_name || '-'}</span>
                            </div>
                            <div style="display:flex;justify-content:space-between;">
                                <span style="color:#64748b;">Email Master Customer</span>
                                <span style="font-weight:600;color:#475569;">${custEmailRef}</span>
                            </div>
                        </div>

                        <div style="margin-bottom:10px;">
                            <label style="display:block;font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:4px;">
                                Email Tujuan (TO) <span style="color:#e11d48;">*</span>
                            </label>
                            <input id="swal-to-email" type="text" value="${defaultEmail}" placeholder="contoh: admin@dakotacargo.co.id"
                                style="width:100%;height:40px;padding:0 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:13px;font-weight:600;color:#0f172a;outline:none;" />
                            <div style="font-size:10px;color:#64748b;margin-top:3px;">Pisahkan dengan koma (,) jika mengirim ke lebih dari 1 email</div>
                        </div>

                        <div style="margin-bottom:10px;">
                            <label style="display:block;font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:4px;">
                                Tembusan (CC)
                            </label>
                            <input id="swal-cc-email" type="text" value="${defaultCC}" placeholder="Opsional..."
                                style="width:100%;height:38px;padding:0 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:12px;font-weight:500;color:#0f172a;outline:none;" />
                        </div>

                        <div>
                            <label style="display:block;font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;margin-bottom:4px;">
                                Subjek Email
                            </label>
                            <input id="swal-subject-email" type="text" value="Pengembalian Surat Jalan Customer - ${idSJ} (${item.cust_name || ''})"
                                style="width:100%;height:38px;padding:0 12px;border:1.5px solid #cbd5e1;border-radius:10px;font-size:12px;font-weight:600;color:#0f172a;outline:none;" />
                        </div>
                    </div>
                `,
                showCancelButton: true,
                confirmButtonText: 'Kirim Email Sekarang',
                confirmButtonColor: '#4f46e5',
                cancelButtonText: 'Batal',
                cancelButtonColor: '#64748b',
                focusConfirm: false,
                preConfirm: () => {
                    const toVal = document.getElementById('swal-to-email').value.trim();
                    const ccVal = document.getElementById('swal-cc-email').value.trim();
                    const subjVal = document.getElementById('swal-subject-email').value.trim();
                    if (!toVal) {
                        Swal.showValidationMessage('Alamat Email Tujuan (TO) wajib diisi!');
                        return false;
                    }
                    return { to_email: toVal, cc_email: ccVal, subject: subjVal };
                }
            });

            if (!formValues) return;

            // Tampilkan loading saat server mengirim SMTP
            Swal.fire({
                title: 'Mengirim Email...',
                html: `Sedang mengirim dokumen <b>${idSJ}</b> ke <b>${formValues.to_email}</b>...`,
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            const sendRes = await api.post('/marketing/kembali-sj/send-email', {
                id: idSJ,
                to_email: formValues.to_email,
                cc_email: formValues.cc_email,
                subject: formValues.subject
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            await Swal.fire({
                icon: 'success',
                title: 'Email Berhasil Terkirim!',
                html: `<div style="font-size:13px;color:#334155;">${sendRes.data?.message || `Dokumen <b>${idSJ}</b> berhasil dikirim ke <b>${formValues.to_email}</b>.`}</div>`,
                confirmButtonColor: '#059669',
                confirmButtonText: 'OK'
            });
        } catch (err) {
            const errMsg = err.response?.data?.message || err.message || 'Gagal mengirim email ke server SMTP';
            await Swal.fire({
                icon: 'error',
                title: 'Gagal Mengirim Email',
                html: `<div style="font-size:13px;color:#991b1b;">${errMsg}</div>`,
                confirmButtonColor: '#e11d48',
                confirmButtonText: 'Tutup'
            });
        }
    };

    // Action 4: Batalkan / Hapus
    const handleDelete = (item) => {
        const idSJ = item.mkt_t_kembalisj_id;
        Swal.fire({
            title: 'Batalkan Pengembalian SJ?',
            text: `Data No. Pengembalian ${idSJ} akan dibatalkan dan status SJ dikembalikan ke belum kembali.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#e11d48',
            confirmButtonText: 'Ya, Batalkan!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const token = localStorage.getItem('token');
                    await api.delete(`/marketing/kembali-sj/${encodeURIComponent(idSJ)}`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    Swal.fire('Berhasil', `Pengembalian ${idSJ} berhasil dibatalkan.`, 'success');
                    fetchDataPengembalian();
                } catch (err) {
                    Swal.fire('Gagal', err.response?.data?.message || 'Gagal membatalkan pengembalian SJ', 'error');
                }
            }
        });
    };

    const filteredList = (Array.isArray(dataList) ? dataList : []).filter(item => {
        if (!globalSearch.trim()) return true;
        const q = globalSearch.toLowerCase();
        return (
            (item.mkt_t_kembalisj_id && item.mkt_t_kembalisj_id.toLowerCase().includes(q)) ||
            (item.cust_name && item.cust_name.toLowerCase().includes(q)) ||
            (item.mkt_t_kembalisj_keterangan && item.mkt_t_kembalisj_keterangan.toLowerCase().includes(q))
        );
    });

    const columns = [
        {
            header: 'NO. PENGEMBALIAN',
            accessor: 'mkt_t_kembalisj_id',
            render: (item) => (
                <span
                    onClick={() => handleOpenPrint(item)}
                    title="Klik untuk cetak / preview dokumen"
                    className="font-mono font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded border border-blue-200 cursor-pointer transition"
                >
                    {item.mkt_t_kembalisj_id}
                </span>
            )
        },
        {
            header: 'TANGGAL',
            accessor: 'mkt_t_kembalisj_tanggal',
            render: (item) => (
                <span className="font-medium text-slate-700">
                    {item.mkt_t_kembalisj_tanggal
                        ? new Date(item.mkt_t_kembalisj_tanggal).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })
                        : '-'}
                </span>
            )
        },
        {
            header: 'CUSTOMER/PELANGGAN',
            accessor: 'cust_name',
            render: (item) => (
                <span className="font-bold text-slate-800 uppercase text-xs">
                    {item.cust_name || 'UMUM / CASH'}
                </span>
            )
        },
        {
            header: 'KETERANGAN',
            accessor: 'mkt_t_kembalisj_keterangan',
            render: (item) => (
                <span className="text-slate-600 text-xs">
                    {item.mkt_t_kembalisj_keterangan || '-'}
                </span>
            )
        },
        {
            header: 'DIBUAT OLEH',
            accessor: 'mkt_t_kembalisj_updateid',
            render: (item) => (
                <span className="font-semibold text-slate-700 uppercase text-xs">
                    {item.mkt_t_kembalisj_updateid || '-'}
                </span>
            )
        },
        {
            header: 'DITERIMA OLEH',
            accessor: 'mkt_t_kembalisj_diterima',
            render: (item) => (
                <span className="font-semibold text-teal-700 uppercase text-xs">
                    {item.mkt_t_kembalisj_diterima || '-'}
                </span>
            )
        },
        {
            header: 'TANGGAL DITERIMA',
            accessor: 'mkt_t_kembalisj_tanggalditerima',
            render: (item) => (
                <span className="text-slate-600 text-xs">
                    {item.mkt_t_kembalisj_tanggalditerima
                        ? new Date(item.mkt_t_kembalisj_tanggalditerima).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })
                        : '-'}
                </span>
            )
        },
        {
            header: 'AKTIF',
            accessor: 'mkt_t_kembalisj_aktifyn',
            render: (item) => {
                const isAktif = item.mkt_t_kembalisj_aktifyn === 'Y';
                return (
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${isAktif
                        ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                        : 'bg-rose-100 text-rose-700 border border-rose-300'
                        }`}>
                        {isAktif ? 'Ya' : 'Tidak'}
                    </span>
                );
            }
        },
        {
            header: 'ACTION',
            accessor: 'action',
            render: (item) => (
                <div className="flex items-center justify-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        title="Edit Pengembalian SJ"
                        className="p-1.5 text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                    >
                        <Edit3 size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleOpenPrint(item)}
                        title="Print / Export Dokumen"
                        className="p-1.5 text-sky-600 hover:text-sky-800 hover:bg-sky-50 rounded-lg transition cursor-pointer"
                    >
                        <Printer size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleSendEmailDirect(item)}
                        title="Send Email to Customer"
                        className="p-1.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                    >
                        <Mail size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        title="Batalkan / Hapus Pengembalian SJ"
                        className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                    >
                        <Trash2 size={15} />
                    </button>
                </div>
            )
        }
    ];

    return (
        <div className={`p-6 min-h-screen ${isDarkMode ? 'bg-gray-900 text-white' : 'bg-[#f8fafc] text-slate-800'}`}>
            <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-md">
                    <FileText size={24} />
                </div>
                <div>
                    <h1 className="text-xl font-black tracking-wide uppercase">Pengembalian Surat Jalan Customer</h1>
                    <p className="text-xs text-gray-400">Monitoring histori serah terima berkas surat jalan logistik kargo</p>
                </div>
            </div>

            {/* Panel Filter (Default Terbuka, Klik Tombol Filter untuk Tutup/Buka) */}
            {showFilter && (
                <form onSubmit={handleSearchSubmit} className={`p-6 rounded-2xl border mb-6 shadow-sm transition-all animate-in fade-in duration-200 ${isDarkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-slate-100'}`}>
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end text-xs font-bold">
                        <div>
                            <label className="text-slate-500 uppercase block mb-1.5"><Calendar size={12} className="inline mr-1" /> Dari Tanggal</label>
                            <input type="date" name="tgl_awal" value={filter.tgl_awal} onChange={handleInputChange} className="w-full h-11 px-3 border border-slate-200 rounded-xl font-bold text-indigo-600 outline-none focus:border-indigo-500" />
                        </div>
                        <div>
                            <label className="text-slate-500 uppercase block mb-1.5"><Calendar size={12} className="inline mr-1" /> Sampai Tanggal</label>
                            <input type="date" name="tgl_akhir" value={filter.tgl_akhir} onChange={handleInputChange} className="w-full h-11 px-3 border border-slate-200 rounded-xl font-bold text-indigo-600 outline-none focus:border-indigo-500" />
                        </div>

                        <div>
                            <label className="text-slate-500 uppercase block mb-1.5"><User size={12} className="inline mr-1" /> Nama Customer</label>
                            <select
                                name="customer_name"
                                value={filter.customer_name}
                                onChange={handleInputChange}
                                className="w-full h-11 px-3 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 font-semibold bg-white uppercase text-slate-700"
                            >
                                <option value="">-- SEMUA CUSTOMER --</option>
                                {customerOptions.map((cust, idx) => (
                                    <option key={idx} value={cust.cust_name || cust.Cust_Name}>
                                        {(cust.cust_name || cust.Cust_Name || '').toUpperCase()}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="text-slate-500 uppercase block mb-1.5"><FileText size={12} className="inline mr-1" /> No. Pengembalian</label>
                            <input type="text" name="document_id" value={filter.document_id} onChange={handleInputChange} placeholder="No Pengembalian..." className="w-full h-11 px-3 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 uppercase" />
                        </div>
                        <div>
                            <label className="text-slate-500 uppercase block mb-1.5"><Layers size={12} className="inline mr-1" /> No. Surat Jalan / Resi</label>
                            <input type="text" name="no_sj" value={filter.no_sj} onChange={handleInputChange} placeholder="No SJ..." className="w-full h-11 px-3 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 uppercase" />
                        </div>
                    </div>

                    <div className="flex justify-end gap-3 mt-4 border-t pt-4 border-slate-100">
                        <button type="button" onClick={handleResetFilter} className="px-5 h-11 border border-slate-200 rounded-xl font-bold hover:bg-slate-50 text-slate-600 transition-all text-xs cursor-pointer">Clear Filter</button>
                        <button type="submit" disabled={loading} className="px-6 h-11 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md transition-all text-xs flex items-center gap-2 cursor-pointer">
                            {loading ? <RefreshCw className="animate-spin" size={14} /> : <Search size={14} />}
                            {loading ? 'Memuat...' : 'Cari Data'}
                        </button>
                    </div>
                </form>
            )}

            <div className="p-4 rounded-3xl border shadow-sm bg-white border-slate-100">
                <DataTableTemplate
                    title="PENGEMBALIAN SURAT JALAN CUSTOMER"
                    columns={columns}
                    data={filteredList}
                    loading={loading}
                    searchValue={globalSearch}
                    onSearchChange={(e) => setGlobalSearch(e.target.value)}
                    onAdd={() => {
                        setEditDocId(null);
                        setIsFormOpen(true);
                    }}
                    onFilter={() => setShowFilter(prev => !prev)}
                />
            </div>

            {/* MODAL TAMBAH / EDIT */}
            {isFormOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-[#f8fafc] rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-2xl relative border border-slate-100 p-2 animate-in zoom-in-95 duration-200">
                        <TambahPengembalianSuratJalan
                            isDarkMode={isDarkMode}
                            editId={editDocId}
                            onClose={() => {
                                setIsFormOpen(false);
                                setEditDocId(null);
                                fetchDataPengembalian();
                            }}
                        />
                    </div>
                </div>
            )}

            {/* MODAL PRINT / EXPORT / SEND EMAIL */}
            {printDocId && (
                <PrintKembaliSJModal
                    idSJ={printDocId}
                    onClose={() => setPrintDocId(null)}
                />
            )}
        </div>
    );
};

export default PengembalianSuratJalanCustomer;