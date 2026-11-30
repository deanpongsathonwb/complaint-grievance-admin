import { z } from 'zod';
import { UI } from '../../constants';

export const loginSchema = z.object({
  username: z.string().trim().min(1, UI.validation.required),
  password: z.string().min(1, UI.validation.required),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const evidenceSubmissionSchema = z.object({
  targetDate: z.string().min(1, UI.validation.required),
  leaveType: z.enum(['sick', 'personal', 'activity', 'lateReason']),
  reason: z.string().trim().min(5, UI.validation.reasonMinLength),
});

export type EvidenceFormValues = z.infer<typeof evidenceSubmissionSchema>;

export const studentFormSchema = z.object({
  studentCode: z.string().trim().min(1, UI.validation.studentCodeRequired),
  fullName: z.string().trim().min(1, UI.validation.required),
  classroomId: z.string().min(1, UI.validation.required),
  guardianPhone: z
    .string()
    .trim()
    .regex(/^\d{9,10}$/, UI.validation.phoneFormat),
});

export type StudentFormValues = z.infer<typeof studentFormSchema>;

export const settingsFormSchema = z.object({
  systemOwner: z.string().trim().min(1, UI.validation.required),
  academicYear: z.string().trim().min(1, UI.validation.required),
  semester: z.string().trim().min(1, UI.validation.required),
  schoolStartTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, UI.validation.invalidTimeFormat),
  lateThresholdMinutes: z.coerce
    .number()
    .min(0, UI.validation.minNumberZero),
  maxEvidenceFileSizeMb: z.coerce
    .number()
    .min(1, UI.validation.minFileSizeOne),
  requireEvidenceForLeave: z.boolean(),
  allowRetroactiveCheckIn: z.boolean(),
});

export type SettingsFormValues = z.infer<typeof settingsFormSchema>;
