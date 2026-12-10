'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

interface CoPoItem {
  courseId: string;
  code: string;
  title: string;
  targetThreshold: number;
  coPoAssignedToId: string | null;
  coPoAssignedToName: string;
  coPoApprovalStatus: string;
  coPoRemarks: string;
  mappedCount: number;
  outcomes: Array<{ id: string; code: string; description: string }>;
}

interface CoBreakdownItem {
  code: string;
  attainmentPct: number;
  attainmentOutOf3: number;
  targetThreshold: number;
  met: boolean;
}

interface SectionApprovalItem {
  sectionId: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  targetThreshold: number;
  name: string;
  academicTerm: string;
  facultyId: string;
  facultyName: string;
  studentCount: number;
  assessmentCount: number;
  marksCount: number;
  approvalStatus: string;
  hodRemarks: string;
  classAverage: number;
  overallCoScore: number;
  overallCoOutOf3: number;
  coBreakdown: CoBreakdownItem[];
}

interface DirectiveItem {
  id: string;
  title: string;
  actionPlan: string;
  targetCo: string;
  status: string;
  dueDate: string;
  baselineScore: number | null;
  postActionScore: number | null;
  verifiedAt: string | null;
  sectionId: string;
  sectionName: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  facultyName: string;
}

interface WeakCoItem {
  courseId: string;
  courseCode: string;
  sectionId: string;
  sectionName: string;
  coCode: string;
  attainment: number;
  targetThreshold: number;
}

interface CqiApprovalsResponse {
  coPoItems: CoPoItem[];
  sectionItems: SectionApprovalItem[];
  directives: DirectiveItem[];
  weakCoItems: WeakCoItem[];
}

export default function HodCqiApprovalsPage() {
  const router = useRouter();
  const [data, setData] = useState<CqiApprovalsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [approvalFilter, setApprovalFilter] = useState<
    'ALL' | 'READY' | 'UNASSESSED' | 'APPROVED' | 'REVISION_REQUESTED'
  >('ALL');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Remarks drafts
  const [sectionRemarksDraft, setSectionRemarksDraft] = useState<Record<string, string>>({});
  const [busyApprovalId, setBusyApprovalId] = useState<string | null>(null);

  // New CQI Directive Form
  const [cqiCourseId, setCqiCourseId] = useState('');
  const [cqiSectionId, setCqiSectionId] = useState('');
  const [cqiOutcomeId, setCqiOutcomeId] = useState('');
  const [cqiTitle, setCqiTitle] = useState('');
  const [cqiActionPlan, setCqiActionPlan] = useState('');
  const [cqiBaselineScore, setCqiBaselineScore] = useState('55');
  const [cqiDueDate, setCqiDueDate] = useState('2026-05-15');
  const [creatingCqi, setCreatingCqi] = useState(false);

  // Post-action score drafts for directives
  const [postScoreDraft, setPostScoreDraft] = useState<Record<string, string>>({});
  const [busyDirectiveId, setBusyDirectiveId] = useState<string | null>(null);
  const [directiveFilter, setDirectiveFilter] = useState<'ACTIVE' | 'COMPLETED' | 'ALL'>('ACTIVE');

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/api/hod/cqi-approvals', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load approvals & CQI data');
      const json: CqiApprovalsResponse = await res.json();
      setData(json);

      const secMap: Record<string, string> = {};
      json.sectionItems.forEach((s) => {
        secMap[s.sectionId] = s.hodRemarks;
      });
      setSectionRemarksDraft(secMap);

      const postMap: Record<string, string> = {};
      json.directives.forEach((d) => {
        postMap[d.id] = d.postActionScore !== null ? String(d.postActionScore) : '';
      });
      setPostScoreDraft(postMap);

      if (json.coPoItems.length > 0 && !cqiCourseId) {
        setCqiCourseId(json.coPoItems[0].courseId);
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Failed to load Approvals & CQI data.' });
    } finally {
      setLoading(false);
    }
  }, [cqiCourseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

  const handleSectionDecision = async (sectionId: string, status: 'APPROVED' | 'REVISION_REQUESTED') => {
    setBusyApprovalId(`sec-${sectionId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/hod/approvals/sections/${sectionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvalStatus: status,
          hodRemarks: sectionRemarksDraft[sectionId] ?? '',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Failed to update section approval.' });
        return;
      }
      setFeedback({
        type: 'success',
        message: `Section marked as ${status.replace('_', ' ')}.`,
      });
      await loadData();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error updating section approval.' });
    } finally {
      setBusyApprovalId(null);
    }
  };

  const handleCreateDirective = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCqi(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/hod/cqi-directives', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: cqiCourseId,
          sectionId: cqiSectionId || undefined,
          courseOutcomeId: cqiOutcomeId || undefined,
          title: cqiTitle.trim(),
          actionPlan: cqiActionPlan.trim(),
          baselineScore: Number(cqiBaselineScore),
          dueDate: cqiDueDate,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Failed to issue CQI directive.' });
        return;
      }
      setCqiTitle('');
      setCqiActionPlan('');
      setFeedback({ type: 'success', message: 'Issued new CQI directive to faculty.' });
      await loadData();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error issuing CQI directive.' });
    } finally {
      setCreatingCqi(false);
    }
  };

  const handleVerifyDirective = async (id: string) => {
    setBusyDirectiveId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/hod/cqi-directives/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'COMPLETED',
          postActionScore: postScoreDraft[id] !== '' ? Number(postScoreDraft[id]) : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Failed to verify directive.' });
        return;
      }
      setFeedback({ type: 'success', message: 'CQI directive verified and closed.' });
      await loadData();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error verifying directive.' });
    } finally {
      setBusyDirectiveId(null);
    }
  };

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

  const filteredSections = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.sectionItems.filter((item) => {
      const matchesFilter =
        approvalFilter === 'ALL'
          ? true
          : approvalFilter === 'READY'
          ? item.marksCount > 0 && item.approvalStatus !== 'APPROVED'
          : approvalFilter === 'UNASSESSED'
          ? item.marksCount === 0
          : approvalFilter === 'APPROVED'
          ? item.approvalStatus === 'APPROVED'
          : item.approvalStatus === 'REVISION_REQUESTED';
      const matchesSearch =
        !q ||
        item.courseCode.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.facultyName.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [data, approvalFilter, searchQuery]);

  const filteredDirectives = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.directives.filter((d) => {
      const matchesStatus =
        directiveFilter === 'ALL'
          ? true
          : directiveFilter === 'COMPLETED'
          ? d.status === 'COMPLETED'
          : d.status !== 'COMPLETED';
      const matchesSearch =
        !q ||
        d.title.toLowerCase().includes(q) ||
        d.courseCode.toLowerCase().includes(q) ||
        d.sectionName.toLowerCase().includes(q) ||
        d.facultyName.toLowerCase().includes(q) ||
        d.targetCo.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data, searchQuery, directiveFilter]);

  const completedDirectivesCount = useMemo(
    () => data?.directives.filter((d) => d.status === 'COMPLETED').length ?? 0,
    [data]
  );

  const selectedCourseOutcomes = useMemo(() => {
    return data?.coPoItems.find((c) => c.courseId === cqiCourseId)?.outcomes ?? [];
  }, [data, cqiCourseId]);

  const selectedCourseSections = useMemo(() => {
    return data?.sectionItems.filter((s) => s.courseId === cqiCourseId) ?? [];
  }, [data, cqiCourseId]);

  const pendingSections = useMemo(
    () => data?.sectionItems.filter((s) => s.approvalStatus !== 'APPROVED') ?? [],
    [data]
  );

  const openDirectives = useMemo(
    () => data?.directives.filter((d) => d.status !== 'COMPLETED') ?? [],
    [data]
  );

  const pendingCount = pendingSections.length + openDirectives.length;

  return (
    <div className="min-h-screen bg-[#FAF5F2] text-slate-900 font-sans">
      {/* Top Header Bar */}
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
                UMS • OUTCOME360 | SCHOOL OF COMPUTER SCIENCE &amp; ENGG.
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
                placeholder="Search approvals, courses, or CQI directives..."
                className="w-full pl-9 pr-8 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-[#F15A24] border border-orange-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Head of Department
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
                {pendingCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F15A24] text-white text-[10px] font-bold flex items-center justify-center">
                    {pendingCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-40 max-h-96 overflow-y-auto">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Governance Alerts ({pendingCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {pendingCount === 0 ? (
                    <p className="px-4 py-4 text-xs text-slate-500 text-center">
                      All sections are approved and all CQI directives are closed.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {pendingSections.map((sec) => (
                        <button
                          key={sec.sectionId}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            document
                              .getElementById('section-approvals-queue')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-orange-50/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="text-[#F15A24] uppercase">Section Approval</span>
                            <span className="text-slate-500">{sec.approvalStatus}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-0.5">
                            {sec.courseCode} • {sec.name}
                          </p>
                          <p className="text-[11px] text-slate-500">Faculty: {sec.facultyName}</p>
                        </button>
                      ))}
                      {openDirectives.map((dir) => (
                        <button
                          key={dir.id}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            document
                              .getElementById('cqi-directives-tracker')
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-amber-50/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span className="text-amber-700 uppercase">
                              CQI • {dir.courseCode} {dir.sectionName} ({dir.targetCo})
                            </span>
                            <span className="text-slate-500">{dir.status}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-0.5">{dir.title}</p>
                          <p className="text-[11px] text-slate-500">Due: {dir.dueDate}</p>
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
                  RS
                </div>
                <span className="text-sm font-semibold text-slate-800 hidden sm:inline">
                  Dr. Sharma
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-40">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900">Dr. Rajesh Sharma</p>
                    <p className="text-[11px] text-slate-500 truncate">hod.cse@lpu.in</p>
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

        {/* Sub-Navigation Bar */}
        <div className="border-t border-slate-100/80 bg-white/60 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
            <nav
              aria-label="HOD Navigation"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-[#f4f1ea] border border-slate-200/80 overflow-x-auto max-w-full"
            >
              <Link
                href="/hod/dashboard"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Department Overview
              </Link>
              <Link
                href="/hod/allotments"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Allotments &amp; Students
              </Link>
              <Link
                href="/hod/co-po-master"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Course CO–PO Master
              </Link>
              <Link
                href="/hod/cqi-approvals"
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
                Approvals &amp; CQI
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {feedback && (
          <div
            role="status"
            className={`fixed bottom-5 right-5 z-50 max-w-md rounded-xl p-4 border shadow-lg text-sm font-medium flex items-center gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span className="flex-1">{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-bold opacity-70 hover:opacity-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Loading approvals queue and CQI directives...
          </div>
        )}

        {!loading && data && (
          <>
            {/* 1. Approvals Queue */}
            <section
              id="section-approvals-queue"
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5 scroll-mt-24 tabular-nums"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-[#F15A24]" />
                    Section Attainment &amp; Readiness Approvals
                  </h2>
                  <p className="text-xs text-slate-500">
                    Review section-level assessment readiness, CO1–CO5 attainment, and approve or request revision. (Course CO–PO matrices are published in Course CO–PO Master.)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'ALL', label: 'All' },
                      { key: 'READY', label: 'Ready to Review' },
                      { key: 'UNASSESSED', label: 'Unassessed' },
                      { key: 'APPROVED', label: 'Approved' },
                      { key: 'REVISION_REQUESTED', label: 'Revision Requested' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setApprovalFilter(tab.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap ${
                        approvalFilter === tab.key
                          ? 'bg-[#F15A24] text-white border-[#F15A24]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Section Approvals */}
              <div className="space-y-4 pt-1">
                {filteredSections.map((sec) => {
                  const isUnassessed = sec.marksCount === 0;
                  return (
                    <div
                      key={sec.sectionId}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {sec.courseCode} • {sec.name} ({sec.academicTerm})
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(
                                sec.approvalStatus
                              )}`}
                            >
                              {sec.approvalStatus}
                            </span>
                            {isUnassessed && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/80 text-slate-700">
                                Unassessed / No Marks Yet
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            Faculty: <strong className="text-slate-700">{sec.facultyName}</strong> •{' '}
                            {sec.studentCount} Students • {sec.assessmentCount} Assessments •{' '}
                            {sec.marksCount} Marks Recorded • Class Avg:{' '}
                            <strong>{sec.classAverage}%</strong> • Overall CO:{' '}
                            <strong className="text-[#F15A24]">
                              {sec.overallCoScore}% ({sec.overallCoOutOf3.toFixed(2)}/3.0)
                            </strong>
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                          <input
                            type="text"
                            value={sectionRemarksDraft[sec.sectionId] ?? ''}
                            onChange={(e) =>
                              setSectionRemarksDraft((prev) => ({
                                ...prev,
                                [sec.sectionId]: e.target.value,
                              }))
                            }
                            placeholder="HOD remarks..."
                            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg w-full sm:w-48"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyApprovalId === `sec-${sec.sectionId}` || isUnassessed}
                              title={
                                isUnassessed
                                  ? 'Cannot approve an unassessed section with 0 recorded marks.'
                                  : 'Approve section attainment'
                              }
                              onClick={() => handleSectionDecision(sec.sectionId, 'APPROVED')}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyApprovalId === `sec-${sec.sectionId}`}
                              onClick={() => handleSectionDecision(sec.sectionId, 'REVISION_REQUESTED')}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                            >
                              Request Revision
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* CO1-CO5 Attainment Breakdown */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200/70">
                        {sec.coBreakdown.map((co) => (
                          <div
                            key={co.code}
                            className="p-2.5 rounded-lg bg-white border border-slate-200/80 text-xs"
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span className="text-slate-900">{co.code}</span>
                              <span className={co.met ? 'text-emerald-600' : 'text-amber-600'}>
                                {co.attainmentPct}%
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                              <span>{co.attainmentOutOf3.toFixed(2)}/3.0</span>
                              <span className={co.met ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                                {isUnassessed ? 'No Marks' : co.met ? 'Met' : 'Below Target'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {filteredSections.length === 0 && (
                  <div className="py-6 text-center text-xs text-slate-500 space-y-2">
                    <p>
                      {searchQuery.trim()
                        ? `No sections match "${searchQuery}".`
                        : 'No sections match your filter.'}
                    </p>
                    {searchQuery.trim() && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-[#F15A24] font-bold hover:underline cursor-pointer"
                      >
                        Clear Search
                      </button>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* 2. Issue New CQI Directive + Weak CO Quick Prefill */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form
                onSubmit={handleCreateDirective}
                className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#F15A24]" />
                    Issue New CQI Directive
                  </h2>
                  <p className="text-xs text-slate-500">
                    Assigns a Continuous Quality Improvement action plan to a section faculty with a baseline CO score.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Course</label>
                    <select
                      value={cqiCourseId}
                      onChange={(e) => {
                        setCqiCourseId(e.target.value);
                        setCqiSectionId('');
                        setCqiOutcomeId('');
                      }}
                      required
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      {data.coPoItems.map((c) => (
                        <option key={c.courseId} value={c.courseId}>
                          {c.code} — {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Section</label>
                    <select
                      value={cqiSectionId}
                      onChange={(e) => setCqiSectionId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="">First Available Section</option>
                      {selectedCourseSections.map((s) => (
                        <option key={s.sectionId} value={s.sectionId}>
                          {s.name} ({s.facultyName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Target CO</label>
                    <select
                      value={cqiOutcomeId}
                      onChange={(e) => setCqiOutcomeId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="">CO1 (Default)</option>
                      {selectedCourseOutcomes.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Directive Title</label>
                    <input
                      type="text"
                      value={cqiTitle}
                      onChange={(e) => setCqiTitle(e.target.value)}
                      placeholder="e.g. Remedial Tutorial on Graph Algorithms"
                      required
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Baseline Score (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={cqiBaselineScore}
                      onChange={(e) => setCqiBaselineScore(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Action Plan</label>
                    <input
                      type="text"
                      value={cqiActionPlan}
                      onChange={(e) => setCqiActionPlan(e.target.value)}
                      placeholder="Describe specific pedagogical intervention..."
                      required
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={cqiDueDate}
                      onChange={(e) => setCqiDueDate(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingCqi}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F15A24] text-white text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {creatingCqi ? 'Issuing...' : 'Issue CQI Directive'}
                </button>
              </form>

              {/* Weak COs */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  Weak COs (&lt; Threshold)
                </h2>
                <p className="text-xs text-slate-500">
                  Click any weak CO below to prefill the CQI directive form.
                </p>
                <div className="space-y-2">
                  {data.weakCoItems.map((w, idx) => (
                    <button
                      key={`${w.sectionId}-${w.coCode}-${idx}`}
                      type="button"
                      onClick={() => {
                        setCqiCourseId(w.courseId);
                        setCqiSectionId(w.sectionId);
                        setCqiTitle(`Remedial Action for ${w.courseCode} ${w.coCode}`);
                        setCqiBaselineScore(String(w.attainment));
                      }}
                      className="w-full text-left p-3 rounded-xl bg-amber-50/70 border border-amber-200 hover:bg-amber-100/70 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                        <span>
                          {w.courseCode} • {w.sectionName} ({w.coCode})
                        </span>
                        <span className="text-rose-600">{w.attainment}%</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Target: {w.targetThreshold}% • Click to prefill
                      </p>
                    </button>
                  ))}
                  {data.weakCoItems.length === 0 && (
                    <p className="text-xs text-slate-500">All COs meet the target threshold.</p>
                  )}
                </div>
              </div>
            </section>

            {/* 3. CQI Directives Tracker */}
            <section
              id="cqi-directives-tracker"
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 scroll-mt-24 tabular-nums"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    CQI Directives Tracker ({filteredDirectives.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Record post-action attainment scores and click Verify &amp; Close to complete the CQI loop.
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100 border border-slate-200 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setDirectiveFilter('ACTIVE')}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                      directiveFilter === 'ACTIVE'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Active ({openDirectives.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectiveFilter('COMPLETED')}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                      directiveFilter === 'COMPLETED'
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Completed ({completedDirectivesCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirectiveFilter('ALL')}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                      directiveFilter === 'ALL'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All ({data?.directives.length ?? 0})
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {filteredDirectives.map((dir) => (
                  <div
                    key={dir.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#F15A24]">
                          {dir.courseCode} • {dir.sectionName} ({dir.targetCo})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(
                            dir.status
                          )}`}
                        >
                          {dir.status}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{dir.title}</p>
                      <p className="text-xs text-slate-600">{dir.actionPlan}</p>
                      <p className="text-[11px] text-slate-500">
                        Faculty: <strong>{dir.facultyName}</strong> • Baseline:{' '}
                        <strong>{dir.baselineScore !== null ? `${dir.baselineScore}%` : 'N/A'}</strong>
                        {dir.postActionScore !== null && (
                          <span className="ml-1.5 text-emerald-700 font-semibold">
                            → Post-action: {dir.postActionScore}%
                            {dir.baselineScore !== null && (
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                {dir.postActionScore - dir.baselineScore >= 0 ? '+' : ''}
                                {(dir.postActionScore - dir.baselineScore).toFixed(1)}%
                              </span>
                            )}
                          </span>
                        )}{' '}
                        • Due: {dir.dueDate}
                        {dir.verifiedAt && (
                          <span className="ml-2 text-emerald-700 font-semibold">
                            • Verified {new Date(dir.verifiedAt).toLocaleDateString()}
                          </span>
                        )}
                      </p>
                    </div>

                    {dir.status === 'COMPLETED' ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified &amp; Closed
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="0.1"
                            value={postScoreDraft[dir.id] ?? ''}
                            onChange={(e) =>
                              setPostScoreDraft((prev) => ({
                                ...prev,
                                [dir.id]: e.target.value,
                              }))
                            }
                            placeholder="Post-action %"
                            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg w-32"
                          />
                          <button
                            type="button"
                            disabled={busyDirectiveId === dir.id}
                            onClick={() => handleVerifyDirective(dir.id)}
                            className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                          >
                            {busyDirectiveId === dir.id ? 'Saving...' : 'Verify & Close'}
                          </button>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          Sets status = COMPLETED, records verifiedAt, &amp; saves optional post-action %.
                        </span>
                      </div>
                    )}
                  </div>
                ))}
                {filteredDirectives.length === 0 && (
                  <p className="text-xs text-slate-500">No CQI directives match your filter.</p>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
