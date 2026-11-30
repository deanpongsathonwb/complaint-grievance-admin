import { create } from 'zustand';
import { STORAGE_KEYS } from '../constants';
import attendanceSeed from '../seed/attendance.json';
import classroomsSeed from '../seed/classrooms.json';
import evidenceSeed from '../seed/evidence.json';
import settingsSeed from '../seed/settings.json';
import studentsSeed from '../seed/students.json';
import usersSeed from '../seed/users.json';
import type {
  AttendanceRecord,
  Classroom,
  EvidenceStatus,
  EvidenceSubmission,
  Student,
  SystemSettings,
  UserAccount,
} from '../types/domain.types';

interface PersistedAppData {
  settings: SystemSettings;
  users: UserAccount[];
  classrooms: Classroom[];
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  evidenceSubmissions: EvidenceSubmission[];
}

function getInitialSeedData(): PersistedAppData {
  return {
    settings: settingsSeed as SystemSettings,
    users: usersSeed as UserAccount[],
    classrooms: classroomsSeed as Classroom[],
    students: studentsSeed as Student[],
    attendanceRecords: attendanceSeed as AttendanceRecord[],
    evidenceSubmissions: evidenceSeed as EvidenceSubmission[],
  };
}

function loadAppData(): { data: PersistedAppData; fromCache: boolean } {
  const defaults = getInitialSeedData();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.APP_DATA);
    if (!raw) return { data: defaults, fromCache: false };
    const parsed = JSON.parse(raw) as Partial<PersistedAppData>;
    return {
      fromCache: true,
      data: {
        settings: parsed.settings ?? defaults.settings,
        users: parsed.users ?? defaults.users,
        classrooms: parsed.classrooms ?? defaults.classrooms,
        students: parsed.students ?? defaults.students,
        attendanceRecords: parsed.attendanceRecords ?? defaults.attendanceRecords,
        evidenceSubmissions:
          parsed.evidenceSubmissions ?? defaults.evidenceSubmissions,
      },
    };
  } catch {
    return { data: defaults, fromCache: false };
  }
}

function persistAppData(data: PersistedAppData): void {
  try {
    localStorage.setItem(STORAGE_KEYS.APP_DATA, JSON.stringify(data));
  } catch {
    // Ignore storage restrictions in sandboxed iframes
  }
}

interface AppState extends PersistedAppData {
  isHydrated: boolean;
  isRefreshing: boolean;
  pendingRecordIds: string[];
  hydrateFromServer: () => Promise<void>;
  searchStudentsWithFallback: (query: string) => Promise<Student[]>;
  saveAttendanceBatch: (
    classroomId: string,
    date: string,
    records: Array<Omit<AttendanceRecord, 'id' | 'classroomId' | 'date'>>
  ) => Promise<void>;
  submitEvidence: (
    payload: Omit<EvidenceSubmission, 'id' | 'status' | 'teacherNote'>,
    onProgress?: (percent: number) => void
  ) => Promise<EvidenceSubmission>;
  reviewEvidence: (
    evidenceId: string,
    status: Exclude<EvidenceStatus, 'pending'>,
    teacherNote: string
  ) => Promise<void>;
  addStudent: (student: Omit<Student, 'id' | 'avatarKey'>) => Promise<void>;
  updateStudent: (
    id: string,
    student: Omit<Student, 'id' | 'avatarKey'>
  ) => Promise<void>;
  deleteStudent: (id: string) => Promise<void>;
  updateSettings: (settings: SystemSettings) => Promise<void>;
  resetToSeedData: () => Promise<void>;
}

const initialLoaded = loadAppData();

export const useAppStore = create<AppState>((set, get) => ({
  ...initialLoaded.data,
  isHydrated: true,
  isRefreshing: false,
  pendingRecordIds: [],
  hydrateFromServer: async () => {
    set({ isHydrated: true, isRefreshing: false });
  },
  searchStudentsWithFallback: async (query) => {
    const normalized = query.trim().toLowerCase();
    return get().students.filter(
      (s) =>
        s.fullName.trim().toLowerCase().includes(normalized) ||
        s.studentCode.trim().toLowerCase().includes(normalized)
    );
  },
  saveAttendanceBatch: async (classroomId, date, incomingRecords) => {
    const state = get();
    const remaining = state.attendanceRecords.filter(
      (r) => !(r.classroomId === classroomId && r.date === date)
    );
    const created: AttendanceRecord[] = incomingRecords.map((item, idx) => ({
      id: `att-${Date.now()}-${idx}`,
      classroomId,
      date,
      studentId: item.studentId,
      status: item.status,
      checkInTime: item.checkInTime,
      note: item.note,
      evidenceId: item.evidenceId,
    }));
    const updated: PersistedAppData = {
      settings: state.settings,
      users: state.users,
      classrooms: state.classrooms,
      students: state.students,
      attendanceRecords: [...remaining, ...created],
      evidenceSubmissions: state.evidenceSubmissions,
    };
    persistAppData(updated);
    set({
      attendanceRecords: updated.attendanceRecords,
    });
  },
  submitEvidence: async (payload, onProgress) => {
    const state = get();
    const newId = `evd-${Date.now()}`;
    const newSubmission: EvidenceSubmission = {
      ...payload,
      id: newId,
      status: 'pending',
      teacherNote: '',
    };
    const nextEvidence = [newSubmission, ...state.evidenceSubmissions];
    persistAppData({
      settings: state.settings,
      users: state.users,
      classrooms: state.classrooms,
      students: state.students,
      attendanceRecords: state.attendanceRecords,
      evidenceSubmissions: nextEvidence,
    });
    set({
      evidenceSubmissions: nextEvidence,
    });
    onProgress?.(100);
    return newSubmission;
  },
  reviewEvidence: async (evidenceId, status, teacherNote) => {
    const state = get();
    const target = state.evidenceSubmissions.find((e) => e.id === evidenceId);
    const nextEvidence = state.evidenceSubmissions.map((item) =>
      item.id === evidenceId ? { ...item, status, teacherNote } : item
    );

    let nextAttendance = state.attendanceRecords;
    if (target && status === 'approved') {
      const hasRecord = state.attendanceRecords.some(
        (r) => r.studentId === target.studentId && r.date === target.targetDate
      );
      if (hasRecord) {
        nextAttendance = state.attendanceRecords.map((r) =>
          r.studentId === target.studentId && r.date === target.targetDate
            ? {
                ...r,
                status: target.leaveType === 'lateReason' ? 'late' : 'leave',
                evidenceId: target.id,
                note: target.reason,
              }
            : r
        );
      } else {
        nextAttendance = [
          ...state.attendanceRecords,
          {
            id: `att-${Date.now()}`,
            date: target.targetDate,
            classroomId: target.classroomId,
            studentId: target.studentId,
            status: target.leaveType === 'lateReason' ? 'late' : 'leave',
            checkInTime: '',
            note: target.reason,
            evidenceId: target.id,
          },
        ];
      }
    }

    persistAppData({
      settings: state.settings,
      users: state.users,
      classrooms: state.classrooms,
      students: state.students,
      attendanceRecords: nextAttendance,
      evidenceSubmissions: nextEvidence,
    });
    set({
      evidenceSubmissions: nextEvidence,
      attendanceRecords: nextAttendance,
    });
  },
  addStudent: async (student) => {
    const state = get();
    const newId = `std-${Date.now()}`;
    const nextStudent: Student = {
      ...student,
      id: newId,
      avatarKey: 'student-1',
    };
    const nextStudents = [...state.students, nextStudent];
    persistAppData({
      settings: state.settings,
      users: state.users,
      classrooms: state.classrooms,
      students: nextStudents,
      attendanceRecords: state.attendanceRecords,
      evidenceSubmissions: state.evidenceSubmissions,
    });
    set({
      students: nextStudents,
    });
  },
  updateStudent: async (id, student) => {
    const state = get();
    const nextStudents = state.students.map((item) =>
      item.id === id ? { ...item, ...student } : item
    );
    persistAppData({
      settings: state.settings,
      users: state.users,
      classrooms: state.classrooms,
      students: nextStudents,
      attendanceRecords: state.attendanceRecords,
      evidenceSubmissions: state.evidenceSubmissions,
    });
    set({ students: nextStudents });
  },
  deleteStudent: async (id) => {
    const state = get();
    const nextStudents = state.students.filter((item) => item.id !== id);
    persistAppData({
      settings: state.settings,
      users: state.users,
      classrooms: state.classrooms,
      students: nextStudents,
      attendanceRecords: state.attendanceRecords,
      evidenceSubmissions: state.evidenceSubmissions,
    });
    set({ students: nextStudents });
  },
  updateSettings: async (settings) => {
    const state = get();
    persistAppData({
      settings,
      users: state.users,
      classrooms: state.classrooms,
      students: state.students,
      attendanceRecords: state.attendanceRecords,
      evidenceSubmissions: state.evidenceSubmissions,
    });
    set({ settings });
  },
  resetToSeedData: async () => {
    const fresh = getInitialSeedData();
    persistAppData(fresh);
    set({ ...fresh, pendingRecordIds: [] });
  },
}));
