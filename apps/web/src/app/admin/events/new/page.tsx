import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getPanelAccess } from '../../../../components/panel/guard';
import { EventForm } from '../forms';

export const dynamic = 'force-dynamic';

export default async function NewEvent() {
  await getPanelAccess();
  return (
    <>
      <div className="p-page-title"><Link href="/admin/events" className="p-back" aria-label="Back to events"><ArrowLeft size={18} strokeWidth={1.75} /></Link><h1>New event</h1></div>
      <div className="mx-auto w-full max-w-[1000px]"><section className="p-card solid"><EventForm /></section></div>
    </>
  );
}
