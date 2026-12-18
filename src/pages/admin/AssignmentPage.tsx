import { useState } from 'react';
import { Link } from 'react-router-dom';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { ComplaintRecord } from '../../types/common.types';
import { formatThaiDate } from '../../utils/date';
import { PriorityBadge } from '../../components/common/PriorityBadge';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/dialogs/Modal';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

export default function AssignmentPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const complaints = useAppStore((s) => s.complaints);
  const departments = useAppStore((s) => s.departments).filter((d) => d.isActive);
  const categories = useAppStore((s) => s.categories);
  const users = useAppStore((s) => s.users);
  const assignComplaint = useAppStore((s) => s.assignComplaint);
  const addToast = useUiStore((s) => s.addToast);

  const [page, setPage] = useState(1);
  const [targetComplaint, setTargetComplaint] = useState<ComplaintRecord | null>(null);
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedOfficerId, setSelectedOfficerId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  const assignableComplaints = complaints
    .filter((c) => ['pending_intake', 'accepted', 'investigating'].includes(c.status))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const openAssignModal = (row: ComplaintRecord) => {
    const cat = categories.find((c) => c.id === row.categoryId);
    const defaultDept = row.departmentId ?? cat?.defaultDepartmentId ?? departments[0]?.id ?? '';
    const defaultDue =
      row.dueDate?.slice(0, 10) ??
      new Date(Date.now() + (cat?.slaDays ?? 15) * 86400000).toISOString().slice(0, 10);

    setTargetComplaint(row);
    setSelectedDeptId(defaultDept);
    setSelectedOfficerId(row.assignedOfficerId ?? '');
    setDueDate(defaultDue);
    setNote('');
  };

  const deptOfficers = users.filter(
    (u) =>
      u.role === 'assigned_officer' &&
      u.status === 'active' &&
      (!selectedDeptId || u.departmentId === selectedDeptId)
  );

  const handleAssignSubmit = () => {
    if (!targetComplaint || !currentUser || !selectedDeptId || !selectedOfficerId) return;
    assignComplaint(
      targetComplaint.id,
      selectedDeptId,
      selectedOfficerId,
      dueDate ? new Date(dueDate).toISOString() : '',
      note.trim(),
      {
        id: currentUser.id,
        fullName: currentUser.fullName,
        role: currentUser.role,
      }
    );
    addToast(ui.complaintDetailPage.modals.assignSuccess, 'success');
    setTargetComplaint(null);
  };

  const columns: TableColumn<ComplaintRecord>[] = [
    {
      key: 'trackingNumber',
      header: ui.complaintsPage.columns.trackingNumber,
      widthClass: 'w-[135px]',
      render: (row) => (
        <span className="block truncate font-semibold text-blue-800">{row.trackingNumber}</span>
      ),
    },
    {
      key: 'title',
      header: ui.complaintsPage.columns.title,
      widthClass: 'w-auto',
      render: (row) => <p className="truncate text-sm text-slate-900">{row.title}</p>,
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
      className: 'hidden md:table-cell',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'department',
      header: ui.complaintsPage.columns.department,
      widthClass: 'w-[18%]',
      className: 'hidden lg:table-cell',
      render: (row) => (
        <p className="truncate text-xs text-slate-600">
          {departments.find((d) => d.id === row.departmentId)?.name ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'createdAt',
      header: ui.complaintsPage.columns.createdAt,
      widthClass: 'w-[105px]',
      className: 'hidden xl:table-cell',
      render: (row) => (
        <span className="block truncate text-xs text-slate-600">
          {formatThaiDate(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: ui.complaintsPage.columns.actions,
      widthClass: 'w-[185px]',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openAssignModal(row)}
            className="rounded-lg bg-blue-800 px-2.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-blue-900"
          >
            {ui.adminNav.assignments}
          </button>
          <Link
            to={`/admin/complaints/${row.id}`}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
          >
            {ui.common.actions.viewDetail}
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <DataTable
        data={assignableComplaints}
        columns={columns}
        keyExtractor={(r) => r.id}
        currentPage={page}
        pageSize={10}
        onPageChange={setPage}
      />

      <Modal isOpen={Boolean(targetComplaint)} onClose={() => setTargetComplaint(null)}>
        {targetComplaint && (
          <>
            <h2 className="text-lg font-bold text-slate-900">
              {ui.complaintDetailPage.modals.assignTitle}
            </h2>
            <p className="mt-1 text-xs font-medium text-blue-800">
              {targetComplaint.trackingNumber} - {targetComplaint.title}
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.departmentLabel}
                </label>
                <select
                  value={selectedDeptId}
                  onChange={(e) => {
                    setSelectedDeptId(e.target.value);
                    setSelectedOfficerId('');
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.officerLabel}
                </label>
                <select
                  value={selectedOfficerId}
                  onChange={(e) => setSelectedOfficerId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{ui.common.labels.none}</option>
                  {deptOfficers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.dueDateLabel}
                </label>
                <input
                  type="date"
                  min="1900-01-01"
                  max="9999-12-31"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.assignNoteLabel}
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setTargetComplaint(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {ui.common.actions.cancel}
              </button>
              <button
                type="button"
                disabled={!selectedDeptId || !selectedOfficerId}
                onClick={handleAssignSubmit}
                className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
              >
                {ui.common.actions.confirm}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
