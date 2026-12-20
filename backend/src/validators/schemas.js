import { z } from 'zod';

export const CATEGORIES = ['shelter', 'food', 'blankets', 'clothing', 'medical', 'other'];
export const URGENCIES = ['low', 'medium', 'high', 'critical'];
const phone = z.string().trim().regex(/^[+\d][\d\s-]{6,17}$/, 'Enter a valid phone number');
const text = (min, max, label) => z.string().trim().min(min, `${label} is too short`).max(max, `${label} is too long`);

export const registerSchema = z.object({
  name: text(2, 80, 'Name'),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters').max(72).regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number'),
  role: z.enum(['person', 'org', 'volunteer']),
  phone: phone.optional().or(z.literal('')),
  city: text(2, 60, 'City').optional(),
  orgName: text(2, 100, 'Organization name').optional(),
  skills: z.array(z.string().trim().max(40)).max(10).optional(),
}).superRefine((v, ctx) => {
  if (v.role === 'org' && !v.orgName) ctx.addIssue({ code: 'custom', path: ['orgName'], message: 'Organization name is required' });
  if (v.role === 'volunteer' && !v.city) ctx.addIssue({ code: 'custom', path: ['city'], message: 'City is required for volunteers' });
});
export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });
export const profileSchema = z.object({
  name: text(2, 80, 'Name').optional(), phone: phone.optional().or(z.literal('')), city: text(2, 60, 'City').optional(),
  skills: z.array(z.string().trim().max(40)).max(10).optional(), available: z.boolean().optional(),
});
export const orgProfileSchema = z.object({
  name: text(2, 100, 'Name').optional(), description: text(0, 600, 'Description').optional(),
  contactEmail: z.string().trim().email().optional(), contactPhone: phone.optional().or(z.literal('')),
});
export const shelterSchema = z.object({
  name: text(2, 100, 'Shelter name'), address: text(4, 200, 'Address'), city: text(2, 60, 'City'),
  contactPhone: phone.optional().or(z.literal('')), contactEmail: z.string().trim().email().optional().or(z.literal('')),
  capacityTotal: z.coerce.number().int().min(0).max(100000), capacityAvailable: z.coerce.number().int().min(0).max(100000),
  facilities: z.array(z.string().trim().max(40)).max(15).default([]),
  lat: z.coerce.number().min(-90).max(90).optional(), lng: z.coerce.number().min(-180).max(180).optional(),
}).refine((v) => v.capacityAvailable <= v.capacityTotal, { path: ['capacityAvailable'], message: 'Available capacity cannot exceed total capacity' });
export const resourceSchema = z.object({
  category: z.enum(['food', 'water', 'blankets', 'clothing', 'medical', 'other']),
  name: text(2, 80, 'Resource name'), quantity: z.coerce.number().int().min(0).max(1000000), unit: text(1, 20, 'Unit').default('units'),
});
export const createRequestSchema = z.object({
  category: z.enum(CATEGORIES), city: text(2, 60, 'City'), locationDetail: text(4, 200, 'Location details'),
  description: text(10, 800, 'Description'), urgency: z.enum(URGENCIES), contactPhone: phone.optional().or(z.literal('')),
  peopleCount: z.coerce.number().int().min(1).max(500).default(1),
});
export const rejectSchema = z.object({ reason: text(5, 300, 'Reason') });
export const assignSchema = z.object({ volunteerId: z.string().min(3) });
export const progressSchema = z.object({ status: z.enum(['In Progress', 'Completed']), note: text(0, 300, 'Note').optional() });
export const adminUserSchema = z.object({ status: z.enum(['active', 'suspended']) });
export const adminOrgSchema = z.object({ verified: z.boolean().optional(), status: z.enum(['active', 'suspended']).optional() });
export const contactSchema = z.object({ name: text(2, 80, 'Name'), email: z.string().email(), message: text(10, 1000, 'Message') });
