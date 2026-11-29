import React, { useState, useEffect } from 'react';
import { Printer, FileSpreadsheet, Mail, X, Loader2, Send } from 'lucide-react';
import api from '../../api/axios';
import Swal from 'sweetalert2';
import { exportDataToExcel } from '../../utils/exportTableHelper';
import dakotaLogo from '../../assets/logo.png';

const PrintKembaliSJModal = ({ idSJ, onClose }) => {
    const [loading, setLoading] = useState(true);
    const [agen, setAgen] = useState({});
    const [header, setHeader] = useState({});
    const [details, setDetails] = useState([]);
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

        const win = window.open('', '_blank', 'width=1050,height=750');
        win.document.write(`
            <html>
                <head>
                    <title>Pengembalian Surat Jalan - ${header.mkt_t_kembalisj_id}</title>
                    <style>
                        body { font-family: Arial, sans-serif; font-size: 11px; color: #000; padding: 16px; }
                        table { width: 100%; border-collapse: collapse; }
                        th, td { padding: 4px 6px; }
                        .grid-table th { background-color: #999999; color: #fff; font-weight: bold; text-align: center; border: 1px solid #777; }
                        .grid-table td { border-bottom: 1px solid #e2e8f0; }
                        @media print {
                            @page { size: landscape; margin: 10mm; }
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
        }, 250);
    };

    const handleExportExcel = () => {
        const cols = [
            { header: 'NO', key: 'no', align: 'center' },
            { header: 'NO. SURAT JALAN', key: 'no_sj' },
            { header: 'NO. BTT', key: 'no_btt' },
            { header: 'TUJUAN KEPADA', key: 'tujuan_nama' },
            { header: 'COLLY', key: 'colly', align: 'right' },
            { header: 'BERAT', key: 'berat', align: 'right' },
            { header: 'VOLUME', key: 'volume', align: 'right' },
            { header: 'BERAT VOLUME', key: 'berat_vol', align: 'right' },
            { header: 'DITERIMA OLEH', key: 'diterima_info' },
            { header: 'INVOICE', key: 'inv_label' },
            { header: 'KET', key: 'ket_label' }
        ];

        const isLegacyRule = header.mkt_t_kembalisj_tanggal && header.mkt_t_kembalisj_tanggal <= '2024-08-14';
        let prevBTT = '';
        const rows = details.map((d, idx) => {
            const sameBTT = d.no_btt && d.no_btt === prevBTT;
            if (d.no_btt) prevBTT = d.no_btt;
            return {
                no: idx + 1,
                no_sj: d.no_sj,
                no_btt: d.no_btt,
                tujuan_nama: d.tujuan_nama,
                colly: sameBTT ? '' : d.colly,
                berat: sameBTT ? '' : d.berat,
                volume: sameBTT ? '' : d.volume,
                berat_vol: sameBTT ? '' : d.berat_vol,
                diterima_info: `${d.nama_penerima || ''} - ${d.tgl_diterima || ''}`,
                inv_label: isLegacyRule
                    ? (header.inv_yn === 'Y' ? 'YES' : 'NO')
                    : (d.inv === 'Y' ? 'YES' : 'NO'),
                ket_label: isLegacyRule
                    ? (header.lamp_do === '1' ? 'ASLI' : header.lamp_do === '2' ? 'COPY(ORIG)' : '-')
                    : (d.grn === 'Y' ? 'ORIGINAL' : 'COPY')
            };
        });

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
        const { value: emailTarget } = await Swal.fire({
            title: 'Kirim Dokumen ke Email Customer',
            input: 'email',
            inputLabel: `No. Pengembalian: ${header.mkt_t_kembalisj_id} (${header.cust_name})`,
            inputValue: header.cust_email || '',
            inputPlaceholder: 'Masukkan alamat email customer...',
            showCancelButton: true,
            confirmButtonText: 'Kirim Email',
            confirmButtonColor: '#2563eb',
            cancelButtonText: 'Batal',
            customClass: { container: 'z-[999999]' }
        });

        if (!emailTarget) return;

        setSendingEmail(true);
        try {
            const token = localStorage.getItem('token');
            const res = await api.post('/marketing/kembali-sj/send-email', {
                id: header.mkt_t_kembalisj_id,
                to_email: emailTarget,
                subject: `Pengembalian Surat Jalan Customer - ${header.mkt_t_kembalisj_id}`
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });

            Swal.fire({
                icon: 'success',
                title: 'Terkirim!',
                text: res.data?.message || `Email berhasil dikirim ke ${emailTarget}`,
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

    const isLegacyRule = header.mkt_t_kembalisj_tanggal && header.mkt_t_kembalisj_tanggal <= '2024-08-14';
    let lastBTT = '';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
                {/* ACTION BAR MODERN (MENGGANTIKAN KOTAK BIRU LAWAS #divprintpagebutton) */}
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

                {/* ISI DOKUMEN PRINT (SESUAI mkt_t_kembaliSJ_print.asp) */}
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
                                    <div className="font-bold text-sm">PT. Dakota Lintas Buana</div>
                                    <div>{agen.agen_alamat || 'Jl. Wibawa Mukti II No. 8 Jatiasih, Bekasi'}</div>
                                    <div>{agen.agen_kota || 'BEKASI KOTA'}</div>
                                    <div>
                                        {agen.agen_phone1 || '(021) 8603278'}
                                        {agen.agen_phone2 ? ` / ${agen.agen_phone2}` : ''}
                                    </div>
                                </div>
                            </div>

                            {/* Judul Dokumen */}
                            <div className="text-center py-2">
                                <h2 className="text-base font-black underline uppercase tracking-wide">
                                    PENGEMBALIAN SURAT JALAN CUSTOMER
                                </h2>
                            </div>

                            {/* Info Nomor, Tanggal, Customer, Keterangan */}
                            <table className="text-xs">
                                <tbody>
                                    <tr>
                                        <td className="w-40 py-0.5">Nomor</td>
                                        <td className="w-4">:</td>
                                        <td className="text-base font-black font-mono">{header.mkt_t_kembalisj_id}</td>
                                    </tr>
                                    <tr>
                                        <td className="py-0.5">Tanggal</td>
                                        <td>:</td>
                                        <td>{formatMMDDYYYY(header.mkt_t_kembalisj_tanggal)}</td>
                                    </tr>
                                    <tr>
                                        <td className="py-0.5">Customer / Pelanggan</td>
                                        <td>:</td>
                                        <td className="font-bold uppercase">{header.cust_name}</td>
                                    </tr>
                                    <tr>
                                        <td className="py-0.5">Keterangan</td>
                                        <td>:</td>
                                        <td className="uppercase">{header.mkt_t_kembalisj_keterangan || '-'}</td>
                                    </tr>
                                </tbody>
                            </table>

                            {/* Tabel Daftar Surat Jalan */}
                            <div className="overflow-x-auto">
                                <table className="w-full border-collapse text-[11px] grid-table">
                                    <thead>
                                        <tr className="bg-slate-500 text-white font-bold">
                                            <th className="p-1.5 border border-slate-400 text-center">No</th>
                                            <th className="p-1.5 border border-slate-400 text-center">No. Surat Jalan</th>
                                            <th className="p-1.5 border border-slate-400 text-center">No. BTT</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Tujuan Kepada</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Colly (Jmlh Unit)</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Berat</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Volume</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Berat Volume</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Diterima Oleh (mm/dd/yyyy)</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Invoice</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Ket</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Lampiran</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Status</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Check List</th>
                                            <th className="p-1.5 border border-slate-400 text-center">Remarks</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {details.map((item, idx) => {
                                            const isSameBTT = item.no_btt && item.no_btt === lastBTT;
                                            if (item.no_btt) lastBTT = item.no_btt;

                                            const invText = isLegacyRule
                                                ? (header.inv_yn === 'Y' ? 'YES' : 'NO')
                                                : (item.inv === 'Y' ? 'YES' : 'NO');
                                            const ketText = isLegacyRule
                                                ? (header.lamp_do === '1' ? 'ASLI' : header.lamp_do === '2' ? 'COPY(ORIG)' : '-')
                                                : (item.grn === 'Y' ? 'ORIGINAL' : 'COPY');

                                            return (
                                                <tr key={idx} className="border-b border-slate-200">
                                                    <td className="p-1.5 text-right">{idx + 1}</td>
                                                    <td className="p-1.5 font-mono">{item.no_sj}</td>
                                                    <td className="p-1.5 font-mono">{item.no_btt}</td>
                                                    <td className="p-1.5">{item.tujuan_nama}</td>
                                                    <td className="p-1.5 text-right">{isSameBTT ? '' : item.colly}</td>
                                                    <td className="p-1.5 text-right">{isSameBTT ? '' : item.berat}</td>
                                                    <td className="p-1.5 text-right">{isSameBTT ? '' : item.volume}</td>
                                                    <td className="p-1.5 text-right">{isSameBTT ? '' : item.berat_vol}</td>
                                                    <td className="p-1.5">
                                                        {item.nama_penerima ? `${item.nama_penerima} - ${formatMMDDYYYY(item.tgl_diterima)}` : ''}
                                                    </td>
                                                    <td className="p-1.5 text-center">{invText}</td>
                                                    <td className="p-1.5 text-center">{ketText}</td>
                                                    <td className="p-1.5"></td>
                                                    <td className="p-1.5"></td>
                                                    <td className="p-1.5"></td>
                                                    <td className="p-1.5"></td>
                                                </tr>
                                            );
                                        })}
                                        <tr className="bg-slate-200 h-5">
                                            <td colSpan={15}></td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            {/* 3 Kolom Tanda Tangan */}
                            <div className="pt-8 grid grid-cols-3 text-center text-xs">
                                <div className="space-y-12">
                                    <div>Dibuat Oleh</div>
                                    <div>
                                        <div className="font-bold uppercase">{header.mkt_t_kembalisj_updateid || ''}</div>
                                        <div>(__________________)</div>
                                    </div>
                                </div>
                                <div className="space-y-12">
                                    <div>Mengetahui Ka.Bagian</div>
                                    <div>
                                        <div>&nbsp;</div>
                                        <div>(__________________)</div>
                                    </div>
                                </div>
                                <div className="space-y-12">
                                    <div>
                                        <div>Pengembalian Surat Jalan sudah diterima dengan baik oleh :</div>
                                        <div className="font-bold uppercase mt-1">{header.cust_name}</div>
                                    </div>
                                    <div>
                                        <div>&nbsp;</div>
                                        <div>(__________________)</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PrintKembaliSJModal;