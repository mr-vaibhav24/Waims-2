import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { defaultAuthEngine, defaultDataPrincipalRightsEngine } from '@waims/db';
import { POST as postRights, GET as getRights } from './route';
import { GET as getAdminRequests } from '../../admin/dpdp/requests/route';
import { POST as postAdminStatus } from '../../admin/dpdp/requests/[id]/status/route';

describe('DPDP Rights Routes & Staff Queue (S11 / P1-T17-S3/S4)', () => {
  let userCookie = '';
  let userId = '';
  let adminCookie = '';

  beforeEach(() => {
    defaultDataPrincipalRightsEngine.clear();

    const userEmail = `dpdp-user-${Date.now()}@waims.internal`;
    const regUser = defaultAuthEngine.register({
      name: 'Priya Sharma',
      email: userEmail,
      password: 'Str0ng!Passw0rd#2026',
      role: 'author',
    });
    userId = regUser.user.id;
    const userLogin = defaultAuthEngine.login({
      email: userEmail,
      password: 'Str0ng!Passw0rd#2026',
    });
    if (userLogin.success && userLogin.sessionToken) {
      userCookie = `waims_session=${userLogin.sessionToken}`;
    }

    const adminEmail = `dpdp-admin-${Date.now()}@waims.internal`;
    defaultAuthEngine.register({
      name: 'DPO Staff',
      email: adminEmail,
      password: 'Str0ng!Passw0rd#2026',
      role: 'super_admin',
    });
    const adminLogin = defaultAuthEngine.login({
      email: adminEmail,
      password: 'Str0ng!Passw0rd#2026',
    });
    if (adminLogin.success && adminLogin.sessionToken) {
      adminCookie = `waims_session=${adminLogin.sessionToken}`;
    }
  });

  function makeReq(url: string, method: string, body?: unknown, cookie?: string): NextRequest {
    const headers = new Headers();
    if (body !== undefined) headers.set('content-type', 'application/json');
    if (cookie) headers.set('cookie', cookie);
    return new NextRequest(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  it('POST /api/dpdp/rights fulfills access request using real data stores', async () => {
    const res = await postRights(
      makeReq(
        'http://localhost:3000/api/dpdp/rights',
        'POST',
        { rightType: 'access', details: 'Export all my data' },
        userCookie
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('fulfilled');
    expect(data.exportPayload).toBeDefined();
    expect(data.exportPayload.dataPrincipal.name).toBe('Priya Sharma');
    expect(data.exportPayload.dataPrincipal.role).toBe('author');
    expect(data.exportPayload.fiduciaryDisclosure.dataFiduciary).toBe('WAIMS Academic Press');
  });

  it('POST /api/dpdp/rights fulfills correction request', async () => {
    const res = await postRights(
      makeReq(
        'http://localhost:3000/api/dpdp/rights',
        'POST',
        {
          rightType: 'correction',
          details: 'Update my legal name',
          corrections: { name: 'Dr. Priya Sharma' },
        },
        userCookie
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('fulfilled');
    expect(data.details).toContain('Dr. Priya Sharma');
  });

  it('POST /api/dpdp/rights fulfills erasure with SHA-256 audit tombstone', async () => {
    const res = await postRights(
      makeReq(
        'http://localhost:3000/api/dpdp/rights',
        'POST',
        { rightType: 'erasure', details: 'Erase account and profile' },
        userCookie
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('fulfilled');
    expect(data.auditTombstone).toBeDefined();
    expect(data.auditTombstone.length).toBe(64);
  });

  it('GET /api/dpdp/rights lists user requests', async () => {
    await postRights(
      makeReq(
        'http://localhost:3000/api/dpdp/rights',
        'POST',
        { rightType: 'access', details: 'Export data' },
        userCookie
      )
    );

    const res = await getRights(
      makeReq('http://localhost:3000/api/dpdp/rights', 'GET', undefined, userCookie)
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.userId).toBe(userId);
    expect(data.requests).toHaveLength(1);
  });

  it('GET /api/admin/dpdp/requests guards staff access and returns queue', async () => {
    // 1. Non-staff is forbidden (403)
    const nonStaffRes = await getAdminRequests(
      makeReq('http://localhost:3000/api/admin/dpdp/requests', 'GET', undefined, userCookie)
    );
    expect(nonStaffRes.status).toBe(403);

    // 2. Staff gets requests
    await postRights(
      makeReq(
        'http://localhost:3000/api/dpdp/rights',
        'POST',
        { rightType: 'grievance', details: 'Need review on retention timeline' },
        userCookie
      )
    );

    const staffRes = await getAdminRequests(
      makeReq('http://localhost:3000/api/admin/dpdp/requests', 'GET', undefined, adminCookie)
    );
    expect(staffRes.status).toBe(200);
    const staffData = await staffRes.json();
    expect(staffData.requests.length).toBeGreaterThanOrEqual(1);

    const targetReqId = staffData.requests[0].id;

    // 3. Staff updates status
    const updateRes = await postAdminStatus(
      makeReq(
        `http://localhost:3000/api/admin/dpdp/requests/${targetReqId}/status`,
        'POST',
        { status: 'in_progress', notes: 'Compliance officer reviewing' },
        adminCookie
      ),
      { params: Promise.resolve({ id: targetReqId }) }
    );
    expect(updateRes.status).toBe(200);
    const updateData = await updateRes.json();
    expect(updateData.ok).toBe(true);
    expect(updateData.request.status).toBe('in_progress');
  });
});
