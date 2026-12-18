import { useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { DepartmentRecord } from '../../types/common.types';
import { AppIcon } from '../../components/common/AppIcon';
import { Modal } from '../../components/dialogs/Modal';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

export default function DepartmentManagementPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const departments = useAppStore((s) => s.departments);
  const saveDepartment = useAppStore((s) => s.saveDepartment);
  const addToast = useUiStore((s) => s.addToast);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [headName, setHeadName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setEditingId(undefined);
    setCode('');
    setName('');
    setHeadName('');
    setPhone('');
    setEmail('');
    setDescription('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (dept: DepartmentRecord) => {
    setEditingId(dept.id);
    setCode(dept.code);
    setName(dept.name);
    setHeadName(dept.headName);
    setPhone(dept.phone);
    setEmail(dept.email);
    setDescription(dept.description);
    setIsActive(dept.isActive);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!currentUser || !code.trim() || !name.trim()) return;
    saveDepartment(
      {
        id: editingId,
        code: code.trim(),
        name: name.trim(),
        headName: headName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        description: description.trim(),
        isActive,
      },
      { id: currentUser.id, fullName: currentUser.fullName, role: currentUser.role }
    );
    addToast(ui.managementPages.departments.savedToast, 'success');
    setModalOpen(false);
  };

  const columns: TableColumn<DepartmentRecord>[] = [
    {
      key: 'code',
      header: ui.managementPages.departments.codeLabel,
      widthClass: 'w-[120px]',
      render: (row) => <span className="block truncate font-semibold text-blue-800">{row.code}</span>,
    },
    {
      key: 'name',
      header: ui.managementPages.departments.nameLabel,
      widthClass: 'w-auto',
      render: (row) => (
        <div className="overflow-hidden">
          <p className="truncate font-medium text-slate-900">{row.name}</p>
          <p className="truncate text-xs text-slate-500">{row.description}</p>
        </div>
      ),
    },
    {
      key: 'headName',
      header: ui.managementPages.departments.headLabel,
      widthClass: 'w-[18%]',
      className: 'hidden lg:table-cell',
      render: (row) => <p className="truncate text-sm text-slate-700">{row.headName}</p>,
    },
    {
      key: 'contact',
      header: ui.managementPages.departments.phoneLabel,
      widthClass: 'w-[20%]',
      className: 'hidden md:table-cell',
      render: (row) => (
        <div className="overflow-hidden text-xs text-slate-600">
          <p className="truncate">{row.phone}</p>
          <p className="truncate">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: ui.managementPages.users.statusLabel,
      widthClass: 'w-[100px]',
      className: 'hidden sm:table-cell',
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
            row.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {row.isActive ? ui.common.labels.active : ui.common.labels.inactive}
        </span>
      ),
    },
    {
      key: 'actions',
      header: ui.complaintsPage.columns.actions,
      widthClass: 'w-[95px]',
      render: (row) => (
        <button
          type="button"
          onClick={() => openEdit(row)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
        >
          <AppIcon name="edit" className="h-3.5 w-3.5" />
          <span>{ui.common.actions.edit}</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900"
        >
          <AppIcon name="plus" className="h-4 w-4" />
          <span>{ui.managementPages.departments.addButton}</span>
        </button>
      </div>

      <DataTable data={departments} columns={columns} keyExtractor={(r) => r.id} />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
        <h2 className="text-lg font-bold text-slate-900">
              {editingId
                ? ui.managementPages.departments.editTitle
                : ui.managementPages.departments.createTitle}
            </h2>
            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.managementPages.departments.codeLabel}
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.managementPages.departments.headLabel}
                  </label>
                  <input
                    type="text"
                    value={headName}
                    onChange={(e) => setHeadName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.departments.nameLabel}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.managementPages.departments.phoneLabel}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.managementPages.departments.emailLabel}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.departments.descriptionLabel}
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>{ui.common.labels.active}</span>
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                {ui.common.actions.cancel}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white"
              >
                {ui.common.actions.save}
              </button>
            </div>
      </Modal>
    </div>
  );
}
