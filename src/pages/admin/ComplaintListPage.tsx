import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import type { ComplaintRecord, ComplaintStatus } from '../../types/common.types';
import { formatThaiDate, isOverdue } from '../../utils/date';
import { PriorityBadge } from '../../components/common/PriorityBadge';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

export default function ComplaintListPage() {
  const complaints = useAppStore((s) => s.complaints);
  const categories = useAppStore((s) => s.categories);
  const departments = useAppStore((s) => s.departments);
  const users = useAppStore((s) => s.users);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints
      .filter((c) => {
        if (q) {
          const hit =
            c.trackingNumber.toLowerCase().includes(q) ||
            c.title.toLowerCase().includes(q) ||
            c.reporterName.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (statusFilter && c.status !== statusFilter) return false;
        if (categoryFilter && c.categoryId !== categoryFilter) return false;
        if (departmentFilter && c.departmentId !== departmentFilter) return false;
        if (dateFrom && c.createdAt.slice(0, 10) < dateFrom) return false;
        if (dateTo && c.createdAt.slice(0, 10) > dateTo) return false;
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [complaints, search, statusFilter, categoryFilter, departmentFilter, dateFrom, dateTo]);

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
      widthClass: 'w-[14%]',
      className: 'hidden xl:table-cell',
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
      key: 'department',
      header: ui.complaintsPage.columns.department,
      widthClass: 'w-[14%]',
      className: 'hidden lg:table-cell',
      render: (row) => (
        <p className="truncate text-xs text-slate-600">
          {departments.find((d) => d.id === row.departmentId)?.name ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'assignedOfficer',
      header: ui.complaintsPage.columns.assignedOfficer,
      widthClass: 'w-[13%]',
      className: 'hidden xl:table-cell',
      render: (row) => (
        <p className="truncate text-xs text-slate-600">
          {users.find((u) => u.id === row.assignedOfficerId)?.fullName ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'createdAt',
      header: ui.complaintsPage.columns.createdAt,
      widthClass: 'w-[105px]',
      className: 'hidden md:table-cell',
      render: (row) => (
        <span className="block truncate text-xs text-slate-600">
          {formatThaiDate(row.createdAt)}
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
          className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 whitespace-nowrap hover:bg-blue-100"
        >
          {ui.common.actions.viewDetail}
        </Link>
      ),
    },
  ];

  const handleReset = () => {
    setSearch('');
    setStatusFilter('');
    setCategoryFilter('');
    setDepartmentFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
        <input
          type="text"
          autoComplete="off"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={ui.complaintsPage.filters.searchPlaceholder}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 lg:col-span-2"
        />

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

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">
            {ui.complaintsPage.filters.categoryLabel}: {ui.common.labels.all}
          </option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={departmentFilter}
          onChange={(e) => {
            setDepartmentFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">
            {ui.complaintsPage.filters.departmentLabel}: {ui.common.labels.all}
          </option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleReset}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {ui.common.actions.reset}
        </button>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:col-span-2">
          <span className="text-xs text-slate-500 whitespace-nowrap">
            {ui.complaintsPage.filters.dateFrom}
          </span>
          <input
            type="date"
            min="1900-01-01"
            max="9999-12-31"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <span className="text-xs text-slate-500 whitespace-nowrap">
            {ui.complaintsPage.filters.dateTo}
          </span>
          <input
            type="date"
            min="1900-01-01"
            max="9999-12-31"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(row) => row.id}
        currentPage={page}
        pageSize={10}
        onPageChange={setPage}
      />
    </div>
  );
}
