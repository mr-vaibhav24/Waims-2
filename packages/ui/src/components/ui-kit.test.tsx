import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Button, Card, CardHeader, CardTitle, CardContent, Input, Select, Field, Checkbox, Badge, Alert, EmptyState, Avatar, Table, THead, TBody, TR, TH, TD, Tabs } from '../index';

const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe('UI kit (P0-T10)', () => {
  it('Button uses the style-guide classes and defaults to type=button', () => {
    expect(html(<Button>Cancel</Button>)).toContain('class="p-btn"');
    expect(html(<Button variant="primary">Save</Button>)).toContain('p-btn primary');
    expect(html(<Button variant="link">More</Button>)).toContain('class="p-link"');
    expect(html(<Button>Save</Button>)).toContain('type="button"');
  });

  it('Button loading disables it and sets aria-busy', () => {
    const out = html(<Button loading>Saving</Button>);
    expect(out).toContain('disabled=""');
    expect(out).toContain('aria-busy="true"');
  });

  it('Field links label, control and error for screen readers', () => {
    const out = html(
      <Field label="Email" error="Required">
        {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} />}
      </Field>
    );
    const id = /<label for="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`id="${id}"`);
    expect(out).toContain(`aria-describedby="${id}-error"`);
    expect(out).toContain('aria-invalid="true"');
  });

  it('Tabs render the ARIA tabs pattern with one selected tab', () => {
    const out = html(<Tabs items={[{ id: 'a', label: 'A', content: 'one' }, { id: 'b', label: 'B', content: 'two' }]} />);
    expect(out).toContain('role="tablist"');
    expect(out.match(/aria-selected="true"/g)?.length).toBe(1);
    expect(out).toContain('role="tabpanel"');
  });

  it('renders every display component without throwing', () => {
    const out = html(
      <Card>
        <CardHeader><CardTitle>T</CardTitle><Badge tone="ok" dot>Done</Badge></CardHeader>
        <CardContent>
          <Select defaultValue="a"><option value="a">A</option></Select>
          <Checkbox label="Agree" />
          <Alert tone="warn" title="Heads up">Text</Alert>
          <EmptyState title="Nothing yet" />
          <Avatar name="Prisha Jain" />
          <Table><THead><TR><TH>Name</TH></TR></THead><TBody><TR><TD>x</TD></TR></TBody></Table>
        </CardContent>
      </Card>
    );
    expect(out).toContain('Done');
    expect(out).toContain('aria-label="Prisha Jain"');
    expect(out).toContain('>PJ<');
  });
});
