import { z } from 'zod';

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password is too long')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

export const signupSchema = z
  .object({
    fullName: trimmed(2, 100, 'Full name'),
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    wantsManagement: z.boolean(),
    organizationName: z.string().trim().max(120).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  })
  .refine((d) => !d.wantsManagement || (d.organizationName && d.organizationName.length >= 2), {
    path: ['organizationName'],
    message: 'Enter the name of the place you manage',
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export const severitySchema = z.enum(['low', 'medium', 'high', 'critical']);

export const complaintSchema = z.object({
  placeId: z.string().uuid('Choose a place'),
  title: trimmed(5, 150, 'Title'),
  description: trimmed(20, 5000, 'Description'),
  category: z.string().regex(/^[a-z][a-z_]{1,39}$/, 'Choose a category'),
  severity: severitySchema,
  locationDetails: optionalText(200),
  occurredAt: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) {
        ctx.addIssue({ code: 'custom', message: 'Enter a valid date and time' });
        return z.NEVER;
      }
      if (d.getTime() > Date.now() + 5 * 60_000) {
        ctx.addIssue({ code: 'custom', message: 'The date cannot be in the future' });
        return z.NEVER;
      }
      return d.toISOString();
    }),
  isPublic: z.boolean(),
  ai: z
    .object({
      category: z.string().max(40),
      severity: severitySchema,
      summary: z.string().max(500),
      nextSteps: z.array(z.string().max(300)).max(6),
      model: z.string().max(60),
    })
    .nullable()
    .optional(),
});
export type ComplaintInput = z.input<typeof complaintSchema>;

export const complaintEditSchema = complaintSchema.pick({
  title: true,
  description: true,
  category: true,
  severity: true,
  locationDetails: true,
  isPublic: true,
});

export const feedbackSchema = z.object({
  complaintId: z.string().uuid(),
  problemSolved: z.boolean(),
  effectiveness: z.number().int().min(1).max(5),
  speed: z.number().int().min(1).max(5),
  responsiveness: z.number().int().min(1).max(5),
  satisfaction: z.number().int().min(1).max(5),
  comments: z.string().trim().max(1000).optional(),
});

const coordinate = (min: number, max: number) =>
  z
    .union([z.literal(''), z.coerce.number().min(min).max(max)])
    .optional()
    .transform((v) => (v === '' || v === undefined ? null : v));

export const placeSchema = z.object({
  name: trimmed(2, 120, 'Name'),
  category: z.enum(['restaurant', 'hostel', 'pg']),
  description: optionalText(2000),
  address: trimmed(5, 300, 'Address'),
  city: trimmed(2, 80, 'City'),
  latitude: coordinate(-90, 90),
  longitude: coordinate(-180, 180),
  imageUrl: z
    .string()
    .trim()
    .url('Enter a valid image URL')
    .startsWith('https://', 'Image URL must use https')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  contactPhone: phoneSchema,
  contactEmail: z.string().trim().email('Enter a valid email').optional().or(z.literal('').transform(() => undefined)),
  showContact: z.boolean(),
});

export const categorySchema = z.object({
  slug: z.string().trim().regex(/^[a-z][a-z_]{1,39}$/, 'Use lowercase letters and underscores, e.g. pest_control'),
  label: trimmed(2, 60, 'Label'),
  description: optionalText(200),
  icon: z.string().trim().max(40).default('circle-dot'),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(100),
});

export function fieldErrors(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
}
