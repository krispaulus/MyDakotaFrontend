import React, { useState, useEffect } from 'react';
import {
    Upload, FileText, Download, X, RefreshCw,
    ChevronDown, ChevronUp, Info, HelpCircle, Printer,
    Edit3, QrCode, CheckCircle2
} from 'lucide-react';
import Swal from 'sweetalert2';
import api from '../api/axios';
import { useDarkMode } from '../context/DarkModeContext';
import BttFormModal from '../components/organisms/BttFormModal';

const UploadKimiaFarmaCSV = () => {
    const { isDarkMode } = useDarkMode();

    // State Input Form
    const [selectedCustomer, setSelectedCustomer] = useState({
        id: '0010000073',
        name: 'PT. KIMIA FARMA TBK - NDC'
    });
    const [searchCustQuery, setSearchCustQuery] = useState('PT. KIMIA FARMA');
    const [showCustDropdown, setShowCustDropdown] = useState(false);
    const [custList, setCustList] = useState([]);
    const [searchingCust, setSearchingCust] = useState(false);

    // Auto-detect delimiter (; atau ,)
    const [detectedDelimiter, setDetectedDelimiter] = useState(';');
    const [tipePengiriman, setTipePengiriman] = useState('DALAM_KOTA');
    const [selectedFile, setSelectedFile] = useState(null);

    // State UI & Preview
    const [showGuideline, setShowGuideline] = useState(true);
    const [showSOPModal, setShowSOPModal] = useState(true);
    const [loadingUpload, setLoadingUpload] = useState(false);
    const [previewData, setPreviewData] = useState([]);
    const [fullRowsData, setFullRowsData] = useState([]);

    // State Daftar BTT Hasil Upload & Modal Edit
    const [uploadedResults, setUploadedResults] = useState([]);
    const [isEditBttModalOpen, setIsEditBttModalOpen] = useState(false);
    const [selectedEditBtt, setSelectedEditBtt] = useState(null);

    // Live search customer
    useEffect(() => {
        const query = searchCustQuery.trim();
        if (query.length < 2 || query.includes('[')) return;

        const delay = setTimeout(async () => {
            setSearchingCust(true);
            try {
                const token = localStorage.getItem('token');
                const clean = query.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
                const res = await api.get(`/customer?search=${encodeURIComponent(clean)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setCustList(res.data?.data || []);
            } catch (err) {
                console.warn("Gagal load customer:", err);
            } finally {
                setSearchingCust(false);
            }
        }, 300);

        return () => clearTimeout(delay);
    }, [searchCustQuery]);

    // Helper Delimiter
    const detectCsvDelimiter = (firstLine) => {
        const countSemicolon = (firstLine.match(/;/g) || []).length;
        const countComma = (firstLine.match(/,/g) || []).length;
        return countSemicolon >= countComma ? ';' : ',';
    };

    const cleanNumber = (val) => {
        if (!val) return 0;
        const sanitized = String(val).replace(/\./g, '').replace(',', '.').trim();
        const num = parseFloat(sanitized);
        return isNaN(num) ? 0 : num;
    };

    // Handle File Change
    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (!file.name.toLowerCase().endsWith('.csv')) {
            Swal.fire('File Tidak Valid', 'Hanya diperbolehkan mengunggah file berekstensi .csv', 'warning');
            e.target.value = '';
            setSelectedFile(null);
            setPreviewData([]);
            setFullRowsData([]);
            return;
        }

        setSelectedFile(file);

        const reader = new FileReader();
        reader.onload = (evt) => {
            const text = evt.target.result;
            const lines = text.split(/\r\n|\n/).filter(l => l.trim() !== '');
            if (lines.length > 0) {
                const autoSep = detectCsvDelimiter(lines[0]);
                setDetectedDelimiter(autoSep);

                const headers = lines[0].split(autoSep).map(h => h.trim().replace(/^"|"$/g, ''));
                const previewRows = [];
                const allRows = [];

                for (let i = 1; i < lines.length; i++) {
                    const cols = lines[i].split(autoSep).map(c => c.trim().replace(/^"|"$/g, ''));
                    if (cols.length < 5) continue;

                    const rowObj = {};
                    headers.forEach((h, idx) => {
                        rowObj[h] = cols[idx] || '';
                    });

                    allRows.push(rowObj);
                    if (i <= 5) {
                        previewRows.push(rowObj);
                    }
                }

                setPreviewData(previewRows);
                setFullRowsData(allRows);
            }
        };
        reader.readAsText(file);
    };

    // Download Template
    const handleDownloadTemplate = () => {
        let headers = [
            'GroupDN', 'NoDN', 'Pengirim', 'AlamatPengirim', 'KotaPengirim', 'TelpPengirim',
            'Penerima', 'Kategori', 'UpPenerima', 'AlamatPenerima', 'TelpPenerima', 'Propinsi',
            'KotaPenerima', 'Kecamatan', 'Kelurahan', 'Kodepos', 'IsiKiriman', 'Koli',
            'Berat', 'BeratVol', 'Volume', 'BiayaPenerus', 'PackingYN', 'BahanPacking',
            'BiayaPacking', 'AsuransiYN', 'NilaiAsuransi', 'PickupFrom', 'LayananID',
            'Keterangan', 'Service', 'Harga', 'Tanggal', 'NoMobil', 'JamMasuk', 'JamTiba', 'JamKeluar', 'NoSKB'
        ];
        let sampleRow = [
            '1', '3000069221', 'PT. KIMIA FARMA TBK - NDC 1', 'JL VETERAN NO. 9, GAMBIR', 'JAKARTA PUSAT', '021123456',
            'KFTD SERANG', 'KFTD', '-', 'Jl. Ranca Utama Link. Ranca Tales No. 1', '081317173683', 'BANTEN',
            'SERANG KOTA', 'TAKTAKAN', 'PANGGUNGJATI', '42162', 'OBAT', '92',
            '819', '0', '4.999', '0', 'N', '-',
            '0', 'N', '0', 'PULO GADUNG', '1',
            'SINGLE DROP', 'R', '1411575', '08/12/2026', 'B9337KXU', '09:00', '09:00', '17:00', '3000069221'
        ];

        const csvContent = headers.join(';') + '\r\n' + sampleRow.join(';');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `TEMPLATE_CSV_KIMIA_FARMA_${tipePengiriman}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // 🔴 1. AKSI BATAL: Reset Pilihan Berkas & Pratinjau
    const handleBatal = () => {
        setSelectedFile(null);
        setPreviewData([]);
        setFullRowsData([]);
        const fileInput = document.getElementById('csvFileInput');
        if (fileInput) fileInput.value = '';
    };

    // 🟢 2. AKSI PROSES SIMPAN / PRINT SIMPAN & CETAK BTT RESMI (GAMBAR 2)
    const handleEksekusiSimpan = async (autoPrint = false) => {
        if (loadingUpload) return; // Cegah double-click

        if (!selectedCustomer.id) {
            Swal.fire('Peringatan', 'Silakan pilih Customer Principal terlebih dahulu!', 'warning');
            return;
        }

        if (!selectedFile) {
            Swal.fire('Peringatan', 'Silakan pilih file CSV yang ingin diunggah!', 'warning');
            return;
        }

        const confirm = await Swal.fire({
            title: 'Konfirmasi Upload CSV',
            html: `Upload <b>${fullRowsData.length} baris</b> pesanan dari file <b>${selectedFile.name}</b> untuk <b>${selectedCustomer.name}</b>?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#004b84',
            cancelButtonColor: '#64748b',
            confirmButtonText: 'Ya, Proses Upload',
            cancelButtonText: 'Batal'
        });

        if (!confirm.isConfirmed) return;

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('cust_id', selectedCustomer.id);
        formData.append('cust_name', selectedCustomer.name);
        formData.append('delimiter', detectedDelimiter);
        formData.append('tipe_pengiriman', tipePengiriman);

        setLoadingUpload(true);
        try {
            const token = localStorage.getItem('token');
            const ptId = localStorage.getItem('pt_id') || 'C';

            const res = await api.post(`/marketing/customer-upload-CSV/upload-kimia-farma-csv?pt_id=${ptId}`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    Authorization: `Bearer ${token}`
                }
            });

            // Ambil objek BTT lengkap langsung dari backend (sama persis dengan UploadTransportPlanningCSV)
            const newlyCreatedFromServer = Array.isArray(res.data?.created_btts) ? res.data.created_btts : [];
            const rawList = Array.isArray(res.data?.btt_list) ? res.data.btt_list : [];
            const targetBttNo = res.data?.first_btt_id || (rawList.length > 0 ? rawList[0] : '');

            const mappedResults = newlyCreatedFromServer.length > 0
                ? newlyCreatedFromServer
                : (rawList.length > 0 ? rawList : (targetBttNo ? [targetBttNo] : [])).map((bttNo, idx) =>
                    buildBttObjectFromCsvRow(bttNo, fullRowsData[idx] || fullRowsData[0] || {})
                );

            setUploadedResults(mappedResults);

            if (autoPrint && mappedResults.length > 0) {
                handlePrintUploadedBTT(mappedResults[0]);
            }

            // Pop-up Sukses dengan tombol langsung Print / Edit / Tutup
            Swal.fire({
                title: 'BERHASIL DISIMPAN!',
                html: `
                    <div style="font-size:13px; color:#334155;">
                        <p>${res.data?.message || 'Data pesanan Kimia Farma berhasil diproses ke sistem.'}</p>
                        ${targetBttNo ? `<p style="margin-top:8px;">No. BTT Pertama: <b style="font-family:monospace; color:#004b84; font-size:15px;">${targetBttNo}</b></p>` : ''}
                        <p style="margin-top:6px; font-size:11px; color:#64748b;">Anda dapat langsung mencetak atau mengedit BTT pada tabel hasil upload di bawah.</p>
                    </div>
                `,
                icon: 'success',
                showDenyButton: mappedResults.length > 0,
                showCancelButton: mappedResults.length > 0,
                confirmButtonColor: '#0284c7',
                denyButtonColor: '#d97706',
                cancelButtonColor: '#475569',
                confirmButtonText: mappedResults.length > 0 ? '🖨️ Print BTT' : 'OK',
                denyButtonText: '✏️ Edit BTT',
                cancelButtonText: 'Selesai & Lihat Daftar'
            }).then((result) => {
                if (result.isConfirmed && mappedResults.length > 0) {
                    handlePrintUploadedBTT(mappedResults[0]);
                } else if (result.isDenied && mappedResults.length > 0) {
                    handleEditUploadedBTT(mappedResults[0]);
                }
            });

            handleBatal();

        } catch (err) {
            Swal.fire('Gagal Upload', err.response?.data?.message || 'Terjadi kesalahan saat memproses file CSV.', 'error');
        } finally {
            setLoadingUpload(false);
        }
    };

    // Helper membentuk objek BTT lengkap dari baris CSV + Nomor Resi hasil generate backend
    const buildBttObjectFromCsvRow = (bttNo, row = {}) => {
        const activePtFromStorage = localStorage.getItem('active_pt_nama') || localStorage.getItem('pt_nama') || 'PT DAKOTA LOGISTIK INDONESIA';
        const activeAgenNama = localStorage.getItem('active_agen_nama') || 'DLI PUSAT';

        return {
            id: bttNo,
            bttt_id: bttNo,
            pt_nama: activePtFromStorage,
            tanggal: row['Tanggal'] || new Date().toISOString().substring(0, 10),
            bttt_tanggal: row['Tanggal'] || new Date().toISOString().substring(0, 10),
            no_surat_jalan: row['NoDN'] || row['NoSKB'] || '',
            bttt_nosuratjalan: row['NoDN'] || row['NoSKB'] || '',
            keterangan: row['Keterangan'] || 'SINGLE DROP',
            bttt_ket: row['Keterangan'] || 'SINGLE DROP',
            isi_kiriman: row['IsiKiriman'] || 'OBAT',
            bttt_isikiriman: row['IsiKiriman'] || 'OBAT',
            nama_barang: row['IsiKiriman'] || 'OBAT',
            bttt_namabarang: row['IsiKiriman'] || 'OBAT',
            jumlah_koli: parseInt(cleanNumber(row['Koli'])) || 1,
            bttt_jmlkoli: parseInt(cleanNumber(row['Koli'])) || 1,
            berat: cleanNumber(row['Berat']) || 1,
            bttt_berat: cleanNumber(row['Berat']) || 1,
            berat_volume: cleanNumber(row['BeratVol']) || 0,
            bttt_beratvol: cleanNumber(row['BeratVol']) || 0,
            kubikasi: cleanNumber(row['Volume']) || 0,
            bttt_ukuran: cleanNumber(row['Volume']) || 0,
            harga: cleanNumber(row['Harga']) || 0,
            bttt_harga: cleanNumber(row['Harga']) || 0,
            biaya_penerus: cleanNumber(row['BiayaPenerus']) || 0,
            bttt_biayapenerus: cleanNumber(row['BiayaPenerus']) || 0,
            biaya_packing: cleanNumber(row['BiayaPacking']) || 0,
            bttt_biayapacking: cleanNumber(row['BiayaPacking']) || 0,
            bttt_paketyn: 'Y',
            bttt_jenisharga: '2',
            bttt_pembayaran: '2',
            asal_custid: selectedCustomer.id,
            bttt_asalcustid: selectedCustomer.id,
            customer_nama: selectedCustomer.name,
            asal_name: row['Pengirim'] || selectedCustomer.name,
            bttt_asalname: row['Pengirim'] || selectedCustomer.name,
            asal_telp: row['TelpPengirim'] || '',
            bttt_asaltelp: row['TelpPengirim'] || '',
            asal_alamat: row['AlamatPengirim'] || '',
            bttt_asalalamat: row['AlamatPengirim'] || '',
            asal_kota: row['KotaPengirim'] || 'JAKARTA PUSAT',
            bttt_asalkota: row['KotaPengirim'] || 'JAKARTA PUSAT',
            bttt_inisial_asal: activeAgenNama,
            tujuan_nama: row['Penerima'] || '',
            bttt_tujuannama: row['Penerima'] || '',
            up: row['UpPenerima'] || '',
            bttt_up_penerima: row['UpPenerima'] || '',
            tujuan_telp: row['TelpPenerima'] || '',
            bttt_tujuantelp: row['TelpPenerima'] || '',
            tujuan_alamat: row['AlamatPenerima'] || '',
            bttt_tujuanalamat: row['AlamatPenerima'] || '',
            tujuan_kecamatan: row['Kecamatan'] || '',
            bttt_tujuankecamatan: row['Kecamatan'] || '',
            tujuan_kelurahan: row['Kelurahan'] || '',
            bttt_tujuankelurahan: row['Kelurahan'] || '',
            tujuan_kota: row['KotaPenerima'] || '',
            bttt_tujuankota: row['KotaPenerima'] || '',
            tujuan_kodepos: row['Kodepos'] || '',
            bttt_tujuankodepos: row['Kodepos'] || '',
            tujuan_propinsi: row['Propinsi'] || '',
            bttt_tujuanpropinsi: row['Propinsi'] || '',
            bttt_servid: row['LayananID'] || '1',
        };
    };

    // 🖨️ Cetak Resi BTT langsung dari hasil upload
    // 🖨️ Cetak Resi BTT langsung dari hasil upload (Adopsi dari UploadTransportPlanningCSV)
    const handlePrintUploadedBTT = (item) => {
        const targetResiID = item.id || item.bttt_id || '';
        const payloadFormatPrint = {
            pt_nama: localStorage.getItem('active_pt_nama') || 'DAKOTA LOGISTIK INDONESIA (DLI)',
            bttt_tanggal: item.tanggal || item.bttt_tanggal,
            customer_nama: item.customer_nama || selectedCustomer.name || '',
            pengirim_cetak: item.asal_name || item.customer_nama || selectedCustomer.name || '',
            bttt_nosuratjalan: item.no_surat_jalan || '',
            bttt_ket: item.keterangan || '',
            bttt_isikiriman: item.isi_kiriman || '',
            bttt_namabarang: item.nama_barang || '',
            bttt_jmlkoli: parseInt(item.jumlah_koli, 10) || 1,
            bttt_berat: parseFloat(item.berat) || 1,
            bttt_beratvol: parseFloat(item.berat_volume) || 0,
            bttt_ukuran: parseFloat(item.kubikasi) || 0,
            bttt_harga: parseFloat(item.harga) || 0,
            bttt_biayapenerus: parseFloat(item.biaya_penerus) || 0,
            bttt_biayapacking: parseFloat(item.biaya_packing) || 0,
            bttt_paketyn: item.bttt_paketyn || 'Y',
            bttt_layanan_nama: item.jenis_layanan || 'REGULER',
            bttt_pembayaran: '2',
            bttt_jenisharga: '2',
            bttt_jeniskiriman: 'BERAT',
            bttt_asalname: item.asal_name || '',
            bttt_asaltelp: item.asal_telp || '',
            bttt_asalalamat: item.asal_alamat || '',
            bttt_asalkota: item.asal_kota || '',
            bttt_asalagenid: item.asal_agen_id || '001',
            agen_nama: item.agen_nama || localStorage.getItem('active_agen_nama') || 'DLI PUSAT',
            agen_alamat: item.agen_alamat || '',
            agen_kota: item.agen_kota || '',
            agen_telp: item.agen_telp || '',
            bttt_inisial_asal: item.agen_nama || localStorage.getItem('active_agen_nama') || 'DLI PUSAT',
            bttt_servid: item.bttt_servid || '1',
            bttt_via: item.bttt_servid === '3' ? 'UDARA' : item.bttt_servid === '2' ? 'LAUT' : 'DARAT',
            bttt_tujuannama: item.tujuan_nama || '',
            bttt_up_penerima: item.up || '',
            bttt_tujuantelp: item.tujuan_telp || '',
            bttt_tujuanalamat: item.tujuan_alamat || '',
            bttt_tujuankelurahan: item.tujuan_kelurahan || '',
            bttt_tujuankecamatan: item.tujuan_kecamatan || '',
            bttt_tujuankota: item.tujuan_kota || '',
            bttt_tujuankodepos: item.tujuan_kodepos || '',
            bttt_tujuanpropinsi: item.tujuan_propinsi || '',
            ket_do_kembali: item.ket_do_kembali || '',
            lampiran_keterangan: item.ket_do_kembali || '',
            estimasihari: 2
        };

        localStorage.setItem('print_btt_payload', JSON.stringify(payloadFormatPrint));
        localStorage.setItem('print_btt_number', targetResiID);
        window.open(`/marketing/btt/print?id=${encodeURIComponent(targetResiID)}`, '_blank');
    };

    // 🏷️ Cetak Barcode Koli langsung dari hasil upload
    const handleBarcodeUploadedBTT = (bttItem) => {
        localStorage.setItem('print_barcode_btt_id', bttItem.id);
        localStorage.setItem('print_barcode_payload', JSON.stringify(bttItem));
        window.open(`/marketing/btt/barcode?id=${encodeURIComponent(bttItem.id)}`, '_blank');
    };

    // ✏️ Buka Modal Edit BTT langsung dari hasil upload
    const handleEditUploadedBTT = (bttItem) => {
        setSelectedEditBtt(bttItem);
        setIsEditBttModalOpen(true);
    };

    return (
        <div className="space-y-6">
            {/* SOP MODAL POP-UP */}
            {showSOPModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
                    <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95">
                        <div className="bg-[#004b84] p-4 text-white flex justify-between items-center">
                            <h3 className="font-black text-sm uppercase tracking-wider flex items-center gap-2">
                                <HelpCircle size={18} className="text-amber-300" />
                                SOP Upload CSV Khusus Kimia Farma
                            </h3>
                            <button onClick={() => setShowSOPModal(false)} className="text-white/80 hover:text-white cursor-pointer">
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-6 text-xs text-slate-700 space-y-3 leading-relaxed">
                            <ol className="list-decimal pl-4 space-y-2 font-medium">
                                <li>Pilih customer <b>PT. KIMIA FARMA TBK</b>.</li>
                                <li>Tentukan <b>Tipe Pengiriman</b> yang sesuai: <b>DALAM KOTA</b> (38 Kolom) atau <b>LUAR KOTA</b> (37 Kolom).</li>
                                <li>Pilih file CSV. Sistem otomatis mengenali pemisah titik koma (;) maupun koma (,) secara otomatis.</li>
                                <li>Pastikan format tanggal berformat <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">DD/MM/YYYY</code> (contoh: 08/12/2026).</li>
                                <li>Klik tombol <b>Download Template CSV</b> jika Anda ingin melihat susunan kolom standar.</li>
                            </ol>
                            <div className="bg-rose-50 border-l-4 border-rose-500 p-3 rounded text-[11px] text-rose-800 font-bold mt-3">
                                * Catatan: Untuk kolom desimal (Berat/Volume), gunakan titik (.) bukan koma. Nilai kosong pada angka wajib diisi angka 0.
                            </div>
                            <div className="pt-3 text-center">
                                <button
                                    onClick={() => setShowSOPModal(false)}
                                    className="px-6 py-2.5 bg-[#004b84] hover:bg-[#003863] text-white font-bold rounded-xl uppercase transition shadow cursor-pointer"
                                >
                                    SAYA MENGERTI
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* HEADER ATAS IDENTIK TAMPILAN AWAL */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-sky-50 text-sky-700 rounded-xl border border-sky-100">
                        <Upload size={24} />
                    </div>
                    <div>
                        <h1 className="text-lg font-black text-slate-800 tracking-wide uppercase">
                            UPLOAD TRANSPORT PLANNING KHUSUS KIMIA FARMA (CSV)
                        </h1>
                        <p className="text-xs text-slate-500">
                            Import berkas pesanan massal dari principal logistik PT. Kimia Farma Tbk (Auto-Detect Delimiter)
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowSOPModal(true)}
                        className="px-4 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
                    >
                        <HelpCircle size={14} className="text-sky-600" /> SOP Upload
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadTemplate}
                        className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow-sm transition cursor-pointer"
                    >
                        <Download size={14} /> DOWNLOAD TEMPLATE CSV
                    </button>
                </div>
            </div>

            {/* PANEL PANDUAN PENGISIAN */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
                <div
                    onClick={() => setShowGuideline(!showGuideline)}
                    className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center cursor-pointer select-none"
                >
                    <div className="flex items-center gap-2 font-black text-slate-700 tracking-wider uppercase text-[11px]">
                        <Info size={16} className="text-sky-600" />
                        PANDUAN & ATURAN PENGISIAN FILE CSV KIMIA FARMA
                    </div>
                    <button type="button" className="text-slate-400 hover:text-slate-600">
                        {showGuideline ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                </div>

                {showGuideline && (
                    <div className="p-5 space-y-4 text-slate-700">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                <div className="font-bold text-slate-800 mb-1">1. Format & Delimiter Berkas (Smart Auto-Detect)</div>
                                <div className="text-[11px] text-slate-500">
                                    File berekstensi <code className="font-mono text-rose-600 font-bold">.csv</code>. Sistem secara otomatis mendeteksi pemisah <b>Titik Koma (;)</b> maupun <b>Koma (,)</b>.
                                </div>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                <div className="font-bold text-slate-800 mb-1">2. Baris Header & Jumlah Kolom</div>
                                <div className="text-[11px] text-slate-500">
                                    Baris pertama berisi nama header kolom persis
                                    <b> {tipePengiriman === 'DALAM_KOTA' ? '38 Kolom (Termasuk Nilai Harga)' : '37 Kolom (Tarif Master)'}</b>.
                                </div>
                            </div>
                        </div>

                        <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                            <div className="font-bold text-slate-800 mb-2 uppercase text-[10px] tracking-wide">
                                URUTAN KOLOM RESMI FILE CSV ({tipePengiriman === 'DALAM_KOTA' ? '38 KOLOM' : '37 KOLOM'}):
                            </div>
                            <div className="p-2.5 bg-white border border-slate-200 rounded-lg font-mono text-[9.5px] text-slate-600 leading-relaxed overflow-x-auto whitespace-nowrap">
                                GroupDN; NoDN; Pengirim; AlamatPengirim; KotaPengirim; TelpPengirim; Penerima; Kategori; UpPenerima; AlamatPenerima; TelpPenerima; Propinsi; KotaPenerima; Kecamatan; Kelurahan; Kodepos; IsiKiriman; Koli; Berat; BeratVol; Volume; BiayaPenerus; PackingYN; BahanPacking; BiayaPacking; AsuransiYN; NilaiAsuransi; PickupFrom; LayananID; Keterangan; Service; {tipePengiriman === 'DALAM_KOTA' && 'Harga; '}Tanggal; NoMobil; JamMasuk; JamTiba; JamKeluar; NoSKB
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* FORM UPLOAD BERKAS UTAMA */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* 1. Customer */}
                    <div className="relative">
                        <label className="font-bold text-slate-700 block mb-1.5 uppercase text-[11px]">
                            PILIH CUSTOMER (PRINCIPAL/SHIPPER) <span className="text-rose-600 font-bold">*</span>
                        </label>
                        <input
                            type="text"
                            value={searchCustQuery}
                            onFocus={() => setShowCustDropdown(true)}
                            onChange={(e) => {
                                setSearchCustQuery(e.target.value);
                                setShowCustDropdown(true);
                            }}
                            placeholder="Ketik nama customer..."
                            className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-bold text-slate-800 outline-none focus:border-sky-500 uppercase"
                        />
                        {showCustDropdown && (
                            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-300 rounded-xl shadow-2xl max-h-52 overflow-y-auto z-50 divide-y divide-slate-100 text-xs">
                                {searchingCust ? (
                                    <div className="p-3 text-center text-slate-400 font-bold italic">Mencari...</div>
                                ) : custList.length > 0 ? (
                                    custList.map((c, i) => (
                                        <div
                                            key={i}
                                            onClick={() => {
                                                setSelectedCustomer({ id: c.cust_id, name: c.cust_name });
                                                setSearchCustQuery(`${c.cust_name} [${c.cust_id}]`);
                                                setShowCustDropdown(false);
                                            }}
                                            className="p-2.5 hover:bg-sky-50 cursor-pointer font-bold text-slate-800 flex justify-between items-center"
                                        >
                                            <span>{c.cust_name}</span>
                                            <span className="font-mono text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200 text-[10px]">
                                                {c.cust_id}
                                            </span>
                                        </div>
                                    ))
                                ) : (
                                    <div className="p-3 text-center text-slate-400 italic">Customer tidak ditemukan</div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* 2. Tipe Pengiriman */}
                    <div>
                        <label className="font-bold text-slate-700 block mb-1.5 uppercase text-[11px]">
                            TIPE PENGIRIMAN <span className="text-rose-600 font-bold">*</span>
                        </label>
                        <select
                            value={tipePengiriman}
                            onChange={(e) => setTipePengiriman(e.target.value)}
                            className="w-full p-2.5 bg-white border border-slate-300 rounded-xl font-bold text-slate-800 outline-none focus:border-sky-500 cursor-pointer"
                        >
                            <option value="DALAM_KOTA">DALAM KOTA (38 Kolom Termasuk Nilai Harga)</option>
                            <option value="LUAR_KOTA">LUAR KOTA (37 Kolom - Tarif Mengikuti Master)</option>
                        </select>
                    </div>
                </div>

                {/* File Input Box */}
                <div>
                    <label className="font-bold text-slate-700 block mb-1.5 uppercase text-[11px]">
                        PILIH FILE CSV KIMIA FARMA <span className="text-rose-600 font-bold">*</span>
                    </label>
                    <div className="border-2 border-dashed border-slate-300 hover:border-sky-500 rounded-2xl p-6 text-center bg-slate-50/50 transition cursor-pointer relative">
                        <input
                            id="csvFileInput"
                            type="file"
                            accept=".csv"
                            onChange={handleFileChange}
                            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                        <div className="flex flex-col items-center justify-center space-y-2">
                            <FileText size={32} className="text-sky-600" />
                            <div className="font-bold text-slate-700 text-xs">
                                {selectedFile ? selectedFile.name : 'Klik atau seret berkas CSV Kimia Farma ke area ini'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                                {selectedFile
                                    ? `${(selectedFile.size / 1024).toFixed(1)} KB — Pemisah Terdeteksi: "${detectedDelimiter}"`
                                    : 'Format wajib .csv berstandar UTF-8 (Pemisah Titik Koma atau Koma terdeteksi otomatis)'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* PREVIEW TABEL 5 DATA PERTAMA (PERSIS TAMPILAN AWAL GAMBAR KOTAK MERAH) */}
                {previewData.length > 0 && (
                    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-2">
                        <div className="flex justify-between items-center">
                            <span className="font-bold text-slate-700 uppercase text-[10px] tracking-wide">
                                PREVIEW DATA TERBACA OTOMATIS (5 BARIS PERTAMA)
                            </span>
                            <div className="flex items-center gap-2">
                                <span className="font-mono text-sky-700 bg-sky-50 px-2 py-0.5 rounded text-[10px] font-bold border border-sky-200">
                                    Pemisah: '{detectedDelimiter}'
                                </span>
                                <span className="font-mono text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-[10px] font-bold">
                                    {Object.keys(previewData[0] || {}).length} Kolom Terdeteksi
                                </span>
                            </div>
                        </div>
                        <div className="border border-slate-300 rounded-lg overflow-x-auto max-h-48 bg-white text-[10px]">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-[#004b84] text-white uppercase font-bold sticky top-0">
                                    <tr>
                                        {Object.keys(previewData[0] || {}).map((col, idx) => (
                                            <th key={idx} className="p-2 border-r border-slate-600 whitespace-nowrap">{col}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-mono">
                                    {previewData.map((row, rIdx) => (
                                        <tr key={rIdx} className="hover:bg-sky-50">
                                            {Object.values(row).map((val, cIdx) => (
                                                <td key={cIdx} className="p-2 border-r border-slate-200 whitespace-nowrap">{val}</td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* 🌟 3 BUTTON SESUAI GAMBAR 1: BATAL (KIRI), PRINT & PROSES (KANAN) */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                    {/* BUTTON 1: BATAL (KIRI - MERAH) */}
                    <button
                        type="button"
                        disabled={loadingUpload || !selectedFile}
                        onClick={handleBatal}
                        className={`px-6 py-2.5 font-black rounded-xl text-xs uppercase transition cursor-pointer flex items-center gap-2 ${!selectedFile
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                            : 'bg-[#e11d48] hover:bg-[#be123c] text-white shadow-sm active:scale-95'
                            }`}
                    >
                        <X size={15} /> BATAL
                    </button>

                    {/* BUTTON 2 & 3: PRINT (SIMPAN & CETAK) + PROSES SIMPAN BTT (KANAN) */}
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            disabled={loadingUpload || !selectedFile}
                            onClick={() => handleEksekusiSimpan(true)}
                            className={`px-6 py-2.5 font-black rounded-xl text-xs uppercase transition shadow-sm flex items-center gap-2 ${!selectedFile || loadingUpload
                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed select-none'
                                : 'bg-[#0284c7] hover:bg-[#0369a1] text-white cursor-pointer active:scale-95'
                                }`}
                        >
                            <Printer size={15} /> PRINT (SIMPAN & CETAK)
                        </button>

                        <button
                            type="button"
                            disabled={loadingUpload || !selectedFile}
                            onClick={() => handleEksekusiSimpan(false)}
                            className={`px-7 py-2.5 font-black rounded-xl text-xs uppercase transition shadow-md flex items-center gap-2 ${!selectedFile || loadingUpload
                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed select-none'
                                : 'bg-[#004b84] hover:bg-[#003863] text-white cursor-pointer active:scale-95'
                                }`}
                        >
                            {loadingUpload ? (
                                <>
                                    <RefreshCw size={15} className="animate-spin" />
                                    MEMPROSES...
                                </>
                            ) : (
                                <>
                                    <Upload size={15} />
                                    PROSES SIMPAN BTT
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
            {/* PANEL HASIL UPLOAD BTT (LANGSUNG PRINT & EDIT TANPA KE MENU BTT) */}
            {uploadedResults.length > 0 && (
                <div className="bg-white p-6 rounded-2xl border-2 border-emerald-300 shadow-md space-y-4 text-xs animate-in fade-in">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                        <div className="flex items-center gap-2">
                            <CheckCircle2 size={20} className="text-emerald-600" />
                            <div>
                                <h3 className="font-black text-sm text-slate-800 uppercase">
                                    DAFTAR BTT BERHASIL DIBUAT ({uploadedResults.length} RESI)
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Klik tombol <b>Print</b> atau <b>Edit</b> langsung pada baris resi di bawah tanpa perlu membuka menu BTT.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setUploadedResults([])}
                            className="px-3 py-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                        >
                            Tutup Daftar
                        </button>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-[#004b84] text-white uppercase font-bold text-[11px]">
                                <tr>
                                    <th className="p-3">NO. BTT</th>
                                    <th className="p-3">NO. DN / SJ</th>
                                    <th className="p-3">PENERIMA</th>
                                    <th className="p-3">TUJUAN</th>
                                    <th className="p-3 text-right">KOLI / BERAT</th>
                                    <th className="p-3 text-right">HARGA</th>
                                    <th className="p-3 text-center">AKSI CEPAT</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-semibold">
                                {uploadedResults.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-sky-50/60 transition">
                                        <td className="p-3 font-mono font-black text-sky-700">{item.id}</td>
                                        <td className="p-3 font-mono text-slate-700">{item.no_surat_jalan || '-'}</td>
                                        <td className="p-3 font-bold text-slate-800">{item.tujuan_nama || '-'}</td>
                                        <td className="p-3 text-slate-700">{item.tujuan_kota || '-'}</td>
                                        <td className="p-3 text-right font-mono">{item.jumlah_koli} Koli / {item.berat} Kg</td>
                                        <td className="p-3 text-right font-mono font-bold text-emerald-700">
                                            Rp {(item.harga || 0).toLocaleString('id-ID')}
                                        </td>
                                        <td className="p-3">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handlePrintUploadedBTT(item)}
                                                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg text-[11px] flex items-center gap-1 cursor-pointer transition"
                                                    title="Cetak Resi BTT"
                                                >
                                                    <Printer size={13} /> Print
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleEditUploadedBTT(item)}
                                                    className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg text-[11px] flex items-center gap-1 cursor-pointer transition"
                                                    title="Edit Data BTT"
                                                >
                                                    <Edit3 size={13} /> Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleBarcodeUploadedBTT(item)}
                                                    className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[11px] flex items-center gap-1 cursor-pointer transition"
                                                    title="Cetak Barcode Koli"
                                                >
                                                    <QrCode size={13} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* MODAL EDIT BTT LANGSUNG DI HALAMAN UPLOAD */}
            <BttFormModal
                isOpen={isEditBttModalOpen}
                onClose={() => setIsEditBttModalOpen(false)}
                isDarkMode={isDarkMode}
                initialData={selectedEditBtt}
                isEditMode={true}
                onSave={(updatedRow) => {
                    if (updatedRow && selectedEditBtt) {
                        setUploadedResults(prev =>
                            prev.map(item => item.id === selectedEditBtt.id ? { ...item, ...updatedRow } : item)
                        );
                    }
                    Swal.fire('Tersimpan', `Perubahan pada BTT ${selectedEditBtt?.id || ''} berhasil disimpan.`, 'success');
                }}
            />
        </div>
    );
};

export default UploadKimiaFarmaCSV;