export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => string | number;
}

export interface ExportSummaryItem {
  label: string;
  value: string | number;
}

export interface PrintTemplateConfig {
  title: string;
  systemName: string;
  systemOwner: string;
  logoUrl: string;
  printedAtLabel: string;
  printedAtValue: string;
  printedByLabel: string;
  printedByValue: string;
  totalRecordsLabel: string;
  totalRecordsValue: string;
  reporterTitle: string;
  approverTitle: string;
  dateLineLabel: string;
  summaryMetrics?: ExportSummaryItem[];
  onPopupBlocked?: () => void;
}

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

export function sanitizeSpreadsheetCell(value: string | number): string | number {
  if (typeof value === 'number') return value;
  const str = String(value ?? '');
  if (FORMULA_PREFIX_REGEX.test(str)) {
    return `'${str}`;
  }
  return str;
}

export async function exportToExcel<T>(
  rows: T[],
  columns: ExportColumn<T>[],
  fileName: string,
  sheetName: string,
  summaryMetrics?: ExportSummaryItem[]
): Promise<boolean> {
  if (rows.length === 0) return false;

  const XLSX = await import('xlsx');
  const data = rows.map((row) => {
    const obj: Record<string, string | number> = {};
    columns.forEach((col) => {
      obj[col.header] = sanitizeSpreadsheetCell(col.accessor(row));
    });
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  // Enforce explicit Plain Text (@) format on string cells to preserve leading zeros & IDs
  const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = worksheet[addr];
      if (cell && cell.t === 's') {
        cell.z = '@';
      }
    }
  }

  worksheet['!cols'] = columns.map((col) => {
    const maxCellLen = rows.reduce((max, r) => {
      const len = String(col.accessor(r) ?? '').length;
      return Math.max(max, len);
    }, col.header.length);
    return { wch: Math.min(Math.max(maxCellLen + 4, 14), 48) };
  });

  const workbook = XLSX.utils.book_new();
  if (summaryMetrics && summaryMetrics.length > 0) {
    const summaryData = summaryMetrics.map((m) => ({
      'รายการตัวชี้วัด': sanitizeSpreadsheetCell(m.label),
      'ค่าข้อมูล': sanitizeSpreadsheetCell(m.value),
    }));
    const summarySheet = XLSX.utils.json_to_sheet(summaryData);
    summarySheet['!cols'] = [{ wch: 36 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'สรุปภาพรวม');
  }
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
  return true;
}

export function exportToCsv<T>(
  rows: T[],
  columns: ExportColumn<T>[],
  fileName: string
): boolean {
  if (rows.length === 0) return false;
  const escapeCsvField = (val: string | number): string => {
    const safe = String(sanitizeSpreadsheetCell(val) ?? '');
    if (/[",\r\n]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };
  const headerLine = columns.map((c) => escapeCsvField(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCsvField(c.accessor(row))).join(',')
  );
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

function collectActiveFontStyles(): string {
  const links: string[] = [];
  document.querySelectorAll('link[rel="stylesheet"]').forEach((el) => {
    const href = el.getAttribute('href');
    if (href) {
      links.push(`<link rel="stylesheet" href="${escapeHtml(href)}" />`);
    }
  });

  const fontFaceRules: string[] = [];
  try {
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = sheet.cssRules;
        if (!rules) continue;
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSFontFaceRule) {
            fontFaceRules.push(rule.cssText);
          }
        }
      } catch {
        // Ignore cross-origin stylesheets
      }
    }
  } catch {
    // Ignore stylesheet inspection errors
  }

  return `${links.join('\n')}\n<style>${fontFaceRules.join('\n')}</style>`;
}

export function exportToPdfPrint<T>(
  rows: T[],
  columns: ExportColumn<T>[],
  config: PrintTemplateConfig
): boolean {
  if (rows.length === 0) return false;

  const computedFont = window.getComputedStyle(document.body).fontFamily;
  const fontStyles = collectActiveFontStyles();
  const absoluteLogoUrl =
    config.logoUrl.startsWith('http') || config.logoUrl.startsWith('data:')
      ? config.logoUrl
      : `${window.location.origin}${config.logoUrl}`;

  const headerCells = columns.map((c) => `<th>${escapeHtml(c.header)}</th>`).join('');
  const bodyRows = rows
    .map(
      (row) =>
        `<tr>${columns
          .map((c) => `<td>${escapeHtml(String(c.accessor(row) ?? ''))}</td>`)
          .join('')}</tr>`
    )
    .join('');

  const kpiStripHtml =
    config.summaryMetrics && config.summaryMetrics.length > 0
      ? `<section style="display:grid;grid-template-columns:repeat(${Math.min(config.summaryMetrics.length, 4)},1fr);gap:8px;margin-bottom:14px;">${config.summaryMetrics
          .map(
            (m) =>
              `<div style="border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;"><div style="font-size:10px;color:#475569;">${escapeHtml(String(m.label))}</div><div style="font-size:14px;font-weight:700;color:#1e3a8a;margin-top:2px;">${escapeHtml(String(m.value))}</div></div>`
          )
          .join('')}</section>`
      : '';

  const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(config.title)}</title>
  ${fontStyles}
  <style>
    @page {
      size: A4 landscape;
      margin: 14mm 16mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: ${computedFont};
      margin: 0;
      color: #0f172a;
      font-size: 11px;
      line-height: 1.45;
    }
    .report-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      border-bottom: 2px solid #1e3a8a;
      padding-bottom: 10px;
      margin-bottom: 12px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand img {
      width: 40px;
      height: 40px;
      border-radius: 8px;
    }
    .brand-title {
      font-size: 15px;
      font-weight: 700;
      color: #1e3a8a;
      margin: 0;
    }
    .brand-owner {
      font-size: 11px;
      color: #475569;
      margin: 2px 0 0 0;
    }
    .report-meta {
      text-align: right;
      font-size: 10px;
      color: #334155;
    }
    .report-meta p {
      margin: 2px 0;
    }
    .report-title {
      font-size: 14px;
      font-weight: 700;
      margin: 0 0 10px 0;
      color: #0f172a;
    }
    table {
      width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }
    th {
      background-color: #f1f5f9;
      font-weight: 600;
      color: #1e293b;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      margin-top: 28px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .sig-box {
      text-align: center;
      font-size: 11px;
      color: #334155;
    }
    .sig-line {
      margin: 36px auto 6px auto;
      width: 220px;
      border-bottom: 1px dotted #64748b;
    }
  </style>
</head>
<body>
  <header class="report-header">
    <div class="brand">
      <img src="${escapeHtml(absoluteLogoUrl)}" alt="" referrerpolicy="no-referrer" />
      <div>
        <p class="brand-title">${escapeHtml(config.systemName)}</p>
        <p class="brand-owner">${escapeHtml(config.systemOwner)}</p>
      </div>
    </div>
    <div class="report-meta">
      <p><strong>${escapeHtml(config.printedAtLabel)}</strong> ${escapeHtml(config.printedAtValue)}</p>
      <p><strong>${escapeHtml(config.printedByLabel)}</strong> ${escapeHtml(config.printedByValue)}</p>
      <p><strong>${escapeHtml(config.totalRecordsLabel)}</strong> ${escapeHtml(config.totalRecordsValue)}</p>
    </div>
  </header>
  <h1 class="report-title">${escapeHtml(config.title)}</h1>
  ${kpiStripHtml}
  <table>
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
  <footer class="signatures">
    <div class="sig-box">
      <div class="sig-line"></div>
      <p>${escapeHtml(config.reporterTitle)}</p>
      <p>${escapeHtml(config.dateLineLabel)}</p>
    </div>
    <div class="sig-box">
      <div class="sig-line"></div>
      <p>${escapeHtml(config.approverTitle)}</p>
      <p>${escapeHtml(config.dateLineLabel)}</p>
    </div>
  </footer>
</body>
</html>`;

  const waitForImagesAndPrint = (targetWin: Window, onDone?: () => void) => {
    const imgs = Array.from(targetWin.document.images || []);
    const triggerPrint = () => {
      try {
        targetWin.focus();
        targetWin.print();
      } finally {
        if (onDone) window.setTimeout(onDone, 1000);
      }
    };
    if (imgs.length === 0 || imgs.every((img) => img.complete)) {
      window.setTimeout(triggerPrint, 250);
      return;
    }
    let settled = false;
    const finishOnce = () => {
      if (settled) return;
      if (imgs.every((img) => img.complete)) {
        settled = true;
        window.setTimeout(triggerPrint, 200);
      }
    };
    imgs.forEach((img) => {
      img.addEventListener('load', finishOnce, { once: true });
      img.addEventListener('error', finishOnce, { once: true });
    });
    window.setTimeout(() => {
      if (!settled) {
        settled = true;
        triggerPrint();
      }
    }, 2500);
  };

  const printWin = window.open('', '_blank', 'width=1120,height=780');
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    waitForImagesAndPrint(printWin);
    return true;
  }

  // Iframe-safe fallback when popups are blocked (e.g. inside sandboxed GAS iframe)
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);
    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (frameDoc && iframe.contentWindow) {
      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();
      waitForImagesAndPrint(iframe.contentWindow, () => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      });
      return true;
    }
  } catch {
    // Fall through to popupBlocked callback
  }

  config.onPopupBlocked?.();
  return false;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
