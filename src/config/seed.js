/**
 * Seed script — creates default users for testing
 * Run: npm run seed
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('./database');

const db = getDb();

function seed() {
  console.log('🌱 Seeding database...');

  const users = [
    { name: 'Admin User',    email: 'admin@finance.dev',    password: 'Admin@123',    role: 'admin' },
    { name: 'Alice Analyst', email: 'analyst@finance.dev',  password: 'Analyst@123',  role: 'analyst' },
    { name: 'Victor Viewer', email: 'viewer@finance.dev',   password: 'Viewer@123',   role: 'viewer' },
  ];

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, name, email, password, role, status)
    VALUES (@id, @name, @email, @password, @role, 'active')
  `);

  for (const user of users) {
    const hashed = bcrypt.hashSync(user.password, 12);
    insertUser.run({ id: uuidv4(), name: user.name, email: user.email, password: hashed, role: user.role });
    console.log(`  ✅ Created user: ${user.email} (${user.role}) | password: ${user.password}`);
  }

  // Seed some financial records
  const adminUser = db.prepare('SELECT id FROM users WHERE role = ?').get('admin');
  if (adminUser) {
    const categories = ['Salary', 'Sales', 'Marketing', 'Operations', 'HR', 'IT', 'Travel', 'Utilities'];
    const insertRecord = db.prepare(`
      INSERT OR IGNORE INTO financial_records (id, amount, type, category, date, description, created_by)
      VALUES (@id, @amount, @type, @category, @date, @description, @created_by)
    `);

    const records = [
      { amount: 85000, type: 'income',  category: 'Salary',     date: '2024-01-05', description: 'Monthly payroll' },
      { amount: 24500, type: 'income',  category: 'Sales',       date: '2024-01-12', description: 'Q1 product sales' },
      { amount: 3200,  type: 'expense', category: 'Marketing',   date: '2024-01-15', description: 'Ad campaign Jan' },
      { amount: 1500,  type: 'expense', category: 'Utilities',   date: '2024-01-18', description: 'Electricity & internet' },
      { amount: 92000, type: 'income',  category: 'Salary',      date: '2024-02-05', description: 'Monthly payroll' },
      { amount: 5600,  type: 'expense', category: 'Travel',      date: '2024-02-10', description: 'Client visit expenses' },
      { amount: 31000, type: 'income',  category: 'Sales',       date: '2024-02-20', description: 'Q1 product sales Feb' },
      { amount: 4200,  type: 'expense', category: 'Marketing',   date: '2024-02-22', description: 'Ad campaign Feb' },
      { amount: 89000, type: 'income',  category: 'Salary',      date: '2024-03-05', description: 'Monthly payroll' },
      { amount: 8900,  type: 'expense', category: 'IT',          date: '2024-03-08', description: 'Software licenses' },
      { amount: 2100,  type: 'expense', category: 'Operations',  date: '2024-03-15', description: 'Office supplies' },
      { amount: 45000, type: 'income',  category: 'Sales',       date: '2024-03-28', description: 'Q1 end sales push' },
    ];

    for (const r of records) {
      insertRecord.run({ id: uuidv4(), ...r, created_by: adminUser.id });
    }
    console.log(`  ✅ Created ${records.length} sample financial records`);
  }

  console.log('\n✨ Seeding complete!\n');
  console.log('Test credentials:');
  console.log('  Admin:   admin@finance.dev   / Admin@123');
  console.log('  Analyst: analyst@finance.dev / Analyst@123');
  console.log('  Viewer:  viewer@finance.dev  / Viewer@123');
}

try {
  seed();
  process.exit(0);
} catch (err) {
  console.error('Seed failed:', err);
  process.exit(1);
}
