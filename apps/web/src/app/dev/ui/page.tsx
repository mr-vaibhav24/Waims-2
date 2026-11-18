'use client';

import * as React from 'react';
import {
  Alert, Avatar, Badge, Button, Card, CardContent, CardFooter, CardHeader, CardTitle, Checkbox, EmptyState, Field,
  Dropdown, Input, Modal, ProgressBar, DotList, Skeleton, Table, Tabs, TBody, TD, TH, THead, Textarea, ToastProvider, TR, useToast,
} from '@waims/ui';
import { BookOpen, Plus, Upload } from 'lucide-react';

/* P0-T10 showcase: every shared component, in light and dark. Pages must be built from these. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-2">{title}</h2>
      {children}
    </section>
  );
}

function Demo() {
  const toast = useToast();
  const [open, setOpen] = React.useState(false);
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    return () => document.documentElement.removeAttribute('data-theme');
  }, [dark]);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-2">WAIMS 2.0 · P0-T10</p>
          <h1 className="text-2xl font-bold text-ink">UI kit</h1>
          <p className="text-sm text-ink-2">Import from <code className="font-mono">@waims/ui</code>. Colours come from design tokens, so dark mode works everywhere.</p>
        </div>
        <Checkbox label="Dark mode" checked={dark} onChange={(e) => setDark(e.target.checked)} />
      </header>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">Save</Button>
          <Button variant="accent" icon={<Plus className="h-4 w-4" />}>New book</Button>
          <Button icon={<Upload className="h-4 w-4" />}>Import</Button>
          <Button variant="critical">Delete</Button>
          <Button variant="plain">Quiet</Button>
          <Button variant="link">Learn more</Button>
          <Button variant="primary" loading>Saving</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
        </div>
      </Section>

      <Section title="Form fields">
        <Card variant="solid">
          <CardContent className="sm:grid-cols-2">
            <Field label="Book title" required help="Shown on the cover and the book page.">
              {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} placeholder="e.g. Climate and Society" />}
            </Field>
            <Field label="Language">
              {({ id }) => (
                <Dropdown id={id} name="language" defaultValue="en" options={[
                  { value: 'en', label: 'English' },
                  { value: 'hi', label: 'हिन्दी (Hindi)' },
                  { value: 'bi', label: 'Bilingual (English + Hindi)' },
                ]} />
              )}
            </Field>
            <Field label="ISBN" error="Enter a valid 13-digit ISBN">
              {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} defaultValue="978-12" />}
            </Field>
            <Field label="Short description">
              {({ id }) => <Textarea id={id} rows={3} placeholder="Two or three sentences" />}
            </Field>
            <Checkbox label="I keep the copyright of this work" defaultChecked />
          </CardContent>
        </Card>
      </Section>

      <Section title="Cards">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card variant="solid">
            <CardHeader><CardTitle>Solid card</CardTitle><Badge tone="ok" dot>Published</Badge></CardHeader>
            <CardContent className="text-ink-2">Shopify form card for settings and forms.</CardContent>
            <CardFooter><Button>Cancel</Button><Button variant="primary">Save</Button></CardFooter>
          </Card>
          <Card>
            <CardHeader><CardTitle>Glass card</CardTitle><Badge tone="brand">Qrate A++</Badge></CardHeader>
            <CardContent className="text-ink-2">Default card: glass inside the card, never behind it.</CardContent>
          </Card>
        </div>
      </Section>

      <Section title="Badges and alerts">
        <div className="flex flex-wrap gap-2">
          <Badge>Draft</Badge><Badge tone="brand">In review</Badge><Badge tone="ok" dot>Done</Badge>
          <Badge tone="warn">Needs changes</Badge><Badge tone="danger">Rejected</Badge><Badge tone="info">New</Badge>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <Alert tone="info" title="Heads up">Your book is in the review queue.</Alert>
          <Alert tone="ok" title="Saved">All changes saved.</Alert>
          <Alert tone="warn" title="Check this">Two chapters have no summary.</Alert>
          <Alert tone="danger" title="Upload failed">The file is larger than 50 MB.</Alert>
        </div>
      </Section>

      <Section title="Progress and status list">
        <Card variant="solid"><CardContent>
          <ProgressBar value={52} label="Roadmap progress" />
          <DotList items={[{ label: 'Online store', on: true, meta: 'Live' }, { label: 'Print on demand', meta: 'Not set up' }]} />
        </CardContent></Card>
      </Section>

      <Section title="Tabs">
        <Card variant="solid"><CardContent>
          <Tabs items={[
            { id: 'details', label: 'Details', content: <p className="text-ink-2">Book details panel.</p> },
            { id: 'chapters', label: 'Chapters', content: <p className="text-ink-2">Chapter list.</p> },
            { id: 'audio', label: 'Audio', content: <p className="text-ink-2">Audio settings.</p> },
          ]} />
        </CardContent></Card>
      </Section>

      <Section title="Table">
        <Table>
          <THead><TR><TH>Author</TH><TH>Book</TH><TH>Status</TH></TR></THead>
          <TBody>
            <TR><TD><span className="flex items-center gap-2"><Avatar name="Example Author" size={24} />Example Author</span></TD><TD>Sample title</TD><TD><Badge tone="ok" dot>Published</Badge></TD></TR>
            <TR><TD><span className="flex items-center gap-2"><Avatar name="Second Writer" size={24} />Second Writer</span></TD><TD>Another title</TD><TD><Badge tone="brand">In review</Badge></TD></TR>
          </TBody>
        </Table>
      </Section>

      <Section title="Empty, loading, modal, toast">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card><EmptyState icon={<BookOpen className="h-6 w-6" />} title="No books yet" description="Create your first book or import a Word file." action={<Button variant="accent" size="sm">New book</Button>} /></Card>
          <Card><CardContent className="gap-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /></CardContent></Card>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setOpen(true)}>Open modal</Button>
          <Button onClick={() => toast('Changes saved', 'ok')}>Show toast</Button>
        </div>
        <Modal open={open} onClose={() => setOpen(false)} title="Submit for review?" footer={<><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" onClick={() => { setOpen(false); toast('Submitted for review', 'ok'); }}>Submit</Button></>}>
          Your book will be locked while the editors review it.
        </Modal>
      </Section>
    </main>
  );
}

export default function UiKitPage() {
  return (
    <ToastProvider>
      <Demo />
    </ToastProvider>
  );
}
