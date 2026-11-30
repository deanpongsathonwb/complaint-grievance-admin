import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Modal } from '../../components/dialogs/Modal';
import { EmptyState } from '../../components/feedback/EmptyState';
import { SkeletonTable } from '../../components/feedback/LoadingState';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useUiStore } from '../../stores/ui.store';
import type { Student } from '../../types/domain.types';
import {
  studentFormSchema,
  type StudentFormValues,
} from '../../validations/forms/schemas';

export function AdminStudentsPage() {
  const classrooms = useAppStore((state) => state.classrooms);
  const students = useAppStore((state) => state.students);
  const isHydrated = useAppStore((state) => state.isHydrated);
  const searchStudentsWithFallback = useAppStore(
    (state) => state.searchStudentsWithFallback
  );
  const addStudent = useAppStore((state) => state.addStudent);
  const updateStudent = useAppStore((state) => state.updateStudent);
  const deleteStudent = useAppStore((state) => state.deleteStudent);
  const showToast = useUiStore((state) => state.showToast);

  const [classroomFilter, setClassroomFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: {
      studentCode: '',
      fullName: '',
      classroomId: classrooms[0]?.id ?? '',
      guardianPhone: '',
    },
  });

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => (!classroomFilter ? true : s.classroomId === classroomFilter))
      .filter((s) =>
        !q
          ? true
          : s.fullName.trim().toLowerCase().includes(q) ||
            s.studentCode.trim().toLowerCase().includes(q)
      );
  }, [students, classroomFilter, searchQuery]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q && filteredStudents.length === 0) {
      setIsSearching(true);
      void searchStudentsWithFallback(q).finally(() => setIsSearching(false));
    }
  }, [searchQuery, filteredStudents.length, searchStudentsWithFallback]);

  const openAddModal = () => {
    setEditingStudent(null);
    reset({
      studentCode: '',
      fullName: '',
      classroomId: classrooms[0]?.id ?? '',
      guardianPhone: '',
    });
    setIsFormOpen(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    reset({
      studentCode: student.studentCode,
      fullName: student.fullName,
      classroomId: student.classroomId,
      guardianPhone: student.guardianPhone,
    });
    setIsFormOpen(true);
  };

  const onSubmit = async (values: StudentFormValues) => {
    setIsSaving(true);
    try {
      if (editingStudent) {
        await updateStudent(editingStudent.id, values);
      } else {
        await addStudent(values);
      }
      showToast(UI.adminStudents.saveSuccess, 'success');
      setIsFormOpen(false);
    } catch {
      showToast(UI.errors.boundaryMessage, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    setIsDeleting(true);
    try {
      await deleteStudent(deletingStudent.id);
      showToast(UI.adminStudents.deleteSuccess, 'success');
      setDeletingStudent(null);
    } catch {
      showToast(UI.errors.boundaryMessage, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.common.search}
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={UI.adminStudents.searchPlaceholder}
                className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.adminStudents.classroomFilterLabel}
              </label>
              <select
                value={classroomFilter}
                onChange={(e) => setClassroomFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">{UI.common.all}</option>
                {classrooms.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isSearching && (
              <span
                role="status"
                aria-busy="true"
                className="text-xs font-medium text-blue-700"
              >
                {UI.loading.searching}
              </span>
            )}
            <Button onClick={openAddModal}>{UI.adminStudents.addStudentButton}</Button>
          </div>
        </div>
      </Card>

      {!isHydrated ? (
        <SkeletonTable />
      ) : (
        <Card className="overflow-hidden">
        {filteredStudents.length === 0 ? (
          <EmptyState />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">{UI.adminStudents.colStudentCode}</th>
                <th className="px-4 py-3">{UI.adminStudents.colFullName}</th>
                <th className="px-4 py-3">{UI.adminStudents.colClassroom}</th>
                <th className="px-4 py-3">{UI.adminStudents.colGuardianPhone}</th>
                <th className="px-4 py-3">{UI.adminStudents.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredStudents.map((student) => {
                const classroom = classrooms.find(
                  (c) => c.id === student.classroomId
                );
                return (
                  <tr key={student.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-700">
                      {student.studentCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {student.fullName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {classroom?.name ?? UI.common.dashPlaceholder}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {student.guardianPhone}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditModal(student)}
                        >
                          {UI.common.edit}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setDeletingStudent(student)}
                        >
                          {UI.common.delete}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          )}
        </Card>
      )}

      <Modal
        isOpen={isFormOpen}
        title={
          editingStudent
            ? UI.adminStudents.modalEditTitle
            : UI.adminStudents.modalAddTitle
        }
        onClose={() => setIsFormOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={isSaving}
              onClick={() => setIsFormOpen(false)}
            >
              {UI.common.cancel}
            </Button>
            <Button
              type="submit"
              form="student-form"
              isLoading={isSaving}
              loadingText={UI.loading.savingStudent}
            >
              {UI.common.save}
            </Button>
          </>
        }
      >
        <form
          id="student-form"
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminStudents.studentCodeLabel}
            </label>
            <input
              type="text"
              {...register('studentCode')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.studentCode && (
              <p className="mt-1 text-xs text-red-600">
                {errors.studentCode.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminStudents.fullNameLabel}
            </label>
            <input
              type="text"
              {...register('fullName')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminStudents.classroomLabel}
            </label>
            <select
              {...register('classroomId')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {classrooms.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.adminStudents.guardianPhoneLabel}
            </label>
            <input
              type="text"
              {...register('guardianPhone')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.guardianPhone && (
              <p className="mt-1 text-xs text-red-600">
                {errors.guardianPhone.message}
              </p>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deletingStudent)}
        title={UI.adminStudents.deleteConfirmTitle}
        onClose={() => setDeletingStudent(null)}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={isDeleting}
              onClick={() => setDeletingStudent(null)}
            >
              {UI.common.cancel}
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              loadingText={UI.loading.deletingStudent}
              onClick={handleConfirmDelete}
            >
              {UI.common.confirm}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          {UI.adminStudents.deleteConfirmMessage}
        </p>
      </Modal>
    </div>
  );
}
