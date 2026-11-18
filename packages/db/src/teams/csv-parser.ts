import {
  AppError,
  TeamMemberRoleSchema,
  type CsvRowValidationError,
  type CsvValidatedRow,
  type TeamMemberRole
} from '@waims/types';

export const MAX_CSV_BYTES = 512 * 1024; // 512 KB
export const MAX_CSV_ROWS = 500;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * RFC-4180 compliant CSV parser with zero external dependencies.
 * Handles quoted fields, escaped quotes (""), CRLF/LF line endings, and UTF-8 BOM.
 */
export function parseCsvMatrix(rawCsv: string): string[][] {
  if (Buffer.byteLength(rawCsv, 'utf8') > MAX_CSV_BYTES) {
    throw new AppError('CSV file exceeds maximum size of 512 KB.', 400, 'CSV_TOO_LARGE');
  }

  const input = rawCsv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new AppError('Malformed CSV: unclosed quote detected.', 400, 'CSV_MALFORMED');
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }

  return rows;
}

export interface CsvParseOutput {
  totalRows: number;
  validRows: CsvValidatedRow[];
  errors: CsvRowValidationError[];
  duplicateEmails: string[];
}

/**
 * Parse and validate a team-invite CSV (expected headers: name, email, department, role).
 * Rejects CSV formula injection, invalid emails, unknown roles, and duplicate rows.
 */
export function parseTeamInviteCsv(
  rawCsv: string,
  existingEmails: ReadonlySet<string> = new Set()
): CsvParseOutput {
  const matrix = parseCsvMatrix(rawCsv);
  if (matrix.length < 2) {
    throw new AppError(
      'CSV must contain a header row (name,email,department,role) and at least one data row.',
      400,
      'CSV_EMPTY'
    );
  }

  const headers = matrix[0].map((h) => h.toLowerCase().trim());
  const nameIdx = headers.indexOf('name');
  const emailIdx = headers.indexOf('email');
  const deptIdx = headers.indexOf('department');
  const roleIdx = headers.indexOf('role');

  if (emailIdx === -1 || nameIdx === -1) {
    throw new AppError(
      'CSV header must include at least "name" and "email" columns (optional: "department", "role").',
      400,
      'CSV_MISSING_HEADERS'
    );
  }

  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_CSV_ROWS) {
    throw new AppError(
      `CSV exceeds maximum of ${MAX_CSV_ROWS} invite rows per upload.`,
      400,
      'CSV_ROW_LIMIT_EXCEEDED'
    );
  }

  const validRows: CsvValidatedRow[] = [];
  const errors: CsvRowValidationError[] = [];
  const duplicateEmails: string[] = [];
  const seenInFile = new Set<string>();

  for (let i = 0; i < dataRows.length; i++) {
    const rowNumber = i + 2; // 1-based line number including header
    const cols = dataRows[i];
    const name = (cols[nameIdx] ?? '').trim();
    const rawEmail = (cols[emailIdx] ?? '').trim().toLowerCase();
    const department = deptIdx !== -1 ? (cols[deptIdx] ?? '').trim() || 'General' : 'General';
    const rawRole = roleIdx !== -1 ? (cols[roleIdx] ?? '').trim().toLowerCase() || 'member' : 'member';

    if (!name || name.length > 120) {
      errors.push({ rowNumber, email: rawEmail, reason: 'Name is required (max 120 characters).' });
      continue;
    }

    if (FORMULA_PREFIX_RE.test(name) || FORMULA_PREFIX_RE.test(department)) {
      errors.push({
        rowNumber,
        email: rawEmail,
        reason: 'Unsafe formula prefix (=, +, -, @) rejected in name or department.'
      });
      continue;
    }

    if (!EMAIL_RE.test(rawEmail)) {
      errors.push({ rowNumber, email: rawEmail, reason: 'Invalid email address.' });
      continue;
    }

    const roleParsed = TeamMemberRoleSchema.safeParse(rawRole);
    if (!roleParsed.success) {
      errors.push({
        rowNumber,
        email: rawEmail,
        reason: `Invalid role '${rawRole}'. Allowed: member, reviewer, institution_admin.`
      });
      continue;
    }

    if (seenInFile.has(rawEmail)) {
      duplicateEmails.push(rawEmail);
      errors.push({ rowNumber, email: rawEmail, reason: 'Duplicate email within CSV file.' });
      continue;
    }

    if (existingEmails.has(rawEmail)) {
      duplicateEmails.push(rawEmail);
      errors.push({
        rowNumber,
        email: rawEmail,
        reason: 'Email already has an active membership or pending invite in this institution.'
      });
      continue;
    }

    seenInFile.add(rawEmail);
    validRows.push({
      rowNumber,
      name,
      email: rawEmail,
      department,
      role: roleParsed.data as TeamMemberRole
    });
  }

  return {
    totalRows: dataRows.length,
    validRows,
    errors,
    duplicateEmails: Array.from(new Set(duplicateEmails))
  };
}
