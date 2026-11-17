'use client';

import React, { useState } from 'react';
import type { Institution, FacultyMember } from '@waims/types';

export default function InstitutionAdminPage() {
  const [institution, setInstitution] = useState<Institution>({
    id: 'inst_iitd_01',
    name: 'Indian Institute of Technology Delhi',
    slug: 'iit-delhi',
    domain: 'iitd.ac.in',
    verificationStatus: 'verified',
    contactEmail: 'dean.research@iitd.ac.in',
    billingOwnerId: 'user_dean_01',
    planId: 'academic_institution',
    quotas: {
      totalBooksAllowed: 25,
      booksCreated: 14,
      facultyMembersLimit: 50,
      facultyMembersCount: 22,
      aiChecksLimit: 150,
      aiChecksUsed: 68,
    },
    createdAt: '2026-01-15T00:00:00Z',
    updatedAt: '2026-11-17T00:00:00Z',
  });

  const [faculty, setFaculty] = useState<FacultyMember[]>([
    {
      id: 'f1',
      institutionId: 'inst_iitd_01',
      userEmail: 'dean.research@iitd.ac.in',
      userName: 'Prof. R. K. Sharma',
      role: 'admin',
      department: 'Dean of Research & Publications',
      status: 'active',
      invitedAt: '2026-01-15T00:00:00Z',
      joinedAt: '2026-01-15T00:00:00Z',
    },
    {
      id: 'f2',
      institutionId: 'inst_iitd_01',
      userEmail: 'akash.verma@cse.iitd.ac.in',
      userName: 'Dr. Akash Verma',
      role: 'faculty_author',
      department: 'Computer Science & Engineering',
      status: 'active',
      invitedAt: '2026-02-10T00:00:00Z',
      joinedAt: '2026-02-11T00:00:00Z',
    },
    {
      id: 'f3',
      institutionId: 'inst_iitd_01',
      userEmail: 'priya.nair@hss.iitd.ac.in',
      userName: 'Dr. Priya Nair',
      role: 'department_head',
      department: 'Humanities & Social Sciences',
      status: 'active',
      invitedAt: '2026-03-01T00:00:00Z',
      joinedAt: '2026-03-02T00:00:00Z',
    },
  ]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteDept, setInviteDept] = useState('');
  const [inviteRole, setInviteRole] = useState<'faculty_author' | 'department_head' | 'student_researcher'>('faculty_author');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setIsSubmitting(true);

    const newMember: FacultyMember = {
      id: `f_${Date.now()}`,
      institutionId: institution.id,
      userEmail: inviteEmail.trim(),
      userName: inviteName.trim() || 'Invited Scholar',
      role: inviteRole,
      department: inviteDept.trim() || 'General Faculty',
      status: 'invited',
      invitedAt: new Date().toISOString(),
    };

    setFaculty((prev) => [...prev, newMember]);
    setInstitution((prev) => ({
      ...prev,
      quotas: {
        ...prev.quotas,
        facultyMembersCount: prev.quotas.facultyMembersCount + 1,
      },
    }));

    setInviteEmail('');
    setInviteName('');
    setInviteDept('');
    setIsSubmitting(false);
  };

  const booksPct = Math.round((institution.quotas.booksCreated / institution.quotas.totalBooksAllowed) * 100);
  const facultyPct = Math.round((institution.quotas.facultyMembersCount / institution.quotas.facultyMembersLimit) * 100);

  return (
    <div style={{ maxWidth: 1100, margin: '40px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28, borderBottom: '1px solid #e5e7eb', paddingBottom: 20 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0 }}>{institution.name}</h1>
            <span style={{ background: '#dcfce7', color: '#166534', fontSize: 12, padding: '3px 10px', borderRadius: 999, fontWeight: 700 }}>
              ✓ Verified Domain: @{institution.domain}
            </span>
          </div>
          <p style={{ color: '#6b7280', fontSize: 14, margin: '6px 0 0 0' }}>
            Institutional Publishing Portal • Billing Owner: <strong>{institution.contactEmail}</strong>
          </p>
        </div>

        <a
          href="/pricing"
          style={{ padding: '8px 16px', background: '#111827', color: '#fff', borderRadius: 6, fontSize: 13, textDecoration: 'none', fontWeight: 600 }}
        >
          Manage Subscription
        </a>
      </header>

      {/* Quota Cards */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, marginBottom: 36 }}>
        {/* Book Projects Quota */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}>
            <span style={{ fontWeight: 600 }}>Sponsored Book Projects</span>
            <strong>{institution.quotas.booksCreated} / {institution.quotas.totalBooksAllowed}</strong>
          </div>
          <div style={{ width: '100%', height: 8, background: '#f3f4f6', borderRadius: 4, overflow: 'hidden', marginBottom: 8 }}>
            <div style={{ width: `${booksPct}%`, height: '100%', background: '#2563eb', borderRadius: 4 }} />
          </div>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {institution.quotas.totalBooksAllowed - institution.quotas.booksCreated} publishing slots remaining this academic year.
          </div>
        </div>

        {/* Faculty Seats Quota */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}>
            <span style={{ fontWeight: 600 }}>Active Faculty & Researcher Seats</span>
            <strong>{institution.quotas.facultyMembersCount} / {institution.quotas.facultyMembersLimit}</strong>
          </div>
          <div style={{ width: '100%', height: 8, background: '#f3f4f6', borderRadius: 4, overflow: 'hidden', marginBottom: 8 }}>
            <div style={{ width: `${facultyPct}%`, height: '100%', background: '#10b981', borderRadius: 4 }} />
          </div>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {institution.quotas.facultyMembersLimit - institution.quotas.facultyMembersCount} seats available for department scholars.
          </div>
        </div>

        {/* AI Checks Quota */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14 }}>
            <span style={{ fontWeight: 600 }}>AI Editorial & Plagiarism Audits</span>
            <strong>{institution.quotas.aiChecksUsed} / {institution.quotas.aiChecksLimit}</strong>
          </div>
          <div style={{ width: '100%', height: 8, background: '#f3f4f6', borderRadius: 4, overflow: 'hidden', marginBottom: 8 }}>
            <div style={{ width: `${Math.round((institution.quotas.aiChecksUsed / institution.quotas.aiChecksLimit) * 100)}%`, height: '100%', background: '#8b5cf6', borderRadius: 4 }} />
          </div>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            Uncapped pooled checks across all university departments.
          </div>
        </div>
      </section>

      {/* Main Grid: Roster & Invite Form */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24 }}>
        {/* Roster Table */}
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, padding: 24 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px 0' }}>Institutional Faculty Roster</h3>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f9fafb', textAlign: 'left', borderBottom: '1px solid #e5e7eb' }}>
                <th style={{ padding: '10px 12px' }}>Name & Email</th>
                <th style={{ padding: '10px 12px' }}>Department</th>
                <th style={{ padding: '10px 12px' }}>Role</th>
                <th style={{ padding: '10px 12px', textAlign: 'center' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {faculty.map((f) => (
                <tr key={f.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '12px' }}>
                    <div style={{ fontWeight: 600 }}>{f.userName}</div>
                    <div style={{ color: '#6b7280', fontSize: 12 }}>{f.userEmail}</div>
                  </td>
                  <td style={{ padding: '12px', color: '#374151' }}>{f.department}</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: '#f3f4f6', color: '#374151', textTransform: 'capitalize' }}>
                      {f.role.replace('_', ' ')}
                    </span>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: f.status === 'active' ? '#166534' : '#ca8a04' }}>
                      ● {f.status.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Invite Form */}
        <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 10, padding: 24, alignSelf: 'start' }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px 0' }}>Invite Faculty Member</h3>

          <form onSubmit={handleInvite}>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Full Name</label>
              <input
                type="text"
                placeholder="Dr. Rajesh Gupta"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 13 }}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Institutional Email</label>
              <input
                type="email"
                required
                placeholder="r.gupta@iitd.ac.in"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 13 }}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Department</label>
              <input
                type="text"
                placeholder="Physics / Electrical Eng"
                value={inviteDept}
                onChange={(e) => setInviteDept(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 13 }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as any)}
                style={{ width: '100%', padding: '8px 10px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 13 }}
              >
                <option value="faculty_author">Faculty Author</option>
                <option value="department_head">Department Head / Editor</option>
                <option value="student_researcher">Student Researcher</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                width: '100%',
                padding: '10px 16px',
                background: '#2563eb',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Send Institutional Invite
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
