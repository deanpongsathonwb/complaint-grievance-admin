import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/feedback/EmptyState';
import {
  SkeletonCards,
  SkeletonTable,
} from '../../components/feedback/LoadingState';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useUiStore } from '../../stores/ui.store';
import {
  buildCsvContent,
  buildExcelWorkbookBytes,
  triggerFileDownload,
  type ExportHeadersConfig,
} from '../../utils/export';
import { getCurrentDateTimeText, getTodayIsoDate } from '../../utils/format';
import {
  buildReportingSnapshot,
  filterDailySummary,
  filterStudentReport,
} from '../../utils/reporting';

type ReportTab = 'classroom' | 'daily' | 'student';

export function AdminOverviewPage() {
  const classrooms = useAppStore((state) => state.classrooms);
  const students = useAppStore((state) => state.students);
  const settings = useAppStore((state) => state.settings);
  const attendanceRecords = useAppStore((state) => state.attendanceRecords);
  const evidenceSubmissions = useAppStore((state) => state.evidenceSubmissions);
  const isHydrated = useAppStore((state) => state.isHydrated);
  const showToast = useUiStore((state) => state.showToast);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [classroomFilter, setClassroomFilter] = useState('');
  const [activeTab, setActiveTab] = useState<ReportTab>('classroom');
  const [isSyncing, setIsSyncing] = useState(false);

  const snapshot = useMemo(
    () =>
      buildReportingSnapshot(
        classrooms,
        students,
        attendanceRecords,
        evidenceSubmissions,
        getCurrentDateTimeText()
      ),
    [classrooms, students, attendanceRecords, evidenceSubmissions]
  );

  const filteredDaily = useMemo(
    () =>
      filterDailySummary(snapshot.dailySummary, {
        startDate,
        endDate,
        classroomId: classroomFilter,
      }),
    [snapshot.dailySummary, startDate, endDate, classroomFilter]
  );

  const filteredStudents = useMemo(
    () => filterStudentReport(snapshot.studentReport, classroomFilter),
    [snapshot.studentReport, classroomFilter]
  );

  const filteredEvidence = useMemo(() => {
    if (!classroomFilter) return snapshot.evidenceSummary;
    return snapshot.evidenceSummary.filter(
      (e) => e.classroomId === classroomFilter
    );
  }, [snapshot.evidenceSummary, classroomFilter]);

  const kpis = useMemo(() => {
    const present = filteredDaily.reduce((s, r) => s + r.presentCount, 0);
    const late = filteredDaily.reduce((s, r) => s + r.lateCount, 0);
    const absent = filteredDaily.reduce((s, r) => s + r.absentCount, 0);
    const leave = filteredDaily.reduce((s, r) => s + r.leaveCount, 0);
    const totalRecorded = present + late + absent + leave;
    const rate =
      totalRecorded > 0 ? Math.round(((present + late) / totalRecorded) * 100) : 0;
    const pendingEvidence = filteredEvidence.reduce(
      (s, e) => s + e.pendingCount,
      0
    );
    const approvedEvidence = filteredEvidence.reduce(
      (s, e) => s + e.approvedCount,
      0
    );
    const rejectedEvidence = filteredEvidence.reduce(
      (s, e) => s + e.rejectedCount,
      0
    );
    const totalStudents = classroomFilter
      ? students.filter((s) => s.classroomId === classroomFilter).length
      : students.length;

    return {
      totalStudents,
      totalClassrooms: classrooms.length,
      rate,
      pendingEvidence,
      approvedEvidence,
      rejectedEvidence,
    };
  }, [filteredDaily, filteredEvidence, classroomFilter, students, classrooms]);

  const classroomAggregates = useMemo(() => {
    const targetClassrooms = classroomFilter
      ? classrooms.filter((c) => c.id === classroomFilter)
      : classrooms;

    return targetClassrooms.map((cls) => {
      const rows = filteredDaily.filter((d) => d.classroomId === cls.id);
      const ev = filteredEvidence.find((e) => e.classroomId === cls.id);
      const present = rows.reduce((s, r) => s + r.presentCount, 0);
      const late = rows.reduce((s, r) => s + r.lateCount, 0);
      const absent = rows.reduce((s, r) => s + r.absentCount, 0);
      const leave = rows.reduce((s, r) => s + r.leaveCount, 0);
      const recorded = present + late + absent + leave;
      const rate =
        recorded > 0 ? Math.round(((present + late) / recorded) * 100) : 0;

      return {
        classroomId: cls.id,
        classroomName: cls.name,
        totalStudents: students.filter((s) => s.classroomId === cls.id).length,
        present,
        late,
        absentLeave: absent + leave,
        rate,
        pendingEvidence: ev?.pendingCount ?? 0,
      };
    });
  }, [classrooms, classroomFilter, filteredDaily, filteredEvidence, students]);

  const exportHeaders: ExportHeadersConfig = {
    reportTitle: `${UI.system.name} - ${UI.adminOverview.pageTitle}`,
    reportMeta: `${settings.systemOwner} | ${UI.common.academicYearLabel} ${settings.academicYear} ${UI.common.slashSeparator} ${UI.common.semesterLabel} ${settings.semester} | ${getCurrentDateTimeText()}`,
    sheetSummaryName: UI.adminOverview.excelSheetSummary,
    sheetStudentsName: UI.adminOverview.excelSheetStudents,
    totalLabel: UI.adminOverview.excelTotalLabel,
    date: UI.adminOverview.colDate,
    classroom: UI.adminOverview.colClassroom,
    totalStudents: UI.adminOverview.colTotalStudents,
    present: UI.adminOverview.colPresent,
    late: UI.adminOverview.colLate,
    absent: UI.attendanceStatus.absent,
    leave: UI.attendanceStatus.leave,
    attendanceRate: UI.adminOverview.colAttendanceRate,
    studentCode: UI.adminOverview.colStudentCode,
    studentName: UI.adminOverview.colStudentName,
    totalRecorded: UI.adminOverview.colTotalRecorded,
    evidenceCount: UI.adminOverview.colEvidenceCount,
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(filteredDaily, exportHeaders);
    triggerFileDownload(
      csv,
      `attendance-report-${getTodayIsoDate()}.csv`,
      'text/csv;charset=utf-8;'
    );
    showToast(UI.adminOverview.exportSuccess, 'success');
  };

  const handleExportExcel = () => {
    const xlsxBytes = buildExcelWorkbookBytes(
      filteredDaily,
      filteredStudents,
      exportHeaders
    );
    triggerFileDownload(
      xlsxBytes as unknown as BlobPart,
      `attendance-report-${getTodayIsoDate()}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    showToast(UI.adminOverview.exportSuccess, 'success');
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      showToast(UI.adminOverview.syncSuccess, 'success');
    } finally {
      setIsSyncing(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="space-y-6">
        <SkeletonCards />
        <SkeletonTable />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">
            {UI.adminOverview.totalStudentsLabel}
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {kpis.totalStudents} {UI.common.peopleUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">
            {UI.adminOverview.totalClassroomsLabel}
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {kpis.totalClassrooms} {UI.common.itemUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">
            {UI.adminOverview.todayAttendanceRateLabel}
          </div>
          <div className="mt-1 text-2xl font-bold text-blue-700">
            {kpis.rate}
            {UI.common.percentUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">
            {UI.adminOverview.pendingEvidenceLabel}
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-600">
            {kpis.pendingEvidence} {UI.common.itemUnit}
          </div>
        </Card>
      </div>

      {/* Filters & Export Toolbar */}
      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.adminOverview.startDateLabel}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.adminOverview.endDateLabel}
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.adminOverview.classroomFilterLabel}
              </label>
              <select
                value={classroomFilter}
                onChange={(e) => setClassroomFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">{UI.common.all}</option>
                {classrooms.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>
            {(startDate || endDate || classroomFilter) && (
              <Button
                variant="secondary"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  setClassroomFilter('');
                }}
              >
                {UI.common.reset}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              isLoading={isSyncing}
              loadingText={UI.loading.syncing}
              onClick={handleSyncNow}
            >
              {UI.adminOverview.syncNowButton}
            </Button>
            <Button variant="secondary" onClick={handleExportCsv}>
              {UI.adminOverview.exportCsvButton}
            </Button>
            <Button onClick={handleExportExcel}>
              {UI.adminOverview.exportExcelButton}
            </Button>
          </div>
        </div>
      </Card>

      {/* Interactive Analytics Charts & Sync Reconciliation Panel */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="col-span-2 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            {UI.adminOverview.chartAttendanceTitle}
          </h2>
          <div className="space-y-3">
            {classroomAggregates.map((item) => (
              <div key={item.classroomId} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>{item.classroomName}</span>
                  <span>
                    {item.rate}
                    {UI.common.percentUnit}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-700 transition-all duration-300"
                    style={{ width: `${item.rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              {UI.adminOverview.chartEvidenceTitle}
            </h2>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">{UI.evidenceStatus.pending}</span>
                <span className="font-semibold text-amber-600">
                  {kpis.pendingEvidence} {UI.common.itemUnit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{UI.evidenceStatus.approved}</span>
                <span className="font-semibold text-emerald-700">
                  {kpis.approvedEvidence} {UI.common.itemUnit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">{UI.evidenceStatus.rejected}</span>
                <span className="font-semibold text-red-600">
                  {kpis.rejectedEvidence} {UI.common.itemUnit}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 border-t border-slate-200 pt-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                {UI.adminOverview.syncStatusTitle}
              </span>
              <Badge
                tone={snapshot.checkpoint.reconciled ? 'success' : 'danger'}
              >
                {snapshot.checkpoint.reconciled
                  ? UI.adminOverview.reconciledLabel
                  : UI.adminOverview.notReconciledLabel}
              </Badge>
            </div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>{UI.adminOverview.lastSyncLabel}</span>
              <span>{snapshot.checkpoint.lastSyncAt || UI.common.dashPlaceholder}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>{UI.adminOverview.invalidRecordsLabel}</span>
              <span>
                {snapshot.checkpoint.invalidRecordCount} {UI.common.itemUnit}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Drill-down Report Tabs */}
      <Card className="overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3">
          <Button
            size="sm"
            variant={activeTab === 'classroom' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('classroom')}
          >
            {UI.adminOverview.tabClassroomSummary}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'daily' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('daily')}
          >
            {UI.adminOverview.tabDailySummary}
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'student' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('student')}
          >
            {UI.adminOverview.tabStudentReport}
          </Button>
        </div>

        {activeTab === 'classroom' &&
          (classroomAggregates.length === 0 ? (
            <EmptyState />
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">{UI.adminOverview.colClassroom}</th>
                  <th className="px-4 py-3">
                    {UI.adminOverview.colTotalStudents}
                  </th>
                  <th className="px-4 py-3">{UI.adminOverview.colPresent}</th>
                  <th className="px-4 py-3">{UI.adminOverview.colLate}</th>
                  <th className="px-4 py-3">
                    {UI.adminOverview.colAbsentLeave}
                  </th>
                  <th className="px-4 py-3">
                    {UI.adminOverview.colAttendanceRate}
                  </th>
                  <th className="px-4 py-3">
                    {UI.adminOverview.colPendingEvidence}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {classroomAggregates.map((row) => (
                  <tr key={row.classroomId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {row.classroomName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.totalStudents} {UI.common.peopleUnit}
                    </td>
                    <td className="px-4 py-3 text-emerald-700 font-medium">
                      {row.present} {UI.common.itemUnit}
                    </td>
                    <td className="px-4 py-3 text-amber-600 font-medium">
                      {row.late} {UI.common.itemUnit}
                    </td>
                    <td className="px-4 py-3 text-red-600 font-medium">
                      {row.absentLeave} {UI.common.itemUnit}
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-700">
                      {row.rate}
                      {UI.common.percentUnit}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.pendingEvidence} {UI.common.itemUnit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}

        {activeTab === 'daily' &&
          (filteredDaily.length === 0 ? (
            <EmptyState />
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">{UI.adminOverview.colDate}</th>
                  <th className="px-4 py-3">{UI.adminOverview.colClassroom}</th>
                  <th className="px-4 py-3">{UI.adminOverview.colPresent}</th>
                  <th className="px-4 py-3">{UI.adminOverview.colLate}</th>
                  <th className="px-4 py-3">{UI.attendanceStatus.absent}</th>
                  <th className="px-4 py-3">{UI.attendanceStatus.leave}</th>
                  <th className="px-4 py-3">
                    {UI.adminOverview.colAttendanceRate}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredDaily.map((row) => (
                  <tr key={row.summaryKey} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-700">{row.date}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {row.classroomName}
                    </td>
                    <td className="px-4 py-3 text-emerald-700 font-medium">
                      {row.presentCount}
                    </td>
                    <td className="px-4 py-3 text-amber-600 font-medium">
                      {row.lateCount}
                    </td>
                    <td className="px-4 py-3 text-red-600 font-medium">
                      {row.absentCount}
                    </td>
                    <td className="px-4 py-3 text-blue-700 font-medium">
                      {row.leaveCount}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.attendanceRate}
                      {UI.common.percentUnit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}

        {activeTab === 'student' &&
          (filteredStudents.length === 0 ? (
            <EmptyState />
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">{UI.adminOverview.colStudentCode}</th>
                  <th className="px-4 py-3">{UI.adminOverview.colStudentName}</th>
                  <th className="px-4 py-3">{UI.adminOverview.colClassroom}</th>
                  <th className="px-4 py-3">
                    {UI.adminOverview.colTotalRecorded}
                  </th>
                  <th className="px-4 py-3">{UI.adminOverview.colPresent}</th>
                  <th className="px-4 py-3">{UI.adminOverview.colLate}</th>
                  <th className="px-4 py-3">
                    {UI.adminOverview.colAttendanceRate}
                  </th>
                  <th className="px-4 py-3">
                    {UI.adminOverview.colEvidenceCount}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredStudents.map((stu) => (
                  <tr key={stu.studentId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-700">
                      {stu.studentCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {stu.studentName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {stu.classroomName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {stu.totalRecorded}
                    </td>
                    <td className="px-4 py-3 text-emerald-700 font-medium">
                      {stu.presentCount}
                    </td>
                    <td className="px-4 py-3 text-amber-600 font-medium">
                      {stu.lateCount}
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-700">
                      {stu.attendanceRate}
                      {UI.common.percentUnit}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {stu.evidenceCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
      </Card>
    </div>
  );
}
