/**
 * Fills an empty development database with sample accounts and records.
 * Run: npm run seed
 */
require('dotenv').config({ quiet: true });
const { getDb, closeDb } = require('./database');
const RecordService = require('../services/record.service');
const UserService = require('../services/user.service');

const USERS = [
  { name: 'Admin User',    email: 'admin@finance.dev',   password: 'Admin@123',   role: 'admin' },
  { name: 'Alice Analyst', email: 'analyst@finance.dev', password: 'Analyst@123', role: 'analyst' },
  { name: 'Victor Viewer', email: 'viewer@finance.dev',  password: 'Viewer@123',  role: 'viewer' },
];

const RECORDS = [
  ['income',  85000,   'Consulting', '2024-01-05', 'January retainer'],
  ['income',  24500.5, 'Sales',      '2024-01-12', 'January product sales'],
  ['expense', 3200,    'Marketing',  '2024-01-15', 'January ad campaign'],
  ['expense', 1499.99, 'Utilities',  '2024-01-18', 'Electricity and internet'],
  ['income',  92000,   'Consulting', '2024-02-05', 'February retainer'],
  ['expense', 5600,    'Travel',     '2024-02-10', 'Client visit'],
  ['income',  31000,   'Sales',      '2024-02-20', 'February product sales'],
  ['income',  89000,   'Consulting', '2024-03-05', 'March retainer'],
  ['expense', 8900,    'IT',         '2024-03-08', 'Software licences'],
  ['expense', 2100,    'Operations', '2024-03-15', 'Office supplies'],
];

function seed(db) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The sample accounts have public passwords, so they cannot be used in production.');
  }
  if (db.prepare('SELECT COUNT(*) FROM users').pluck().get() > 0) {
    throw new Error('The database already has users. Seeding needs an empty database.');
  }

  db.transaction(() => {
    const users = new UserService(db);
    const [admin] = USERS.map((user) => users.create(user));
    const records = new RecordService(db);
    for (const [type, amount, category, date, description] of RECORDS) {
      records.create({ type, amount, category, date, description }, admin.id);
    }
  })();
}

if (require.main === module) {
  try {
    seed(getDb());
    console.log(`Created ${USERS.length} users and ${RECORDS.length} records. The README lists the sign-in details.`);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    closeDb();
  }
}

module.exports = { seed };
