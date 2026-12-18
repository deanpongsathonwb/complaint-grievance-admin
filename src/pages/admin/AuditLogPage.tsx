import { useMemo, useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import type { AuditLogRecord } from '../../types/common.types';
import { formatThaiDateTime } from '../../utils/date';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

export default function AuditLogPage() {
  const auditLogs = useAppStore((s) => s.auditLogs);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...auditLogs]
      .filter((log) => {
        if (!q) return true;
        return (
          log.actorName.toLowerCase().includes(q) ||
          log.action.toLowerCase().includes(q) ||
          log.summary.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [auditLogs, search]);

  const columns: TableColumn<AuditLogRecord>[] = [
    {
      key: 'createdAt',
      header: ui.managementPages.auditLogs.timeColumn,
      widthClass: 'w-[140px]',
      render: (row) => (
        <span className="block truncate text-xs text-slate-600">
          {formatThaiDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actorName',
      header: ui.managementPages.auditLogs.actorColumn,
      widthClass: 'w-[18%]',
      className: 'hidden sm:table-cell',
      render: (row) => <p className="truncate font-medium text-slate-900">{row.actorName}</p>,
    },
    {
      key: 'actorRole',
      header: ui.managementPages.auditLogs.roleColumn,
      widthClass: 'w-[16%]',
      className: 'hidden lg:table-cell',
      render: (row) => <p className="truncate text-xs text-slate-600">{ui.roles[row.actorRole]}</p>,
    },
    {
      key: 'action',
      header: ui.managementPages.auditLogs.actionColumn,
      widthClass: 'w-[140px]',
      className: 'hidden md:table-cell',
      render: (row) => (
        <span className="inline-block max-w-full truncate rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
          {row.action}
        </span>
      ),
    },
    {
      key: 'summary',
      header: ui.managementPages.auditLogs.summaryColumn,
      widthClass: 'w-auto',
      render: (row) => <p className="truncate text-sm text-slate-700">{row.summary}</p>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <input
          type="text"
          autoComplete="off"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={ui.common.labels.searchPlaceholder}
          className="w-full max-w-md rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        currentPage={page}
        pageSize={15}
        onPageChange={setPage}
      />
    </div>
  );
}
