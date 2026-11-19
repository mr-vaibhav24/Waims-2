import { defaultSiteSettingsStore } from '@waims/db';
import Link from 'next/link';
import { FileSignature } from 'lucide-react';
import { SettingsForm } from './settings-form';

/* Site settings (P1-T11): announcement bar. More settings join this page as their stores land. */
export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  const s = defaultSiteSettingsStore.get();
  return (
    <>
      <div className="p-head"><div><h1>Settings</h1><p className="sub">Website-wide settings. Changes go live immediately and are recorded in the audit log.</p></div><Link href="/admin/settings/agreement" className="p-btn"><FileSignature size={15} aria-hidden="true" />Publishing agreement</Link></div>
      <div className="mx-auto w-full max-w-[760px]">
        <SettingsForm initial={{ enabled: s.announcementBar.enabled, text: s.announcementBar.text, href: s.announcementBar.href ?? '' }} />
        {s.updatedBy && <p className="mt-3 text-[12px] text-ink-2">Last changed {new Date(s.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>}
      </div>
    </>
  );
}
