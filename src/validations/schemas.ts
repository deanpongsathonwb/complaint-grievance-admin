import { z } from 'zod';
import ui from '../constants/ui.json';

const thaiPhoneRegex = /^0\d{8,9}$/;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, ui.validation.required),
  password: z.string().min(1, ui.validation.required),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const complaintSubmissionSchema = z
  .object({
    isAnonymous: z.boolean(),
    reporterName: z.string().trim(),
    reporterPhone: z.string().trim(),
    reporterEmail: z.string().trim(),
    reporterAddress: z.string().trim(),
    preferredContact: z.enum(['phone', 'email', 'sms', 'line']),
    title: z.string().trim().min(5, ui.validation.minLength),
    categoryId: z.string().min(1, ui.validation.required),
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
    incidentDate: z.string().min(1, ui.validation.required),
    incidentLocation: z.string().trim().min(3, ui.validation.minLength),
    province: z.string().trim().min(1, ui.validation.required),
    district: z.string().trim().min(1, ui.validation.required),
    subdistrict: z.string().trim().min(1, ui.validation.required),
    departmentId: z.string(),
    description: z.string().trim().min(10, ui.validation.minLength),
    acceptPrivacy: z.boolean().refine((val) => val === true, {
      message: ui.validation.mustAcceptPrivacy,
    }),
    confirmAccuracy: z.boolean().refine((val) => val === true, {
      message: ui.validation.mustConfirmAccuracy,
    }),
  })
  .superRefine((data, ctx) => {
    if (!data.isAnonymous) {
      if (!data.reporterName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reporterName'],
          message: ui.validation.required,
        });
      }
      if (!data.reporterPhone || !thaiPhoneRegex.test(data.reporterPhone.replace(/-/g, ''))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reporterPhone'],
          message: ui.validation.invalidThaiPhone,
        });
      }
      if (data.reporterEmail && !z.string().email().safeParse(data.reporterEmail).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reporterEmail'],
          message: ui.validation.invalidEmail,
        });
      }
    } else if (data.reporterEmail && !z.string().email().safeParse(data.reporterEmail).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reporterEmail'],
        message: ui.validation.invalidEmail,
      });
    }
  });

export type ComplaintSubmissionFormValues = z.infer<typeof complaintSubmissionSchema>;
