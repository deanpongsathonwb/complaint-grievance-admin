import { useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { CategoryRecord } from '../../types/common.types';
import { AppIcon } from '../../components/common/AppIcon';
import { Modal } from '../../components/dialogs/Modal';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

export default function CategoryManagementPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const categories = useAppStore((s) => s.categories);
  const departments = useAppStore((s) => s.departments);
  const saveCategory = useAppStore((s) => s.saveCategory);
  const addToast = useUiStore((s) => s.addToast);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [typeCode, setTypeCode] = useState('INFRA');
  const [typeName, setTypeName] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [defaultDepartmentId, setDefaultDepartmentId] = useState(departments[0]?.id ?? '');
  const [slaDays, setSlaDays] = useState(15);
  const [isActive, setIsActive] = useState(true);

  const openCreate = () => {
    setEditingId(undefined);
    setTypeCode('INFRA');
    setTypeName('');
    setName('');
    setDescription('');
    setDefaultDepartmentId(departments[0]?.id ?? '');
    setSlaDays(15);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryRecord) => {
    setEditingId(cat.id);
    setTypeCode(cat.typeCode);
    setTypeName(cat.typeName);
    setName(cat.name);
    setDescription(cat.description);
    setDefaultDepartmentId(cat.defaultDepartmentId);
    setSlaDays(cat.slaDays);
    setIsActive(cat.isActive);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!currentUser || !name.trim() || !typeName.trim()) return;
    saveCategory(
      {
        id: editingId,
        typeCode: typeCode.trim(),
        typeName: typeName.trim(),
        name: name.trim(),
        description: description.trim(),
        defaultDepartmentId,
        slaDays: Number(slaDays) || 15,
        iconKey: 'fileText',
        isActive,
      },
      { id: currentUser.id, fullName: currentUser.fullName, role: currentUser.role }
    );
    addToast(ui.managementPages.categories.savedToast, 'success');
    setModalOpen(false);
  };

  const columns: TableColumn<CategoryRecord>[] = [
    {
      key: 'typeName',
      header: ui.managementPages.categories.typeNameLabel,
      widthClass: 'w-[22%]',
      className: 'hidden md:table-cell',
      render: (row) => <p className="truncate text-xs font-semibold text-blue-800">{row.typeName}</p>,
    },
    {
      key: 'name',
      header: ui.managementPages.categories.nameLabel,
      widthClass: 'w-auto',
      render: (row) => (
        <div className="overflow-hidden">
          <p className="truncate font-medium text-slate-900">{row.name}</p>
          <p className="truncate text-xs text-slate-500">{row.description}</p>
        </div>
      ),
    },
    {
      key: 'department',
      header: ui.managementPages.categories.departmentLabel,
      widthClass: 'w-[22%]',
      className: 'hidden lg:table-cell',
      render: (row) => (
        <p className="truncate text-xs text-slate-600">
          {departments.find((d) => d.id === row.defaultDepartmentId)?.name ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'slaDays',
      header: ui.managementPages.categories.slaLabel,
      widthClass: 'w-[140px]',
      className: 'hidden sm:table-cell',
      render: (row) => (
        <span className="block truncate text-sm font-semibold text-slate-800">
          {row.slaDays} {ui.common.labels.daysUnit}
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
          <span>{ui.managementPages.categories.addButton}</span>
        </button>
      </div>

      <DataTable data={categories} columns={columns} keyExtractor={(r) => r.id} />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
        <h2 className="text-lg font-bold text-slate-900">
              {editingId
                ? ui.managementPages.categories.editTitle
                : ui.managementPages.categories.createTitle}
            </h2>
            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.managementPages.categories.typeCodeLabel}
                  </label>
                  <input
                    type="text"
                    value={typeCode}
                    onChange={(e) => setTypeCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.managementPages.categories.slaLabel}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={slaDays}
                    onChange={(e) => setSlaDays(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.categories.typeNameLabel}
                </label>
                <input
                  type="text"
                  value={typeName}
                  onChange={(e) => setTypeName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.categories.nameLabel}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.categories.departmentLabel}
                </label>
                <select
                  value={defaultDepartmentId}
                  onChange={(e) => setDefaultDepartmentId(e.target.value)}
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
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.categories.descriptionLabel}
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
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
