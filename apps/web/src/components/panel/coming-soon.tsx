import { Card, EmptyState } from '@waims/ui';
import { Hammer } from 'lucide-react';

/** Placeholder for panel screens whose ticket is not built yet (keeps every menu link working). */
export function ComingSoon({ title, ticket, description }: { title: string; ticket: string; description: string }) {
  return (
    <>
      <div className="p-head">
        <div>
          <h1>{title}</h1>
          <p className="sub">Planned in {ticket}</p>
        </div>
      </div>
      <Card variant="solid">
        <EmptyState icon={<Hammer className="h-6 w-6" strokeWidth={1.75} />} title="This screen is not built yet" description={description} />
      </Card>
    </>
  );
}
