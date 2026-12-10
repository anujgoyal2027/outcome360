'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Download,
  Edit3,
  LogOut,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

const ROOT_CAUSES = [
  'Conceptual Gap',
  'Numerical Practice Deficit',
  'Prerequisite Weakness',
  'Time Management',
] as const;

const REMEDIAL_ACTIONS = [
  'Remedial Tutorial',
  'Guided Practice Sheet',
  'Peer Mentoring',
  'Re-Assessment',
] as const;

interface DirectiveItem {
  id: string;
  title: string;
  description: string;
  targetCo: string;
  status: string;
  dueDate: string;
  baselineScore: number | null;
  postActionScore: number | null;
}

interface CqiSectionItem {
  id: string;
  name: string;
  academicTerm: string;
  approvalStatus: string;
  hodRemarks: string;
  courseCode: string;
  courseTitle: string;
  targetThreshold: number;
  enrolledCount: number;
  atRiskCount: number;
  coAttainment: Array<{ code: string; attainment: number }>;
  atRiskByCo?: Record<
    string,
    Array<{ id: string; rollNumber: string; fullName: string; coPct: number; deficit: number }>
  >;
  directives: DirectiveItem[];
}

export default function FacultyCqiPage() {
  const router = useRouter();
  const [facultyName, setFacultyName] = useState('Prof. Anuj');
  const [facultyEmail, setFacultyEmail] = useState('anujgoyal226@gmail.com');
  const [sections, setSections] = useState<CqiSectionItem[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Composer state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [targetCo, setTargetCo] = useState('CO1');
  const [rootCause, setRootCause] = useState<string>(ROOT_CAUSES[0]);
  const [remedialAction, setRemedialAction] = useState<string>(REMEDIAL_ACTIONS[0]);
  const [notes, setNotes] = useState('');
  const [targetPct, setTargetPct] = useState('65');
  const [dueDate, setDueDate] = useState('2026-05-15');
  const [atRiskSearch, setAtRiskSearch] = useState('');

  const loadCqiData = useCallback(async () => {
    try {
      let emailParam = '';
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('outcome360_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.id) emailParam = `?email=${encodeURIComponent(parsed.id)}`;
        }
      }
      const res = await fetch(`/api/faculty/cqi${emailParam}`, { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to load CQI data');

      setFacultyName(json.facultyProfile?.fullName ?? 'Prof. Anuj');
      setFacultyEmail(json.facultyProfile?.email ?? 'anujgoyal226@gmail.com');
      const loaded: CqiSectionItem[] = json.sections ?? [];
      setSections(loaded);
      if (loaded.length > 0) {
        const preferred =
          loaded.find((s) =>
            s.coAttainment.some((c) => c.attainment > 0 && c.attainment < s.targetThreshold)
          ) ??
          loaded.find((s) => s.coAttainment.some((c) => c.attainment > 0)) ??
          loaded[0];
        setSelectedSectionId((prev) =>
          loaded.some((s) => s.id === prev) ? prev : preferred.id
        );
      }
    } catch (err) {
      console.error(err);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to load CQI data.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCqiData();
  }, [loadCqiData]);

  const activeSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) ?? sections[0] ?? null,
    [sections, selectedSectionId]
  );

  useEffect(() => {
    if (!activeSection || editingId) return;
    const assessed = activeSection.coAttainment.filter((c) => c.attainment > 0);
    if (assessed.length > 0) {
      const weakest = assessed.reduce((min, cur) =>
        cur.attainment < min.attainment ? cur : min
      );
      setTargetCo(weakest.code);
    }
  }, [activeSection, editingId]);

  const handleSubmitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSection) return;
    setSaving(true);
    setFeedback(null);

    const coMetric = activeSection.coAttainment.find((c) => c.code === targetCo);
    const title = `${remedialAction} for ${activeSection.courseCode} ${targetCo}`;
    const description = `Root Cause: ${rootCause} | Target: ${targetPct}% | ${notes.trim()}`;

    try {
      const res = await fetch('/api/faculty/cqi', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingId
            ? { id: editingId, title, description, dueDate, status: 'PENDING' }
            : {
                sectionId: activeSection.id,
                targetCo,
                title,
                description,
                dueDate,
                baselineScore: coMetric ? coMetric.attainment : null,
              }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Failed to save CQI plan.' });
        return;
      }
      setEditingId(null);
      setNotes('');
      setFeedback({
        type: 'success',
        message: editingId
          ? 'Updated & resubmitted CQI plan for HOD review.'
          : `Submitted CQI plan for ${activeSection.courseCode} • ${activeSection.name} (${targetCo}).`,
      });
      await loadCqiData();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while saving CQI plan.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

  const handleExportCqiCsv = () => {
    if (!activeSection) return;
    const lines = [
      'Section,CO,Attainment_Pct,Target_Pct,Status',
      ...activeSection.coAttainment.map((c) => {
        const st =
          c.attainment === 0
            ? 'Unassessed'
            : c.attainment >= activeSection.targetThreshold
            ? 'Target Met'
            : 'Below Target';
        return `"${activeSection.courseCode} ${activeSection.name}",${c.code},${c.attainment},${activeSection.targetThreshold},${st}`;
      }),
      '',
      'Directive_CO,Title,Status,Baseline_Pct,Due_Date,Description',
      ...activeSection.directives.map(
        (d) =>
          `${d.targetCo},"${d.title.replace(/"/g, '""')}",${d.status},${d.baselineScore ?? ''},${d.dueDate},"${d.description.replace(/"/g, '""')}"`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeSection.courseCode}_${activeSection.name.replace(/\s+/g, '')}_CQI_Report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const statusBadge = (status: string) => {
    if (status === 'COMPLETED' || status === 'APPROVED') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (status === 'REVISION_REQUESTED') {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    return 'bg-amber-50 text-amber-700 border-amber-200';
  };

  const evaluatedCos = activeSection?.coAttainment.filter((c) => c.attainment > 0).length ?? 0;
  const belowTargetCos =
    activeSection?.coAttainment.filter(
      (c) => c.attainment > 0 && c.attainment < activeSection.targetThreshold
    ).length ?? 0;
  const pendingCqiCount =
    activeSection?.directives.filter((d) => d.status !== 'COMPLETED').length ?? 0;
  const approvedCqiCount =
    activeSection?.directives.filter((d) => d.status === 'COMPLETED').length ?? 0;

  return (
    <div className="min-h-screen bg-[#FAF5F2] text-slate-900 font-sans">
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

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-[#F15A24] border border-orange-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Course Faculty
            </span>

            <button
              type="button"
              aria-label="Notifications"
              className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
            </button>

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
                  {facultyName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-40">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900">{facultyName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{facultyEmail}</p>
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

        {/* Soft Pill-Track 5-Tab Sub-Navigation */}
        <div className="border-t border-slate-100/80 bg-white/60 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
            <nav
              aria-label="Faculty Navigation"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-[#f4f1ea] border border-slate-200/80 overflow-x-auto max-w-full"
            >
              <Link
                href="/faculty/dashboard"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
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
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 tabular-nums">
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
            Loading live CO attainment and CQI action plans...
          </div>
        )}

        {!loading && activeSection && (
          <>
            {/* Section Switcher + HOD Revision Banner */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-[#F15A24]" />
                    CQI Action &amp; Revisions ({activeSection.courseCode} • {activeSection.name})
                  </h1>
                  <p className="text-xs text-slate-500">
                    Address weak COs below {activeSection.targetThreshold}% and respond to HOD revision requests.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCqiCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CQI Report (CSV)
                  </button>
                  {sections.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        setSelectedSectionId(sec.id);
                        setEditingId(null);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        activeSection.id === sec.id
                          ? 'bg-[#F15A24] text-white border-[#F15A24]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {sec.courseCode} • {sec.name}
                    </button>
                  ))}
                </div>
              </div>

              {activeSection.approvalStatus === 'REVISION_REQUESTED' && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <strong>HOD Revision Requested:</strong>{' '}
                  {activeSection.hodRemarks || 'Please review weak COs and submit a corrective CQI plan.'}
                </div>
              )}

              {/* 4 Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">Total COs Evaluated</p>
                  <p className="text-xl font-extrabold text-slate-900 mt-1">{evaluatedCos} / 5</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">COs Below Target</p>
                  <p className="text-xl font-extrabold text-amber-600 mt-1">{belowTargetCos}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">Pending / Revision CQI</p>
                  <p className="text-xl font-extrabold text-[#F15A24] mt-1">{pendingCqiCount}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="text-[11px] font-bold text-slate-500 uppercase">Approved CQI Actions</p>
                  <p className="text-xl font-extrabold text-emerald-600 mt-1">{approvedCqiCount}</p>
                </div>
              </div>
            </section>

            {/* Live CO1-CO5 Attainment Strip (Clickable) */}
            <section className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {activeSection.coAttainment.map((co) => {
                  const isWeak = co.attainment > 0 && co.attainment < activeSection.targetThreshold;
                  const isSelected = targetCo === co.code;
                  return (
                    <button
                      key={co.code}
                      type="button"
                      onClick={() => {
                        if (!editingId) setTargetCo(co.code);
                      }}
                      className={`text-left p-3.5 rounded-2xl border bg-white shadow-xs transition-all cursor-pointer ${
                        isSelected
                          ? 'border-[#F15A24] ring-2 ring-[#F15A24]/25'
                          : isWeak
                          ? 'border-amber-300 bg-amber-50/40 hover:border-amber-400'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">{co.code}</span>
                        <span
                          className={`text-xs font-extrabold ${
                            co.attainment === 0
                              ? 'text-slate-400'
                              : isWeak
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {co.attainment}%
                        </span>
                      </div>
                      <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            co.attainment === 0
                              ? 'bg-slate-200'
                              : isWeak
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, co.attainment)}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">
                        {co.attainment === 0
                          ? 'Unassessed'
                          : isWeak
                          ? `Below ${activeSection.targetThreshold}%`
                          : 'Target Met'}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Selected CO Diagnostics Strip + At-Risk Students Table */}
              {(() => {
                const selectedMetric = activeSection.coAttainment.find((c) => c.code === targetCo);
                const att = selectedMetric?.attainment ?? 0;
                const gap = Math.max(0, activeSection.targetThreshold - att);
                const rawAtRiskList = activeSection.atRiskByCo?.[targetCo] ?? [];
                const q = atRiskSearch.trim().toLowerCase();
                const atRiskList = q
                  ? rawAtRiskList.filter(
                      (s) =>
                        s.fullName.toLowerCase().includes(q) ||
                        s.rollNumber.toLowerCase().includes(q)
                    )
                  : rawAtRiskList;

                return (
                  <div className="space-y-4">
                    {/* 4 Metric Pills */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Selected CO
                        </p>
                        <p className="text-lg font-extrabold text-[#F15A24] mt-0.5">{targetCo}</p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Live Attainment %
                        </p>
                        <p className="text-lg font-extrabold text-slate-900 mt-0.5">{att}%</p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Target Gap vs {activeSection.targetThreshold}%
                        </p>
                        <p
                          className={`text-lg font-extrabold mt-0.5 ${
                            gap > 0 ? 'text-amber-600' : 'text-emerald-600'
                          }`}
                        >
                          {gap > 0 ? `-${gap.toFixed(1)}%` : 'Target Met'}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          At-Risk (&lt;{activeSection.targetThreshold}%)
                        </p>
                        <p className="text-lg font-extrabold text-rose-600 mt-0.5">
                          {rawAtRiskList.length} Students
                        </p>
                      </div>
                    </div>

                    {/* Enhanced At-Risk Students Table */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden tabular-nums">
                      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            At-Risk Students (&lt;{activeSection.targetThreshold}%) — {targetCo}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                            {atRiskList.length}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={atRiskSearch}
                          onChange={(e) => setAtRiskSearch(e.target.value)}
                          placeholder="Filter by roll or name..."
                          className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                        />
                      </div>

                      {atRiskList.length === 0 ? (
                        <p className="px-5 py-6 text-center text-xs text-slate-500">
                          {att === 0
                            ? `No marks synced yet for ${targetCo}.`
                            : q
                            ? `No at-risk students match "${atRiskSearch}".`
                            : `No students scored below ${activeSection.targetThreshold}% in ${targetCo}.`}
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                <th className="py-2.5 px-5">Roll No</th>
                                <th className="py-2.5 px-5">Student Name</th>
                                <th className="py-2.5 px-5">Live CO %</th>
                                <th className="py-2.5 px-5 text-right">
                                  Deficit from {activeSection.targetThreshold}%
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {atRiskList.map((stu) => (
                                <tr key={stu.id} className="hover:bg-orange-50/40 transition-colors">
                                  <td className="py-3 px-5 font-bold text-slate-900">{stu.rollNumber}</td>
                                  <td className="py-3 px-5 text-slate-700 font-medium">{stu.fullName}</td>
                                  <td className="py-3 px-5">
                                    <div className="flex items-center gap-2.5">
                                      <span className="font-bold text-rose-600 w-12">{stu.coPct}%</span>
                                      <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                          className="h-full bg-rose-500 rounded-full"
                                          style={{
                                            width: `${Math.min(
                                              100,
                                              (stu.coPct / Math.max(1, activeSection.targetThreshold)) * 100
                                            )}%`,
                                          }}
                                        />
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3 px-5 text-right">
                                    <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                                      -{stu.deficit}%
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* CQI Action Plan Composer + Submitted Tracker */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSubmitPlan}
                className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#F15A24]" />
                    {editingId ? 'Edit & Resubmit CQI Plan' : 'CQI Action Plan Composer'}
                  </h2>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setNotes('');
                      }}
                      className="text-xs font-bold text-slate-500 hover:underline cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Target CO</label>
                    <select
                      value={targetCo}
                      onChange={(e) => setTargetCo(e.target.value)}
                      disabled={Boolean(editingId)}
                      className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      {['CO1', 'CO2', 'CO3', 'CO4', 'CO5'].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Target %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={targetPct}
                      onChange={(e) => setTargetPct(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Root Cause Category</label>
                  <select
                    value={rootCause}
                    onChange={(e) => setRootCause(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {ROOT_CAUSES.map((rc) => (
                      <option key={rc} value={rc}>
                        {rc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Corrective Action</label>
                  <select
                    value={remedialAction}
                    onChange={(e) => setRemedialAction(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {REMEDIAL_ACTIONS.map((ra) => (
                      <option key={ra} value={ra}>
                        {ra}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Faculty Notes &amp; Plan</label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Describe specific intervention steps..."
                    required
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Target Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 rounded-xl bg-[#F15A24] text-white text-xs font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                    ? 'Resubmit CQI Plan for HOD Approval'
                    : 'Submit CQI Plan for HOD Approval'}
                </button>
              </form>

              {/* Submitted CQI Action Tracker */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <h2 className="text-sm font-bold text-slate-900">
                  Submitted CQI Action Tracker ({activeSection.directives.length})
                </h2>

                <div className="space-y-3">
                  {activeSection.directives.map((dir) => (
                    <div
                      key={dir.id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#F15A24]">
                          {dir.targetCo} • {dir.title}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-slate-400">
                            Submitted → HOD Review →
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(
                              dir.status
                            )}`}
                          >
                            {dir.status === 'COMPLETED'
                              ? 'Approved'
                              : dir.status === 'REVISION_REQUESTED'
                              ? 'Revision Requested'
                              : 'Pending HOD Approval'}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600">{dir.description}</p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                        <span>
                          Baseline: {dir.baselineScore !== null ? `${dir.baselineScore}%` : 'N/A'} • Due: {dir.dueDate}
                        </span>
                        {dir.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(dir.id);
                              setTargetCo(dir.targetCo);
                              setNotes(dir.description);
                              setDueDate(dir.dueDate);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#F15A24] hover:underline cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit / Resubmit
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {activeSection.directives.length === 0 && (
                    <p className="text-xs text-slate-500 py-6 text-center">
                      No CQI action plans submitted yet for this section.
                    </p>
                  )}
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
