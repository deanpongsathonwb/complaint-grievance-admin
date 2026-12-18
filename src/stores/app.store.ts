import { create } from 'zustand';
import { STORAGE_KEYS } from '../constants/storage';
import type {
  AttachmentItem,
  AuditLogRecord,
  CategoryRecord,
  ComplaintHistoryRecord,
  ComplaintPriority,
  ComplaintRecord,
  ComplaintStatus,
  ContactChannel,
  DepartmentRecord,
  FaqRecord,
  NewsRecord,
  NotificationRecord,
  SatisfactionRatingRecord,
  SystemSettings,
  UserRecord,
  UserRole,
} from '../types/common.types';
import usersSeed from '../seed/users.json';
import departmentsSeed from '../seed/departments.json';
import categoriesSeed from '../seed/categories.json';
import complaintsSeed from '../seed/complaints.json';
import historiesSeed from '../seed/complaintHistories.json';
import auditLogsSeed from '../seed/auditLogs.json';
import notificationsSeed from '../seed/notifications.json';
import newsSeed from '../seed/news.json';
import faqsSeed from '../seed/faqs.json';
import ratingsSeed from '../seed/satisfactionRatings.json';
import settingsSeed from '../seed/settings.json';
import {
  readStorageItem,
  reconcileSeedVersion,
  writeStorageItem,
} from '../storage/seedReconciler';

reconcileSeedVersion();

interface PersistedAppData {
  users: UserRecord[];
  departments: DepartmentRecord[];
  categories: CategoryRecord[];
  complaints: ComplaintRecord[];
  histories: ComplaintHistoryRecord[];
  auditLogs: AuditLogRecord[];
  notifications: NotificationRecord[];
  news: NewsRecord[];
  faqs: FaqRecord[];
  ratings: SatisfactionRatingRecord[];
  settings: SystemSettings;
  lastSubmittedTrackingNumber: string | null;
}

function getDefaultSeedData(): PersistedAppData {
  return {
    users: usersSeed as UserRecord[],
    departments: departmentsSeed as DepartmentRecord[],
    categories: categoriesSeed as CategoryRecord[],
    complaints: complaintsSeed as ComplaintRecord[],
    histories: historiesSeed as ComplaintHistoryRecord[],
    auditLogs: auditLogsSeed as AuditLogRecord[],
    notifications: notificationsSeed as NotificationRecord[],
    news: newsSeed as NewsRecord[],
    faqs: faqsSeed as FaqRecord[],
    ratings: ratingsSeed as SatisfactionRatingRecord[],
    settings: settingsSeed as SystemSettings,
    lastSubmittedTrackingNumber: null,
  };
}

function loadInitialAppData(): PersistedAppData {
  const defaults = getDefaultSeedData();
  try {
    const raw = readStorageItem(STORAGE_KEYS.APP_STATE);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedAppData>;
    return {
      users: parsed.users && parsed.users.length > 0 ? parsed.users : defaults.users,
      departments:
        parsed.departments && parsed.departments.length > 0
          ? parsed.departments
          : defaults.departments,
      categories:
        parsed.categories && parsed.categories.length > 0
          ? parsed.categories
          : defaults.categories,
      complaints:
        parsed.complaints && parsed.complaints.length > 0
          ? parsed.complaints
          : defaults.complaints,
      histories:
        parsed.histories && parsed.histories.length > 0 ? parsed.histories : defaults.histories,
      auditLogs:
        parsed.auditLogs && parsed.auditLogs.length > 0 ? parsed.auditLogs : defaults.auditLogs,
      notifications:
        parsed.notifications && parsed.notifications.length > 0
          ? parsed.notifications
          : defaults.notifications,
      news: parsed.news && parsed.news.length > 0 ? parsed.news : defaults.news,
      faqs: parsed.faqs && parsed.faqs.length > 0 ? parsed.faqs : defaults.faqs,
      ratings: parsed.ratings && parsed.ratings.length > 0 ? parsed.ratings : defaults.ratings,
      settings: parsed.settings ?? defaults.settings,
      lastSubmittedTrackingNumber: parsed.lastSubmittedTrackingNumber ?? null,
    };
  } catch {
    return defaults;
  }
}

function persistAppData(data: PersistedAppData): void {
  try {
    writeStorageItem(STORAGE_KEYS.APP_STATE, JSON.stringify(data), true);
  } catch {
    // Graceful in-memory continuation on QuotaExceededError
  }
}

export interface SubmitComplaintInput {
  isAnonymous: boolean;
  reporterName: string;
  reporterPhone: string;
  reporterEmail: string;
  reporterAddress: string;
  preferredContact: ContactChannel;
  title: string;
  categoryId: string;
  priority: ComplaintPriority;
  incidentDate: string;
  incidentLocation: string;
  province: string;
  district: string;
  subdistrict: string;
  departmentId: string | null;
  description: string;
  attachments: AttachmentItem[];
}

interface ActorInfo {
  id: string;
  fullName: string;
  role: UserRole;
}

interface AppStoreState extends PersistedAppData {
  submitComplaint: (input: SubmitComplaintInput, initialDetailLabel: string, initialStepLabel: string, nextStepLabel: string) => ComplaintRecord;
  updateInternalNotes: (complaintId: string, notes: string, actor: ActorInfo) => void;
  changeComplaintStatus: (
    complaintId: string,
    newStatus: ComplaintStatus,
    reason: string,
    resolutionSummary: string,
    isPublicResolution: boolean,
    actor: ActorInfo
  ) => void;
  assignComplaint: (
    complaintId: string,
    departmentId: string,
    assignedOfficerId: string,
    dueDate: string,
    note: string,
    actor: ActorInfo
  ) => void;
  addProgressUpdate: (
    complaintId: string,
    payload: {
      detail: string;
      stepCompleted: string;
      inspectionResult: string;
      obstacles: string;
      nextStep: string;
      nextScheduleDate: string | null;
      isVisibleToCitizen: boolean;
      newStatus?: ComplaintStatus;
    },
    actor: ActorInfo
  ) => void;
  submitSatisfactionRating: (payload: Omit<SatisfactionRatingRecord, 'id' | 'createdAt'>) => void;
  markNotificationRead: (notificationId: string) => void;
  markNotificationUnread: (notificationId: string) => void;
  markAllNotificationsRead: (userId: string) => void;
  dismissNotification: (notificationId: string) => void;
  clearAllNotifications: (userId: string) => void;
  saveDepartment: (dept: Omit<DepartmentRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }, actor: ActorInfo) => void;
  saveCategory: (cat: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }, actor: ActorInfo) => void;
  saveUser: (user: Omit<UserRecord, 'id' | 'createdAt' | 'updatedAt' | 'lastLoginAt'> & { id?: string }, actor: ActorInfo) => void;
  updateSettings: (nextSettings: SystemSettings, actor: ActorInfo) => void;
  saveNews: (item: Omit<NewsRecord, 'id'> & { id?: string }, actor: ActorInfo) => void;
  deleteNews: (id: string, actor: ActorInfo) => void;
  saveFaq: (item: Omit<FaqRecord, 'id'> & { id?: string }, actor: ActorInfo) => void;
  deleteFaq: (id: string, actor: ActorInfo) => void;
}

const initialData = loadInitialAppData();

function extractPersisted(state: AppStoreState): PersistedAppData {
  return {
    users: state.users,
    departments: state.departments,
    categories: state.categories,
    complaints: state.complaints,
    histories: state.histories,
    auditLogs: state.auditLogs,
    notifications: state.notifications,
    news: state.news,
    faqs: state.faqs,
    ratings: state.ratings,
    settings: state.settings,
    lastSubmittedTrackingNumber: state.lastSubmittedTrackingNumber,
  };
}

export const useAppStore = create<AppStoreState>((set, get) => ({
  ...initialData,

  submitComplaint: (input, initialDetailLabel, initialStepLabel, nextStepLabel) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const beYear = now.getFullYear() + 543;
    const state = get();
    const nextSeq = state.complaints.length + 1;
    let trackingNumber = `CMP-${beYear}-${String(nextSeq).padStart(4, '0')}`;
    const existingSet = new Set(state.complaints.map((c) => c.trackingNumber));
    let counter = nextSeq;
    while (existingSet.has(trackingNumber)) {
      counter += 1;
      trackingNumber = `CMP-${beYear}-${String(counter).padStart(4, '0')}`;
    }

    const category = state.categories.find((c) => c.id === input.categoryId);
    const id = `cmp-${Date.now()}`;
    const newComplaint: ComplaintRecord = {
      id,
      trackingNumber,
      title: input.title,
      description: input.description,
      typeCode: category?.typeCode ?? 'GENERAL',
      categoryId: input.categoryId,
      priority: input.priority,
      status: 'pending_intake',
      isAnonymous: input.isAnonymous,
      reporterName: input.isAnonymous ? '' : input.reporterName,
      reporterPhone: input.isAnonymous ? '' : input.reporterPhone,
      reporterEmail: input.isAnonymous ? '' : input.reporterEmail,
      reporterAddress: input.isAnonymous ? '' : input.reporterAddress,
      preferredContact: input.preferredContact,
      incidentDate: input.incidentDate,
      incidentLocation: input.incidentLocation,
      province: input.province,
      district: input.district,
      subdistrict: input.subdistrict,
      departmentId: input.departmentId || null,
      assignedOfficerId: null,
      intakeOfficerId: null,
      dueDate: null,
      attachments: input.attachments,
      internalNotes: '',
      resolutionSummary: '',
      rejectionOrCloseReason: '',
      isPublicResolution: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      completedAt: null,
    };

    const newHistory: ComplaintHistoryRecord = {
      id: `hist-${Date.now()}`,
      complaintId: id,
      actionType: 'status_change',
      fromStatus: null,
      toStatus: 'pending_intake',
      actorId: null,
      actorName: input.isAnonymous ? '' : input.reporterName,
      departmentId: input.departmentId || null,
      assignedToId: null,
      detail: initialDetailLabel,
      stepCompleted: initialStepLabel,
      inspectionResult: '',
      obstacles: '',
      nextStep: nextStepLabel,
      nextScheduleDate: null,
      attachments: [],
      isVisibleToCitizen: true,
      createdAt: nowIso,
    };

    const intakeOfficers = state.users.filter(
      (u) => u.role === 'complaint_officer' && u.status === 'active'
    );
    const newNotifications: NotificationRecord[] = intakeOfficers.map((officer, idx) => ({
      id: `noti-${Date.now()}-${idx}`,
      recipientType: 'officer',
      recipientUserId: officer.id,
      complaintId: id,
      trackingNumber,
      channel: 'system',
      title: trackingNumber,
      message: input.title,
      isRead: false,
      createdAt: nowIso,
    }));

    set((prev) => {
      const next: AppStoreState = {
        ...prev,
        complaints: [newComplaint, ...prev.complaints],
        histories: [...prev.histories, newHistory],
        notifications: [...newNotifications, ...prev.notifications],
        lastSubmittedTrackingNumber: trackingNumber,
      };
      persistAppData(extractPersisted(next));
      return next;
    });

    return newComplaint;
  },

  updateInternalNotes: (complaintId, notes, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const complaints = prev.complaints.map((c) =>
        c.id === complaintId ? { ...c, internalNotes: notes, updatedAt: nowIso } : c
      );
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'UPDATE_INTERNAL_NOTES',
        targetType: 'complaint',
        targetId: complaintId,
        summary: complaintId,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        complaints,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  changeComplaintStatus: (
    complaintId,
    newStatus,
    reason,
    resolutionSummary,
    isPublicResolution,
    actor
  ) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const target = prev.complaints.find((c) => c.id === complaintId);
      if (!target) return prev;
      const isTerminal =
        newStatus === 'completed' || newStatus === 'rejected' || newStatus === 'closed';
      const category = prev.categories.find((cat) => cat.id === target.categoryId);
      const defaultDue =
        target.dueDate ??
        new Date(
          Date.now() + (category?.slaDays ?? prev.settings.slaDefaultDays) * 86400000
        ).toISOString();

      const complaints = prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              status: newStatus,
              intakeOfficerId: c.intakeOfficerId ?? actor.id,
              departmentId: c.departmentId ?? category?.defaultDepartmentId ?? null,
              dueDate: defaultDue,
              resolutionSummary: resolutionSummary || c.resolutionSummary,
              rejectionOrCloseReason: reason || c.rejectionOrCloseReason,
              isPublicResolution,
              updatedAt: nowIso,
              completedAt: isTerminal ? nowIso : c.completedAt,
            }
          : c
      );

      const historyItem: ComplaintHistoryRecord = {
        id: `hist-${Date.now()}`,
        complaintId,
        actionType: isTerminal ? 'closure' : 'status_change',
        fromStatus: target.status,
        toStatus: newStatus,
        actorId: actor.id,
        actorName: actor.fullName,
        departmentId: target.departmentId,
        assignedToId: target.assignedOfficerId,
        detail: reason || resolutionSummary || newStatus,
        stepCompleted: newStatus,
        inspectionResult: resolutionSummary,
        obstacles: '',
        nextStep: '',
        nextScheduleDate: null,
        attachments: [],
        isVisibleToCitizen: true,
        createdAt: nowIso,
      };

      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: `STATUS_${newStatus.toUpperCase()}`,
        targetType: 'complaint',
        targetId: complaintId,
        summary: `${target.trackingNumber}: ${target.status} -> ${newStatus}`,
        createdAt: nowIso,
      };

      const newNotis: NotificationRecord[] = [];
      if (target.assignedOfficerId) {
        newNotis.push({
          id: `noti-${Date.now()}`,
          recipientType: 'officer',
          recipientUserId: target.assignedOfficerId,
          complaintId,
          trackingNumber: target.trackingNumber,
          channel: 'system',
          title: target.trackingNumber,
          message: reason || resolutionSummary || newStatus,
          isRead: false,
          createdAt: nowIso,
        });
      }

      const next: AppStoreState = {
        ...prev,
        complaints,
        histories: [...prev.histories, historyItem],
        auditLogs: [audit, ...prev.auditLogs],
        notifications: [...newNotis, ...prev.notifications],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  assignComplaint: (complaintId, departmentId, assignedOfficerId, dueDate, note, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const target = prev.complaints.find((c) => c.id === complaintId);
      if (!target) return prev;
      const nextStatus: ComplaintStatus =
        target.status === 'pending_intake' || target.status === 'accepted'
          ? 'investigating'
          : target.status;
      const officer = prev.users.find((u) => u.id === assignedOfficerId);

      const complaints = prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              departmentId,
              assignedOfficerId,
              intakeOfficerId: c.intakeOfficerId ?? actor.id,
              dueDate: dueDate || c.dueDate,
              status: nextStatus,
              updatedAt: nowIso,
            }
          : c
      );

      const historyItem: ComplaintHistoryRecord = {
        id: `hist-${Date.now()}`,
        complaintId,
        actionType: 'assignment',
        fromStatus: target.status,
        toStatus: nextStatus,
        actorId: actor.id,
        actorName: actor.fullName,
        departmentId,
        assignedToId: assignedOfficerId,
        detail: note || officer?.fullName || assignedOfficerId,
        stepCompleted: 'assignment',
        inspectionResult: '',
        obstacles: '',
        nextStep: '',
        nextScheduleDate: null,
        attachments: [],
        isVisibleToCitizen: true,
        createdAt: nowIso,
      };

      const notification: NotificationRecord = {
        id: `noti-${Date.now()}`,
        recipientType: 'officer',
        recipientUserId: assignedOfficerId,
        complaintId,
        trackingNumber: target.trackingNumber,
        channel: 'system',
        title: target.trackingNumber,
        message: note || target.title,
        isRead: false,
        createdAt: nowIso,
      };

      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'ASSIGN_COMPLAINT',
        targetType: 'complaint',
        targetId: complaintId,
        summary: `${target.trackingNumber} -> ${officer?.fullName ?? assignedOfficerId}`,
        createdAt: nowIso,
      };

      const next: AppStoreState = {
        ...prev,
        complaints,
        histories: [...prev.histories, historyItem],
        notifications: [notification, ...prev.notifications],
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  addProgressUpdate: (complaintId, payload, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const target = prev.complaints.find((c) => c.id === complaintId);
      if (!target) return prev;
      const nextStatus = payload.newStatus ?? target.status;

      const complaints = prev.complaints.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              status: nextStatus,
              updatedAt: nowIso,
            }
          : c
      );

      const historyItem: ComplaintHistoryRecord = {
        id: `hist-${Date.now()}`,
        complaintId,
        actionType: 'progress_update',
        fromStatus: target.status,
        toStatus: nextStatus,
        actorId: actor.id,
        actorName: actor.fullName,
        departmentId: target.departmentId,
        assignedToId: target.assignedOfficerId,
        detail: payload.detail,
        stepCompleted: payload.stepCompleted,
        inspectionResult: payload.inspectionResult,
        obstacles: payload.obstacles,
        nextStep: payload.nextStep,
        nextScheduleDate: payload.nextScheduleDate,
        attachments: [],
        isVisibleToCitizen: payload.isVisibleToCitizen,
        createdAt: nowIso,
      };

      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'PROGRESS_UPDATE',
        targetType: 'complaint',
        targetId: complaintId,
        summary: `${target.trackingNumber}: ${payload.stepCompleted || payload.detail}`,
        createdAt: nowIso,
      };

      const progressNotis: NotificationRecord[] = [];
      if (target.intakeOfficerId && target.intakeOfficerId !== actor.id) {
        progressNotis.push({
          id: `noti-${Date.now()}`,
          recipientType: 'officer',
          recipientUserId: target.intakeOfficerId,
          complaintId,
          trackingNumber: target.trackingNumber,
          channel: 'system',
          title: target.trackingNumber,
          message: payload.detail,
          isRead: false,
          createdAt: nowIso,
        });
      }

      const next: AppStoreState = {
        ...prev,
        complaints,
        histories: [...prev.histories, historyItem],
        auditLogs: [audit, ...prev.auditLogs],
        notifications: [...progressNotis, ...prev.notifications],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  submitSatisfactionRating: (payload) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const newRating: SatisfactionRatingRecord = {
        ...payload,
        id: `rat-${Date.now()}`,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        ratings: [newRating, ...prev.ratings],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  markNotificationRead: (notificationId) => {
    set((prev) => {
      const notifications = prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, isRead: true } : n
      );
      const next: AppStoreState = { ...prev, notifications };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  markNotificationUnread: (notificationId) => {
    set((prev) => {
      const notifications = prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, isRead: false } : n
      );
      const next: AppStoreState = { ...prev, notifications };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  markAllNotificationsRead: (userId) => {
    set((prev) => {
      const notifications = prev.notifications.map((n) =>
        n.recipientUserId === userId ? { ...n, isRead: true } : n
      );
      const next: AppStoreState = { ...prev, notifications };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  dismissNotification: (notificationId) => {
    set((prev) => {
      const notifications = prev.notifications.filter((n) => n.id !== notificationId);
      const next: AppStoreState = { ...prev, notifications };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  clearAllNotifications: (userId) => {
    set((prev) => {
      const notifications = prev.notifications.filter((n) => n.recipientUserId !== userId);
      const next: AppStoreState = { ...prev, notifications };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  saveDepartment: (dept, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const isEdit = Boolean(dept.id);
      const id = dept.id ?? `dept-${Date.now()}`;
      const departments = isEdit
        ? prev.departments.map((d) => (d.id === id ? { ...d, ...dept, updatedAt: nowIso } : d))
        : [
            ...prev.departments,
            { ...dept, id, createdAt: nowIso, updatedAt: nowIso } as DepartmentRecord,
          ];
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: isEdit ? 'UPDATE_DEPARTMENT' : 'CREATE_DEPARTMENT',
        targetType: 'department',
        targetId: id,
        summary: dept.name,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        departments,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  saveCategory: (cat, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const isEdit = Boolean(cat.id);
      const id = cat.id ?? `cat-${Date.now()}`;
      const categories = isEdit
        ? prev.categories.map((c) => (c.id === id ? { ...c, ...cat, updatedAt: nowIso } : c))
        : [
            ...prev.categories,
            { ...cat, id, createdAt: nowIso, updatedAt: nowIso } as CategoryRecord,
          ];
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: isEdit ? 'UPDATE_CATEGORY' : 'CREATE_CATEGORY',
        targetType: 'category',
        targetId: id,
        summary: cat.name,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        categories,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  saveUser: (user, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const isEdit = Boolean(user.id);
      const id = user.id ?? `user-${Date.now()}`;
      const users = isEdit
        ? prev.users.map((u) => (u.id === id ? { ...u, ...user, updatedAt: nowIso } : u))
        : [
            ...prev.users,
            {
              ...user,
              id,
              createdAt: nowIso,
              updatedAt: nowIso,
              lastLoginAt: null,
            } as UserRecord,
          ];
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: isEdit ? 'UPDATE_USER' : 'CREATE_USER',
        targetType: 'user',
        targetId: id,
        summary: `${user.username} (${user.role})`,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        users,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  updateSettings: (nextSettings, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'UPDATE_SETTINGS',
        targetType: 'settings',
        targetId: 'system',
        summary: nextSettings.systemOwner,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        settings: nextSettings,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  saveNews: (item, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const isEdit = Boolean(item.id);
      const id = item.id ?? `news-${Date.now()}`;
      const news = isEdit
        ? prev.news.map((n) => (n.id === id ? { ...n, ...item } : n))
        : [{ ...item, id } as NewsRecord, ...prev.news];
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: isEdit ? 'UPDATE_NEWS' : 'CREATE_NEWS',
        targetType: 'news',
        targetId: id,
        summary: item.title,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        news,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  deleteNews: (id, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const news = prev.news.filter((n) => n.id !== id);
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'DELETE_NEWS',
        targetType: 'news',
        targetId: id,
        summary: id,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        news,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  saveFaq: (item, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const isEdit = Boolean(item.id);
      const id = item.id ?? `faq-${Date.now()}`;
      const faqs = isEdit
        ? prev.faqs.map((f) => (f.id === id ? { ...f, ...item } : f))
        : [...prev.faqs, { ...item, id } as FaqRecord];
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: isEdit ? 'UPDATE_FAQ' : 'CREATE_FAQ',
        targetType: 'faq',
        targetId: id,
        summary: item.question,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        faqs,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },

  deleteFaq: (id, actor) => {
    const nowIso = new Date().toISOString();
    set((prev) => {
      const faqs = prev.faqs.filter((f) => f.id !== id);
      const audit: AuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'DELETE_FAQ',
        targetType: 'faq',
        targetId: id,
        summary: id,
        createdAt: nowIso,
      };
      const next: AppStoreState = {
        ...prev,
        faqs,
        auditLogs: [audit, ...prev.auditLogs],
      };
      persistAppData(extractPersisted(next));
      return next;
    });
  },
}));
