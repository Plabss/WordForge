import fs from 'fs';
import path from 'path';
import { ensureVocabularySeededInMongo } from '../src/lib/server/store';

function loadEnvFile(filename: string) {
  const fullPath = path.join(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvFile('.env.local');
  loadEnvFile('.env');

  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set in .env or .env.local.');
    process.exit(1);
  }

  console.log('Connecting to MongoDB and seeding Barron\'s 333 vocabulary...');
  const result = await ensureVocabularySeededInMongo();
  console.log(
    `Done! MongoDB vocabulary collection now has ${result.total} words (${result.seeded ? 'newly seeded' : 'already populated'}).`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed to seed MongoDB vocabulary:', err);
  process.exit(1);
});
