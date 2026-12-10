'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  Layers,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Target,
  Users,
  X,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

interface DepartmentSummaryRow {
  department: string;
  hodName: string | null;
  facultyCount: number;
  facultyList: Array<{ id: string; fullName: string }>;
  courseCount: number;
  coursesSummary: Array<{ code: string; title: string; sectionCount: number }>;
  sectionCount: number;
  studentCount: number;
  avgCoAttainmentPct: number;
  pendingCqiCount: number;
  approvedCqiCount: number;
}

interface SuperAdminDashboardData {
  kpis: {
    departmentsCount: number;
    facultyAndHodCount: number;
    facultyCount: number;
    hodCount: number;
    activeSectionsCount: number;
    overallCoAttainmentPct: number;
    pendingCqiCount: number;
  };
  governance: {
    totalCqiCount: number;
    approvedCqiCount: number;
    pendingCqiCount: number;
    inProgressCqiCount: number;
    departmentsWithHodCount: number;
    departmentsWithoutHodCount: number;
    obeTargetThreshold: number;
    activeAcademicTerm: string;
  };
  departments: DepartmentSummaryRow[];
  staffDirectory: Array<{
    id: string;
    fullName: string;
    email: string;
    role: string;
    department: string;
  }>;
  activeSectionsList: Array<{
    id: string;
    courseCode: string;
    courseTitle: string;
    sectionName: string;
    department: string;
    facultyName: string;
    enrolledCount: number;
    overallCoScore: number;
  }>;
  pendingCqiList: Array<{
    id: string;
    department: string;
    courseCode: string;
    sectionName: string;
    facultyName: string;
    targetCo: string;
    title: string;
    status: string;
    dueDate: string;
  }>;
}

type KpiModalType = 'departments' | 'staff' | 'sections' | 'co' | 'cqi' | null;

function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}

export default function SuperAdminDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<SuperAdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<DepartmentSummaryRow | null>(null);
  const [activeKpiModal, setActiveKpiModal] = useState<KpiModalType>(null);
  const [staffSearch, setStaffSearch] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/super-admin/dashboard', {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error('Failed to load institutional dashboard metrics.');
      }
      const json: SuperAdminDashboardData = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      setError('Unable to load Super Admin dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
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
        d.department.toLowerCase().includes(q) ||
        (d.hodName && d.hodName.toLowerCase().includes(q))
    );
  }, [data, searchQuery]);

  const filteredStaff = useMemo(() => {
    if (!data) return [];
    const q = staffSearch.trim().toLowerCase();
    if (!q) return data.staffDirectory;
    return data.staffDirectory.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q)
    );
  }, [data, staffSearch]);

  const cqiResolutionPct = useMemo(() => {
    if (!data || data.governance.totalCqiCount === 0) return 0;
    return Math.round((data.governance.approvedCqiCount / data.governance.totalCqiCount) * 100);
  }, [data]);

  const hodCoveragePct = useMemo(() => {
    if (!data || data.departments.length === 0) return 0;
    return Math.round((data.governance.departmentsWithHodCount / data.departments.length) * 100);
  }, [data]);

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
                placeholder="Search departments or assigned HODs..."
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
              onClick={loadDashboard}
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
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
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

        {/* Executive Hero Banner */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200/80 px-6 py-5 shadow-xs">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F15A24] border border-orange-200 text-[11px] font-bold uppercase tracking-wider">
                Super Admin Workspace
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                {loading ? '...' : `${data?.governance.activeAcademicTerm ?? '2026-27 Odd'} Term`}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                OBE Target: {loading ? '...' : `${data?.governance.obeTargetThreshold ?? 60}%`}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live Synced
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              Welcome back, Super Admin
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Institutional OBE governance, department oversight, and live CO attainment compliance across all academic units.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/super-admin/users"
              className="inline-flex items-center gap-2 rounded-xl bg-[#F15A24] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition hover:bg-[#d94e1c]"
            >
              <Users className="w-4 h-4" />
              Manage Users &amp; Roles
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/super-admin/settings"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
            >
              <Settings className="w-4 h-4 text-slate-500" />
              Departments &amp; Term Rules
            </Link>
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => setActiveKpiModal('departments')}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Departments
              </span>
              <span className="rounded-xl bg-slate-100 p-2 text-slate-600">
                <Building2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : data?.kpis.departmentsCount ?? 0}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">
                {loading
                  ? 'Loading...'
                  : `${pluralize(data?.kpis.departmentsCount ?? 0, 'Department')} active`}
              </span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#F15A24] opacity-85 group-hover:opacity-100 whitespace-nowrap shrink-0">
                View details
                <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveKpiModal('staff')}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Faculty &amp; HODs
              </span>
              <span className="rounded-xl bg-sky-50 p-2 text-sky-600">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : data?.kpis.facultyAndHodCount ?? 0}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">
                {loading
                  ? 'Loading...'
                  : `${pluralize(data?.kpis.facultyCount ?? 0, 'Faculty', 'Faculty')} • ${pluralize(data?.kpis.hodCount ?? 0, 'HOD')}`}
              </span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#F15A24] opacity-85 group-hover:opacity-100 whitespace-nowrap shrink-0">
                View details
                <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveKpiModal('sections')}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Active Sections
              </span>
              <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
                <Layers className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : data?.kpis.activeSectionsCount ?? 0}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">
                {loading
                  ? 'Loading...'
                  : `${pluralize(data?.kpis.activeSectionsCount ?? 0, 'Section')} running`}
              </span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#F15A24] opacity-85 group-hover:opacity-100 whitespace-nowrap shrink-0">
                View details
                <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveKpiModal('co')}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Overall CO Attainment
              </span>
              <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
                <Target className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : `${data?.kpis.overallCoAttainmentPct ?? 0}%`}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">Assessed sections</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#F15A24] opacity-85 group-hover:opacity-100 whitespace-nowrap shrink-0">
                View details
                <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveKpiModal('cqi')}
            className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-300/80 hover:shadow-[0_12px_28px_-8px_rgba(234,88,12,0.14)] cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pending CQI
              </span>
              <span className="rounded-xl bg-amber-50 p-2 text-amber-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">
              {loading ? '—' : data?.kpis.pendingCqiCount ?? 0}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">
                {loading
                  ? 'Loading...'
                  : `${pluralize(data?.kpis.pendingCqiCount ?? 0, 'Directive')} open`}
              </span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#F15A24] opacity-85 group-hover:opacity-100 whitespace-nowrap shrink-0">
                View details
                <ArrowRight className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </span>
            </div>
          </button>
        </section>

        {/* Department Table + Governance & Compliance Insights */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Department-Wise Live Summary Table (2 cols on lg) */}
          <section className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Department-wise Institutional Summary
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Live read-only aggregation from Prisma across all academic departments
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative sm:hidden flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter..."
                    className="w-full pl-8 pr-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                  />
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 whitespace-nowrap">
                  {loading ? '...' : pluralize(filteredDepartments.length, 'Department')}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">Department</th>
                    <th className="px-4 py-3.5">HOD Status</th>
                    <th className="px-4 py-3.5 text-right">Faculty</th>
                    <th className="px-4 py-3.5 text-right">Sections</th>
                    <th className="px-4 py-3.5">Avg CO Attainment</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                        Loading live department metrics...
                      </td>
                    </tr>
                  ) : filteredDepartments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                        {searchQuery.trim()
                          ? 'No departments match your search.'
                          : 'No departments found in the database.'}
                      </td>
                    </tr>
                  ) : (
                    filteredDepartments.map((dept) => {
                      const pct = dept.avgCoAttainmentPct;
                      const barColor =
                        pct >= (data?.governance.obeTargetThreshold ?? 60)
                          ? 'bg-emerald-500'
                          : pct > 0
                          ? 'bg-amber-500'
                          : 'bg-slate-300';
                      return (
                        <tr key={dept.department} className="transition-colors hover:bg-slate-50/80">
                          <td className="px-5 py-4">
                            <p className="font-semibold text-slate-900">{dept.department}</p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {pluralize(dept.courseCount, 'Course')} • {pluralize(dept.studentCount, 'Student')}
                            </p>
                          </td>
                          <td className="px-4 py-4">
                            {dept.hodName ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" />
                                {dept.hodName}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                <AlertTriangle className="h-3 w-3" />
                                Unassigned
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right font-semibold text-slate-700 tabular-nums">
                            {dept.facultyCount}
                          </td>
                          <td className="px-4 py-4 text-right font-semibold text-slate-700 tabular-nums">
                            {dept.sectionCount}
                          </td>
                          <td className="px-4 py-4 min-w-[140px]">
                            <div className="flex items-center justify-between text-xs font-semibold mb-1 tabular-nums">
                              <span className="text-slate-700">{pct}%</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${barColor}`}
                                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedDept(dept)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-500" />
                              View Breakdown
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Institutional Governance & CQI Compliance Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all duration-200 hover:border-slate-300/90 hover:shadow-sm flex flex-col justify-between space-y-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Institutional Governance &amp; CQI Compliance
                </h2>
                <span className="rounded-xl bg-orange-50 p-2 text-[#F15A24]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Live policy benchmarks and CQI directive resolution across all departments.
              </p>

              <div className="mt-5 space-y-4">
                {/* CQI Resolution Status */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">CQI Resolution Rate</span>
                    <span className="text-slate-900 tabular-nums">
                      {loading ? '—' : `${cqiResolutionPct}%`}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${cqiResolutionPct}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>
                      Approved: <strong className="text-emerald-700">{loading ? '—' : data?.governance.approvedCqiCount ?? 0}</strong>
                    </span>
                    <span>
                      Pending: <strong className="text-amber-700">{loading ? '—' : data?.governance.pendingCqiCount ?? 0}</strong>
                    </span>
                  </div>
                </div>

                {/* HOD Coverage */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">HOD Leadership Coverage</span>
                    <span className="text-slate-900 tabular-nums">
                      {loading ? '—' : `${hodCoveragePct}%`}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#F15A24] transition-all"
                      style={{ width: `${hodCoveragePct}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>
                      Assigned: <strong className="text-slate-800">{loading ? '—' : data?.governance.departmentsWithHodCount ?? 0}</strong>
                    </span>
                    <span>
                      Unassigned: <strong className="text-rose-600">{loading ? '—' : data?.governance.departmentsWithoutHodCount ?? 0}</strong>
                    </span>
                  </div>
                </div>

                {/* Active OBE Benchmark */}
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-700">Active OBE Target</p>
                    <p className="text-[11px] text-slate-500">Institutional CO attainment benchmark</p>
                  </div>
                  <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-extrabold text-emerald-700 tabular-nums">
                    {loading ? '—' : `${data?.governance.obeTargetThreshold ?? 60}%`}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Term: {loading ? '...' : data?.governance.activeAcademicTerm ?? '2026-27 Odd'}</span>
              <Link
                href="/super-admin/settings"
                className="font-semibold text-[#F15A24] hover:underline inline-flex items-center gap-1"
              >
                Configure Rules
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </section>
        </div>
      </main>

      {/* Read-Only Department Breakdown Modal */}
      {selectedDept && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 sm:p-6"
          onClick={() => setSelectedDept(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200/90 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F15A24]">
                  Department Breakdown
                </span>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                  {selectedDept.department}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDept(null)}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Top Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Assigned HOD</p>
                  <p className="mt-1.5 text-sm font-bold text-slate-900 truncate">
                    {selectedDept.hodName ?? 'Unassigned'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Avg CO Attainment</p>
                  <p className="mt-1.5 text-sm font-bold text-slate-900 tabular-nums">
                    {selectedDept.avgCoAttainmentPct}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Students</p>
                  <p className="mt-1.5 text-sm font-bold text-slate-900 tabular-nums">
                    {selectedDept.studentCount}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Faculty / Courses / Sections</p>
                  <p className="mt-1.5 text-sm font-bold text-slate-900 tabular-nums">
                    {selectedDept.facultyCount} / {selectedDept.courseCount} / {selectedDept.sectionCount}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">CQI Approved</p>
                  <p className="mt-1.5 text-sm font-bold text-emerald-700 tabular-nums">
                    {selectedDept.approvedCqiCount}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">CQI Pending</p>
                  <p className="mt-1.5 text-sm font-bold text-amber-700 tabular-nums">
                    {selectedDept.pendingCqiCount}
                  </p>
                </div>
              </div>

              {/* Faculty List */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Faculty Members ({selectedDept.facultyCount})
                </h4>
                {selectedDept.facultyList.length === 0 ? (
                  <p className="text-xs text-slate-500 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    No faculty members assigned to this department.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedDept.facultyList.map((f) => (
                      <span
                        key={f.id}
                        className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
                      >
                        {f.fullName}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Courses & Sections Summary */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Courses &amp; Sections ({selectedDept.courseCount} Courses • {selectedDept.sectionCount} Sections)
                </h4>
                {selectedDept.coursesSummary.length === 0 ? (
                  <p className="text-xs text-slate-500 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    No courses registered under this department.
                  </p>
                ) : (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                        <tr>
                          <th className="px-4 py-3">Code</th>
                          <th className="px-4 py-3">Course Title</th>
                          <th className="px-4 py-3 text-right">Sections</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedDept.coursesSummary.map((c) => (
                          <tr key={c.code} className="transition hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">{c.code}</td>
                            <td className="px-4 py-3 text-slate-600">{c.title}</td>
                            <td className="px-4 py-3 text-right font-semibold text-slate-700 tabular-nums">
                              {c.sectionCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-slate-200 bg-slate-50/80 px-6 py-3.5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDept(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KPI Drill-Down Modals (Strictly Read-Only) */}
      {activeKpiModal && data && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 sm:p-6"
          onClick={() => setActiveKpiModal(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200/90 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F15A24]">
                  Institutional Drill-Down
                </span>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                  {activeKpiModal === 'departments' && `All Departments (${data.departments.length})`}
                  {activeKpiModal === 'staff' && `Faculty & HOD Directory (${data.staffDirectory.length})`}
                  {activeKpiModal === 'sections' && `Active Sections (${data.activeSectionsList.length})`}
                  {activeKpiModal === 'co' && `Overall CO Attainment (${data.kpis.overallCoAttainmentPct}%)`}
                  {activeKpiModal === 'cqi' && `Pending CQI Directives (${data.pendingCqiList.length})`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveKpiModal(null)}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* 1. Departments Modal */}
              {activeKpiModal === 'departments' && (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                      <tr>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Assigned HOD</th>
                        <th className="px-4 py-3 text-right">Faculty</th>
                        <th className="px-4 py-3 text-right">Courses / Sections</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.departments.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                            No departments found.
                          </td>
                        </tr>
                      ) : (
                        data.departments.map((d) => (
                          <tr key={d.department} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-semibold text-slate-900">{d.department}</td>
                            <td className="px-4 py-3 text-slate-600">{d.hodName ?? 'Unassigned'}</td>
                            <td className="px-4 py-3 text-right font-semibold text-slate-700 tabular-nums">
                              {d.facultyCount}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-slate-700 tabular-nums">
                              {d.courseCount} / {d.sectionCount}
                            </td>
                            <td className="px-4 py-3">
                              {d.hodName ? (
                                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                                  Needs HOD
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 2. Faculty & HODs Directory Modal */}
              {activeKpiModal === 'staff' && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={staffSearch}
                        onChange={(e) => setStaffSearch(e.target.value)}
                        placeholder="Search by name, email, role, or department..."
                        className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                      />
                    </div>
                    <Link
                      href="/super-admin/users"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F15A24] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d94e1c] shrink-0"
                    >
                      Open Users &amp; Roles
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                        <tr>
                          <th className="px-4 py-3">Name</th>
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3">Department</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredStaff.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                              No matching Faculty or HOD users found.
                            </td>
                          </tr>
                        ) : (
                          filteredStaff.map((u) => (
                            <tr key={u.id} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 font-semibold text-slate-900">{u.fullName}</td>
                              <td className="px-4 py-3 text-slate-600">{u.email}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                    u.role === 'HOD'
                                      ? 'border-orange-200 bg-orange-50 text-[#F15A24]'
                                      : 'border-sky-200 bg-sky-50 text-sky-700'
                                  }`}
                                >
                                  {u.role}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-slate-600">{u.department}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* 3. Active Sections Modal */}
              {activeKpiModal === 'sections' && (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                      <tr>
                        <th className="px-4 py-3">Course</th>
                        <th className="px-4 py-3">Section</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Assigned Faculty</th>
                        <th className="px-4 py-3 text-right">Students</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.activeSectionsList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                            No active sections found.
                          </td>
                        </tr>
                      ) : (
                        data.activeSectionsList.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-900">{s.courseCode}</p>
                              <p className="text-[11px] text-slate-500">{s.courseTitle}</p>
                            </td>
                            <td className="px-4 py-3 font-semibold text-slate-700">{s.sectionName}</td>
                            <td className="px-4 py-3 text-slate-600">{s.department}</td>
                            <td className="px-4 py-3 text-slate-700">{s.facultyName}</td>
                            <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                              {s.enrolledCount}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 4. Overall CO Attainment Modal */}
              {activeKpiModal === 'co' && (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-700">
                        Institutional CO Attainment vs. Target ({data.governance.obeTargetThreshold}%)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Live CO attainment percentages across running sections
                      </p>
                    </div>
                    <span className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-extrabold text-emerald-700 tabular-nums">
                      Mean: {data.kpis.overallCoAttainmentPct}%
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                        <tr>
                          <th className="px-4 py-3">Course &amp; Section</th>
                          <th className="px-4 py-3">Department</th>
                          <th className="px-4 py-3 text-right">CO Attainment</th>
                          <th className="px-4 py-3">Target Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.activeSectionsList.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                              No assessed sections found.
                            </td>
                          </tr>
                        ) : (
                          data.activeSectionsList.map((s) => {
                            const met = s.overallCoScore >= data.governance.obeTargetThreshold;
                            return (
                              <tr key={s.id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-3 font-semibold text-slate-900">
                                  {s.courseCode} • {s.sectionName}
                                </td>
                                <td className="px-4 py-3 text-slate-600">{s.department}</td>
                                <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                                  {s.overallCoScore}%
                                </td>
                                <td className="px-4 py-3">
                                  {s.overallCoScore === 0 ? (
                                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                                      Unassessed
                                    </span>
                                  ) : met ? (
                                    <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                                      Target Met
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                                      Below Target
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* 5. Pending CQI Directives Modal */}
              {activeKpiModal === 'cqi' && (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-bold">
                      <tr>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Course &amp; Section</th>
                        <th className="px-4 py-3">Faculty</th>
                        <th className="px-4 py-3">Weak CO</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.pendingCqiList.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                            No pending CQI directives found.
                          </td>
                        </tr>
                      ) : (
                        data.pendingCqiList.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 text-slate-600">{c.department}</td>
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {c.courseCode} • {c.sectionName}
                            </td>
                            <td className="px-4 py-3 text-slate-700">{c.facultyName}</td>
                            <td className="px-4 py-3 font-semibold text-slate-900">{c.targetCo}</td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                                {c.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-slate-200 bg-slate-50/80 px-6 py-3.5 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveKpiModal(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
