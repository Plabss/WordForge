import fs from 'fs';
import path from 'path';
import { MongoClient, type Db } from 'mongodb';
import { BARRONS_333_WORDS } from '@/data';
import type {
  AuthTokenPurpose,
  AuthTokenRecord,
  StoredUserRecord,
  UserSyncDocument,
} from '@/types/auth';
import type { ExportBundle, VocabWord } from '@/types/vocab';

export interface AuthDataStore {
  findUserByEmail(email: string): Promise<StoredUserRecord | null>;
  findUserById(id: string): Promise<StoredUserRecord | null>;
  findUserByGoogleId(googleId: string): Promise<StoredUserRecord | null>;
  createUser(user: StoredUserRecord): Promise<StoredUserRecord>;
  updateUser(id: string, patch: Partial<StoredUserRecord>): Promise<StoredUserRecord | null>;

  createToken(token: AuthTokenRecord): Promise<void>;
  findValidToken(tokenHash: string, purpose: AuthTokenPurpose): Promise<AuthTokenRecord | null>;
  markTokenUsed(id: string): Promise<void>;
  invalidateUserTokens(userId: string, purpose: AuthTokenPurpose): Promise<void>;

  getUserSyncData(userId: string): Promise<UserSyncDocument | null>;
  saveUserSyncData(userId: string, bundle: ExportBundle): Promise<UserSyncDocument>;
  clearUserSyncData(userId: string): Promise<void>;

  getVocabularyWords(): Promise<{ words: VocabWord[]; source: 'mongodb' | 'bundled' }>;
  upsertVocabularyWords(words: VocabWord[]): Promise<{ upserted: number; modified: number }>;
}

// ============================================================================
// 1. Production MongoDB Adapter (used when MONGODB_URI is configured)
// ============================================================================

let mongoClientPromise: Promise<MongoClient> | null = null;
let mongoIndexesReady = false;
let vocabSeedPromise: Promise<void> | null = null;

export async function getMongoDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured');
  }
  if (!mongoClientPromise) {
    const client = new MongoClient(uri, { ignoreUndefined: true });
    mongoClientPromise = client.connect();
  }
  const client = await mongoClientPromise;
  const db = client.db(process.env.MONGODB_DB_NAME || 'wordforge');

  if (!mongoIndexesReady) {
    await Promise.all([
      db.collection('users').createIndex({ email: 1 }, { unique: true }),
      db.collection('users').createIndex({ id: 1 }, { unique: true }),
      db.collection('authTokens').createIndex({ tokenHash: 1 }, { unique: true }),
      db.collection('userSyncData').createIndex({ userId: 1 }, { unique: true }),
      db.collection('vocabulary').createIndex({ id: 1 }, { unique: true }),
      db.collection('vocabulary').createIndex({ slug: 1 }, { unique: true }),
    ]);
    mongoIndexesReady = true;
  }

  return db;
}

export async function ensureVocabularySeededInMongo(): Promise<{ total: number; seeded: boolean }> {
  const db = await getMongoDb();
  const collection = db.collection<VocabWord>('vocabulary');
  const existingCount = await collection.countDocuments();
  if (existingCount >= BARRONS_333_WORDS.length) {
    return { total: existingCount, seeded: false };
  }

  if (!vocabSeedPromise) {
    vocabSeedPromise = (async () => {
      const ops = BARRONS_333_WORDS.map((word) => {
        const clean = JSON.parse(JSON.stringify(word)) as VocabWord;
        return {
          updateOne: {
            filter: { id: clean.id },
            update: { $setOnInsert: clean },
            upsert: true,
          },
        };
      });
      await collection.bulkWrite(ops, { ordered: false });
    })().finally(() => {
      vocabSeedPromise = null;
    });
  }

  await vocabSeedPromise;
  const finalCount = await collection.countDocuments();
  return { total: finalCount, seeded: true };
}

class MongoAuthDataStore implements AuthDataStore {
  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const db = await getMongoDb();
    return db.collection<StoredUserRecord>('users').findOne(
      { email: email.toLowerCase() },
      { projection: { _id: 0 } }
    );
  }

  async findUserById(id: string): Promise<StoredUserRecord | null> {
    const db = await getMongoDb();
    return db.collection<StoredUserRecord>('users').findOne(
      { id },
      { projection: { _id: 0 } }
    );
  }

  async findUserByGoogleId(googleId: string): Promise<StoredUserRecord | null> {
    const db = await getMongoDb();
    return db.collection<StoredUserRecord>('users').findOne(
      { googleId },
      { projection: { _id: 0 } }
    );
  }

  async createUser(user: StoredUserRecord): Promise<StoredUserRecord> {
    const db = await getMongoDb();
    await db.collection<StoredUserRecord>('users').insertOne({ ...user });
    return user;
  }

  async updateUser(
    id: string,
    patch: Partial<StoredUserRecord>
  ): Promise<StoredUserRecord | null> {
    const db = await getMongoDb();
    const updatedAt = new Date().toISOString();
    await db.collection<StoredUserRecord>('users').updateOne(
      { id },
      { $set: { ...patch, updatedAt } }
    );
    return this.findUserById(id);
  }

  async createToken(token: AuthTokenRecord): Promise<void> {
    const db = await getMongoDb();
    await db.collection<AuthTokenRecord>('authTokens').insertOne({ ...token });
  }

  async findValidToken(
    tokenHash: string,
    purpose: AuthTokenPurpose
  ): Promise<AuthTokenRecord | null> {
    const db = await getMongoDb();
    const record = await db.collection<AuthTokenRecord>('authTokens').findOne(
      { tokenHash, purpose, usedAt: null },
      { projection: { _id: 0 } }
    );
    if (!record) return null;
    if (new Date(record.expiresAt).getTime() < Date.now()) return null;
    return record;
  }

  async markTokenUsed(id: string): Promise<void> {
    const db = await getMongoDb();
    await db.collection<AuthTokenRecord>('authTokens').updateOne(
      { id },
      { $set: { usedAt: new Date().toISOString() } }
    );
  }

  async invalidateUserTokens(userId: string, purpose: AuthTokenPurpose): Promise<void> {
    const db = await getMongoDb();
    await db.collection<AuthTokenRecord>('authTokens').updateMany(
      { userId, purpose, usedAt: null },
      { $set: { usedAt: new Date().toISOString() } }
    );
  }

  async getUserSyncData(userId: string): Promise<UserSyncDocument | null> {
    const db = await getMongoDb();
    return db.collection<UserSyncDocument>('userSyncData').findOne(
      { userId },
      { projection: { _id: 0 } }
    );
  }

  async saveUserSyncData(userId: string, bundle: ExportBundle): Promise<UserSyncDocument> {
    const db = await getMongoDb();
    // Strip undefined keys cleanly before writing to MongoDB BSON
    const cleanBundle = JSON.parse(JSON.stringify(bundle)) as ExportBundle;
    const doc: UserSyncDocument = {
      userId,
      bundle: cleanBundle,
      updatedAt: new Date().toISOString(),
    };
    await db.collection<UserSyncDocument>('userSyncData').updateOne(
      { userId },
      { $set: doc },
      { upsert: true }
    );
    await db.collection<StoredUserRecord>('users').updateOne(
      { id: userId },
      { $set: { lastSyncedAt: doc.updatedAt, updatedAt: doc.updatedAt } }
    );
    return doc;
  }

  async clearUserSyncData(userId: string): Promise<void> {
    const db = await getMongoDb();
    await db.collection<UserSyncDocument>('userSyncData').deleteOne({ userId });
    await db.collection<StoredUserRecord>('users').updateOne(
      { id: userId },
      { $set: { lastSyncedAt: null, updatedAt: new Date().toISOString() } }
    );
  }

  async getVocabularyWords(): Promise<{ words: VocabWord[]; source: 'mongodb' | 'bundled' }> {
    await ensureVocabularySeededInMongo();
    const db = await getMongoDb();
    const words = await db
      .collection<VocabWord>('vocabulary')
      .find({}, { projection: { _id: 0 } })
      .sort({ 'original.index': 1 })
      .toArray();
    return { words, source: 'mongodb' };
  }

  async upsertVocabularyWords(
    words: VocabWord[]
  ): Promise<{ upserted: number; modified: number }> {
    const db = await getMongoDb();
    const ops = words.map((word) => {
      const clean = JSON.parse(JSON.stringify(word)) as VocabWord;
      return {
        updateOne: {
          filter: { id: clean.id },
          update: { $set: clean },
          upsert: true,
        },
      };
    });
    const res = await db.collection<VocabWord>('vocabulary').bulkWrite(ops, { ordered: false });
    return { upserted: res.upsertedCount, modified: res.modifiedCount };
  }
}

// ============================================================================
// 2. Local File Store Adapter (zero-config fallback for local dev & testing)
// ============================================================================

interface LocalDbSnapshot {
  users: StoredUserRecord[];
  tokens: AuthTokenRecord[];
  syncData: Record<string, UserSyncDocument>;
}

function getLocalDbPath(): string {
  return (
    process.env.WORDFORGE_LOCAL_DB_PATH ||
    path.join(process.cwd(), '.wordforge-data', 'db.json')
  );
}

class LocalFileAuthDataStore implements AuthDataStore {
  private read(): LocalDbSnapshot {
    const filePath = getLocalDbPath();
    if (!fs.existsSync(filePath)) {
      return { users: [], tokens: [], syncData: {} };
    }
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw) as LocalDbSnapshot;
    } catch {
      return { users: [], tokens: [], syncData: {} };
    }
  }

  private write(data: LocalDbSnapshot): void {
    const filePath = getLocalDbPath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  async findUserByEmail(email: string): Promise<StoredUserRecord | null> {
    const target = email.toLowerCase();
    return this.read().users.find((u) => u.email.toLowerCase() === target) ?? null;
  }

  async findUserById(id: string): Promise<StoredUserRecord | null> {
    return this.read().users.find((u) => u.id === id) ?? null;
  }

  async findUserByGoogleId(googleId: string): Promise<StoredUserRecord | null> {
    return this.read().users.find((u) => u.googleId === googleId) ?? null;
  }

  async createUser(user: StoredUserRecord): Promise<StoredUserRecord> {
    const data = this.read();
    if (data.users.some((u) => u.email.toLowerCase() === user.email.toLowerCase())) {
      throw new Error('User with this email already exists');
    }
    data.users.push(user);
    this.write(data);
    return user;
  }

  async updateUser(
    id: string,
    patch: Partial<StoredUserRecord>
  ): Promise<StoredUserRecord | null> {
    const data = this.read();
    const idx = data.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    data.users[idx] = {
      ...data.users[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.write(data);
    return data.users[idx];
  }

  async createToken(token: AuthTokenRecord): Promise<void> {
    const data = this.read();
    data.tokens.push(token);
    this.write(data);
  }

  async findValidToken(
    tokenHash: string,
    purpose: AuthTokenPurpose
  ): Promise<AuthTokenRecord | null> {
    const data = this.read();
    const found = data.tokens.find(
      (t) => t.tokenHash === tokenHash && t.purpose === purpose && !t.usedAt
    );
    if (!found) return null;
    if (new Date(found.expiresAt).getTime() < Date.now()) return null;
    return found;
  }

  async markTokenUsed(id: string): Promise<void> {
    const data = this.read();
    const found = data.tokens.find((t) => t.id === id);
    if (found) {
      found.usedAt = new Date().toISOString();
      this.write(data);
    }
  }

  async invalidateUserTokens(userId: string, purpose: AuthTokenPurpose): Promise<void> {
    const data = this.read();
    const now = new Date().toISOString();
    let changed = false;
    for (const t of data.tokens) {
      if (t.userId === userId && t.purpose === purpose && !t.usedAt) {
        t.usedAt = now;
        changed = true;
      }
    }
    if (changed) this.write(data);
  }

  async getUserSyncData(userId: string): Promise<UserSyncDocument | null> {
    return this.read().syncData[userId] ?? null;
  }

  async saveUserSyncData(userId: string, bundle: ExportBundle): Promise<UserSyncDocument> {
    const data = this.read();
    const now = new Date().toISOString();
    const doc: UserSyncDocument = {
      userId,
      bundle,
      updatedAt: now,
    };
    data.syncData[userId] = doc;
    const user = data.users.find((u) => u.id === userId);
    if (user) {
      user.lastSyncedAt = now;
      user.updatedAt = now;
    }
    this.write(data);
    return doc;
  }

  async clearUserSyncData(userId: string): Promise<void> {
    const data = this.read();
    delete data.syncData[userId];
    const user = data.users.find((u) => u.id === userId);
    if (user) {
      user.lastSyncedAt = null;
      user.updatedAt = new Date().toISOString();
    }
    this.write(data);
  }

  async getVocabularyWords(): Promise<{ words: VocabWord[]; source: 'mongodb' | 'bundled' }> {
    return { words: BARRONS_333_WORDS, source: 'bundled' };
  }

  async upsertVocabularyWords(
    words: VocabWord[]
  ): Promise<{ upserted: number; modified: number }> {
    return { upserted: 0, modified: words.length };
  }
}

const mongoStore = new MongoAuthDataStore();
const localStore = new LocalFileAuthDataStore();

export function getAuthStore(): AuthDataStore {
  return process.env.MONGODB_URI ? mongoStore : localStore;
}
