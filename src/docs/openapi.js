// The OpenAPI description behind /docs. tests/docs.test.js checks it against the real routes.
const { version } = require('../../package.json');

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ content: { 'application/json': { schema } } });
const body = (name) => ({ required: true, ...json(ref(name)) });
const ok = (description, data, status = 200) => ({
  [status]: {
    description,
    ...json({
      type: 'object',
      properties: { success: { type: 'boolean' }, message: { type: 'string' }, data },
    }),
  },
});
const ERRORS = {
  400: 'Validation failed', 401: 'Missing, expired or revoked access', 403: 'Role not allowed',
  404: 'Not found', 409: 'Conflicts with existing data', 422: 'Idempotency-Key reused for different data',
};
const errors = (...codes) => Object.fromEntries(
  codes.map((code) => [code, { description: ERRORS[code], ...json(ref('Error')) }])
);
const list = (name) => ({ type: 'array', items: ref(name) });
const page = (name) => ({ type: 'object', properties: { data: list(name), pagination: ref('Pagination') } });
const query = (name, schema, description) => ({ name, in: 'query', schema, description });
const id = { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } };
const range = ['dateFrom', 'dateTo'].map((name) => query(name, { type: 'string', format: 'date' }));
const paging = [
  query('page', { type: 'integer', minimum: 1, default: 1 }),
  query('limit', { type: 'integer', minimum: 1, maximum: 100, default: 20 }),
];
const year = query('year', { type: 'integer', minimum: 2000, maximum: 2100 }, 'Limits totals to one year');

const role = { type: 'string', enum: ['viewer', 'analyst', 'admin'] };
const status = { type: 'string', enum: ['active', 'inactive'] };
const type = { type: 'string', enum: ['income', 'expense'] };
const account = {
  name: { type: 'string', minLength: 2, maxLength: 100 },
  email: { type: 'string', format: 'email' },
  password: { type: 'string', minLength: 8, description: 'Needs an uppercase letter and a number' },
};
const recordInput = {
  amount: { type: 'number', minimum: 0.01, maximum: 9999999999.99, multipleOf: 0.01, example: 1499.99 },
  type,
  category: { type: 'string', maxLength: 100, example: 'Sales' },
  date: { type: 'string', format: 'date', example: '2024-03-15' },
  description: { type: 'string', maxLength: 500 },
};
const totals = { type: 'object', additionalProperties: true };

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Finance Records API', version,
    description: 'Income and expense records with role-based access, an audit log and safe retries.',
  },
  servers: [{ url: '/' }],
  security: [{ bearer: [] }],
  tags: ['Auth', 'Users', 'Records', 'Dashboard', 'Audit'].map((name) => ({ name })),
  paths: {
    '/api/auth/register': { post: {
      tags: ['Auth'], summary: 'Create a viewer account', security: [], requestBody: body('Register'),
      responses: { ...ok('Account created', ref('Session'), 201), ...errors(400, 409) },
    } },
    '/api/auth/login': { post: {
      tags: ['Auth'], summary: 'Sign in', security: [], requestBody: body('Login'),
      responses: { ...ok('Signed in', ref('Session')), ...errors(400, 401, 403) },
    } },
    '/api/auth/me': { get: {
      tags: ['Auth'], summary: 'Read your own account', responses: { ...ok('Your account', ref('User')), ...errors(401) },
    } },
    '/api/users': {
      get: {
        tags: ['Users'], summary: 'List users (admin)', parameters: [query('status', status)],
        responses: { ...ok('Users', list('User')), ...errors(400, 401, 403) },
      },
      post: {
        tags: ['Users'], summary: 'Create a user with a role (admin)', requestBody: body('CreateUser'),
        responses: { ...ok('User created', ref('User'), 201), ...errors(400, 401, 403, 409) },
      },
    },
    '/api/users/{id}': {
      parameters: [id],
      get: {
        tags: ['Users'], summary: 'Read a user (admin)',
        responses: { ...ok('User', ref('User')), ...errors(401, 403, 404) },
      },
      patch: {
        tags: ['Users'], summary: 'Change name, role or status (admin)', requestBody: body('UpdateUser'),
        responses: { ...ok('User updated', ref('User')), ...errors(400, 401, 403, 404, 409) },
      },
      delete: {
        tags: ['Users'], summary: 'Delete a user without records (admin)',
        responses: { ...ok('User deleted', { nullable: true }), ...errors(400, 401, 403, 404, 409) },
      },
    },
    '/api/records': {
      get: {
        tags: ['Records'], summary: 'List records',
        parameters: [query('type', type), query('category', { type: 'string' }), ...range, ...paging],
        responses: { ...ok('One page of records', page('Record')), ...errors(400, 401) },
      },
      post: {
        tags: ['Records'], summary: 'Create a record (analyst, admin)',
        parameters: [{
          name: 'Idempotency-Key', in: 'header', schema: { type: 'string', pattern: '^[\\w-]{8,100}$' },
          description: 'Repeat a request with the same key to get the first result again.',
        }],
        requestBody: body('CreateRecord'),
        responses: { ...ok('Record created', ref('Record'), 201), ...errors(400, 401, 403, 422) },
      },
    },
    '/api/records/{id}': {
      parameters: [id],
      get: {
        tags: ['Records'], summary: 'Read a record',
        responses: { ...ok('Record', ref('Record')), ...errors(401, 404) },
      },
      patch: {
        tags: ['Records'], summary: 'Change a record (analyst, admin)', requestBody: body('UpdateRecord'),
        responses: { ...ok('Record updated', ref('Record')), ...errors(400, 401, 403, 404) },
      },
      delete: {
        tags: ['Records'], summary: 'Soft-delete a record (admin)',
        responses: { ...ok('Record deleted', { nullable: true }), ...errors(401, 403, 404) },
      },
    },
    ...Object.fromEntries([
      ['', 'Summary, categories, trends and recent activity', [...range, year], totals],
      ['/summary', 'Total income, expenses and balance', [...range, year], ref('Summary')],
      ['/categories', 'Totals by category', [...range, year], totals],
      ['/trends', 'Totals by month', [...range, year], { type: 'array', items: totals }],
      ['/activity', 'Newest records', [query('limit', { type: 'integer', minimum: 1, maximum: 50, default: 10 })],
        list('Record')],
    ].map(([path, summary, parameters, data]) => [`/api/dashboard${path}`, { get: {
      tags: ['Dashboard'], summary: `${summary} (analyst, admin)`, parameters,
      responses: { ...ok(summary, data), ...errors(400, 401, 403) },
    } }])),
    '/api/audit-logs': { get: {
      tags: ['Audit'], summary: 'Who changed what, newest first (admin)',
      parameters: [query('entity', { type: 'string', enum: ['user', 'record'] }),
        query('entityId', { type: 'string', format: 'uuid' }), ...paging],
      responses: { ...ok('One page of changes', page('AuditEntry')), ...errors(400, 401, 403) },
    } },
  },
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Register: { type: 'object', additionalProperties: false, required: Object.keys(account), properties: account },
      CreateUser: {
        type: 'object', additionalProperties: false, required: [...Object.keys(account), 'role'],
        properties: { ...account, role },
      },
      UpdateUser: { type: 'object', minProperties: 1, properties: { name: account.name, role, status } },
      Login: {
        type: 'object', required: ['email', 'password'],
        properties: { email: account.email, password: { type: 'string' } },
      },
      User: { type: 'object', properties: {
        id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' }, role, status,
        created_at: { type: 'string', format: 'date-time' }, updated_at: { type: 'string', format: 'date-time' },
      } },
      Session: { type: 'object', properties: { user: ref('User'), token: { type: 'string' } } },
      CreateRecord: { type: 'object', required: ['amount', 'type', 'category', 'date'], properties: recordInput },
      UpdateRecord: { type: 'object', minProperties: 1, properties: recordInput },
      Record: { type: 'object', properties: {
        id: { type: 'string' }, ...recordInput, created_by: { type: 'string' }, created_by_name: { type: 'string' },
        created_at: { type: 'string', format: 'date-time' }, updated_at: { type: 'string', format: 'date-time' },
      } },
      Summary: { type: 'object', properties: {
        total_income: { type: 'number' }, total_expenses: { type: 'number' },
        net_balance: { type: 'number' }, total_records: { type: 'integer' },
      } },
      AuditEntry: { type: 'object', properties: {
        id: { type: 'integer' }, actor_id: { type: 'string' },
        action: { type: 'string', enum: ['create', 'update', 'delete'] },
        entity: { type: 'string', enum: ['user', 'record'] }, entity_id: { type: 'string' },
        before: { type: 'object', nullable: true }, after: { type: 'object', nullable: true },
        created_at: { type: 'string', format: 'date-time' },
      } },
      Pagination: { type: 'object', properties: {
        total: { type: 'integer' }, page: { type: 'integer' }, limit: { type: 'integer' }, totalPages: { type: 'integer' },
      } },
      Error: { type: 'object', properties: {
        success: { type: 'boolean', example: false }, message: { type: 'string' },
        errors: { type: 'array', items: { type: 'object', properties: {
          field: { type: 'string' }, message: { type: 'string' },
        } } },
      } },
    },
  },
};
