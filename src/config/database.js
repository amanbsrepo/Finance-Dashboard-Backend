const Database = require('better-sqlite3');
const path = require('path');
const { migrate } = require('./migrate');
require('dotenv').config({ quiet: true });

let db;

function open(file) {
  const connection = new Database(file);
  connection.pragma('journal_mode = WAL');
  connection.pragma('foreign_keys = ON');
  migrate(connection);
  return connection;
}

function getDb() {
  if (!db) db = open(path.resolve(process.env.DB_PATH || './finance.db'));
  return db;
}

// For testing – use an in-memory database
function getTestDb() {
  return open(':memory:');
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

module.exports = { getDb, getTestDb, closeDb };
