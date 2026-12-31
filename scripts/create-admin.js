/**
 * Creates the first admin from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD.
 * Run: npm run create-admin
 */
require('dotenv').config({ quiet: true });
const { openDatabase } = require('../src/config/database');
const { migrate } = require('../src/config/migrate');
const UserService = require('../src/services/user.service');
const { createUserSchema } = require('../src/utils/validators');

async function main() {
  const input = createUserSchema.safeParse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    role: 'admin',
  });
  if (!input.success) {
    throw new Error(input.error.issues.map((i) => `ADMIN_${i.path[0].toUpperCase()}: ${i.message}`).join('\n'));
  }

  const db = openDatabase();
  try {
    await migrate(db);
    const user = await new UserService(db).create(input.data);
    console.log(`Created admin ${user.email}`);
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exitCode = 1;
});
