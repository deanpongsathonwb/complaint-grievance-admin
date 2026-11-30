import type {
  DailySummaryRow,
  StudentAttendanceReportRow,
} from '../types/domain.types';
import {
  buildXlsxBytes,
  colLetter,
  type XlsxCell,
  type XlsxSheet,
} from './xlsx.ts';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function computeColWidths(rows: XlsxCell[][], startRowIndex: number): number[] {
  const maxCols = rows[startRowIndex]?.length ?? 0;
  const widths: number[] = [];
  for (let c = 0; c < maxCols; c++) {
    let maxLen = 12;
    for (let r = startRowIndex; r < rows.length; r++) {
      const cell = rows[r]?.[c];
      if (!cell) continue;
      const len = String(cell.value ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    widths.push(Math.min(48, Math.max(16, maxLen + 8)));
  }
  return widths;
}

function buildTemplatedSheet(
  sheetName: string,
  titleBanner: string,
  subtitleMeta: string,
  kpiRow: XlsxCell[] | undefined,
  headerRow: XlsxCell[],
  bodyRows: XlsxCell[][],
  footerRow?: XlsxCell[]
): XlsxSheet {
  const colCount = headerRow.length;
  const blankTitleRest: XlsxCell[] = Array.from(
    { length: Math.max(0, colCount - 1) },
    () => ({ value: '', type: 'string', styleIndex: 1 })
  );
  const blankSubRest: XlsxCell[] = Array.from(
    { length: Math.max(0, colCount - 1) },
    () => ({ value: '', type: 'string', styleIndex: 2 })
  );
  const spacerRow: XlsxCell[] = Array.from({ length: colCount }, () => ({
    value: '',
    type: 'string',
  }));

  const rows: XlsxCell[][] = [
    [{ value: titleBanner, type: 'string', styleIndex: 1 }, ...blankTitleRest],
    [{ value: subtitleMeta, type: 'string', styleIndex: 2 }, ...blankSubRest],
  ];

  const rowHeights: Record<number, number> = { 0: 34, 1: 22 };
  let headerRowIdx = 3;

  if (kpiRow && kpiRow.length > 0) {
    const paddedKpi = [...kpiRow];
    while (paddedKpi.length < colCount) {
      paddedKpi.push({ value: '', type: 'string' });
    }
    rows.push(spacerRow);
    rows.push(paddedKpi);
    rows.push(spacerRow);
    rowHeights[2] = 8;
    rowHeights[3] = 24;
    rowHeights[4] = 8;
    headerRowIdx = 5;
  } else {
    rows.push(spacerRow);
    rowHeights[2] = 10;
    headerRowIdx = 3;
  }

  rowHeights[headerRowIdx] = 26;
  rows.push(headerRow, ...bodyRows);
  if (footerRow) {
    rowHeights[rows.length] = 24;
    rows.push(footerRow);
  }

  const lastColLetter = colLetter(colCount - 1);
  const headerExcelRow = headerRowIdx + 1;
  const lastDataExcelRow = headerExcelRow + bodyRows.length;

  return {
    name: sheetName,
    rows,
    merges: [
      { startRow: 0, startCol: 0, endRow: 0, endCol: colCount - 1 },
      { startRow: 1, startCol: 0, endRow: 1, endCol: colCount - 1 },
    ],
    colWidths: computeColWidths(rows, headerRowIdx),
    rowHeights,
    freezeRow: headerExcelRow,
    autoFilterRef: `A${headerExcelRow}:${lastColLetter}${lastDataExcelRow}`,
  };
}

export interface ExportHeadersConfig {
  reportTitle: string;
  reportMeta: string;
  sheetSummaryName: string;
  sheetStudentsName: string;
  totalLabel: string;
  date: string;
  classroom: string;
  totalStudents: string;
  present: string;
  late: string;
  absent: string;
  leave: string;
  attendanceRate: string;
  studentCode: string;
  studentName: string;
  totalRecorded: string;
  evidenceCount: string;
}

export function buildCsvContent(
  dailyRows: DailySummaryRow[],
  headers: ExportHeadersConfig
): string {
  const headerRow = [
    headers.date,
    headers.classroom,
    headers.totalStudents,
    headers.present,
    headers.late,
    headers.absent,
    headers.leave,
    headers.attendanceRate,
  ];
  const lines = [headerRow.map(escapeCsvCell).join(',')];

  for (const row of dailyRows) {
    lines.push(
      [
        row.date,
        row.classroomName,
        row.totalStudents,
        row.presentCount,
        row.lateCount,
        row.absentCount,
        row.leaveCount,
        row.attendanceRate,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildExcelWorkbookBytes(
  dailyRows: DailySummaryRow[],
  studentRows: StudentAttendanceReportRow[],
  headers: ExportHeadersConfig
): Uint8Array {
  const summaryHeader: XlsxCell[] = [
    headers.date,
    headers.classroom,
    headers.totalStudents,
    headers.present,
    headers.late,
    headers.absent,
    headers.leave,
    headers.attendanceRate,
  ].map((text) => ({ value: text, type: 'string', styleIndex: 3 }));

  const summaryBody: XlsxCell[][] = dailyRows.map((r, idx) => {
    const tStyle = idx % 2 === 0 ? 4 : 5;
    const nStyle = idx % 2 === 0 ? 7 : 8;
    return [
      { value: r.date, type: 'string', styleIndex: tStyle },
      { value: r.classroomName, type: 'string', styleIndex: tStyle },
      { value: r.totalStudents, type: 'number', styleIndex: nStyle },
      { value: r.presentCount, type: 'number', styleIndex: nStyle },
      { value: r.lateCount, type: 'number', styleIndex: nStyle },
      { value: r.absentCount, type: 'number', styleIndex: nStyle },
      { value: r.leaveCount, type: 'number', styleIndex: nStyle },
      { value: r.attendanceRate, type: 'number', styleIndex: nStyle },
    ];
  });

  const dataStartRow = 7; // Row 1 Title, 2 Meta, 3 Spacer, 4 KPI, 5 Spacer, 6 Header, 7+ Data
  const dataEndRow = 6 + dailyRows.length;

  const summaryKpiRow: XlsxCell[] | undefined =
    dailyRows.length > 0
      ? [
          { value: headers.present, type: 'string', styleIndex: 10 },
          {
            value: 0,
            type: 'number',
            formula: `SUM(D${dataStartRow}:D${dataEndRow})`,
            styleIndex: 11,
          },
          { value: headers.late, type: 'string', styleIndex: 10 },
          {
            value: 0,
            type: 'number',
            formula: `SUM(E${dataStartRow}:E${dataEndRow})`,
            styleIndex: 11,
          },
          { value: headers.absent, type: 'string', styleIndex: 10 },
          {
            value: 0,
            type: 'number',
            formula: `SUM(F${dataStartRow}:F${dataEndRow})`,
            styleIndex: 11,
          },
          { value: headers.attendanceRate, type: 'string', styleIndex: 10 },
          {
            value: 0,
            type: 'number',
            formula: `ROUND(AVERAGE(H${dataStartRow}:H${dataEndRow}),0)`,
            styleIndex: 11,
          },
        ]
      : undefined;

  let summaryFooter: XlsxCell[] | undefined;
  if (dailyRows.length > 0) {
    summaryFooter = [
      { value: headers.totalLabel, type: 'string', styleIndex: 6 },
      { value: '', type: 'string', styleIndex: 6 },
      {
        value: 0,
        type: 'number',
        formula: `SUM(C${dataStartRow}:C${dataEndRow})`,
        styleIndex: 9,
      },
      {
        value: 0,
        type: 'number',
        formula: `SUM(D${dataStartRow}:D${dataEndRow})`,
        styleIndex: 9,
      },
      {
        value: 0,
        type: 'number',
        formula: `SUM(E${dataStartRow}:E${dataEndRow})`,
        styleIndex: 9,
      },
      {
        value: 0,
        type: 'number',
        formula: `SUM(F${dataStartRow}:F${dataEndRow})`,
        styleIndex: 9,
      },
      {
        value: 0,
        type: 'number',
        formula: `SUM(G${dataStartRow}:G${dataEndRow})`,
        styleIndex: 9,
      },
      {
        value: 0,
        type: 'number',
        formula: `ROUND(AVERAGE(H${dataStartRow}:H${dataEndRow}),0)`,
        styleIndex: 9,
      },
    ];
  }

  const studentHeader: XlsxCell[] = [
    headers.studentCode,
    headers.studentName,
    headers.classroom,
    headers.totalRecorded,
    headers.present,
    headers.late,
    headers.absent,
    headers.leave,
    headers.attendanceRate,
    headers.evidenceCount,
  ].map((text) => ({ value: text, type: 'string', styleIndex: 3 }));

  const studentBody: XlsxCell[][] = studentRows.map((s, idx) => {
    const tStyle = idx % 2 === 0 ? 4 : 5;
    const nStyle = idx % 2 === 0 ? 7 : 8;
    return [
      { value: s.studentCode, type: 'string', styleIndex: tStyle },
      { value: s.studentName, type: 'string', styleIndex: tStyle },
      { value: s.classroomName, type: 'string', styleIndex: tStyle },
      { value: s.totalRecorded, type: 'number', styleIndex: nStyle },
      { value: s.presentCount, type: 'number', styleIndex: nStyle },
      { value: s.lateCount, type: 'number', styleIndex: nStyle },
      { value: s.absentCount, type: 'number', styleIndex: nStyle },
      { value: s.leaveCount, type: 'number', styleIndex: nStyle },
      { value: s.attendanceRate, type: 'number', styleIndex: nStyle },
      { value: s.evidenceCount, type: 'number', styleIndex: nStyle },
    ];
  });

  return buildXlsxBytes([
    buildTemplatedSheet(
      headers.sheetSummaryName,
      headers.reportTitle,
      headers.reportMeta,
      summaryKpiRow,
      summaryHeader,
      summaryBody,
      summaryFooter
    ),
    buildTemplatedSheet(
      headers.sheetStudentsName,
      headers.reportTitle,
      headers.reportMeta,
      undefined,
      studentHeader,
      studentBody
    ),
  ]);
}

export interface HistoryExportRow {
  date: string;
  classroomName: string;
  studentName: string;
  statusLabel: string;
  checkInTime: string;
  note: string;
}

export interface HistoryExportHeaders {
  reportTitle: string;
  reportMeta: string;
  totalLabel: string;
  sheetName: string;
  date: string;
  classroom: string;
  studentName: string;
  status: string;
  checkInTime: string;
  note: string;
}

export function buildHistoryCsvContent(
  rows: HistoryExportRow[],
  headers: HistoryExportHeaders
): string {
  const headerRow = [
    headers.date,
    headers.classroom,
    headers.studentName,
    headers.status,
    headers.checkInTime,
    headers.note,
  ];
  const lines = [headerRow.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.date,
        r.classroomName,
        r.studentName,
        r.statusLabel,
        r.checkInTime,
        r.note,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildHistoryExcelBytes(
  rows: HistoryExportRow[],
  headers: HistoryExportHeaders
): Uint8Array {
  const headerCells: XlsxCell[] = [
    headers.date,
    headers.classroom,
    headers.studentName,
    headers.status,
    headers.checkInTime,
    headers.note,
  ].map((text) => ({ value: text, type: 'string', styleIndex: 3 }));

  const bodyRows: XlsxCell[][] = rows.map((r, idx) => {
    const tStyle = idx % 2 === 0 ? 4 : 5;
    return [
      { value: r.date, type: 'string', styleIndex: tStyle },
      { value: r.classroomName, type: 'string', styleIndex: tStyle },
      { value: r.studentName, type: 'string', styleIndex: tStyle },
      { value: r.statusLabel, type: 'string', styleIndex: tStyle },
      { value: r.checkInTime, type: 'string', styleIndex: tStyle },
      { value: r.note, type: 'string', styleIndex: tStyle },
    ];
  });

  const dataStartRow = 7;
  const dataEndRow = 6 + rows.length;

  const kpiRow: XlsxCell[] | undefined =
    rows.length > 0
      ? [
          { value: headers.totalLabel, type: 'string', styleIndex: 10 },
          {
            value: 0,
            type: 'number',
            formula: `COUNTA(C${dataStartRow}:C${dataEndRow})`,
            styleIndex: 11,
          },
          { value: '', type: 'string' },
          { value: '', type: 'string' },
          { value: '', type: 'string' },
          { value: '', type: 'string' },
        ]
      : undefined;

  let footerRow: XlsxCell[] | undefined;
  if (rows.length > 0) {
    footerRow = [
      { value: headers.totalLabel, type: 'string', styleIndex: 6 },
      { value: '', type: 'string', styleIndex: 6 },
      {
        value: 0,
        type: 'number',
        formula: `COUNTA(C${dataStartRow}:C${dataEndRow})`,
        styleIndex: 9,
      },
      { value: '', type: 'string', styleIndex: 6 },
      { value: '', type: 'string', styleIndex: 6 },
      { value: '', type: 'string', styleIndex: 6 },
    ];
  }

  return buildXlsxBytes([
    buildTemplatedSheet(
      headers.sheetName,
      headers.reportTitle,
      headers.reportMeta,
      kpiRow,
      headerCells,
      bodyRows,
      footerRow
    ),
  ]);
}

export function triggerFileDownload(
  content: BlobPart,
  fileName: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
