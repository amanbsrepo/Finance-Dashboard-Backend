const { z } = require('zod');
const { MAX_AMOUNT, hasAtMostTwoDecimals } = require('./money');

const ROLES = ['viewer', 'analyst', 'admin'];
const TYPES = ['income', 'expense'];

const uuidSchema = z.guid();

// ── Shared fields ─────────────────────────────────────────────────────────────

const isCalendarDate = (value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const dateField = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine(isCalendarDate, 'Date does not exist');

const amountField = z.number()
  .positive('Amount must be positive')
  .max(MAX_AMOUNT, 'Amount is too large')
  .refine(hasAtMostTwoDecimals, 'Amount can have at most two decimal places');

const pageFields = {
  page:  z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const dateRange = { dateFrom: dateField.optional(), dateTo: dateField.optional() };
const inOrder = [
  ({ dateFrom, dateTo }) => !dateFrom || !dateTo || dateFrom <= dateTo,
  { message: 'dateFrom must not be after dateTo', path: ['dateFrom'] },
];
const notEmpty = [
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided' },
];

// ── Auth and users ────────────────────────────────────────────────────────────

const accountFields = {
  name:     z.string().min(2).max(100),
  email:    z.string().email(),
  // bcrypt ignores everything after 72 bytes.
  password: z.string().min(8).refine((value) => Buffer.byteLength(value) <= 72, 'Password is too long')
              .refine((value) => /[A-Z]/.test(value), 'Password must contain at least one uppercase letter')
              .refine((value) => /[0-9]/.test(value), 'Password must contain at least one number'),
};

// strict() turns an attempt to choose a role into an error instead of ignoring it.
const registerSchema = z.object(accountFields).strict();
const createUserSchema = z.object({ ...accountFields, role: z.enum(ROLES) }).strict();

const loginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(1),
});

const updateUserSchema = z.object({
  name:   z.string().min(2).max(100).optional(),
  role:   z.enum(ROLES).optional(),
  status: z.enum(['active', 'inactive']).optional(),
}).refine(...notEmpty);

const userQuerySchema = z.object({ status: z.enum(['active', 'inactive']).optional() });

// ── Financial records ─────────────────────────────────────────────────────────

const recordFields = z.object({
  amount:      amountField,
  type:        z.enum(TYPES),
  category:    z.string().trim().min(1).max(100),
  date:        dateField,
  description: z.string().max(500).optional(),
});

const createRecordSchema = recordFields;
const updateRecordSchema = recordFields.partial().refine(...notEmpty);

const recordQuerySchema = z.object({
  type:     z.enum(TYPES).optional(),
  category: z.string().optional(),
  ...dateRange,
  ...pageFields,
}).refine(...inOrder);

const idempotencyKeySchema = z.string().regex(/^[\w-]{8,100}$/);

// ── Dashboard and audit log ───────────────────────────────────────────────────

const dashboardQuerySchema = z.object({
  ...dateRange,
  year: z.coerce.number().int().min(2000).max(2100).optional(),
}).refine(...inOrder);

const activityQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) });

const auditQuerySchema = z.object({
  entity:   z.enum(['user', 'record']).optional(),
  entityId: uuidSchema.optional(),
  ...pageFields,
});

module.exports = {
  uuidSchema,
  registerSchema,
  createUserSchema,
  loginSchema,
  updateUserSchema,
  userQuerySchema,
  createRecordSchema,
  updateRecordSchema,
  recordQuerySchema,
  idempotencyKeySchema,
  dashboardQuerySchema,
  activityQuerySchema,
  auditQuerySchema,
};
