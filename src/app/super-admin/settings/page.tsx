'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

interface DepartmentRow {
  name: string;
  code: string;
  hodName: string | null;
  facultyCount: number;
  courseCount: number;
  sectionCount: number;
}

interface InstitutionalSettingData {
  id: string;
  activeAcademicTerm: string;
  attainmentThreshold: number;
  assessmentStructure: string;
}

interface SettingsApiResponse {
  departments: DepartmentRow[];
  setting: InstitutionalSettingData;
}

export default function SuperAdminSettingsPage() {
  const router = useRouter();
  const [data, setData] = useState<SettingsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Add Department Modal
  const [addDeptOpen, setAddDeptOpen] = useState(false);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptSubmitting, setDeptSubmitting] = useState(false);
  const [deptError, setDeptError] = useState<string | null>(null);

  // Institutional Settings Form
  const [activeTerm, setActiveTerm] = useState('2026-27 Odd Term');
  const [threshold, setThreshold] = useState('60');
  const [assessmentNote, setAssessmentNote] = useState(
    '3 Continuous Assessments, 1 Mid-Term, 1 End-Term'
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/super-admin/settings', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? 'Unable to load departments and institutional settings.');
        return;
      }
      setData(json as SettingsApiResponse);
      if (json.setting) {
        setActiveTerm(json.setting.activeAcademicTerm);
        setThreshold(String(json.setting.attainmentThreshold));
        setAssessmentNote(json.setting.assessmentStructure);
      }
    } catch (err) {
      console.error(err);
      setError('Unable to load departments and institutional settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

  const filteredDepartments = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.departments;
    return data.departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        (d.hodName && d.hodName.toLowerCase().includes(q))
    );
  }, [data, searchQuery]);

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeptSubmitting(true);
    setDeptError(null);
    try {
      const res = await fetch('/api/super-admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: deptName,
          code: deptCode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDeptError(json.error ?? 'Failed to create department.');
        return;
      }
      setAddDeptOpen(false);
      setDeptName('');
      setDeptCode('');
      await loadSettings();
    } catch (err) {
      console.error(err);
      setDeptError('Network error while creating department.');
    } finally {
      setDeptSubmitting(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMessage(null);
    setSettingsError(null);
    try {
      const res = await fetch('/api/super-admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activeAcademicTerm: activeTerm,
          attainmentThreshold: Number(threshold),
          assessmentStructure: assessmentNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSettingsError(json.error ?? 'Failed to save settings.');
        return;
      }
      setSettingsMessage('Institutional settings saved to Prisma.');
      setTimeout(() => setSettingsMessage(null), 3500);
      await loadSettings();
    } catch (err) {
      console.error(err);
      setSettingsError('Network error while saving settings.');
    } finally {
      setSavingSettings(false);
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
                placeholder="Search departments by name, code, or HOD..."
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
              onClick={loadSettings}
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
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Users &amp; Roles
              </Link>
              <Link
                href="/super-admin/settings"
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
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

        {/* Header Strip */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200/80 px-6 py-5 shadow-xs">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              Departments &amp; Institutional Settings
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Manage academic departments and configure institutional OBE benchmarks and active term rules.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeptError(null);
              setAddDeptOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F15A24] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-[#d94e1c] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Department
          </button>
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Departments Management Table (2 cols on lg) */}
          <section className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <span className="rounded-xl bg-slate-100 p-2 text-slate-600">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Academic Departments</h2>
                  <p className="text-xs text-slate-500">
                    {loading ? 'Loading...' : `${filteredDepartments.length} departments`}
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3.5">Department</th>
                    <th className="px-4 py-3.5">Code</th>
                    <th className="px-4 py-3.5">Assigned HOD</th>
                    <th className="px-4 py-3.5 text-right">Faculty</th>
                    <th className="px-6 py-3.5 text-right">Courses / Sections</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                        Loading departments from Prisma...
                      </td>
                    </tr>
                  ) : filteredDepartments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                        No departments match your search.
                      </td>
                    </tr>
                  ) : (
                    filteredDepartments.map((dept) => (
                      <tr key={dept.name} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-6 py-4 font-semibold text-slate-900">{dept.name}</td>
                        <td className="px-4 py-4">
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-mono font-semibold text-slate-700">
                            {dept.code}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {dept.hodName ?? (
                            <span className="text-xs font-semibold text-amber-700">Unassigned</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right font-semibold text-slate-700 tabular-nums">
                          {dept.facultyCount}
                        </td>
                        <td className="px-6 py-4 text-right font-semibold text-slate-700 tabular-nums">
                          {dept.courseCount} / {dept.sectionCount}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Academic Term & OBE Configuration Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all duration-200 hover:border-slate-300/90 hover:shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Academic Term &amp; OBE Rules
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Institutional benchmarks persisted in Prisma
                </p>
              </div>
              <span className="rounded-xl bg-orange-50 p-2 text-[#F15A24]">
                <Settings className="h-4 w-4" />
              </span>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              {settingsError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {settingsError}
                </div>
              )}

              {settingsMessage && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {settingsMessage}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Active Academic Term
                </label>
                <input
                  type="text"
                  required
                  value={activeTerm}
                  onChange={(e) => setActiveTerm(e.target.value)}
                  placeholder="e.g., 2026-27 Odd Term"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CO Attainment Threshold (%)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={100}
                  step="0.5"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assessment Structure Policy
                </label>
                <textarea
                  rows={3}
                  required
                  value={assessmentNote}
                  onChange={(e) => setAssessmentNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <button
                type="submit"
                disabled={savingSettings || loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F15A24] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-[#d94e1c] disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {savingSettings ? 'Saving...' : 'Save Institutional Settings'}
              </button>
            </form>
          </section>
        </div>
      </main>

      {/* Add Department Modal */}
      {addDeptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => setAddDeptOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F15A24]">
                  Department Registry
                </span>
                <h3 className="text-lg font-bold text-slate-900">Add New Department</h3>
              </div>
              <button
                type="button"
                onClick={() => setAddDeptOpen(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDepartment} className="p-6 space-y-4">
              {deptError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {deptError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department Name
                </label>
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="e.g., Electronics & Communication Engineering"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department Code
                </label>
                <input
                  type="text"
                  required
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  placeholder="e.g., ECE"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAddDeptOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deptSubmitting}
                  className="rounded-xl bg-[#F15A24] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d94e1c] disabled:opacity-60 cursor-pointer"
                >
                  {deptSubmitting ? 'Creating...' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
