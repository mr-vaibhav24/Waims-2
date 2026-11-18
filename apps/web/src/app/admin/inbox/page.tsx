import { Mail } from 'lucide-react';
import { contactInbox } from '../../../lib/contact-inbox';

/* Panel: messages from the public contact form (newest first). Admin only (nav permission). */
export const dynamic = 'force-dynamic';

export default function InboxPage() {
  const items = contactInbox.list();
  return (
    <>
      <div className="p-head"><div><h1>Inbox</h1><p className="sub">Messages from the contact form. Reply by email.</p></div></div>
      {items.length === 0 ? (
        <div className="p-card solid flex flex-col items-center gap-2 py-12 text-center">
          <Mail size={26} strokeWidth={1.5} className="text-ink-2" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-ink">No messages yet</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {items.map((m) => (
            <li key={m.id} className="p-card solid">
              <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <b className="text-[14px] text-ink">{m.name}</b>
                <a href={`mailto:${encodeURIComponent(m.email)}`} className="text-accent hover:underline">{m.email}</a>
                {m.organisation && <span className="text-ink-2">· {m.organisation}</span>}
                <span className="p-badge info capitalize">{m.topic.replace(/-/g, ' ')}</span>
                <span className="ml-auto text-ink-2">{new Date(m.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <p className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{m.message}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
