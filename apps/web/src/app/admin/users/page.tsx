'use client';

import { useState } from 'react';

interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: string;
  emailVerified: boolean;
}

const initialUsers: ManagedUser[] = [
  { id: '11111111-aaaa-1111-1111-111111111111', name: 'Dr. Aarav Sharma', email: 'aarav@univ.edu', role: 'author', emailVerified: true },
  { id: '22222222-bbbb-2222-2222-222222222222', name: 'Priya Deshmukh', email: 'priya@law.org', role: 'proofreader', emailVerified: true },
  { id: '33333333-cccc-3333-3333-333333333333', name: 'Prof. Ramesh Chandra', email: 'ramesh@iit.ac.in', role: 'qrate_assessor', emailVerified: true },
  { id: '44444444-dddd-4444-4444-444444444444', name: 'Devendra Patel', email: 'dev@media.com', role: 'broadcast_media', emailVerified: true },
  { id: '55555555-eeee-5555-5555-555555555555', name: 'System Admin', email: 'admin@waims.org', role: 'admin', emailVerified: true }
];

export default function AdminUsersPage() {
  const [userList, setUserList] = useState<ManagedUser[]>(initialUsers);
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState('');

  async function handleRoleUpdate(userId: string) {
    const newRole = selectedRoles[userId];
    if (!newRole) return;

    setStatusMessage(`Updating role for ${userId}...`);

    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole })
      });

      const data = await res.json();
      if (!res.ok) {
        setStatusMessage(`Error: ${data.error || 'Failed to update role'}`);
      } else {
        setUserList(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
        setStatusMessage(`Successfully updated role to ${newRole}`);
      }
    } catch {
      setStatusMessage('Network error while updating role');
    }
  }

  return (
    <main className="min-h-screen p-8 bg-slate-950 text-white">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">User & Role Management</h1>
          <p className="text-slate-400 mt-1">Super Admin Role Assignment & Access Governance (9 Roles)</p>
        </header>

        {statusMessage && (
          <div role="status" className="p-4 mb-6 rounded-lg bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-sm">
            {statusMessage}
          </div>
        )}

        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase tracking-wider bg-slate-900/50">
                <th className="p-4">User</th>
                <th className="p-4">Email</th>
                <th className="p-4">Current Role</th>
                <th className="p-4">Assign New Role</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-sm">
              {userList.map(u => (
                <tr key={u.id} className="hover:bg-slate-800/50 transition">
                  <td className="p-4 font-medium text-white">{u.name}</td>
                  <td className="p-4 text-slate-400">{u.email}</td>
                  <td className="p-4">
                    <span className="inline-block px-2.5 py-1 rounded-full text-xs font-mono bg-slate-800 text-emerald-400 border border-slate-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="p-4">
                    <select
                      value={selectedRoles[u.id] || u.role}
                      onChange={(e) => setSelectedRoles({ ...selectedRoles, [u.id]: e.target.value })}
                      className="px-3 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-white text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="reader">reader</option>
                      <option value="author">author</option>
                      <option value="institution_admin">institution_admin</option>
                      <option value="institution_member">institution_member</option>
                      <option value="proofreader">proofreader</option>
                      <option value="qrate_assessor">qrate_assessor</option>
                      <option value="broadcast_media">broadcast_media</option>
                      <option value="admin">admin</option>
                      <option value="super_admin">super_admin</option>
                    </select>
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => handleRoleUpdate(u.id)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg transition"
                    >
                      Update Role
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
