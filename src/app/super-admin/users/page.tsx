'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Building2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

interface UserRow {
  id: string;
  fullName: string;
  email: string;
  role: string;
  department: string;
  createdAt: string;
}

interface UsersApiResponse {
  kpis: {
    totalUsers: number;
    hodCount: number;
    facultyCount: number;
    unassignedDeptCount: number;
  };
  departments: string[];
  users: UserRow[];
}

export default function SuperAdminUsersPage() {
  const router = useRouter();
  const [data, setData] = useState<UsersApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'HOD' | 'FACULTY' | 'UNASSIGNED'>('ALL');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');

  // Add User Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'FACULTY' | 'HOD'>('FACULTY');
  const [newDepartment, setNewDepartment] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{ fullName: string; email: string; password: string } | null>(null);

  // Edit Role/Department Modal
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'FACULTY' | 'HOD'>('FACULTY');
  const [editDepartment, setEditDepartment] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/super-admin/users', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load users');
      const json: UsersApiResponse = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      setError('Unable to load users directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.users.filter((u) => {
      const matchesSearch =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q);
      const isUnassigned =
        !u.department || !u.department.trim() || u.department.trim().toLowerCase() === 'unassigned';
      const matchesRole =
        roleFilter === 'ALL'
          ? true
          : roleFilter === 'UNASSIGNED'
          ? isUnassigned
          : u.role === roleFilter;
      const matchesDept = deptFilter === 'ALL' || u.department === deptFilter;
      return matchesSearch && matchesRole && matchesDept;
    });
  }, [data, searchQuery, roleFilter, deptFilter]);

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddSubmitting(true);
    setAddError(null);
    try {
      const res = await fetch('/api/super-admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newFullName,
          email: newEmail,
          role: newRole,
          department: newDepartment || 'Computer Science & Engineering',
          password: newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAddError(json.error ?? 'Failed to create user.');
        return;
      }
      if (newPassword.trim()) {
        setCreatedCreds({
          fullName: newFullName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword.trim(),
        });
      }
      setAddModalOpen(false);
      setNewFullName('');
      setNewEmail('');
      setNewRole('FACULTY');
      setNewDepartment('');
      setNewPassword('');
      await loadUsers();
    } catch (err) {
      console.error(err);
      setAddError('Network error while creating user.');
    } finally {
      setAddSubmitting(false);
    }
  };

  const openEditModal = (user: UserRow) => {
    setEditingUser(user);
    setEditEmail(user.email);
    setEditRole(user.role === 'HOD' ? 'HOD' : 'FACULTY');
    setEditDepartment(user.department);
    setEditPassword('');
    setEditError(null);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditSubmitting(true);
    setEditError(null);
    try {
      const res = await fetch('/api/super-admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingUser.id,
          email: editEmail,
          role: editRole,
          department: editDepartment,
          ...(editPassword.trim() ? { password: editPassword.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditError(json.error ?? 'Failed to update user.');
        return;
      }
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      console.error(err);
      setEditError('Network error while updating user.');
    } finally {
      setEditSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 font-sans">
      {/* Frosted Top Header Bar */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Outcome360Logo />
            <div className="hidden lg:flex flex-col leading-tight border-l border-slate-200 pl-3">
              <span className="text-[10px] font-bold tracking-wider text-[#F15A24] uppercase">
                LOVELY PROFESSIONAL UNIVERSITY
              </span>
              <span className="text-xs font-semibold text-slate-700">
                UMS • OUTCOME360 | SUPER ADMIN PORTAL
              </span>
            </div>
          </div>

          <div className="flex-1 max-w-md hidden sm:block">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users by name or email..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-[#F15A24] border border-orange-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Super Admin
            </span>
            <button
              type="button"
              onClick={loadUsers}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 shadow-xs transition hover:bg-rose-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Soft Pill-Track 3-Tab Sub-Navigation */}
        <div className="border-t border-slate-100/80 bg-white/60 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
            <nav
              aria-label="Super Admin Navigation"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-[#f4f1ea] border border-slate-200/80 overflow-x-auto max-w-full"
            >
              <Link
                href="/super-admin/dashboard"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Overview
              </Link>
              <Link
                href="/super-admin/users"
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
                Users &amp; Roles
              </Link>
              <Link
                href="/super-admin/settings"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Departments &amp; Settings
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-sm font-medium shadow-xs">
            {error}
          </div>
        )}

        {createdCreds && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-5 py-4 text-xs text-emerald-900 shadow-xs">
            <div className="space-y-1">
              <p className="font-bold text-sm text-emerald-950">
                User Created: {createdCreds.fullName}
              </p>
              <p>
                Share these initial credentials: <span className="font-semibold">Email:</span>{' '}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-emerald-900 border border-emerald-200">
                  {createdCreds.email}
                </code>{' '}
                • <span className="font-semibold">Initial Password:</span>{' '}
                <code className="rounded bg-white px-1.5 py-0.5 font-mono text-emerald-900 border border-emerald-200">
                  {createdCreds.password}
                </code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreatedCreds(null)}
              className="self-start sm:self-center rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Header Strip + Add User Action */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200/80 px-6 py-5 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              Users &amp; Role Governance
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Create HOD and Faculty accounts, and assign or update institutional roles and departments.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAddError(null);
              setAddModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F15A24] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-[#d94e1c] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add HOD / Faculty
          </button>
        </section>

        {/* Live Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setRoleFilter('ALL')}
            className={`rounded-2xl border bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer ${
              roleFilter === 'ALL'
                ? 'border-[#F15A24] ring-2 ring-[#F15A24]/25'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Users
              </span>
              <span className="rounded-xl bg-slate-100 p-2 text-slate-600">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : data?.kpis.totalUsers ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">HODs &amp; Faculty in Prisma</p>
          </button>

          <button
            type="button"
            onClick={() => setRoleFilter(roleFilter === 'HOD' ? 'ALL' : 'HOD')}
            className={`rounded-2xl border bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer ${
              roleFilter === 'HOD'
                ? 'border-[#F15A24] ring-2 ring-[#F15A24]/25'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                HODs
              </span>
              <span className="rounded-xl bg-orange-50 p-2 text-[#F15A24]">
                <UserCheck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : data?.kpis.hodCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Department heads</p>
          </button>

          <button
            type="button"
            onClick={() => setRoleFilter(roleFilter === 'FACULTY' ? 'ALL' : 'FACULTY')}
            className={`rounded-2xl border bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer ${
              roleFilter === 'FACULTY'
                ? 'border-[#F15A24] ring-2 ring-[#F15A24]/25'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Faculty
              </span>
              <span className="rounded-xl bg-sky-50 p-2 text-sky-600">
                <Building2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : data?.kpis.facultyCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Course faculty members</p>
          </button>

          <button
            type="button"
            onClick={() => setRoleFilter(roleFilter === 'UNASSIGNED' ? 'ALL' : 'UNASSIGNED')}
            className={`rounded-2xl border bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer ${
              roleFilter === 'UNASSIGNED'
                ? 'border-[#F15A24] ring-2 ring-[#F15A24]/25'
                : 'border-slate-200/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Unassigned Dept
              </span>
              <span className="rounded-xl bg-amber-50 p-2 text-amber-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : data?.kpis.unassignedDeptCount ?? 0}
            </p>
            <p className="mt-1 text-xs text-slate-500">Users needing department</p>
          </button>
        </section>

        {/* Users Table + Filters */}
        <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Institutional User Directory
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {loading ? 'Loading...' : `${filteredUsers.length} matching users`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as 'ALL' | 'HOD' | 'FACULTY' | 'UNASSIGNED')
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
              >
                <option value="ALL">All Roles</option>
                <option value="HOD">HOD Only</option>
                <option value="FACULTY">Faculty Only</option>
                <option value="UNASSIGNED">Unassigned Dept</option>
              </select>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
              >
                <option value="ALL">All Departments</option>
                {(data?.departments ?? []).map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3.5">Name</th>
                  <th className="px-4 py-3.5">Email</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Department</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                      Loading users from Prisma...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                      No users match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-6 py-4 font-semibold text-slate-900">{user.fullName}</td>
                      <td className="px-4 py-4 text-slate-600">{user.email}</td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            user.role === 'HOD'
                              ? 'border-orange-200 bg-orange-50 text-[#F15A24]'
                              : 'border-sky-200 bg-sky-50 text-sky-700'
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-slate-700">{user.department}</td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(user)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5 text-slate-500" />
                          Reassign Role / Dept
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Add User Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F15A24]">
                  User Provisioning
                </span>
                <h3 className="text-lg font-bold text-slate-900">Add HOD / Faculty</h3>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-6 space-y-4">
              {addError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {addError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g., Dr. Priya Sharma"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  University Email
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g., priya.sharma@lpu.in"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Role
                  </label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as 'FACULTY' | 'HOD')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                  >
                    <option value="FACULTY">FACULTY</option>
                    <option value="HOD">HOD</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    list="dept-suggestions"
                    value={newDepartment}
                    onChange={(e) => setNewDepartment(e.target.value)}
                    placeholder="Computer Science & Engineering"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                  />
                  <datalist id="dept-suggestions">
                    {(data?.departments ?? []).map((dept) => (
                      <option key={dept} value={dept} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Initial Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewPassword(generateRandomPassword())}
                    className="text-[11px] font-semibold text-[#F15A24] hover:underline cursor-pointer"
                  >
                    Generate Password
                  </button>
                </div>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Set initial password (optional)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Reset Password (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditPassword(generateRandomPassword())}
                    className="text-[11px] font-semibold text-[#F15A24] hover:underline cursor-pointer"
                  >
                    Generate
                  </button>
                </div>
                <input
                  type="text"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Leave blank to keep current password"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addSubmitting}
                  className="rounded-xl bg-[#F15A24] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d94e1c] disabled:opacity-60 cursor-pointer"
                >
                  {addSubmitting ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Role / Department Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => setEditingUser(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F15A24]">
                  Role &amp; Department
                </span>
                <h3 className="text-lg font-bold text-slate-900">{editingUser.fullName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="p-6 space-y-4">
              {editError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Role
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as 'FACULTY' | 'HOD')}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                >
                  <option value="FACULTY">FACULTY</option>
                  <option value="HOD">HOD</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department
                </label>
                <input
                  type="text"
                  required
                  list="dept-suggestions"
                  value={editDepartment}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Initial Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setNewPassword(generateRandomPassword())}
                    className="text-[11px] font-semibold text-[#F15A24] hover:underline cursor-pointer"
                  >
                    Generate Password
                  </button>
                </div>
                <input
                  type="text"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Set initial password (optional)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Reset Password (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditPassword(generateRandomPassword())}
                    className="text-[11px] font-semibold text-[#F15A24] hover:underline cursor-pointer"
                  >
                    Generate
                  </button>
                </div>
                <input
                  type="text"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Leave blank to keep current password"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="rounded-xl bg-[#F15A24] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d94e1c] disabled:opacity-60 cursor-pointer"
                >
                  {editSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
