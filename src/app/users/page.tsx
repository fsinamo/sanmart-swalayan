'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [form, setForm] = useState({ username: '', password: '', role: 'KASIR' });
  const [pwForm, setPwForm] = useState({ username: '', oldPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function load() {
    const r = await fetch('/api/users');
    setUsers((await r.json()).items || []);
  }
  useEffect(() => { load(); }, []);

  async function addUser(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setMsg('');
    const r = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setMsg(`User ${form.username} ditambahkan.`);
    setForm({ username: '', password: '', role: 'KASIR' });
    load();
  }

  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setMsg('');
    const r = await fetch('/api/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pwForm) });
    const d = await r.json();
    if (!r.ok) { setErr(d.error); return; }
    setMsg('Password berhasil diperbarui.');
    setPwForm({ username: '', oldPassword: '', newPassword: '' });
  }

  return (
    <AppShell title="User & Hak Akses">
      {err && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{err}</div>}
      {msg && <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-5">
          <form onSubmit={addUser} className="bg-white rounded-2xl border p-5 space-y-3">
            <h3 className="font-semibold text-sm">Tambah User Baru (Admin)</h3>
            <input placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <input type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs">
              <option value="ADMIN">ADMIN</option>
              <option value="KEUANGAN">KEUANGAN</option>
              <option value="STAF">STAF</option>
              <option value="GUDANG">GUDANG</option>
              <option value="KASIR">KASIR</option>
              <option value="LAIN-LAIN">LAIN-LAIN</option>
            </select>
            <button className="w-full py-2 bg-brand-600 text-white rounded-xl text-xs font-semibold">Tambah User</button>
          </form>

          <form onSubmit={changePw} className="bg-white rounded-2xl border p-5 space-y-3">
            <h3 className="font-semibold text-sm">Ganti Password</h3>
            <input placeholder="Username (kosongkan = akun sendiri)" value={pwForm.username} onChange={(e) => setPwForm({ ...pwForm, username: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
            <input type="password" placeholder="Password Lama (non-admin)" value={pwForm.oldPassword} onChange={(e) => setPwForm({ ...pwForm, oldPassword: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" />
            <input type="password" placeholder="Password Baru" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-xs" required />
            <button className="w-full py-2 bg-slate-800 text-white rounded-xl text-xs font-semibold">Update Password</button>
          </form>
        </div>

        <div className="lg:col-span-2 bg-white rounded-2xl border overflow-hidden h-fit">
          <div className="px-4 py-3 font-semibold text-sm border-b">Daftar User</div>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="py-2.5 px-3 text-left">Username</th><th className="py-2.5 px-3 text-left">Role</th><th className="py-2.5 px-3 text-center">Status</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t">
                  <td className="py-2.5 px-3 font-medium">{u.username}</td>
                  <td className="py-2.5 px-3"><span className="px-2 py-0.5 rounded-full bg-slate-100 font-medium">{u.role}</span></td>
                  <td className="py-2.5 px-3 text-center">{u.is_active ? 'Aktif' : 'Nonaktif'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
