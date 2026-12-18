import type { ReactNode } from 'react';
import { EmptyState } from '../feedback/EmptyState';
import { Pagination } from './Pagination';

export interface TableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
  widthClass?: string;
}

interface DataTableProps<T> {
  data: T[];
  columns: TableColumn<T>[];
  keyExtractor: (row: T) => string;
  currentPage?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  currentPage = 1,
  pageSize = 10,
  onPageChange,
}: DataTableProps<T>) {
  if (data.length === 0) {
    return <EmptyState />;
  }

  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const sliced = onPageChange
    ? data.slice((safePage - 1) * pageSize, safePage * pageSize)
    : data;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="w-full overflow-x-hidden">
        <table className="w-full table-fixed divide-y divide-slate-200 text-left text-sm tabular-nums">
          <thead className="bg-slate-50">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-3 py-3 text-xs font-semibold tracking-wide text-slate-600 whitespace-nowrap ${col.widthClass ?? ''} ${col.className ?? ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {sliced.map((row) => (
              <tr key={keyExtractor(row)} className="hover:bg-slate-50/80">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`overflow-hidden px-3 py-3 align-middle text-slate-800 ${col.widthClass ?? ''} ${col.className ?? ''}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {onPageChange && (
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={data.length}
          pageSize={pageSize}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
