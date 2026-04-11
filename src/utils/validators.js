const { z } = require('zod');

// ── Auth ──────────────────────────────────────────────────────────────────────

const registerSchema = z.object({
  name:     z.string().min(2).max(100),
  email:    z.string().email(),
  password: z.string().min(8).max(100)
              .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
              .regex(/[0-9]/, 'Password must contain at least one number'),
  role:     z.enum(['viewer', 'analyst', 'admin']).optional(),
});

const loginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
});

// ── Users ─────────────────────────────────────────────────────────────────────

const updateUserSchema = z.object({
  name:   z.string().min(2).max(100).optional(),
  role:   z.enum(['viewer', 'analyst', 'admin']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'At least one field must be provided',
});

// ── Financial Records ─────────────────────────────────────────────────────────

const createRecordSchema = z.object({
  amount:      z.number().positive('Amount must be positive'),
  type:        z.enum(['income', 'expense']),
  category:    z.string().min(1).max(100),
  date:        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  description: z.string().max(500).optional(),
});

const updateRecordSchema = z.object({
  amount:      z.number().positive().optional(),
  type:        z.enum(['income', 'expense']).optional(),
  category:    z.string().min(1).max(100).optional(),
  date:        z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  description: z.string().max(500).optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: 'At least one field must be provided for update',
});

const recordQuerySchema = z.object({
  type:     z.enum(['income', 'expense']).optional(),
  category: z.string().optional(),
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page:     z.coerce.number().int().positive().optional().default(1),
  limit:    z.coerce.number().int().min(1).max(100).optional().default(20),
});

// ── Dashboard ─────────────────────────────────────────────────────────────────

const dashboardQuerySchema = z.object({
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  year:     z.coerce.number().int().min(2000).max(2100).optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  updateUserSchema,
  createRecordSchema,
  updateRecordSchema,
  recordQuerySchema,
  dashboardQuerySchema,
};
