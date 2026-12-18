export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => string | number;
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
  sheetName: string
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
  worksheet['!cols'] = columns.map((col) => {
    const maxCellLen = rows.reduce((max, r) => {
      const len = String(col.accessor(r) ?? '').length;
      return Math.max(max, len);
    }, col.header.length);
    return { wch: Math.min(Math.max(maxCellLen + 4, 14), 48) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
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
  const absoluteLogoUrl = config.logoUrl.startsWith('http')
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
      <img src="${escapeHtml(absoluteLogoUrl)}" alt="" />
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

  const printWin = window.open('', '_blank', 'width=1120,height=780');
  if (!printWin) {
    config.onPopupBlocked?.();
    return false;
  }
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
  printWin.focus();
  window.setTimeout(() => {
    printWin.print();
  }, 400);
  return true;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
