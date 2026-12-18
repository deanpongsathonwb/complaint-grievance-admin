import { useState } from 'react';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { UserRecord, UserRole, UserStatus } from '../../types/common.types';
import { AppIcon } from '../../components/common/AppIcon';
import { Modal } from '../../components/dialogs/Modal';
import { DataTable, type TableColumn } from '../../components/tables/DataTable';

export default function UserManagementPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const users = useAppStore((s) => s.users);
  const departments = useAppStore((s) => s.departments);
  const saveUser = useAppStore((s) => s.saveUser);
  const addToast = useUiStore((s) => s.addToast);

  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('123456');
  const [role, setRole] = useState<UserRole>('assigned_officer');
  const [departmentId, setDepartmentId] = useState('');
  const [position, setPosition] = useState('');
  const [status, setStatus] = useState<UserStatus>('active');

  const openCreate = () => {
    setEditingId(undefined);
    setUsername('');
    setFullName('');
    setEmail('');
    setPhone('');
    setPassword('123456');
    setRole('assigned_officer');
    setDepartmentId(departments[0]?.id ?? '');
    setPosition('');
    setStatus('active');
    setModalOpen(true);
  };

  const openEdit = (u: UserRecord) => {
    setEditingId(u.id);
    setUsername(u.username);
    setFullName(u.fullName);
    setEmail(u.email);
    setPhone(u.phone);
    setPassword(u.password);
    setRole(u.role);
    setDepartmentId(u.departmentId ?? '');
    setPosition(u.position);
    setStatus(u.status);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!currentUser || !username.trim() || !fullName.trim()) return;
    saveUser(
      {
        id: editingId,
        username: username.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: password || '123456',
        mustChangePassword: false,
        role,
        departmentId: departmentId || null,
        position: position.trim(),
        status,
        avatarId: 'avatar-01',
      },
      { id: currentUser.id, fullName: currentUser.fullName, role: currentUser.role }
    );
    addToast(ui.managementPages.users.savedToast, 'success');
    setModalOpen(false);
  };

  const columns: TableColumn<UserRecord>[] = [
    {
      key: 'username',
      header: ui.managementPages.users.usernameLabel,
      widthClass: 'w-[120px]',
      render: (row) => <span className="block truncate font-semibold text-blue-800">{row.username}</span>,
    },
    {
      key: 'fullName',
      header: ui.managementPages.users.fullNameLabel,
      widthClass: 'w-auto',
      render: (row) => (
        <div className="overflow-hidden">
          <p className="truncate font-medium text-slate-900">{row.fullName}</p>
          <p className="truncate text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: ui.managementPages.users.roleLabel,
      widthClass: 'w-[17%]',
      className: 'hidden md:table-cell',
      render: (row) => <p className="truncate text-xs text-slate-700">{ui.roles[row.role]}</p>,
    },
    {
      key: 'department',
      header: ui.managementPages.users.departmentLabel,
      widthClass: 'w-[20%]',
      className: 'hidden lg:table-cell',
      render: (row) => (
        <p className="truncate text-xs text-slate-600">
          {departments.find((d) => d.id === row.departmentId)?.name ?? ui.common.labels.none}
        </p>
      ),
    },
    {
      key: 'status',
      header: ui.managementPages.users.statusLabel,
      widthClass: 'w-[110px]',
      className: 'hidden sm:table-cell',
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
            row.status === 'active'
              ? 'bg-emerald-50 text-emerald-700'
              : row.status === 'suspended'
                ? 'bg-rose-50 text-rose-700'
                : 'bg-slate-100 text-slate-600'
          }`}
        >
          {ui.common.labels[row.status]}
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
          <span>{ui.managementPages.users.addButton}</span>
        </button>
      </div>

      <DataTable
        data={users}
        columns={columns}
        keyExtractor={(r) => r.id}
        currentPage={page}
        pageSize={10}
        onPageChange={setPage}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
        <h2 className="text-lg font-bold text-slate-900">
              {editingId
                ? ui.managementPages.users.editTitle
                : ui.managementPages.users.createTitle}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.users.usernameLabel}
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.users.passwordLabel}
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="masked-password-input mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.users.fullNameLabel}
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.users.emailLabel}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.users.phoneLabel}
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
                  {ui.managementPages.users.roleLabel}
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {(Object.keys(ui.roles) as UserRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ui.roles[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.users.statusLabel}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as UserStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {(['active', 'inactive', 'suspended'] as UserStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ui.common.labels[st]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.users.departmentLabel}
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{ui.common.labels.none}</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.managementPages.users.positionLabel}
                </label>
                <input
                  type="text"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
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
