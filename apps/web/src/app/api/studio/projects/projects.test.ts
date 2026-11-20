import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultAuthorProjectStore } from '@waims/db';
import { GET as listProjects, POST as createProject } from './route';
import {
  GET as getProject,
  PATCH as patchProject,
  DELETE as deleteProject,
} from './[id]/route';

function signIn(name: string, email: string, role: 'author' | 'reader' = 'author'): string {
  defaultAuthEngine.register({ name, email, password: 'Str0ng!Passw0rd#2026', role });
  const res = defaultAuthEngine.login({ email, password: 'Str0ng!Passw0rd#2026' });
  if (!res.success || !res.sessionToken) throw new Error('test login failed');
  return res.sessionToken;
}

function makeReq(
  url: string,
  init: { method?: string; token?: string; body?: unknown } = {}
): NextRequest {
  const headers = new Headers();
  if (init.token) headers.set('cookie', `waims_session=${init.token}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return new NextRequest(url, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

describe('P2-T01-S1 / S12: /api/studio/projects HTTP routes', () => {
  const stamp = Date.now();
  let authorAToken: string;
  let authorBToken: string;

  beforeEach(() => {
    defaultAuthorProjectStore.clear();
    authorAToken = signIn('Author A', `proj-a-${stamp}-${Math.random()}@example.test`, 'author');
    authorBToken = signIn('Author B', `proj-b-${stamp}-${Math.random()}@example.test`, 'author');
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await listProjects(makeReq('http://localhost/api/studio/projects'));
    expect(res.status).toBe(401);
  });

  it('rejects invalid project creation payload with 400', async () => {
    const res = await createProject(
      makeReq('http://localhost/api/studio/projects', {
        method: 'POST',
        token: authorAToken,
        body: { title: '' }, // empty title
      })
    );
    expect(res.status).toBe(400);
  });

  it('creates, lists, retrieves, updates, and soft-deletes author projects with OWASP A01 owner isolation', async () => {
    // 1. Create project as Author A
    const createRes = await createProject(
      makeReq('http://localhost/api/studio/projects', {
        method: 'POST',
        token: authorAToken,
        body: {
          title: 'Chronicles of Indraprastha',
          description: 'Historical fiction novel',
          language: 'hi',
          targetWordCount: 75000,
        },
      })
    );
    expect(createRes.status).toBe(201);
    const { project } = await createRes.json();
    expect(project.id).toBeDefined();
    expect(project.title).toBe('Chronicles of Indraprastha');
    expect(project.language).toBe('hi');
    expect(project.status).toBe('draft');

    // 2. List projects for Author A
    const listRes = await listProjects(
      makeReq('http://localhost/api/studio/projects', { token: authorAToken })
    );
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.total).toBe(1);
    expect(listData.projects[0].id).toBe(project.id);

    // 3. Author B list is empty
    const listBRes = await listProjects(
      makeReq('http://localhost/api/studio/projects', { token: authorBToken })
    );
    expect(listBRes.status).toBe(200);
    const listBData = await listBRes.json();
    expect(listBData.total).toBe(0);

    // 4. Author B cannot read Author A's project (OWASP A01 -> 404)
    const bGetRes = await getProject(
      makeReq(`http://localhost/api/studio/projects/${project.id}`, { token: authorBToken }),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(bGetRes.status).toBe(404);

    // 5. Author B cannot update Author A's project -> 404
    const bPatchRes = await patchProject(
      makeReq(`http://localhost/api/studio/projects/${project.id}`, {
        method: 'PATCH',
        token: authorBToken,
        body: { title: 'Hijacked' },
      }),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(bPatchRes.status).toBe(404);

    // 6. Author B cannot delete Author A's project -> 404
    const bDeleteRes = await deleteProject(
      makeReq(`http://localhost/api/studio/projects/${project.id}`, {
        method: 'DELETE',
        token: authorBToken,
      }),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(bDeleteRes.status).toBe(404);

    // 7. Author A reads own project -> 200
    const aGetRes = await getProject(
      makeReq(`http://localhost/api/studio/projects/${project.id}`, { token: authorAToken }),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(aGetRes.status).toBe(200);
    const aGetData = await aGetRes.json();
    expect(aGetData.project.id).toBe(project.id);

    // 8. Author A updates own project -> 200
    const aPatchRes = await patchProject(
      makeReq(`http://localhost/api/studio/projects/${project.id}`, {
        method: 'PATCH',
        token: authorAToken,
        body: {
          title: 'Chronicles of Indraprastha: The Return',
          status: 'in_progress',
        },
      }),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(aPatchRes.status).toBe(200);
    const aPatchData = await aPatchRes.json();
    expect(aPatchData.project.title).toBe('Chronicles of Indraprastha: The Return');
    expect(aPatchData.project.status).toBe('in_progress');

    // 9. Author A soft deletes project -> 200
    const aDelRes = await deleteProject(
      makeReq(`http://localhost/api/studio/projects/${project.id}`, {
        method: 'DELETE',
        token: authorAToken,
      }),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(aDelRes.status).toBe(200);

    // 10. Subsequent GET by Author A returns 404
    const afterDelGet = await getProject(
      makeReq(`http://localhost/api/studio/projects/${project.id}`, { token: authorAToken }),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(afterDelGet.status).toBe(404);
  });
});
