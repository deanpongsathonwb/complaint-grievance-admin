import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import type { ComplaintRecord, ComplaintStatus } from '../../types/common.types';
import { formatThaiDate, isOverdue } from '../../utils/date';
import { PriorityBadge } from '../../components/common/PriorityBadge';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

export default function MyTasksPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const complaints = useAppStore((s) => s.complaints);
  const categories = useAppStore((s) => s.categories);

  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const myTasks = useMemo(() => {
    if (!currentUser) return [];
    return complaints
      .filter((c) => {
        if (c.assignedOfficerId !== currentUser.id) return false;
        if (statusFilter && c.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [complaints, currentUser, statusFilter]);

  const columns: TableColumn<ComplaintRecord>[] = [
    {
      key: 'trackingNumber',
      header: ui.complaintsPage.columns.trackingNumber,
      widthClass: 'w-[140px] sm:w-[155px]',
      render: (row) => (
        <div className="flex items-center gap-1.5 overflow-hidden">
          <span className="truncate font-semibold text-blue-800">{row.trackingNumber}</span>
          {isOverdue(row.dueDate, row.status) && (
            <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
              {ui.common.labels.overdueLabel}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'title',
      header: ui.complaintsPage.columns.title,
      widthClass: 'w-auto',
      render: (row) => <p className="truncate text-sm text-slate-900">{row.title}</p>,
    },
    {
      key: 'category',
      header: ui.complaintsPage.columns.category,
      widthClass: 'w-[18%]',
      className: 'hidden lg:table-cell',
      render: (row) => (
        <p className="truncate text-xs text-slate-600">
          {categories.find((c) => c.id === row.categoryId)?.name ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'priority',
      header: ui.complaintsPage.columns.priority,
      widthClass: 'w-[96px]',
      className: 'hidden sm:table-cell',
      render: (row) => <PriorityBadge priority={row.priority} />,
    },
    {
      key: 'status',
      header: ui.complaintsPage.columns.status,
      widthClass: 'w-[140px]',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'dueDate',
      header: ui.complaintsPage.columns.dueDate,
      widthClass: 'w-[105px]',
      className: 'hidden md:table-cell',
      render: (row) => (
        <span className="block truncate text-xs text-slate-600">
          {formatThaiDate(row.dueDate)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: ui.complaintsPage.columns.actions,
      widthClass: 'w-[104px]',
      render: (row) => (
        <Link
          to={`/admin/complaints/${row.id}`}
          className="inline-flex rounded-lg bg-blue-800 px-2.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-blue-900"
        >
          {ui.common.actions.viewDetail}
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">
            {ui.complaintsPage.filters.statusLabel}: {ui.common.labels.all}
          </option>
          {(Object.keys(ui.statuses) as ComplaintStatus[]).map((st) => (
            <option key={st} value={st}>
              {ui.statuses[st].label}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        data={myTasks}
        columns={columns}
        keyExtractor={(r) => r.id}
        currentPage={page}
        pageSize={10}
        onPageChange={setPage}
      />
    </div>
  );
}
