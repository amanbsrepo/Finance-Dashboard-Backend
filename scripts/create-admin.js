/**
 * Creates the first admin from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD.
 * Run: npm run create-admin
 */
require('dotenv').config({ quiet: true });
const { getDb, closeDb } = require('../src/config/database');
const UserService = require('../src/services/user.service');
const { createUserSchema } = require('../src/utils/validators');

const input = createUserSchema.safeParse({
  name: process.env.ADMIN_NAME,
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
  role: 'admin',
});

if (!input.success) {
  for (const issue of input.error.issues) console.error(`ADMIN_${issue.path[0].toUpperCase()}: ${issue.message}`);
  process.exit(1);
}

try {
  const user = new UserService(getDb()).create(input.data);
  console.log(`Created admin ${user.email}`);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  closeDb();
}
