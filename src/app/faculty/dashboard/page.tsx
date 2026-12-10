'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Grid3X3,
  LogOut,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

const PO_CODES = [
  'PO1', 'PO2', 'PO3', 'PO4', 'PO5', 'PO6',
  'PO7', 'PO8', 'PO9', 'PO10', 'PO11', 'PO12',
];

interface FacultySectionItem {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  targetThreshold: number;
  name: string;
  academicTerm: string;
  approvalStatus: string;
  hodRemarks: string;
  enrolledCount: number;
  classAverage: number;
  overallCoScore: number;
  overallCoOutOf3: number;
  atRiskCount: number;
  coAttainment: Array<{ code: string; attainment: number }>;
  gradeDistribution: Array<{ label: string; count: number }>;
  outcomes: Array<{
    id: string;
    code: string;
    description: string;
    bloomLevel: string;
    mappings: Record<string, number>;
  }>;
  assessmentSlots: Array<{ type: string; configured: boolean; marksCount: number }>;
  openCqiCount: number;
}

interface FacultyDashboardResponse {
  facultyProfile: {
    id: string;
    fullName: string;
    email: string;
    department: string;
    role: string;
  };
  kpis: {
    allottedSections: number;
    totalStudents: number;
    avgCoScore: number;
    avgCoOutOf3: number;
    atRiskStudents: number;
    openAlertsCount: number;
  };
  sections: FacultySectionItem[];
  incomingAlerts: Array<{
    id: string;
    type: string;
    courseCode: string;
    sectionName: string;
    title: string;
    status: string;
    dueDate: string;
  }>;
  enrolledStudents: Array<{
    id: string;
    rollNumber: string;
    fullName: string;
    sectionId: string;
    courseCode: string;
    sectionName: string;
    academicTerm: string;
    marksCount: number;
    scorePct: number | null;
    assessmentsBreakdown: Array<{
      type: string;
      title: string;
      marksObtained: number;
      maxMarks: number;
    }>;
  }>;
}

export default function FacultyDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<FacultyDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [rosterModalOpen, setRosterModalOpen] = useState(false);
  const [rosterSectionFilter, setRosterSectionFilter] = useState('ALL');
  const [rosterSearch, setRosterSearch] = useState('');
  const [expandedStudentKey, setExpandedStudentKey] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [coPoModalOpen, setCoPoModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        let emailParam = '';
        if (typeof window !== 'undefined') {
          const raw = localStorage.getItem('outcome360_user');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.id) emailParam = `?email=${encodeURIComponent(parsed.id)}`;
          }
        }
        const res = await fetch(`/api/faculty/dashboard${emailParam}`, { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to load Faculty dashboard');
        const json: FacultyDashboardResponse = await res.json();
        if (active) setData(json);
      } catch (err) {
        console.error(err);
        if (active) setError('Unable to load Faculty Dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

  const filteredSections = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.sections;
    return data.sections.filter(
      (s) =>
        s.courseCode.toLowerCase().includes(q) ||
        s.courseTitle.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q)
    );
  }, [data, searchQuery]);

  const filteredRosterStudents = useMemo(() => {
    if (!data) return [];
    const q = rosterSearch.trim().toLowerCase();
    return data.enrolledStudents.filter((stu) => {
      const matchesSection =
        rosterSectionFilter === 'ALL' || stu.sectionId === rosterSectionFilter;
      const matchesSearch =
        !q ||
        stu.fullName.toLowerCase().includes(q) ||
        stu.rollNumber.toLowerCase().includes(q);
      return matchesSection && matchesSearch;
    });
  }, [data, rosterSectionFilter, rosterSearch]);

  const activeSection = useMemo(() => {
    if (!data || data.sections.length === 0) return null;
    return data.sections.find((s) => s.id === selectedSectionId) ?? data.sections[0];
  }, [data, selectedSectionId]);

  const statusBadge = (status: string) => {
    if (status === 'APPROVED' || status === 'COMPLETED') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (status === 'REVISION_REQUESTED') {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (status === 'SUBMITTED' || status === 'IN_PROGRESS') {
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 font-sans">
      {/* Frosted Top Header Bar */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Image
              src="/lpu-logo-trimmed.png"
              alt="Lovely Professional University"
              width={110}
              height={36}
              className="h-8 w-auto object-contain shrink-0"
              priority
            />
            <div className="hidden sm:block h-6 w-px bg-slate-200" />
            <div className="hidden md:flex items-center gap-2">
              <Outcome360Logo />
            </div>
            <div className="hidden lg:flex flex-col leading-tight border-l border-slate-200 pl-3">
              <span className="text-[10px] font-bold tracking-wider text-[#F15A24] uppercase">
                LOVELY PROFESSIONAL UNIVERSITY
              </span>
              <span className="text-xs font-semibold text-slate-700">
                UMS • OUTCOME360 | FACULTY PORTAL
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
                placeholder="Search allotted courses or sections..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-[#F15A24] border border-orange-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Course Faculty
            </span>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {(data?.kpis.openAlertsCount ?? 0) > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F15A24] text-white text-[10px] font-bold flex items-center justify-center">
                    {data?.kpis.openAlertsCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-40 max-h-96 overflow-y-auto">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      HOD Alerts &amp; CQI ({data?.incomingAlerts.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {(data?.incomingAlerts.length ?? 0) === 0 ? (
                    <p className="px-4 py-4 text-xs text-slate-500 text-center">
                      No open HOD revision requests or CQI directives.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {data?.incomingAlerts.map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            router.push('/faculty/cqi');
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-orange-50/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="text-[#F15A24] uppercase">
                              {alert.courseCode} • {alert.sectionName}
                            </span>
                            <span className="text-slate-500">{alert.status}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-0.5">{alert.title}</p>
                          <p className="text-[11px] text-slate-500">{alert.type}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-[#F15A24] text-white text-xs font-bold flex items-center justify-center">
                  AK
                </div>
                <span className="text-sm font-semibold text-slate-800 hidden sm:inline">
                  {data?.facultyProfile.fullName ?? 'Prof. Anuj'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-40">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900">
                      {data?.facultyProfile.fullName ?? 'Prof. Anuj'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {data?.facultyProfile.email ?? 'anujgoyal226@gmail.com'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out to Login
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Soft Pill-Track 4-Tab Sub-Navigation */}
        <div className="border-t border-slate-100/80 bg-white/60 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
            <nav
              aria-label="Faculty Navigation"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-[#f4f1ea] border border-slate-200/80 overflow-x-auto max-w-full"
            >
              <Link
                href="/faculty/dashboard"
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
                My Courses &amp; Sections
              </Link>
              <Link
                href="/faculty/assessments"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Assessments &amp; OMR Blueprint
              </Link>
              <Link
                href="/faculty/marks"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Marks &amp; OMR Evaluation
              </Link>
              <Link
                href="/faculty/cqi"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                CQI Action &amp; Revisions
              </Link>
              <Link
                href="/faculty/students"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Student Profiles
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Loading your allotted sections and live CO attainment...
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-4 text-sm font-medium">
            {error}
          </div>
        )}

        {!loading && data && (
          <>
            {/* Executive Welcome Header */}
            <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200/80 px-6 py-4 shadow-xs">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F15A24] border border-orange-200 text-[11px] font-bold uppercase tracking-wider">
                    Faculty Workspace
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    2026-27 Odd Term
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Live Synced
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                  Welcome back, {data.facultyProfile.fullName}
                </h1>
                <p className="text-xs text-slate-500">
                  Course Faculty • {data.facultyProfile.department} • Manage allotted sections, assessments, marks, and CQI actions.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  href="/faculty/marks"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F15A24] text-white text-xs font-bold hover:bg-[#EA580C] transition-colors whitespace-nowrap shadow-xs"
                >
                  Evaluate OMR Marks
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/faculty/cqi"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-slate-800 border border-slate-200 text-xs font-bold hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  CQI &amp; Revisions
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </section>

            {/* 4 KPI Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
              <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Allotted Sections
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-orange-50 text-[#F15A24] flex items-center justify-center">
                    <BookOpen className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.kpis.allottedSections}
                </p>
                <p className="mt-1 text-xs text-slate-500">Active 2026-27 Odd Term</p>
              </div>

              <button
                type="button"
                onClick={() => setRosterModalOpen(true)}
                className="text-left bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md hover:border-orange-300 focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Enrolled Students
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center group-hover:bg-orange-100 group-hover:text-[#F15A24] transition-colors">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.kpis.totalStudents}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#F15A24] flex items-center gap-1">
                  View Roster
                  <ArrowRight className="w-3 h-3" />
                </p>
              </button>

              <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Avg CO Attainment
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.kpis.avgCoScore}%{' '}
                  <span className="text-sm font-semibold text-slate-400">
                    ({data.kpis.avgCoOutOf3.toFixed(2)}/3.0)
                  </span>
                </p>
                <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${Math.min(100, data.kpis.avgCoScore)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">Computed from Student Marks</p>
              </div>

              <div
                className={`backdrop-blur-md rounded-2xl border p-5 shadow-xs hover:shadow-sm transition-shadow ${
                  data.kpis.openAlertsCount > 0
                    ? 'bg-orange-50/40 border-orange-200'
                    : 'bg-white/90 border-slate-200/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Pending CQI &amp; Revisions
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.kpis.openAlertsCount}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data.kpis.atRiskStudents} students &lt; 60%
                </p>
              </div>
            </section>

            {/* Allotted Section Cards */}
            <section className="space-y-4 tabular-nums">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  My Allotted Sections ({filteredSections.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {filteredSections.map((sec) => (
                  <div
                    key={sec.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900">
                            {sec.courseCode} • {sec.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(
                              sec.approvalStatus
                            )}`}
                          >
                            {sec.approvalStatus}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {sec.courseTitle} ({sec.academicTerm}) • {sec.enrolledCount} Students
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-extrabold text-[#F15A24]">
                          {sec.overallCoScore}%
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {sec.overallCoOutOf3.toFixed(2)} / 3.0 CO
                        </p>
                      </div>
                    </div>

                    {/* 3 CA + 1 MTE + 1 ETE Status */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {sec.assessmentSlots.map((slot) => (
                        <span
                          key={slot.type}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            slot.marksCount > 0
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : slot.configured
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-slate-50 text-slate-400 border-slate-200'
                          }`}
                        >
                          {slot.type.replace('_', ' ')} ({slot.marksCount})
                        </span>
                      ))}
                    </div>

                    {/* CO1-CO5 Attainment Summary */}
                    <div className="grid grid-cols-5 gap-2">
                      {sec.coAttainment.map((co) => {
                        const met = co.attainment >= sec.targetThreshold;
                        return (
                          <div
                            key={co.code}
                            className="p-2 rounded-lg bg-slate-50 border border-slate-200/80 text-center"
                          >
                            <p className="text-[10px] font-bold text-slate-600">{co.code}</p>
                            <p
                              className={`text-xs font-extrabold mt-0.5 ${
                                co.attainment === 0
                                  ? 'text-slate-400'
                                  : met
                                  ? 'text-emerald-600'
                                  : 'text-amber-600'
                              }`}
                            >
                              {co.attainment}%
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Quick Actions */}
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                      <Link
                        href="/faculty/marks"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F15A24] text-white text-xs font-bold hover:bg-[#EA580C] transition-colors"
                      >
                        Marks Entry
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                      <Link
                        href="/faculty/assessments"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-slate-700 border border-slate-200 text-xs font-bold hover:bg-slate-50 transition-colors"
                      >
                        Assessments &amp; OMR
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                      <Link
                        href="/faculty/cqi"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-50 text-[#F15A24] border border-orange-200 text-xs font-bold hover:bg-orange-100 transition-colors"
                      >
                        CQI ({sec.openCqiCount})
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Selected Section: CO Attainment Table & Live Grade Distribution */}
            {activeSection && (
              <section className="space-y-4 tabular-nums">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 mr-2">
                      Section Attainment &amp; Grade Distribution
                    </h2>
                    {data.sections.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setSelectedSectionId(sec.id)}
                        className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                          activeSection.id === sec.id
                            ? 'bg-[#F15A24] text-white border-[#F15A24]'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {sec.courseCode} • {sec.name}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCoPoModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-slate-700 border border-slate-200 text-xs font-bold hover:bg-slate-50 cursor-pointer shrink-0"
                  >
                    <Grid3X3 className="w-3.5 h-3.5 text-[#F15A24]" />
                    View CO–PO Matrix
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* CO Attainment Table (CO1-CO5) */}
                  <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        CO Attainment Breakdown ({activeSection.courseCode} • {activeSection.name})
                      </h3>
                      <span className="text-xs font-semibold text-slate-500">
                        Target: {activeSection.targetThreshold}%
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                            <th className="py-2.5 px-4">CO</th>
                            <th className="py-2.5 px-4">Bloom</th>
                            <th className="py-2.5 px-4">Direct (%)</th>
                            <th className="py-2.5 px-4">Level (/ 3.0)</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeSection.coAttainment.map((co) => {
                            const outcomeMeta = activeSection.outcomes.find((o) => o.code === co.code);
                            const met = co.attainment >= activeSection.targetThreshold;
                            const levelOutOf3 = ((co.attainment / 100) * 3).toFixed(2);
                            return (
                              <tr key={co.code} className="hover:bg-slate-50/70">
                                <td className="py-2.5 px-4 font-extrabold text-slate-900">{co.code}</td>
                                <td className="py-2.5 px-4 text-slate-600">{outcomeMeta?.bloomLevel ?? 'Apply'}</td>
                                <td className="py-2.5 px-4 font-bold text-slate-800">{co.attainment}%</td>
                                <td className="py-2.5 px-4 font-extrabold text-[#F15A24]">{levelOutOf3} / 3.0</td>
                                <td className="py-2.5 px-4 text-right">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                      co.attainment === 0
                                        ? 'bg-slate-100 text-slate-500 border-slate-200'
                                        : met
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-amber-50 text-amber-700 border-amber-200'
                                    }`}
                                  >
                                    {co.attainment === 0 ? 'Unassessed' : met ? 'Target Met' : 'Below Target'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Live Grade Distribution */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Grade Distribution</h3>
                      <span className="text-xs font-semibold text-slate-500">
                        {activeSection.enrolledCount} Students
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {activeSection.gradeDistribution.map((bucket) => {
                        const pct =
                          activeSection.enrolledCount > 0
                            ? Math.round((bucket.count / activeSection.enrolledCount) * 100)
                            : 0;
                        return (
                          <div key={bucket.label} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-700">{bucket.label}</span>
                              <span className="font-bold text-slate-900">{bucket.count} students</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#F15A24] rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Incoming HOD CQI & Revision Alerts */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 tabular-nums">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#F15A24]" />
                  Incoming HOD CQI Directives &amp; Revision Alerts ({data.incomingAlerts.length})
                </h2>
                <Link
                  href="/faculty/cqi"
                  className="text-xs font-bold text-[#F15A24] hover:underline"
                >
                  Open CQI &amp; Revisions →
                </Link>
              </div>
              <div className="space-y-2">
                {data.incomingAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#F15A24]">
                        {alert.courseCode} • {alert.sectionName} — {alert.type}
                      </span>
                      <p className="text-sm font-bold text-slate-900">{alert.title}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${statusBadge(
                        alert.status
                      )}`}
                    >
                      {alert.status}
                    </span>
                  </div>
                ))}
                {data.incomingAlerts.length === 0 && (
                  <p className="text-xs text-slate-500">
                    No open HOD revision requests or CQI directives.
                  </p>
                )}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Read-Only CO-PO Matrix Modal */}
      {coPoModalOpen && activeSection && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {activeSection.courseCode} — CO–PO Articulation Matrix
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F15A24] border border-orange-200 text-[10px] font-bold">
                    Read-Only Reference (HOD Managed)
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Standardized CO1–CO5 × PO1–PO12 correlation weights (0 = None, 1 = Low, 2 = Moderate, 3 = High)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCoPoModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-auto p-6">
              <table className="w-full text-center border-collapse tabular-nums text-xs border border-slate-200 rounded-xl">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="py-2.5 px-3 text-left">CO</th>
                    {PO_CODES.map((po) => (
                      <th key={po} className="py-2.5 px-2">
                        {po}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeSection.outcomes.map((co) => (
                    <tr key={co.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 text-left font-extrabold text-slate-900">
                        {co.code}
                      </td>
                      {PO_CODES.map((po) => {
                        const val = co.mappings[po] ?? 0;
                        return (
                          <td key={po} className="py-2 px-1.5">
                            <span
                              className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border font-bold text-xs ${
                                val === 3
                                  ? 'bg-[#F15A24] text-white border-[#EA580C]'
                                  : val === 2
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : val === 1
                                  ? 'bg-orange-50 text-orange-800 border-orange-200'
                                  : 'bg-slate-50 text-slate-400 border-slate-200'
                              }`}
                            >
                              {val}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Enrolled Students Roster Modal */}
      {rosterModalOpen && data && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Enrolled Students Roster ({filteredRosterStudents.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Live student enrollments across your allotted sections
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRosterModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRosterSectionFilter('ALL')}
                  className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                    rosterSectionFilter === 'ALL'
                      ? 'bg-[#F15A24] text-white border-[#F15A24]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  All Sections ({data.enrolledStudents.length})
                </button>
                {data.sections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setRosterSectionFilter(sec.id)}
                    className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                      rosterSectionFilter === sec.id
                        ? 'bg-[#F15A24] text-white border-[#F15A24]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {sec.courseCode} • {sec.name} ({sec.enrolledCount})
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Search roll or name..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                />
              </div>
            </div>

            <div className="overflow-y-auto flex-1">
              <table className="w-full text-left border-collapse tabular-nums">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 px-4">#</th>
                    <th className="py-2.5 px-4">Roll Number</th>
                    <th className="py-2.5 px-4">Student Name</th>
                    <th className="py-2.5 px-4">Course &amp; Section</th>
                    <th className="py-2.5 px-4 text-right">Score</th>
                    <th className="py-2.5 px-4 text-right">Assessments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredRosterStudents.map((stu, idx) => {
                    const rowKey = `${stu.sectionId}-${stu.id}`;
                    const isExpanded = expandedStudentKey === rowKey;
                    const hasValidScore =
                      typeof stu.scorePct === 'number' && !Number.isNaN(stu.scorePct);
                    return (
                      <React.Fragment key={rowKey}>
                        <tr
                          onClick={() =>
                            setExpandedStudentKey((prev) => (prev === rowKey ? null : rowKey))
                          }
                          className="hover:bg-orange-50/40 cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 px-4 text-xs text-slate-500">{idx + 1}</td>
                          <td className="py-2.5 px-4 font-bold text-slate-900">{stu.rollNumber}</td>
                          <td className="py-2.5 px-4 text-slate-700 font-medium">{stu.fullName}</td>
                          <td className="py-2.5 px-4 text-xs font-semibold text-slate-600">
                            {stu.courseCode} • {stu.sectionName}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {hasValidScore ? (
                              <span
                                className={`font-bold text-xs ${
                                  (stu.scorePct ?? 0) >= 60 ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {stu.scorePct}%
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">
                              {stu.marksCount} / 5 Exams
                            </span>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={6} className="px-6 py-3">
                              {stu.assessmentsBreakdown.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                  No assessment marks recorded yet for {stu.fullName}.
                                </p>
                              ) : (
                                <div className="flex flex-wrap items-center gap-2">
                                  {stu.assessmentsBreakdown.map((a) => (
                                    <div
                                      key={a.type}
                                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs"
                                    >
                                      <span className="font-bold text-slate-700">
                                        {a.type.replace('_', ' ')}:
                                      </span>{' '}
                                      <span className="font-extrabold text-[#F15A24]">
                                        {a.marksObtained} / {a.maxMarks}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {filteredRosterStudents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                        No students match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
