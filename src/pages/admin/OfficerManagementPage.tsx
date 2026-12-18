import { useMemo, useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import type { UserRecord } from '../../types/common.types';
import { resolveImageById } from '../../utils/images';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

export default function OfficerManagementPage() {
  const users = useAppStore((s) => s.users);
  const departments = useAppStore((s) => s.departments);
  const complaints = useAppStore((s) => s.complaints);
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);

  const officers = useMemo(() => {
    return users.filter((u) => {
      if (u.role === 'admin') return false;
      if (deptFilter && u.departmentId !== deptFilter) return false;
      return true;
    });
  }, [users, deptFilter]);

  const columns: TableColumn<UserRecord>[] = [
    {
      key: 'fullName',
      header: ui.managementPages.users.fullNameLabel,
      widthClass: 'w-auto',
      render: (row) => {
        const avatar = resolveImageById(row.avatarId);
        return (
          <div className="flex items-center gap-3 overflow-hidden">
            {avatar && (
              <img
                src={avatar.url}
                alt={row.fullName}
                className="h-8 w-8 shrink-0 rounded-full object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-900">{row.fullName}</p>
              <p className="truncate text-xs text-slate-500">{row.position}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'role',
      header: ui.managementPages.users.roleLabel,
      widthClass: 'w-[18%]',
      className: 'hidden md:table-cell',
      render: (row) => <p className="truncate text-xs text-slate-700">{ui.roles[row.role]}</p>,
    },
    {
      key: 'department',
      header: ui.managementPages.users.departmentLabel,
      widthClass: 'w-[22%]',
      className: 'hidden lg:table-cell',
      render: (row) => (
        <p className="truncate text-xs text-slate-600">
          {departments.find((d) => d.id === row.departmentId)?.name ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'workload',
      header: ui.managementPages.officers.workloadColumn,
      widthClass: 'w-[140px]',
      render: (row) => {
        const activeCount = complaints.filter(
          (c) =>
            c.assignedOfficerId === row.id &&
            !['completed', 'rejected', 'closed'].includes(c.status)
        ).length;
        return (
          <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-800 whitespace-nowrap">
            {activeCount} {ui.common.labels.items}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: ui.managementPages.users.statusLabel,
      widthClass: 'w-[105px]',
      className: 'hidden sm:table-cell',
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
            row.status === 'active'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {ui.common.labels[row.status]}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <p className="text-sm text-slate-600">{ui.managementPages.officers.subtitle}</p>
        <select
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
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
      </div>

      <DataTable
        data={officers}
        columns={columns}
        keyExtractor={(r) => r.id}
        currentPage={page}
        pageSize={10}
        onPageChange={setPage}
      />
    </div>
  );
}
