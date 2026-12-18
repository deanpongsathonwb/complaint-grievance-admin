import { Link } from 'react-router-dom';
import type { IconName } from '../../constants/icons';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import type { ComplaintStatus } from '../../types/common.types';
import { formatThaiDate, getBangkokYearMonth, getDiffDays, isOverdue } from '../../utils/date';
import { segmentThaiText } from '../../utils/textWrap';
import { AppIcon } from '../../components/common/AppIcon';
import { StatusBadge } from '../../components/common/StatusBadge';

export default function DashboardPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const allComplaints = useAppStore((s) => s.complaints);
  const categories = useAppStore((s) => s.categories);
  const departments = useAppStore((s) => s.departments);

  const complaints =
    currentUser?.role === 'assigned_officer'
      ? allComplaints.filter((c) => c.assignedOfficerId === currentUser.id)
      : allComplaints;

  const totalCount = complaints.length;
  const newPendingCount = complaints.filter((c) => c.status === 'pending_intake').length;
  const inProgressCount = complaints.filter((c) =>
    ['accepted', 'investigating', 'in_progress', 'proposed_closure'].includes(c.status)
  ).length;
  const completedCount = complaints.filter((c) => c.status === 'completed').length;
  const overdueCount = complaints.filter((c) => isOverdue(c.dueDate, c.status)).length;
  const awaitingInfoCount = complaints.filter((c) => c.status === 'awaiting_info').length;

  const completedItems = complaints.filter((c) => c.status === 'completed' && c.completedAt);
  const avgDays =
    completedItems.length > 0
      ? (
          completedItems.reduce(
            (sum, c) => sum + getDiffDays(c.createdAt, c.completedAt ?? c.updatedAt),
            0
          ) / completedItems.length
        ).toFixed(1)
      : '0';

  const completionRate =
    totalCount > 0 ? ((completedCount / totalCount) * 100).toFixed(1) : '0';

  const statCards: Array<{ label: string; value: number; icon: IconName; color: string }> = [
    {
      label: ui.dashboardPage.cards.total,
      value: totalCount,
      icon: 'clipboardList',
      color: 'bg-blue-50 text-blue-700',
    },
    {
      label: ui.dashboardPage.cards.newPending,
      value: newPendingCount,
      icon: 'clock',
      color: 'bg-amber-50 text-amber-700',
    },
    {
      label: ui.dashboardPage.cards.inProgress,
      value: inProgressCount,
      icon: 'refresh',
      color: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: ui.dashboardPage.cards.completed,
      value: completedCount,
      icon: 'checkCircle',
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: ui.dashboardPage.cards.overdue,
      value: overdueCount,
      icon: 'alertTriangle',
      color: 'bg-rose-50 text-rose-700',
    },
    {
      label: ui.dashboardPage.cards.awaitingInfo,
      value: awaitingInfoCount,
      icon: 'alertCircle',
      color: 'bg-orange-50 text-orange-700',
    },
  ];

  // Category breakdown
  const byCategory = categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    count: complaints.filter((c) => c.categoryId === cat.id).length,
  }));

  // Department breakdown
  const byDepartment = departments.map((dept) => ({
    id: dept.id,
    name: dept.name,
    count: complaints.filter((c) => c.departmentId === dept.id).length,
  }));

  // Monthly trend
  const monthMap = new Map<string, number>();
  complaints.forEach((c) => {
    const ym = getBangkokYearMonth(c.createdAt);
    monthMap.set(ym, (monthMap.get(ym) ?? 0) + 1);
  });
  const monthlyStats = Array.from(monthMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  // Status breakdown
  const statusKeys = Object.keys(ui.statuses) as ComplaintStatus[];
  const byStatus = statusKeys.map((st) => ({
    status: st,
    label: ui.statuses[st].label,
    count: complaints.filter((c) => c.status === st).length,
  }));

  const recentComplaints = [...complaints]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">{card.label}</span>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.color}`}
              >
                <AppIcon name={card.icon} className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
          </div>
        ))}
      </div>

      {/* KPI Metrics Row */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-sm font-semibold text-slate-700">
            {ui.dashboardPage.metrics.avgDaysTitle}
          </p>
          <p className="mt-2 text-3xl font-bold text-blue-900">
            {avgDays}{' '}
            <span className="text-base font-medium text-slate-500">
              {ui.common.labels.daysUnit}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-sm font-semibold text-slate-700">
            {ui.dashboardPage.metrics.completionRateTitle}
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-700">
            {completionRate}
            <span className="text-base font-medium text-slate-500">
              {ui.common.labels.percentUnit}
            </span>
          </p>
        </div>
      </div>

      {/* Analytical Breakdowns */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            {ui.dashboardPage.metrics.byCategoryTitle}
          </h2>
          <div className="mt-4 space-y-3">
            {byCategory.map((item) => {
              const pct = totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0;
              return (
                <div key={item.id}>
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <span className="font-medium leading-snug text-slate-700">
                      {segmentThaiText(item.name)}
                    </span>
                    <span className="shrink-0 font-semibold text-slate-900">{item.count}</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-blue-700" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            {ui.dashboardPage.metrics.byDepartmentTitle}
          </h2>
          <div className="mt-4 space-y-3">
            {byDepartment.map((item) => {
              const pct = totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0;
              return (
                <div key={item.id}>
                  <div className="flex items-start justify-between gap-2 text-xs">
                    <span className="font-medium leading-snug text-slate-700">
                      {segmentThaiText(item.name)}
                    </span>
                    <span className="shrink-0 font-semibold text-slate-900">{item.count}</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            {ui.dashboardPage.metrics.byStatusTitle}
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {byStatus.map((item) => (
              <div
                key={item.status}
                className="rounded-lg border border-slate-100 bg-slate-50 p-3"
              >
                <p className="text-xs leading-snug text-slate-600">
                  {segmentThaiText(item.label)}
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">{item.count}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            {ui.dashboardPage.metrics.monthlyTrendTitle}
          </h2>
          <div className="mt-4 space-y-3">
            {monthlyStats.map(([month, count]) => {
              const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
              return (
                <div key={month}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{month}</span>
                    <span className="font-semibold text-slate-900">
                      {count} {ui.common.labels.items}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${Math.min(100, pct * 2)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Complaints */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            {ui.dashboardPage.metrics.recentComplaintsTitle}
          </h2>
          <Link
            to={
              currentUser?.role === 'assigned_officer'
                ? ROUTES.ADMIN.MY_TASKS
                : ROUTES.ADMIN.COMPLAINTS
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <span>{ui.common.actions.viewAll}</span>
            <AppIcon name="chevronRight" className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-4 w-full overflow-x-hidden">
          <table className="w-full table-fixed divide-y divide-slate-200 text-left text-sm tabular-nums">
            <thead className="bg-slate-50">
              <tr>
                <th className="w-[135px] px-3 py-2 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  {ui.complaintsPage.columns.trackingNumber}
                </th>
                <th className="w-auto px-3 py-2 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  {ui.complaintsPage.columns.title}
                </th>
                <th className="w-[140px] px-3 py-2 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  {ui.complaintsPage.columns.status}
                </th>
                <th className="hidden w-[110px] px-3 py-2 text-xs font-semibold text-slate-600 whitespace-nowrap md:table-cell">
                  {ui.complaintsPage.columns.createdAt}
                </th>
                <th className="w-[100px] px-3 py-2 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  {ui.complaintsPage.columns.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentComplaints.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="overflow-hidden px-3 py-2.5 text-xs font-semibold text-blue-800">
                    <span className="block truncate">{c.trackingNumber}</span>
                  </td>
                  <td className="overflow-hidden px-3 py-2.5 text-sm text-slate-800">
                    <p className="truncate">{c.title}</p>
                  </td>
                  <td className="overflow-hidden px-3 py-2.5">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="hidden overflow-hidden px-3 py-2.5 text-xs text-slate-600 md:table-cell">
                    <span className="block truncate">{formatThaiDate(c.createdAt)}</span>
                  </td>
                  <td className="overflow-hidden px-3 py-2.5">
                    <Link
                      to={`/admin/complaints/${c.id}`}
                      className="text-xs font-semibold text-blue-700 whitespace-nowrap hover:underline"
                    >
                      {ui.common.actions.viewDetail}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
