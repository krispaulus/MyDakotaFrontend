/**
 * exportTableHelper.js
 * Utility Helper Reusable untuk Export Data Tabel ke Excel (.xlsx / HTML Table) & CSV
 * Bisa dipanggil di Preview 2 Transport Planning, Kimia Farma, maupun modul lainnya.
 */

import Swal from 'sweetalert2';

// Helper pembersih format angka & teks
const cleanValue = (val) => {
    if (val === null || val === undefined) return '';
    return String(val).trim();
};

/**
 * 1. EXPORT TO CSV
 * Mendukung pembuka BOM UTF-8 (\uFEFF) agar simbol Rp dan format angka tidak corrupt di Excel.
 */
export const exportDataToCSV = ({
    filename = 'DATA_EXPORT.csv',
    columns = [],
    data = [],
    delimiter = ';'
}) => {
    if (!data || data.length === 0) {
        Swal.fire({
            title: 'DATA KOSONG',
            text: 'Tidak ada data yang dapat diekspor.',
            icon: 'warning',
            confirmButtonColor: '#0284c7',
            didOpen: () => {
                const container = document.querySelector('.swal2-container');
                if (container) container.style.zIndex = '9999999';
            }
        });
        return;
    }

    // Baris Header
    const headerRow = columns.map(col => `"${cleanValue(col.header).replace(/"/g, '""')}"`).join(delimiter);

    // Baris-baris Data
    const dataRows = data.map((row, index) => {
        return columns.map(col => {
            let val = '';
            if (typeof col.accessor === 'function') {
                val = col.accessor(row, index);
            } else if (col.key === 'no') {
                val = index + 1;
            } else {
                val = row[col.key] !== undefined ? row[col.key] : '';
            }

            // Hindari error pada teks ber-quote
            const strVal = cleanValue(val).replace(/"/g, '""');
            return `"${strVal}"`;
        }).join(delimiter);
    });

    const csvContent = '\uFEFF' + [headerRow, ...dataRows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    Swal.fire({
        title: 'BERHASIL!',
        text: 'File CSV berhasil diunduh.',
        icon: 'success',
        timer: 1800,
        showConfirmButton: false,
        didOpen: () => {
            const container = document.querySelector('.swal2-container');
            if (container) container.style.zIndex = '9999999';
        }
    });
};

/**
 * 2. EXPORT TO EXCEL (.xls / HTML Table dengan Modern Styling)
 */
export const exportDataToExcel = ({
    filename = 'DATA_EXPORT.xls',
    sheetName = 'Laporan',
    title = 'DATA EXPORT',
    subtitle = '',
    customerName = '',
    columns = [],
    data = [],
    showTotalRow = false,
    totalLabel = 'TOTAL',
    totalColSpan = 1,
    freezeRows = 4,
}) => {
    if (!data || data.length === 0) {
        Swal.fire({
            title: 'DATA KOSONG',
            text: 'Tidak ada data yang dapat diekspor.',
            icon: 'warning',
            confirmButtonColor: '#0284c7',
            didOpen: () => {
                const container = document.querySelector('.swal2-container');
                if (container) container.style.zIndex = '9999999';
            }
        });
        return;
    }

    const thHtml = columns.map(col => `
        <th style="
            background-color: #004b84;
            color: #ffffff;
            border: 1px solid #003863;
            padding: 9px 10px;
            font-size: 11px;
            font-weight: bold;
            text-transform: uppercase;
            text-align: ${col.align || 'left'};
            white-space: nowrap;
            ${col.width ? `width: ${col.width}px;` : ''}
        ">
            ${cleanValue(col.header)}
        </th>
    `).join('');

    const trHtml = data.map((row, index) => {
        const bg = index % 2 === 1 ? '#f8fafc' : '#ffffff';
        const tdCells = columns.map(col => {
            let val = '';
            if (typeof col.accessor === 'function') {
                val = col.accessor(row, index);
            } else if (col.key === 'no') {
                val = index + 1;
            } else {
                val = row[col.key] !== undefined ? row[col.key] : '';
            }

            const align = col.align || 'left';
            const customStyle = typeof col.cellStyle === 'function' ? col.cellStyle(val, row) : (col.cellStyle || '');
            const msoFormat = col.type === 'number'
                ? `mso-number-format:'#,##0';`
                : col.type === 'text'
                    ? `mso-number-format:'\\@';`
                    : '';

            return `<td style="
                border: 1px solid #cbd5e1;
                padding: 7px 10px;
                font-size: 11px;
                color: #1e293b;
                text-align: ${align};
                vertical-align: middle;
                ${msoFormat}
                ${customStyle}
            ">${col.type === 'number' && val !== '' ? Number(val) : cleanValue(val)}</td>`;
        }).join('');

        return `<tr style="background-color: ${bg};">${tdCells}</tr>`;
    }).join('');

    // Baris Total Opsional
    let tfootHtml = '';
    if (showTotalRow) {
        const sumCols = columns.slice(totalColSpan).map(col => {
            if (!col.sum) return `<td style="border: 1px solid #94a3b8; padding: 8px 10px; background-color: #e2e8f0;"></td>`;
            const total = data.reduce((acc, row, idx) => {
                const raw = typeof col.accessor === 'function' ? col.accessor(row, idx) : row[col.key];
                return acc + (parseFloat(raw) || 0);
            }, 0);
            return `<td style="
                border: 1px solid #94a3b8;
                padding: 8px 10px;
                background-color: #e2e8f0;
                color: #004b84;
                font-weight: bold;
                font-size: 11px;
                text-align: ${col.align || 'right'};
                mso-number-format:'#,##0';
            ">${total}</td>`;
        }).join('');

        tfootHtml = `
            <tfoot>
                <tr>
                    <td colspan="${totalColSpan}" style="
                        border: 1px solid #94a3b8;
                        padding: 8px 10px;
                        background-color: #e2e8f0;
                        color: #0f172a;
                        font-weight: bold;
                        font-size: 11px;
                        text-align: right;
                    ">${totalLabel}</td>
                    ${sumCols}
                </tr>
            </tfoot>
        `;
    }

    const excelTemplate = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:x="urn:schemas-microsoft-com:office:excel"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
            <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8">
            <!--[if gte mso 9]>
            <xml>
                <x:ExcelWorkbook>
                    <x:ExcelWorksheets>
                        <x:ExcelWorksheet>
                            <x:Name>${sheetName}</x:Name>
                            <x:WorksheetOptions>
                                <x:DisplayGridlines/>
                                <x:FreezePanes/>
                                <x:FrozenNoSplit/>
                                <x:SplitHorizontal>${freezeRows}</x:SplitHorizontal>
                                <x:TopRowBottomPane>${freezeRows}</x:TopRowBottomPane>
                            </x:WorksheetOptions>
                        </x:ExcelWorksheet>
                    </x:ExcelWorksheets>
                </x:ExcelWorkbook>
            </xml>
            <![endif]-->
        </head>
        <body style="font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a;">
            <table style="border-collapse: collapse; margin-bottom: 12px; width: 100%;">
                <tr>
                    <td colspan="${columns.length}" style="font-size: 16px; font-weight: bold; color: #004b84; padding: 4px 0;">
                        ${title}
                    </td>
                </tr>
                ${subtitle ? `<tr><td colspan="${columns.length}" style="font-size: 11px; color: #334155; font-weight: bold; padding-bottom: 2px;">${subtitle}</td></tr>` : ''}
                ${customerName ? `<tr><td colspan="${columns.length}" style="font-size: 11px; color: #334155; font-weight: bold; padding-bottom: 2px;">CUSTOMER: ${customerName}</td></tr>` : ''}
                <tr>
                    <td colspan="${columns.length}" style="font-size: 10px; color: #64748b; padding-bottom: 8px; border-bottom: 2px solid #004b84;">
                        Dicetak pada: ${new Date().toLocaleString('id-ID')} &nbsp;|&nbsp; Total Baris: ${data.length}
                    </td>
                </tr>
            </table>
            <table style="border-collapse: collapse; width: 100%;">
                <thead>
                    <tr>${thHtml}</tr>
                </thead>
                <tbody>
                    ${trHtml}
                </tbody>
                ${tfootHtml}
            </table>
        </body>
        </html>
    `;

    const blob = new Blob(['\uFEFF' + excelTemplate], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename.endsWith('.xls') || filename.endsWith('.xlsx') ? filename : `${filename}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    Swal.fire({
        title: 'BERHASIL!',
        text: 'File Excel berhasil diunduh.',
        icon: 'success',
        timer: 1800,
        showConfirmButton: false,
        didOpen: () => {
            const container = document.querySelector('.swal2-container');
            if (container) container.style.zIndex = '9999999';
        }
    });
};