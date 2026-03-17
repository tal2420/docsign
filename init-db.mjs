import Database from 'better-sqlite3';
import { existsSync } from 'fs';

const dbPath = process.env.DATABASE_URL?.replace('file:', '') || '/app/prisma/dev.db';
console.log(`Initializing database at ${dbPath}`);

const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS User (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS Document (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    fileName TEXT NOT NULL,
    filePath TEXT NOT NULL,
    status TEXT DEFAULT 'draft',
    ownerId TEXT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ownerId) REFERENCES User(id)
  );
  CREATE TABLE IF NOT EXISTS SignatureField (
    id TEXT PRIMARY KEY,
    documentId TEXT NOT NULL,
    page INTEGER NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL,
    width REAL NOT NULL,
    height REAL NOT NULL,
    assignedEmail TEXT NOT NULL,
    signedAt DATETIME,
    signatureImagePath TEXT,
    FOREIGN KEY (documentId) REFERENCES Document(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS Invitation (
    id TEXT PRIMARY KEY,
    documentId TEXT NOT NULL,
    email TEXT NOT NULL,
    token TEXT NOT NULL UNIQUE,
    status TEXT DEFAULT 'pending',
    sentAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    signedAt DATETIME,
    FOREIGN KEY (documentId) REFERENCES Document(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS AuditLog (
    id TEXT PRIMARY KEY,
    documentId TEXT NOT NULL,
    action TEXT NOT NULL,
    actorEmail TEXT NOT NULL,
    ipAddress TEXT,
    metadata TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (documentId) REFERENCES Document(id) ON DELETE CASCADE
  );
`);

console.log('Database initialized successfully');
db.close();
