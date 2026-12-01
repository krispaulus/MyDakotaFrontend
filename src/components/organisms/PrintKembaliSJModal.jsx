import React, { useState, useEffect } from 'react';
import { Printer, FileSpreadsheet, Mail, X, Loader2 } from 'lucide-react';
import api from '../../api/axios';
import Swal from 'sweetalert2';
import { exportDataToExcel } from '../../utils/exportTableHelper';
import dakotaLogo from '../../assets/logo.png';

const PrintKembaliSJModal = ({ idSJ, onClose }) => {
    const [loading, setLoading] = useState(true);
    const [agen, setAgen] = useState({});
    const [header, setHeader] = useState({});
    const [details, setDetails] = useState([]);
    const [defaultEmailTo, setDefaultEmailTo] = useState('');
    const [defaultEmailCc, setDefaultEmailCc] = useState('');
    const [sendingEmail, setSendingEmail] = useState(false);

    useEffect(() => {
        if (!idSJ) return;
        const fetchDetail = async () => {
            setLoading(true);
            try {
                const token = localStorage.getItem('token');
                const res = await api.get(`/marketing/kembali-sj/detail/${encodeURIComponent(idSJ)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (res.data?.status === 'success') {
                    setAgen(res.data.agen || {});
                    setHeader(res.data.header || {});
                    setDetails(Array.isArray(res.data.details) ? res.data.details : []);
                    setDefaultEmailTo(res.data.default_email_to || res.data.header?.cust_email || '');
                    setDefaultEmailCc(res.data.default_email_cc || '');
                }
            } catch (err) {
                Swal.fire('Gagal', err.response?.data?.message || 'Gagal memuat dokumen print', 'error');
                onClose();
            } finally {
                setLoading(false);
            }
        };
        fetchDetail();
    }, [idSJ]);

    const formatMMDDYYYY = (ymd) => {
        if (!ymd) return '-';
        const [y, m, d] = ymd.split('-');
        return (y && m && d) ? `${m}/${d}/${y}` : ymd;
    };

    const handlePrint = () => {
        const printArea = document.getElementById('print-area-kembalisj');
        if (!printArea) return window.print();

        const win = window.open('', '_blank', 'width=850,height=950');
        win.document.write(`
            <html>
                <head>
                    <title>Pengembalian Surat Jalan - ${header.mkt_t_kembalisj_id}</title>
                    <style>
                        * { box-sizing: border-box; }
                        body { 
                            font-family: Arial, sans-serif; 
                            font-size: 11px; 
                            color: #000; 
                            padding: 12px; 
                            margin: 0;
                        }
                        .print-header {
                            display: flex;
                            align-items: center;
                            gap: 14px;
                            margin-bottom: 10px;
                        }
                        .print-header img {
                            height: 54px;
                            width: auto;
                            object-fit: contain;
                        }
                        .doc-title {
                            text-align: center;
                            padding: 6px 0 12px 0;
                        }
                        .doc-title h2 {
                            font-size: 14px;
                            font-weight: bold;
                            text-decoration: underline;
                            margin: 0;
                        }
                        table { width: 100%; border-collapse: collapse; }
                        th, td { padding: 4px 6px; font-size: 11px; }
                        .info-table { width: auto; margin-bottom: 10px; }
                        .info-table td { padding: 2px 4px; }
                        .grid-table { margin-top: 6px; }
                        .grid-table th { 
                            background-color: #999999 !important; 
                            color: #fff !important; 
                            font-weight: bold; 
                            text-align: center; 
                            border: 1px solid #777;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }
                        .grid-table td { border-bottom: 1px solid #cbd5e1; }
                        .ttd-table { 
                            width: 100%; 
                            margin-top: 28px; 
                            table-layout: fixed;
                            page-break-inside: avoid;
                        }
                        .ttd-table td { 
                            width: 33.33%; 
                            text-align: center; 
                            vertical-align: top;
                            padding: 0 8px;
                        }
                        .ttd-space { height: 52px; }
                        @page {
                            size: A4 portrait;
                            margin: 10mm;
                        }
                    </style>
                </head>
                <body>${printArea.innerHTML}</body>
            </html>
        `);
        win.document.close();
        win.focus();
        setTimeout(() => {
            win.print();
            win.close();
        }, 300);
    };

    const handleExportExcel = () => {
        const cols = [
            { header: 'NO', key: 'no', align: 'center' },
            { header: 'NO. SURAT JALAN', key: 'no_sj' },
            { header: 'NO. BTT', key: 'no_btt' },
            { header: 'TUJUAN KEPADA', key: 'tujuan_nama' },
            { header: 'DITERIMA OLEH (MM/DD/YYYY)', key: 'diterima_info' },
            { header: 'REMARKS', key: 'remarks' }
        ];

        const rows = details.map((d, idx) => ({
            no: idx + 1,
            no_sj: d.no_sj,
            no_btt: d.no_btt,
            tujuan_nama: d.tujuan_nama,
            diterima_info: d.nama_penerima ? `${d.nama_penerima} - ${formatMMDDYYYY(d.tgl_diterima)}` : '',
            remarks: ''
        }));

        exportDataToExcel({
            filename: `PENGEMBALIAN_SJ_${header.mkt_t_kembalisj_id}.xls`,
            sheetName: 'Pengembalian SJ',
            title: 'PENGEMBALIAN SURAT JALAN CUSTOMER',
            customerName: header.cust_name || '',
            columns: cols,
            data: rows
        });
    };

    const handleSendEmail = async () => {
        const { value: formValues } = await Swal.fire({
            title: 'Kirim Dokumen ke Email Customer',
            width: 520,
            html: `
                <div style="text-align:left;font-family:Inter,sans-serif;font-size:12px;">
                    <div style="margin-bottom:10px;color:#475569;">
                        No. Pengembalian: <b style="color:#1d4ed8;">${idSJ}</b> (${header.cust_name || ''})
                    </div>
                    <div style="margin-bottom:10px;">
                        <label style="display:block;font-weight:800;margin-bottom:4px;">EMAIL TUJUAN (TO) *</label>
                        <input id="swal-print-to" type="text" value="${defaultEmailTo || header.cust_email || ''}"
                            placeholder="Pisahkan dengan koma (,) jika lebih dari 1 email"
                            style="width:100%;height:38px;padding:0 10px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:12px;" />
                    </div>
                    <div style="margin-bottom:10px;">
                        <label style="display:block;font-weight:800;margin-bottom:4px;">TEMBUSAN (CC)</label>
                        <input id="swal-print-cc" type="text" value="${defaultEmailCc || ''}"
                            placeholder="Opsional..."
                            style="width:100%;height:38px;padding:0 10px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:12px;" />
                    </div>
                    <div>
                        <label style="display:block;font-weight:800;margin-bottom:4px;">SUBJEK EMAIL</label>
                        <input id="swal-print-subject" type="text"
                            value="Pengembalian Surat Jalan Customer - ${header.mkt_t_kembalisj_id || idSJ} (${header.cust_name || ''})"
                            style="width:100%;height:38px;padding:0 10px;border:1.5px solid #cbd5e1;border-radius:8px;font-size:12px;" />
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Kirim Email',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#2563eb',
            customClass: { container: 'z-[999999]' },
            preConfirm: () => {
                const toVal = document.getElementById('swal-print-to').value.trim();
                const ccVal = document.getElementById('swal-print-cc').value.trim();
                const subjVal = document.getElementById('swal-print-subject').value.trim();
                if (!toVal) {
                    Swal.showValidationMessage('Alamat email tujuan wajib diisi!');
                    return false;
                }
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                const invalidTo = toVal.split(',').map(e => e.trim()).filter(Boolean).find(e => !emailRegex.test(e));
                if (invalidTo) {
                    Swal.showValidationMessage(`Format email TO tidak valid: ${invalidTo}`);
                    return false;
                }
                if (ccVal) {
                    const invalidCc = ccVal.split(',').map(e => e.trim()).filter(Boolean).find(e => !emailRegex.test(e));
                    if (invalidCc) {
                        Swal.showValidationMessage(`Format email CC tidak valid: ${invalidCc}`);
                        return false;
                    }
                }
                return { to_email: toVal, cc_email: ccVal, subject: subjVal };
            }
        });

        if (!formValues) return;

        setSendingEmail(true);
        try {
            const token = localStorage.getItem('token');
            const res = await api.post('/marketing/kembali-sj/send-email', {
                id: header.mkt_t_kembalisj_id || idSJ,
                to_email: formValues.to_email,
                cc_email: formValues.cc_email,
                subject: formValues.subject
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            Swal.fire({
                icon: 'success',
                title: 'Terkirim!',
                text: res.data?.message || `Email berhasil dikirim ke ${formValues.to_email}`,
                customClass: { container: 'z-[999999]' }
            });
        } catch (err) {
            Swal.fire({
                icon: 'error',
                title: 'Gagal Mengirim Email',
                text: err.response?.data?.message || 'Terjadi kesalahan saat mengirim email',
                customClass: { container: 'z-[999999]' }
            });
        } finally {
            setSendingEmail(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
                {/* ACTION BAR MODERN */}
                <div className="px-6 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2">
                        <span className="font-black text-sm uppercase tracking-wider">
                            PRATINJAU PENGEMBALIAN SURAT JALAN
                        </span>
                        <span className="px-2.5 py-0.5 bg-amber-400 text-slate-950 font-mono font-black text-xs rounded">
                            {idSJ}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                        >
                            <Printer size={14} /> PRINT
                        </button>
                        <button
                            type="button"
                            onClick={handleExportExcel}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                        >
                            <FileSpreadsheet size={14} /> EXPORT EXCEL
                        </button>
                        <button
                            type="button"
                            onClick={handleSendEmail}
                            disabled={sendingEmail}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                            {sendingEmail ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                            SEND EMAIL : TO CUSTOMER
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                        >
                            <X size={14} /> TUTUP
                        </button>
                    </div>
                </div>

                {/* ISI DOKUMEN PRINT */}
                <div className="p-6 overflow-y-auto bg-white text-slate-900">
                    {loading ? (
                        <div className="py-16 flex flex-col items-center justify-center text-slate-500 gap-2">
                            <Loader2 className="animate-spin text-indigo-600" size={28} />
                            <span className="text-xs font-bold">Memuat dokumen pengembalian surat jalan...</span>
                        </div>
                    ) : (
                        <div id="print-area-kembalisj" className="space-y-4 text-xs">
                            {/* Header Perusahaan + Logo DLI */}
                            <div className="flex items-center gap-3.5 print-header">
                                <img
                                    src={dakotaLogo}
                                    alt="Logo DLI"
                                    className="h-14 w-auto object-contain shrink-0"
                                />
                                <div className="leading-relaxed">
                                    <div style={{ fontWeight: 'bold', fontSize: '13px' }}>DAKOTA LOGISTIK INDONESIA (DLI)</div>
                                    <div>{agen.agen_alamat || 'Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi'}</div>
                                    <div>{agen.agen_kota || 'BEKASI KOTA'}</div>
                                    <div>
                                        {agen.agen_phone1 || '(021) 8603278'}
                                        {agen.agen_phone2 ? ` / ${agen.agen_phone2}` : ''}
                                    </div>
                                </div>
                            </div>

                            {/* Judul Dokumen */}
                            <div className="text-center py-2 doc-title">
                                <h2 className="text-base font-black underline uppercase tracking-wide">
                                    PENGEMBALIAN SURAT JALAN CUSTOMER
                                </h2>
                            </div>

                            {/* Info Nomor, Tanggal, Customer, Keterangan */}
                            <table className="text-xs info-table">
                                <tbody>
                                    <tr>
                                        <td style={{ width: '150px' }}>Nomor</td>
                                        <td style={{ width: '12px' }}>:</td>
                                        <td style={{ fontSize: '13px', fontWeight: 'bold', fontFamily: 'monospace' }}>{header.mkt_t_kembalisj_id}</td>
                                    </tr>
                                    <tr>
                                        <td>Tanggal</td>
                                        <td>:</td>
                                        <td>{formatMMDDYYYY(header.mkt_t_kembalisj_tanggal)}</td>
                                    </tr>
                                    <tr>
                                        <td>Customer / Pelanggan</td>
                                        <td>:</td>
                                        <td style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>{header.cust_name}</td>
                                    </tr>
                                    <tr>
                                        <td>Keterangan</td>
                                        <td>:</td>
                                        <td style={{ textTransform: 'uppercase' }}>{header.mkt_t_kembalisj_keterangan || '-'}</td>
                                    </tr>
                                </tbody>
                            </table>

                            {/* Tabel Daftar Surat Jalan (6 Kolom Bersih) */}
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-[11px] grid-table">
                                    <thead>
                                        <tr className="bg-slate-500 text-white font-bold">
                                            <th className="p-1.5 border border-slate-400 text-center w-12">No</th>
                                            <th className="p-1.5 border border-slate-400 text-center">No. Surat Jalan</th>
                                            <th className="p-1.5 border border-slate-400 text-center">No. BTT</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Tujuan Kepada</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Diterima Oleh (mm/dd/yyyy)</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Remarks</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {details.map((item, idx) => (
                                            <tr key={idx} className="border-b border-slate-200">
                                                <td style={{ textAlign: 'center' }} className="p-1.5 text-center">{idx + 1}</td>
                                                <td style={{ fontFamily: 'monospace' }} className="p-1.5 font-mono">{item.no_sj}</td>
                                                <td style={{ fontFamily: 'monospace' }} className="p-1.5 font-mono">{item.no_btt}</td>
                                                <td className="p-1.5">{item.tujuan_nama}</td>
                                                <td className="p-1.5">
                                                    {item.nama_penerima ? `${item.nama_penerima} - ${formatMMDDYYYY(item.tgl_diterima)}` : ''}
                                                </td>
                                                <td className="p-1.5"></td>
                                            </tr>
                                        ))}
                                        <tr className="bg-slate-200 h-5">
                                            <td colSpan={6}></td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            {/* 3 Kolom Tanda Tangan (Menggunakan Table agar Rapi saat Print & Preview) */}
                            <table className="w-full mt-8 text-center text-xs ttd-table">
                                <tbody>
                                    <tr>
                                        <td className="w-1/3 align-top">
                                            <div>Dibuat Oleh</div>
                                            <div className="ttd-space h-14"></div>
                                            <div style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>
                                                {header.mkt_t_kembalisj_updateid || '\u00A0'}
                                            </div>
                                            <div>(__________________)</div>
                                        </td>
                                        <td className="w-1/3 align-top">
                                            <div>Mengetahui Ka.Bagian</div>
                                            <div className="ttd-space h-14"></div>
                                            <div>&nbsp;</div>
                                            <div>(__________________)</div>
                                        </td>
                                        <td className="w-1/3 align-top">
                                            <div>Pengembalian Surat Jalan sudah diterima dengan baik oleh :</div>
                                            <div style={{ fontWeight: 'bold', textTransform: 'uppercase', marginTop: '4px' }}>
                                                {header.cust_name}
                                            </div>
                                            <div style={{ height: '38px' }} className="h-10"></div>
                                            <div>(__________________)</div>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PrintKembaliSJModal;