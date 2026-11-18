import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { AppError } from '@waims/types';
import { hashPassword } from '../auth';
import { createDbClient } from '../index';
import { books, chapters } from '../schema/publications';
import { qrateAssessments, qrateCards } from '../schema/qrate';
import { institutionMembers, institutions, profiles, users } from '../schema/users';
import { submissions } from '../schema/workflow';
import {
  generateStrongDemoPassword,
  getDemoDataPack,
  type DemoPersonaSeed
} from './demo-personas';
import { getDevSampleDataset, isSampleSeedEnabled } from './sample-data';

export interface SeedRunSummary {
  seeded: boolean;
  dbSynced: boolean;
  credentialsFilePath: string;
  personasCount: number;
  institutionsCount: number;
  authorsCount: number;
  booksCount: number;
  chaptersCount: number;
  submissionsCount: number;
  qrateCardsCount: number;
  eventsCount: number;
  nominationsCount: number;
}

export interface LocalDemoAccountEntry {
  id: string;
  role: DemoPersonaSeed['role'];
  name: string;
  email: string;
  password: string;
  capabilitiesSummary: string;
  ownedRecordIds: string[];
  isSample: true;
}

export interface LocalDemoAccountsFile {
  generatedAt: string;
  warning: string;
  accounts: LocalDemoAccountEntry[];
}

export const DEFAULT_DEMO_ACCOUNTS_FILE = 'apps/web/.demo-accounts.local.json';

/**
 * Generates fresh random passwords for all 9 `@example.test` demo personas, writes
 * them ONLY to the gitignored local credentials file (mode 0600), and optionally
 * idempotently seeds PostgreSQL with all linked sample records.
 *
 * Strictly refuses to run in production (`NODE_ENV=production` or `WAIMS_ENVIRONMENT=production`)
 * or unless `NODE_ENV=development` or `WAIMS_SEED_SAMPLE_DATA=1`.
 */
export async function seedSampleDataToDb(
  connectionString?: string,
  env: Record<string, string | undefined> = process.env,
  credentialsFilePath: string = resolve(process.cwd(), DEFAULT_DEMO_ACCOUNTS_FILE)
): Promise<SeedRunSummary> {
  if (!isSampleSeedEnabled(env)) {
    throw new AppError(
      'Sample data seeding is disabled. Set NODE_ENV=development or WAIMS_SEED_SAMPLE_DATA=1 (non-production only).',
      403,
      'SAMPLE_SEED_DISABLED'
    );
  }

  const dataset = getDevSampleDataset(env)!;
  const pack = getDemoDataPack();

  // Generate fresh cryptographic passwords at seed time (never hardcoded)
  const localAccounts: LocalDemoAccountEntry[] = pack.personas.map((persona) => ({
    id: persona.id,
    role: persona.role,
    name: persona.name,
    email: persona.email,
    password: generateStrongDemoPassword(),
    capabilitiesSummary: persona.capabilitiesSummary,
    ownedRecordIds: persona.ownedRecordIds,
    isSample: true
  }));

  const payload: LocalDemoAccountsFile = {
    generatedAt: new Date().toISOString(),
    warning: 'LOCAL DEV/STAGING ONLY — GITIGNORED. NEVER COMMIT OR SHARE IN CHAT/BRIDGE.',
    accounts: localAccounts
  };

  mkdirSync(dirname(credentialsFilePath), { recursive: true });
  writeFileSync(credentialsFilePath, `${JSON.stringify(payload, null, 2)}\n`, {
    encoding: 'utf8',
    mode: 0o600
  });

  let dbSynced = false;
  if (connectionString && connectionString.trim().length > 0) {
    const db = createDbClient(connectionString.trim());

    for (const inst of dataset.institutions) {
      await db
        .insert(institutions)
        .values({
          id: inst.id,
          name: inst.name,
          slug: inst.slug,
          address: inst.address,
          verified: inst.verified
        })
        .onConflictDoNothing();
    }

    // Seed all 9 role personas with scrypt hashes of the newly generated local passwords
    for (let i = 0; i < pack.personas.length; i += 1) {
      const persona = pack.personas[i]!;
      const creds = localAccounts[i]!;
      await db
        .insert(users)
        .values({
          id: persona.id,
          email: persona.email,
          name: persona.name,
          passwordHash: hashPassword(creds.password),
          role: persona.role,
          emailVerified: true
        })
        .onConflictDoNothing();

      await db
        .insert(profiles)
        .values({
          userId: persona.id,
          title: persona.title,
          phdStream: persona.phdStream,
          designation: persona.designation,
          institution: persona.institutionName,
          academicSummary: persona.capabilitiesSummary
        })
        .onConflictDoNothing();

      if (persona.institutionId) {
        await db
          .insert(institutionMembers)
          .values({
            institutionId: persona.institutionId,
            userId: persona.id,
            department: persona.phdStream ?? 'General'
          })
          .onConflictDoNothing();
      }
    }

    for (const author of dataset.authors) {
      await db
        .insert(users)
        .values({
          id: author.id,
          email: author.email,
          name: author.name,
          role: 'author',
          emailVerified: true
        })
        .onConflictDoNothing();

      await db
        .insert(profiles)
        .values({
          userId: author.id,
          title: author.title,
          phdStream: author.phdStream,
          designation: author.designation,
          institution: author.institution,
          academicSummary: author.academicSummary
        })
        .onConflictDoNothing();
    }

    const allBooks = [...dataset.publications, pack.reviewBook];
    for (const book of allBooks) {
      await db
        .insert(books)
        .values({
          id: book.id,
          title: book.title,
          subtitle: book.subtitle,
          hindiTitle: book.hindiTitle,
          hindiDescription: book.hindiDescription,
          description: book.description,
          keywords: book.keywords.join(', '),
          slug: book.slug,
          bookType: book.bookType,
          theme: book.theme,
          capacityPages: book.capacityPages,
          currentPages: book.currentPages,
          status: book.status,
          isbn: book.isbn,
          doi: book.doi,
          language: book.language,
          authorId: book.authorId,
          institutionId: book.institutionId
        })
        .onConflictDoNothing();
    }

    for (const ch of dataset.chapters) {
      await db
        .insert(chapters)
        .values({
          id: ch.id,
          bookId: ch.bookId,
          authorId: ch.authorId,
          title: ch.title,
          abstract: ch.abstract,
          wordCount: ch.wordCount,
          pageCount: ch.pageCount,
          chapterNumber: ch.chapterNumber,
          status: ch.status
        })
        .onConflictDoNothing();
    }

    for (const sub of pack.submissions) {
      await db
        .insert(submissions)
        .values({
          id: sub.id,
          publicationType: 'book',
          publicationId: sub.publicationId,
          authorId: sub.authorId,
          status: sub.status
        })
        .onConflictDoNothing();
    }

    for (const card of dataset.qrateCards) {
      await db
        .insert(qrateAssessments)
        .values({
          submissionId: pack.submissions[1]!.id,
          assessorId: pack.personas.find((p) => p.role === 'qrate_assessor')!.id,
          status: 'confirmed',
          overallScore: card.overallScore,
          gradeBand: card.overallGrade,
          confirmedAt: new Date(card.confirmedAt)
        })
        .onConflictDoNothing();

      await db
        .insert(qrateCards)
        .values({
          id: card.id,
          publicationId: card.publicationId,
          overallGrade: card.overallGrade,
          overallScore: card.overallScore,
          badgeUrl: card.badgeUrl,
          radarScoresJson: JSON.stringify(card.dimensions)
        })
        .onConflictDoNothing();
    }

    dbSynced = true;
  }

  return {
    seeded: true,
    dbSynced,
    credentialsFilePath,
    personasCount: pack.personas.length,
    institutionsCount: dataset.institutions.length,
    authorsCount: dataset.authors.length,
    booksCount: dataset.publications.length + 1,
    chaptersCount: dataset.chapters.length,
    submissionsCount: pack.submissions.length,
    qrateCardsCount: dataset.qrateCards.length,
    eventsCount: pack.events.length,
    nominationsCount: pack.nominations.length
  };
}
