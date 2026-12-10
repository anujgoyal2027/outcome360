'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Grid3X3,
  LogOut,
  Plus,
  Save,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

const PO_CODES = [
  'PO1', 'PO2', 'PO3', 'PO4', 'PO5', 'PO6',
  'PO7', 'PO8', 'PO9', 'PO10', 'PO11', 'PO12',
];

const PO_LABELS: Record<string, string> = {
  PO1: 'Engineering Knowledge',
  PO2: 'Problem Analysis',
  PO3: 'Design & Development',
  PO4: 'Investigation',
  PO5: 'Modern Tool Usage',
  PO6: 'Engineer & Society',
  PO7: 'Environment & Sustainability',
  PO8: 'Ethics',
  PO9: 'Individual & Team Work',
  PO10: 'Communication',
  PO11: 'Project Management',
  PO12: 'Lifelong Learning',
};

interface CoPoMappingItem {
  id: string;
  courseOutcomeId: string;
  poCode: string;
  correlation: number;
}

interface CourseOutcomeItem {
  id: string;
  code: string;
  description: string;
  bloomLevel: string;
  coPoMappings: CoPoMappingItem[];
}

interface CourseMasterItem {
  id: string;
  code: string;
  title: string;
  targetThreshold: number;
  coPoApprovalStatus: string;
  outcomes: CourseOutcomeItem[];
}

interface EditableOutcome {
  id?: string;
  code: string;
  description: string;
  bloomLevel: string;
  mappings: Record<string, number>;
}

export default function HodCoPoMasterPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseMasterItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [alerts, setAlerts] = useState<Array<{ id: string; category: string; title: string; subtitle: string; status: string }>>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Editable state for selected course
  const [targetThreshold, setTargetThreshold] = useState<string>('60');
  const [editableOutcomes, setEditableOutcomes] = useState<EditableOutcome[]>([]);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showPoReference, setShowPoReference] = useState(true);

  // Add Course modal state
  const [showAddCourseModal, setShowAddCourseModal] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseThreshold, setNewCourseThreshold] = useState('60');
  const [creatingCourse, setCreatingCourse] = useState(false);

  const loadCourses = useCallback(async () => {
    try {
      const [res, dashRes] = await Promise.all([
        fetch('/api/hod/co-po-master'),
        fetch('/api/hod/dashboard'),
      ]);
      if (!res.ok) throw new Error('Failed to load Course CO-PO Master');
      const json: { courses: CourseMasterItem[] } = await res.json();
      setCourses(json.courses);
      if (json.courses.length > 0) {
        setSelectedCourseId((prev) => {
          const exists = json.courses.some((c) => c.id === prev);
          return exists ? prev : json.courses[0].id;
        });
      }
      if (dashRes.ok) {
        const dashJson = await dashRes.json();
        setAlerts([
          ...(dashJson.pendingApprovals ?? []).map((p: { id: string; type: string; title: string; owner: string; status: string }) => ({
            id: p.id,
            category: p.type,
            title: p.title,
            subtitle: `Owner: ${p.owner}`,
            status: p.status,
          })),
          ...(dashJson.activeCqiDirectives ?? []).map((d: { id: string; courseCode: string; sectionName: string; targetCo: string; title: string; facultyName: string; status: string }) => ({
            id: d.id,
            category: `CQI • ${d.courseCode} ${d.sectionName} (${d.targetCo})`,
            title: d.title,
            subtitle: `Faculty: ${d.facultyName}`,
            status: d.status,
          })),
        ]);
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Failed to load Course CO-PO Master.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null,
    [courses, selectedCourseId]
  );

  useEffect(() => {
    if (!selectedCourse) return;
    setTargetThreshold(String(selectedCourse.targetThreshold));
    const mappedOutcomes: EditableOutcome[] = selectedCourse.outcomes.map((o) => {
      const map: Record<string, number> = {};
      for (const po of PO_CODES) {
        const found = o.coPoMappings.find((m) => m.poCode === po);
        map[po] = found ? found.correlation : 0;
      }
      return {
        id: o.id,
        code: o.code,
        description: o.description,
        bloomLevel: o.bloomLevel,
        mappings: map,
      };
    });
    setEditableOutcomes(mappedOutcomes);
    setHasUnsavedChanges(false);
  }, [selectedCourse]);

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

  const cycleCorrelation = (coIdx: number, poCode: string) => {
    setHasUnsavedChanges(true);
    setEditableOutcomes((prev) =>
      prev.map((co, idx) => {
        if (idx !== coIdx) return co;
        const current = co.mappings[poCode] ?? 0;
        const next = (current + 1) % 4;
        return {
          ...co,
          mappings: {
            ...co.mappings,
            [poCode]: next,
          },
        };
      })
    );
  };

  const handleClearMatrix = () => {
    setHasUnsavedChanges(true);
    setEditableOutcomes((prev) =>
      prev.map((co) => {
        const cleared: Record<string, number> = {};
        for (const po of PO_CODES) {
          cleared[po] = 0;
        }
        return { ...co, mappings: cleared };
      })
    );
  };

  const handleSaveMaster = async () => {
    if (!selectedCourse) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/hod/co-po-master/${selectedCourse.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetThreshold: Number(targetThreshold),
          outcomes: editableOutcomes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Failed to save CO-PO Master.' });
        return;
      }
      setFeedback({
        type: 'success',
        message: `Published standardized CO-PO Master for ${selectedCourse.code}.`,
      });
      setHasUnsavedChanges(false);
      await loadCourses();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while saving CO-PO Master.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCourse(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/hod/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newCourseCode.trim().toUpperCase(),
          title: newCourseTitle.trim(),
          targetThreshold: Number(newCourseThreshold),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Failed to create course.' });
        return;
      }
      setShowAddCourseModal(false);
      setNewCourseCode('');
      setNewCourseTitle('');
      setNewCourseThreshold('60');
      setFeedback({
        type: 'success',
        message: `Created ${json.course.code} — ${json.course.title} with CO1–CO5.`,
      });
      await loadCourses();
      setSelectedCourseId(json.course.id);
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while creating course.' });
    } finally {
      setCreatingCourse(false);
    }
  };

  const cellStyle = (val: number) => {
    if (val === 3) return 'bg-[#F15A24] text-white border-[#EA580C]';
    if (val === 2) return 'bg-amber-100 text-amber-900 border-amber-300';
    if (val === 1) return 'bg-orange-50 text-orange-800 border-orange-200';
    return 'bg-slate-50 text-slate-400 border-slate-200';
  };

  const filteredOutcomes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return editableOutcomes;
    return editableOutcomes.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.bloomLevel.toLowerCase().includes(q)
    );
  }, [editableOutcomes, searchQuery]);

  const poColumnAverages = useMemo(() => {
    const avgs: Record<string, string> = {};
    for (const po of PO_CODES) {
      const vals = editableOutcomes
        .map((o) => o.mappings[po] ?? 0)
        .filter((v) => v > 0);
      avgs[po] =
        vals.length > 0
          ? (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1)
          : '—';
    }
    return avgs;
  }, [editableOutcomes]);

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
                placeholder="Filter CO1–CO5 descriptions..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
              />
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
                {alerts.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F15A24] text-white text-[10px] font-bold flex items-center justify-center">
                    {alerts.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-40 max-h-96 overflow-y-auto">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Governance Alerts ({alerts.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {alerts.length === 0 ? (
                    <p className="px-4 py-4 text-xs text-slate-500 text-center">
                      No pending approvals or active CQI directives.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {alerts.map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setNotificationsOpen(false);
                            router.push('/hod/cqi-approvals');
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-orange-50/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                            <span className="text-[#F15A24] uppercase">{alert.category}</span>
                            <span className="text-slate-500">{alert.status}</span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-0.5">{alert.title}</p>
                          <p className="text-[11px] text-slate-500">{alert.subtitle}</p>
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

        {/* 4-Tab Sub-Navigation Bar */}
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
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
                Course CO–PO Master
              </Link>
              <Link
                href="/hod/cqi-approvals"
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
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
            Loading Course CO–PO Master...
          </div>
        )}

        {!loading && selectedCourse && (
          <>
            {/* Course Selector & Target Threshold */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 tabular-nums">
              <div className="space-y-2">
                <h1 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#F15A24]" />
                  Course CO–PO Master ({selectedCourse.code} — {selectedCourse.title})
                </h1>
                <div className="flex flex-wrap items-center gap-2">
                  {courses.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCourseId(c.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        selectedCourse.id === c.id
                          ? 'bg-[#F15A24] text-white border-[#F15A24]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {c.code}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowAddCourseModal(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border border-dashed border-[#F15A24] text-[#F15A24] hover:bg-orange-50 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Course
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Course Target Threshold (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={targetThreshold}
                    onChange={(e) => {
                      setTargetThreshold(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    className="w-28 px-3 py-1.5 text-sm font-bold bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    {hasUnsavedChanges && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-xs font-bold">
                        Unsaved Changes
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveMaster}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F15A24] text-white text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      {saving ? 'Publishing...' : 'Save & Publish CO–PO Master'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Publishes this standardized CO–PO matrix across all sections and faculty for this course.
                  </p>
                </div>
              </div>
            </section>

            {/* Course Outcomes (CO1-CO5) Editor */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h2 className="text-base font-bold text-slate-900">
                Course Outcomes (CO1–CO5) Editor
              </h2>
              <div className="space-y-2.5">
                {filteredOutcomes.map((co) => {
                  const realIdx = editableOutcomes.findIndex((x) => x.code === co.code);
                  const isUnmappedCo = PO_CODES.every((po) => (co.mappings[po] ?? 0) === 0);
                  return (
                    <div
                      key={co.code}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                    >
                      <div className="sm:col-span-2 flex items-center gap-2">
                        <span className="font-extrabold text-sm text-[#F15A24]">{co.code}</span>
                        {isUnmappedCo && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Unmapped
                          </span>
                        )}
                      </div>
                      <div className="sm:col-span-8">
                        <input
                          type="text"
                          value={co.description}
                          onChange={(e) => {
                            setHasUnsavedChanges(true);
                            setEditableOutcomes((prev) =>
                              prev.map((item, idx) =>
                                idx === realIdx ? { ...item, description: e.target.value } : item
                              )
                            );
                          }}
                          className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={co.bloomLevel}
                          onChange={(e) => {
                            setHasUnsavedChanges(true);
                            setEditableOutcomes((prev) =>
                              prev.map((item, idx) =>
                                idx === realIdx ? { ...item, bloomLevel: e.target.value } : item
                              )
                            );
                          }}
                          placeholder="Bloom Level"
                          className="w-full px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Interactive CO-PO Articulation Matrix */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 tabular-nums">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Grid3X3 className="w-4 h-4 text-[#F15A24]" />
                    CO–PO Articulation Matrix (Click cell to cycle 0 → 1 → 2 → 3)
                  </h2>
                  <p className="text-xs text-slate-500">
                    0 = None, 1 = Low, 2 = Moderate, 3 = High correlation
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPoReference((prev) => !prev)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    {showPoReference ? 'Hide PO Legend' : 'Show PO Legend'}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearMatrix}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
                  >
                    Clear Matrix
                  </button>
                </div>
              </div>

              {showPoReference && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  {PO_CODES.map((po) => (
                    <div key={po} className="text-[11px] leading-tight">
                      <span className="font-extrabold text-[#F15A24]">{po}:</span>{' '}
                      <span className="text-slate-600">{PO_LABELS[po]}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Compact Articulation Summary Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-orange-50/60 border border-orange-200/80 text-xs">
                <div className="flex flex-wrap items-center gap-4 text-slate-700">
                  <span>
                    Mapped COs:{' '}
                    <strong className="text-slate-900">
                      {editableOutcomes.filter((o) => PO_CODES.some((po) => (o.mappings[po] ?? 0) > 0)).length} / {editableOutcomes.length}
                    </strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    Active PO Coverage:{' '}
                    <strong className="text-slate-900">
                      {PO_CODES.filter((po) => editableOutcomes.some((o) => (o.mappings[po] ?? 0) > 0)).length} / 12
                    </strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    Overall Matrix Avg:{' '}
                    <strong className="text-[#F15A24]">
                      {(() => {
                        const nonZero = editableOutcomes.flatMap((o) =>
                          PO_CODES.map((po) => o.mappings[po] ?? 0).filter((v) => v > 0)
                        );
                        return nonZero.length > 0
                          ? `${(nonZero.reduce((s, v) => s + v, 0) / nonZero.length).toFixed(2)} / 3.0`
                          : '0.00 / 3.0';
                      })()}
                    </strong>
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  Status: <strong className="text-slate-800">{selectedCourse.coPoApprovalStatus}</strong>
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-center border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                      <th className="py-2.5 px-3 text-left">CO</th>
                      {PO_CODES.map((po) => (
                        <th key={po} className="py-2.5 px-2" title={PO_LABELS[po]}>
                          {po}
                        </th>
                      ))}
                      <th className="py-2.5 px-3">Row Avg</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {editableOutcomes.map((co, coIdx) => {
                      const nonZero = PO_CODES.map((po) => co.mappings[po] ?? 0).filter((v) => v > 0);
                      const rowAvg =
                        nonZero.length > 0
                          ? (nonZero.reduce((s, v) => s + v, 0) / nonZero.length).toFixed(1)
                          : '—';
                      return (
                        <tr key={co.code} className="hover:bg-slate-50/60">
                          <td className="py-2.5 px-3 text-left font-extrabold text-slate-900">
                            {co.code}
                          </td>
                          {PO_CODES.map((po) => {
                            const val = co.mappings[po] ?? 0;
                            return (
                              <td key={po} className="py-2 px-1.5">
                                <button
                                  type="button"
                                  onClick={() => cycleCorrelation(coIdx, po)}
                                  className={`w-8 h-8 rounded-lg border font-bold text-xs transition-colors cursor-pointer ${cellStyle(
                                    val
                                  )}`}
                                >
                                  {val}
                                </button>
                              </td>
                            );
                          })}
                          <td className="py-2.5 px-3 font-bold text-slate-700">{rowAvg}</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-50 font-bold text-xs border-t border-slate-200">
                      <td className="py-2.5 px-3 text-left text-slate-700">PO Avg</td>
                      {PO_CODES.map((po) => (
                        <td key={po} className="py-2.5 px-2 text-[#F15A24]">
                          {poColumnAverages[po]}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-slate-500">—</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Add Course Modal */}
      {showAddCourseModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateCourse}
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Add New Department Course</h3>
              <button
                type="button"
                onClick={() => setShowAddCourseModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Course Code</label>
                <input
                  type="text"
                  value={newCourseCode}
                  onChange={(e) => setNewCourseCode(e.target.value)}
                  placeholder="e.g. CS303"
                  required
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Course Title</label>
                <input
                  type="text"
                  value={newCourseTitle}
                  onChange={(e) => setNewCourseTitle(e.target.value)}
                  placeholder="e.g. Operating Systems"
                  required
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Target Threshold (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={newCourseThreshold}
                  onChange={(e) => setNewCourseThreshold(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddCourseModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingCourse}
                className="px-4 py-2 rounded-xl bg-[#F15A24] text-white text-xs font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
              >
                {creatingCourse ? 'Creating...' : 'Create Course'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
