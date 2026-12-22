import { useMemo, useState } from 'react';
import ui from '../../constants/ui.json';
import { getLogoDataUri } from '../../utils/logo';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { ComplaintRecord, ComplaintStatus } from '../../types/common.types';
import { formatThaiDate, formatThaiDateTime, getDiffDays, isOverdue } from '../../utils/date';
import { exportToExcel, exportToPdfPrint, type ExportColumn } from '../../utils/export';
import { AppIcon } from '../../components/common/AppIcon';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

type ReportTypeKey = keyof typeof ui.managementPages.reports.reportTypes;

export default function ReportsPage() {
  const complaints = useAppStore((s) => s.complaints);
  const categories = useAppStore((s) => s.categories);
  const departments = useAppStore((s) => s.departments);
  const settings = useAppStore((s) => s.settings);
  const currentUser = useAuthStore((s) => s.currentUser);
  const addToast = useUiStore((s) => s.addToast);

  const [reportType, setReportType] = useState<ReportTypeKey>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (reportType === 'overdue' && !isOverdue(c.dueDate, c.status)) return false;
      if (reportType === 'resolution' && c.status !== 'completed') return false;
      if (dateFrom && c.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && c.createdAt.slice(0, 10) > dateTo) return false;
      if (statusFilter && c.status !== statusFilter) return false;
      if (categoryFilter && c.categoryId !== categoryFilter) return false;
      if (departmentFilter && c.departmentId !== departmentFilter) return false;
      return true;
    });
  }, [
    complaints,
    reportType,
    dateFrom,
    dateTo,
    statusFilter,
    categoryFilter,
    departmentFilter,
  ]);

  const exportColumns: ExportColumn<ComplaintRecord>[] = [
    {
      header: ui.complaintsPage.columns.trackingNumber,
      accessor: (r) => r.trackingNumber,
    },
    {
      header: ui.complaintsPage.columns.title,
      accessor: (r) => r.title,
    },
    {
      header: ui.submitPage.fields.reporterName,
      accessor: (r) =>
        maskPii || r.isAnonymous
          ? ui.managementPages.reports.maskedReporterValue
          : r.reporterName || ui.common.labels.anonymousLabel,
    },
    {
      header: ui.complaintsPage.columns.category,
      accessor: (r) => categories.find((c) => c.id === r.categoryId)?.name ?? ui.common.labels.none,
    },
    {
      header: ui.complaintsPage.columns.department,
      accessor: (r) =>
        departments.find((d) => d.id === r.departmentId)?.name ?? ui.common.labels.none,
    },
    {
      header: ui.complaintsPage.columns.status,
      accessor: (r) => ui.statuses[r.status].label,
    },
    {
      header: ui.complaintsPage.columns.createdAt,
      accessor: (r) => formatThaiDate(r.createdAt),
    },
    {
      header: ui.dashboardPage.metrics.avgDaysTitle,
      accessor: (r) =>
        `${getDiffDays(r.createdAt, r.completedAt ?? r.updatedAt)} ${ui.common.labels.daysUnit}`,
    },
  ];

  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [maskPii, setMaskPii] = useState(true);

  const handleExcelExport = async () => {
    if (isExportingExcel) return;
    if (filtered.length === 0) {
      addToast(ui.managementPages.reports.noDataToExport, 'warning');
      return;
    }
    const totalCount = filtered.length;
    const completedCount = filtered.filter((r) => r.status === 'completed' || r.status === 'closed').length;
    const activeCount = filtered.filter((r) => r.status !== 'completed' && r.status !== 'closed' && r.status !== 'rejected').length;
    const summaryMetrics = [
      { label: ui.managementPages.reports.printMeta.totalRecordsLabel, value: `${totalCount} ${ui.common.labels.items}` },
      { label: ui.statuses.in_progress.label, value: `${activeCount} ${ui.common.labels.items}` },
      { label: ui.statuses.completed.label, value: `${completedCount} ${ui.common.labels.items}` },
    ];
    setIsExportingExcel(true);
    try {
      const dateStamp = new Date().toISOString().slice(0, 10);
      await exportToExcel(
        filtered,
        exportColumns,
        `complaint-report-${reportType}-${dateStamp}`,
        ui.managementPages.reports.reportTypes[reportType],
        summaryMetrics
      );
      addToast(ui.managementPages.reports.exportSuccess, 'success');
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handlePdfExport = () => {
    if (isExportingPdf) return;
    if (filtered.length === 0) {
      addToast(ui.managementPages.reports.noDataToExport, 'warning');
      return;
    }
    const totalCount = filtered.length;
    const completedCount = filtered.filter((r) => r.status === 'completed' || r.status === 'closed').length;
    const activeCount = filtered.filter((r) => r.status !== 'completed' && r.status !== 'closed' && r.status !== 'rejected').length;
    const summaryMetrics = [
      { label: ui.managementPages.reports.printMeta.totalRecordsLabel, value: `${totalCount} ${ui.common.labels.items}` },
      { label: ui.statuses.in_progress.label, value: `${activeCount} ${ui.common.labels.items}` },
      { label: ui.statuses.completed.label, value: `${completedCount} ${ui.common.labels.items}` },
    ];
    setIsExportingPdf(true);
    try {
      exportToPdfPrint(filtered, exportColumns, {
        title: ui.managementPages.reports.reportTypes[reportType],
        systemName: ui.system.name,
        systemOwner: settings.systemOwner,
        logoUrl: getLogoDataUri(),
        printedAtLabel: ui.managementPages.reports.printMeta.printedAtLabel,
        printedAtValue: formatThaiDateTime(new Date().toISOString()),
        printedByLabel: ui.managementPages.reports.printMeta.printedByLabel,
        printedByValue: currentUser?.fullName ?? ui.common.labels.none,
        totalRecordsLabel: ui.managementPages.reports.printMeta.totalRecordsLabel,
        totalRecordsValue: `${filtered.length} ${ui.common.labels.items}`,
        reporterTitle: ui.managementPages.reports.printMeta.reporterTitle,
        approverTitle: ui.managementPages.reports.printMeta.approverTitle,
        dateLineLabel: ui.managementPages.reports.printMeta.dateLineLabel,
        summaryMetrics,
        onPopupBlocked: () => addToast(ui.managementPages.reports.popupBlocked, 'error'),
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const tableColumns: TableColumn<ComplaintRecord>[] = [
    {
      key: 'trackingNumber',
      header: ui.complaintsPage.columns.trackingNumber,
      widthClass: 'w-[135px]',
      render: (r) => <span className="block truncate font-semibold text-blue-800">{r.trackingNumber}</span>,
    },
    {
      key: 'title',
      header: ui.complaintsPage.columns.title,
      widthClass: 'w-auto',
      render: (r) => <p className="truncate text-sm text-slate-900">{r.title}</p>,
    },
    {
      key: 'category',
      header: ui.complaintsPage.columns.category,
      widthClass: 'w-[16%]',
      className: 'hidden lg:table-cell',
      render: (r) => (
        <p className="truncate text-xs text-slate-600">
          {categories.find((c) => c.id === r.categoryId)?.name ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'department',
      header: ui.complaintsPage.columns.department,
      widthClass: 'w-[18%]',
      className: 'hidden xl:table-cell',
      render: (r) => (
        <p className="truncate text-xs text-slate-600">
          {departments.find((d) => d.id === r.departmentId)?.name ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'status',
      header: ui.complaintsPage.columns.status,
      widthClass: 'w-[140px]',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'duration',
      header: ui.dashboardPage.metrics.avgDaysTitle,
      widthClass: 'w-[155px]',
      className: 'hidden sm:table-cell',
      render: (r) => (
        <span className="block truncate text-xs text-slate-700">
          {getDiffDays(r.createdAt, r.completedAt ?? r.updatedAt)} {ui.common.labels.daysUnit}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600">
              {ui.managementPages.reports.reportTypeLabel}
            </label>
            <select
              value={reportType}
              onChange={(e) => {
                setReportType(e.target.value as ReportTypeKey);
                setPage(1);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(Object.keys(ui.managementPages.reports.reportTypes) as ReportTypeKey[]).map(
                (key) => (
                  <option key={key} value={key}>
                    {ui.managementPages.reports.reportTypes[key]}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">
              {ui.complaintsPage.filters.categoryLabel}
            </label>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">{ui.common.labels.all}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">
              {ui.complaintsPage.filters.departmentLabel}
            </label>
            <select
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">{ui.common.labels.all}</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600">
              {ui.complaintsPage.filters.statusLabel}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">{ui.common.labels.all}</option>
              {(Object.keys(ui.statuses) as ComplaintStatus[]).map((st) => (
                <option key={st} value={st}>
                  {ui.statuses[st].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 me-2">
              <input
                type="checkbox"
                checked={maskPii}
                onChange={(e) => setMaskPii(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              <span>{ui.managementPages.reports.maskPiiLabel}</span>
            </label>
            <span className="text-xs text-slate-500">{ui.complaintsPage.filters.dateFrom}</span>
            <input
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:w-auto"
            />
            <span className="text-xs text-slate-500">{ui.complaintsPage.filters.dateTo}</span>
            <input
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:w-auto"
            />
            <button
              type="button"
              onClick={() => {
                setReportType('all');
                setDateFrom('');
                setDateTo('');
                setStatusFilter('');
                setCategoryFilter('');
                setDepartmentFilter('');
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {ui.common.actions.reset}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isExportingExcel}
              aria-busy={isExportingExcel}
              onClick={handleExcelExport}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <AppIcon
                name={isExportingExcel ? 'refresh' : 'fileSpreadsheet'}
                className={`h-4 w-4 ${isExportingExcel ? 'animate-spin' : ''}`}
              />
              <span>{isExportingExcel ? ui.loading.exporting : ui.common.actions.exportExcel}</span>
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              aria-busy={isExportingPdf}
              onClick={handlePdfExport}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <AppIcon
                name={isExportingPdf ? 'refresh' : 'printer'}
                className={`h-4 w-4 ${isExportingPdf ? 'animate-spin' : ''}`}
              />
              <span>{isExportingPdf ? ui.loading.exporting : ui.common.actions.exportPdf}</span>
            </button>
          </div>
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={tableColumns}
        keyExtractor={(r) => r.id}
        currentPage={page}
        pageSize={10}
        onPageChange={setPage}
      />
    </div>
  );
}
