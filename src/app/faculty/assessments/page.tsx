'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Download,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';
import { downloadBlankOmrPdf } from '@/lib/omr-pdf';

const EXAM_SLOTS = [
  { type: 'CA1', label: 'CA-1', defaultTitle: 'Continuous Assessment 1 (CA-1)', defaultMax: 30, defaultWeight: 10 },
  { type: 'CA2', label: 'CA-2', defaultTitle: 'Continuous Assessment 2 (CA-2)', defaultMax: 30, defaultWeight: 10 },
  { type: 'CA3', label: 'CA-3', defaultTitle: 'Continuous Assessment 3 (CA-3)', defaultMax: 30, defaultWeight: 10 },
  { type: 'MID_TERM', label: 'MTE', defaultTitle: 'Mid-Term Examination (MTE)', defaultMax: 50, defaultWeight: 25 },
  { type: 'END_TERM', label: 'ETE', defaultTitle: 'End-Term Examination (ETE)', defaultMax: 100, defaultWeight: 45 },
] as const;

interface QuestionDraft {
  questionNo: number;
  coCode: string;
  maxMarks: number;
  bloomLevel: string;
  omrAnswerKey: string;
}

interface SectionAssessmentsData {
  id: string;
  name: string;
  academicTerm: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  targetThreshold: number;
  outcomes: Array<{ id: string; code: string; description: string; bloomLevel: string }>;
  students: Array<{ id: string; rollNumber: string; fullName: string }>;
  assessments: Array<{
    id: string;
    title: string;
    type: string;
    maxMarks: number;
    weightage: number;
    courseOutcomeId: string;
    courseOutcomeCode: string;
    marksCount: number;
    questions: Array<{
      id: string;
      questionNo: number;
      coCode: string;
      maxMarks: number;
      bloomLevel: string;
      omrAnswerKey: string | null;
    }>;
  }>;
}

export default function FacultyAssessmentsPage() {
  const router = useRouter();
  const [facultyName, setFacultyName] = useState('Prof. Anuj');
  const [facultyEmail, setFacultyEmail] = useState('anujgoyal226@gmail.com');
  const [sections, setSections] = useState<SectionAssessmentsData[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [selectedSlotType, setSelectedSlotType] = useState<string>('CA1');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Blueprint editor state
  const [assessmentTitle, setAssessmentTitle] = useState('');
  const [maxMarks, setMaxMarks] = useState('30');
  const [weightage, setWeightage] = useState('10');
  const [primaryCoId, setPrimaryCoId] = useState('');
  const [isOmrMode, setIsOmrMode] = useState(false);
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);

  const loadAssessments = useCallback(async () => {
    try {
      let emailParam = '';
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('outcome360_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.id) emailParam = `?email=${encodeURIComponent(parsed.id)}`;
        }
      }
      const res = await fetch(`/api/faculty/assessments${emailParam}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load assessments');
      }
      setFacultyName(json.facultyProfile?.fullName ?? 'Prof. Anuj');
      setFacultyEmail(json.facultyProfile?.email ?? 'anujgoyal226@gmail.com');
      setSections(json.sections ?? []);
      if (json.sections?.length > 0) {
        setSelectedSectionId((prev) =>
          json.sections.some((s: SectionAssessmentsData) => s.id === prev)
            ? prev
            : json.sections[0].id
        );
      }
    } catch (err) {
      console.error(err);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to load assessments.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  const activeSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) ?? sections[0] ?? null,
    [sections, selectedSectionId]
  );

  const activeAssessment = useMemo(() => {
    if (!activeSection) return null;
    return activeSection.assessments.find((a) => a.type === selectedSlotType) ?? null;
  }, [activeSection, selectedSlotType]);

  useEffect(() => {
    if (!activeSection) return;
    const slotMeta = EXAM_SLOTS.find((s) => s.type === selectedSlotType) ?? EXAM_SLOTS[0];
    if (activeAssessment) {
      setAssessmentTitle(activeAssessment.title);
      setMaxMarks(String(activeAssessment.maxMarks));
      setWeightage(String(activeAssessment.weightage));
      setPrimaryCoId(activeAssessment.courseOutcomeId);
      const hasOmr = activeAssessment.questions.some((q) => Boolean(q.omrAnswerKey));
      setIsOmrMode(hasOmr);
      setQuestions(
        activeAssessment.questions.map((q) => ({
          questionNo: q.questionNo,
          coCode: q.coCode,
          maxMarks: q.maxMarks,
          bloomLevel: q.bloomLevel,
          omrAnswerKey: q.omrAnswerKey ?? 'A',
        }))
      );
    } else {
      setAssessmentTitle(slotMeta.defaultTitle);
      setMaxMarks(String(slotMeta.defaultMax));
      setWeightage(String(slotMeta.defaultWeight));
      setPrimaryCoId(activeSection.outcomes[0]?.id ?? '');
      setIsOmrMode(false);
      setQuestions([]);
    }
  }, [activeSection, activeAssessment, selectedSlotType]);

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        questionNo: prev.length + 1,
        coCode: activeSection?.outcomes[0]?.code ?? 'CO1',
        maxMarks: 5,
        bloomLevel: 'Apply',
        omrAnswerKey: 'A',
      },
    ]);
  };

  const handleSaveBlueprint = async () => {
    if (!activeSection) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/faculty/assessments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectionId: activeSection.id,
          type: selectedSlotType,
          title: assessmentTitle.trim(),
          maxMarks: Number(maxMarks),
          weightage: Number(weightage),
          courseOutcomeId: primaryCoId,
          questions: questions.map((q, idx) => ({
            questionNo: idx + 1,
            coCode: q.coCode,
            maxMarks: Number(q.maxMarks) || 1,
            bloomLevel: q.bloomLevel,
            omrAnswerKey: isOmrMode ? q.omrAnswerKey || 'A' : null,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Failed to save blueprint.' });
        return;
      }
      setFeedback({
        type: 'success',
        message: `Saved ${selectedSlotType.replace('_', ' ')} blueprint for ${activeSection.courseCode} • ${activeSection.name}.`,
      });
      await loadAssessments();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while saving blueprint.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadOmrCsv = () => {
    if (!activeSection) return;
    const qHeaders =
      questions.length > 0
        ? questions.map((_, idx) => `Q${idx + 1}`)
        : ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'];
    const header = ['rollNo', 'studentName', ...qHeaders].join(',');
    const rows = activeSection.students.map((stu) =>
      [stu.rollNumber, `"${stu.fullName}"`, ...qHeaders.map(() => '')].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeSection.courseCode}_${activeSection.name.replace(/\s+/g, '')}_${selectedSlotType}_OMR.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalQuestionMarks = useMemo(
    () => questions.reduce((sum, q) => sum + (Number(q.maxMarks) || 0), 0),
    [questions]
  );

  const coDistribution = useMemo(() => {
    const map: Record<string, number> = { CO1: 0, CO2: 0, CO3: 0, CO4: 0, CO5: 0 };
    for (const q of questions) {
      if (map[q.coCode] !== undefined) {
        map[q.coCode] += Number(q.maxMarks) || 0;
      }
    }
    return map;
  }, [questions]);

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
              onClick={() => router.push('/faculty/cqi')}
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

        {/* Soft Pill-Track 4-Tab Sub-Navigation */}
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
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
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
            Loading allotted sections and assessment blueprints...
          </div>
        )}

        {!loading && activeSection && (
          <>
            {/* Section & 5-Exam Slot Selector */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 tabular-nums">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-[#F15A24]" />
                    Assessments &amp; OMR Blueprint ({activeSection.courseCode} • {activeSection.name})
                  </h1>
                  <p className="text-xs text-slate-500">
                    Configure LPU 5-Exam Structure (3 CA + 1 MTE + 1 ETE), CO1–CO5 question mapping, and OMR answer keys.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sections.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSelectedSectionId(sec.id)}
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

              {/* 5-Exam Slot Tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
                {EXAM_SLOTS.map((slot) => {
                  const existing = activeSection.assessments.find((a) => a.type === slot.type);
                  const isSelected = selectedSlotType === slot.type;
                  return (
                    <button
                      key={slot.type}
                      type="button"
                      onClick={() => setSelectedSlotType(slot.type)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-orange-50/70 border-[#F15A24] ring-1 ring-[#F15A24]/30'
                          : 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">{slot.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            existing
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {existing ? `${existing.questions.length} Qs` : 'New'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {existing ? `${existing.maxMarks} Marks • ${existing.marksCount} Graded` : `${slot.defaultMax} Marks`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Blueprint & OMR Builder */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5 tabular-nums">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Assessment Title
                  </label>
                  <input
                    type="text"
                    value={assessmentTitle}
                    onChange={(e) => setAssessmentTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Max Marks
                  </label>
                  <input
                    type="number"
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {/* Mode Toggle + OMR CSV Template */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsOmrMode(false)}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                      !isOmrMode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Manual / Descriptive
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOmrMode(true)}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                      isOmrMode ? 'bg-[#F15A24] text-white shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    OMR / MCQ Sheet
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isOmrMode && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          downloadBlankOmrPdf({
                            courseCode: activeSection.courseCode,
                            sectionName: activeSection.name,
                            assessmentType: selectedSlotType,
                            assessmentTitle: assessmentTitle || selectedSlotType,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-xs font-bold text-[#F15A24] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Blank OMR (PDF)
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadOmrCsv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download OMR CSV Template
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleAddQuestion}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Question
                  </button>
                </div>
              </div>

              {/* Questions Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                      <th className="py-2.5 px-4">Q#</th>
                      <th className="py-2.5 px-4">Mapped CO</th>
                      <th className="py-2.5 px-4">Bloom Level</th>
                      <th className="py-2.5 px-4">Max Marks</th>
                      {isOmrMode && <th className="py-2.5 px-4">OMR Key (A/B/C/D)</th>}
                      <th className="py-2.5 px-4 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {questions.map((q, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-4 font-bold text-slate-900">Q{idx + 1}</td>
                        <td className="py-2.5 px-4">
                          <select
                            value={q.coCode}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, coCode: e.target.value } : item
                                )
                              )
                            }
                            className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg"
                          >
                            {activeSection.outcomes.map((o) => (
                              <option key={o.code} value={o.code}>
                                {o.code}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="text"
                            value={q.bloomLevel}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, bloomLevel: e.target.value } : item
                                )
                              )
                            }
                            className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg w-28"
                          />
                        </td>
                        <td className="py-2.5 px-4">
                          <input
                            type="number"
                            min="1"
                            value={q.maxMarks}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, maxMarks: Number(e.target.value) } : item
                                )
                              )
                            }
                            className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg w-20"
                          />
                        </td>
                        {isOmrMode && (
                          <td className="py-2.5 px-4">
                            <select
                              value={q.omrAnswerKey}
                              onChange={(e) =>
                                setQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, omrAnswerKey: e.target.value } : item
                                  )
                                )
                              }
                              className="px-2 py-1 bg-orange-50 border border-orange-200 font-bold text-[#F15A24] rounded-lg"
                            >
                              {['A', 'B', 'C', 'D'].map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </td>
                        )}
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setQuestions((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {questions.length === 0 && (
                      <tr>
                        <td
                          colSpan={isOmrMode ? 6 : 5}
                          className="py-6 text-center text-xs text-slate-500"
                        >
                          No questions added yet. Click &ldquo;Add Question&rdquo; to build the blueprint.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* CO Distribution Summary + Save + Continue */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="font-bold text-slate-900">
                    Question Total: {totalQuestionMarks} / {maxMarks} Marks
                  </span>
                  {Object.entries(coDistribution).map(([co, pts]) => (
                    <span key={co} className="px-2 py-0.5 rounded bg-slate-100 font-semibold">
                      {co}: {pts}m
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveBlueprint}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F15A24] text-white text-xs font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saving ? 'Saving...' : 'Save Assessment Blueprint'}
                  </button>
                  <Link
                    href="/faculty/marks"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                  >
                    Continue to Marks &amp; OMR Evaluation
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
