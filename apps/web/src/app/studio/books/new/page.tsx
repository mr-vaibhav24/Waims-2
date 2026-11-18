import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';

export const dynamic = 'force-dynamic';
/** Creates a fresh draft id and opens the editor. */
export default function NewBook() { redirect(`/studio/books/${randomUUID()}`); }
