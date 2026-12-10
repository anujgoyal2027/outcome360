'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  LogOut,
  ScanLine,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

const OPTIONS = ['A', 'B', 'C', 'D'] as const;

interface QuestionItem {
  id: string;
  questionNo: number;
  coCode: string;
  maxMarks: number;
  bloomLevel: string;
  omrAnswerKey: string | null;
}

interface AssessmentItem {
  id: string;
  title: string;
  type: string;
  maxMarks: number;
  questions: QuestionItem[];
  marks: Array<{ studentId: string; marksObtained: number }>;
}

interface SectionItem {
  id: string;
  name: string;
  academicTerm: string;
  courseCode: string;
  courseTitle: string;
  students: Array<{ id: string; rollNumber: string; fullName: string }>;
  assessments: AssessmentItem[];
}

export default function FacultyMarksOmrPage() {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facultyName, setFacultyName] = useState('Prof. Anuj');
  const [facultyEmail, setFacultyEmail] = useState('anujgoyal226@gmail.com');
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [selectedAssessmentId, setSelectedAssessmentId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [sensitivity, setSensitivity] = useState<'STANDARD' | 'HIGH' | 'STRICT'>('STANDARD');

  const [detectedAnswers, setDetectedAnswers] = useState<Record<number, string | null>>({});
  const [overrides, setOverrides] = useState<Record<number, string | null>>({});
  const [hasScannedSheet, setHasScannedSheet] = useState(false);

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      let emailParam = '';
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('outcome360_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.id) emailParam = `?email=${encodeURIComponent(parsed.id)}`;
        }
      }
      const res = await fetch(`/api/faculty/marks${emailParam}`, { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to load marks data');

      setFacultyName(json.facultyProfile?.fullName ?? 'Prof. Anuj');
      setFacultyEmail(json.facultyProfile?.email ?? 'anujgoyal226@gmail.com');
      const loadedSections: SectionItem[] = json.sections ?? [];
      setSections(loadedSections);

      if (loadedSections.length > 0) {
        setSelectedSectionId((prev) =>
          loadedSections.some((s) => s.id === prev) ? prev : loadedSections[0].id
        );
      }
    } catch (err) {
      console.error(err);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to load marks data.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) ?? sections[0] ?? null,
    [sections, selectedSectionId]
  );

  useEffect(() => {
    if (!activeSection) return;
    if (activeSection.assessments.length > 0) {
      setSelectedAssessmentId((prev) =>
        activeSection.assessments.some((a) => a.id === prev)
          ? prev
          : activeSection.assessments[0].id
      );
    } else {
      setSelectedAssessmentId('');
    }
    if (activeSection.students.length > 0) {
      setSelectedStudentId((prev) =>
        activeSection.students.some((s) => s.id === prev)
          ? prev
          : activeSection.students[0].id
      );
    } else {
      setSelectedStudentId('');
    }
  }, [activeSection]);

  const activeAssessment = useMemo(() => {
    if (!activeSection) return null;
    return activeSection.assessments.find((a) => a.id === selectedAssessmentId) ?? activeSection.assessments[0] ?? null;
  }, [activeSection, selectedAssessmentId]);

  const filteredStudents = useMemo(() => {
    if (!activeSection) return [];
    const q = studentSearch.trim().toLowerCase();
    if (!q) return activeSection.students;
    return activeSection.students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q)
    );
  }, [activeSection, studentSearch]);

  const activeStudent = useMemo(() => {
    if (!activeSection) return null;
    return (
      filteredStudents.find((s) => s.id === selectedStudentId) ??
      filteredStudents[0] ??
      null
    );
  }, [activeSection, filteredStudents, selectedStudentId]);

  const resetScanState = useCallback(() => {
    setDetectedAnswers({});
    setOverrides({});
    setHasScannedSheet(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const questions = activeAssessment?.questions ?? [];

  const masterKeyStatus = useMemo(() => {
    if (questions.length === 0) return { label: 'Missing Blueprint', style: 'bg-rose-50 text-rose-700 border-rose-200' };
    const keyed = questions.filter((q) => Boolean(q.omrAnswerKey)).length;
    if (keyed === 0) return { label: 'Missing OMR Key', style: 'bg-amber-50 text-amber-700 border-amber-200' };
    if (keyed < questions.length) return { label: `Incomplete (${keyed}/${questions.length})`, style: 'bg-amber-50 text-amber-700 border-amber-200' };
    return { label: `Active (${keyed}/${questions.length})`, style: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }, [questions]);

  const savedDbMark = useMemo(() => {
    if (!activeAssessment || !activeStudent) return null;
    return activeAssessment.marks.find((m) => m.studentId === activeStudent.id)?.marksObtained ?? null;
  }, [activeAssessment, activeStudent]);

  // Draw & scan OMR sheet on canvas
  const renderAndDetectOmr = useCallback(
    (mode: 'BLANK' | 'SAMPLE', customImage?: HTMLImageElement) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = 720;
      canvas.height = 640;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const colStarts = [24, 256, 488];
      const startY = 104;
      const rowHeight = 25.5;

      if (customImage) {
        ctx.drawImage(customImage, 0, 0, canvas.width, canvas.height);
      } else {
        // OUTCOME360 Saffron Header Banner
        ctx.fillStyle = '#f15a24';
        ctx.fillRect(16, 12, canvas.width - 32, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('OUTCOME360', 28, 34);
        ctx.font = '11px sans-serif';
        ctx.fillText('OMR ANSWER SHEET (Q1–Q60) • LOVELY PROFESSIONAL UNIVERSITY', 28, 49);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(
          `Course: ${activeSection?.courseCode ?? ''} • ${activeSection?.name ?? ''}   |   Student: ${activeStudent?.rollNumber ?? ''} (${activeStudent?.fullName ?? ''})`,
          24,
          74
        );

        // Draw 60-question (3x20) grid
        for (let qNum = 1; qNum <= 60; qNum++) {
          const colIdx = Math.floor((qNum - 1) / 20);
          const rowIdx = (qNum - 1) % 20;
          const x = colStarts[colIdx];
          const y = startY + rowIdx * rowHeight;

          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText(`Q${qNum}`, x, y + 3.5);

          const sampleChoice = null;

          OPTIONS.forEach((opt, oIdx) => {
            const cx = x + 42 + oIdx * 36;
            ctx.beginPath();
            ctx.arc(cx, y, 8.5, 0, Math.PI * 2);
            if (sampleChoice === opt) {
              ctx.fillStyle = '#0f172a';
              ctx.fill();
            } else {
              ctx.strokeStyle = '#94a3b8';
              ctx.lineWidth = 1.25;
              ctx.stroke();
            }
            ctx.fillStyle = sampleChoice === opt ? '#ffffff' : '#475569';
            ctx.font = 'bold 8.5px sans-serif';
            ctx.fillText(opt, cx - 3, y + 3);
          });
        }
      }

      // Pixel-intensity bubble detection across Q1-Q60
      const threshold = sensitivity === 'HIGH' ? 210 : sensitivity === 'STRICT' ? 140 : 175;
      const detected: Record<number, string | null> = {};

      for (let qNum = 1; qNum <= 60; qNum++) {
        const colIdx = Math.floor((qNum - 1) / 20);
        const rowIdx = (qNum - 1) % 20;
        const x = colStarts[colIdx];
        const y = startY + rowIdx * rowHeight;

        let darkestOpt: string | null = null;
        let darkestAvg = 255;

        OPTIONS.forEach((opt, oIdx) => {
          const cx = x + 42 + oIdx * 36;
          const imgData = ctx.getImageData(cx - 5, y - 5, 10, 10).data;
          let sum = 0;
          for (let p = 0; p < imgData.length; p += 4) {
            sum += (imgData[p] + imgData[p + 1] + imgData[p + 2]) / 3;
          }
          const avg = sum / (imgData.length / 4);
          if (avg < threshold && avg < darkestAvg) {
            darkestAvg = avg;
            darkestOpt = opt;
          }
        });

        detected[qNum] = darkestOpt;

        const qMeta = questions.find((q) => q.questionNo === qNum);
        if (darkestOpt) {
          const oIdx = OPTIONS.indexOf(darkestOpt as (typeof OPTIONS)[number]);
          const cx = x + 42 + oIdx * 36;
          const isCorrect = qMeta?.omrAnswerKey && darkestOpt === qMeta.omrAnswerKey;
          ctx.beginPath();
          ctx.arc(cx, y, 11, 0, Math.PI * 2);
          ctx.strokeStyle = isCorrect ? '#10b981' : '#ef4444';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      setDetectedAnswers(detected);
      setOverrides({});
      setHasScannedSheet(true);
    },
    [questions, activeSection, activeStudent, activeAssessment, sensitivity]
  );

  const handleUploadOmrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      try {
        const buffer = await file.arrayBuffer();
        const rawText = new TextDecoder('latin1').decode(buffer);
        const parsed: Record<number, string | null> = {};

        // 1. Try text-based Q<n> A/B/C/D extraction
        const regex = /\bQ(\d{1,2})\b[\s:,\-)]*([ABCD])\b/gi;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(rawText)) !== null) {
          const qNum = Number(match[1]);
          const ans = match[2].toUpperCase();
          if (qNum >= 1 && qNum <= 60) {
            parsed[qNum] = ans;
          }
        }

        // 2. Fallback: detect filled dark-slate bubbles in jsPDF vector streams (OUTCOME360 3x20 grid)
        if (Object.keys(parsed).length === 0) {
          const colStarts = [14, 78, 142];
          const startY = 50;
          const rowHeight = 11.2;
          const pageHeightMm = 297;
          const mmToPt = 72 / 25.4;

          // Match dark fill color (e.g. 0.0588 0.0901 0.1647 rg) followed by curve/circle & 'f' fill operator
          const fillBlockRegex = /0\.05\d*\s+0\.09\d*\s+0\.16\d*\s+rg[\s\S]{0,600}?([\d.]+)\s+([\d.]+)\s+m[\s\S]{0,400}?\bf\b/g;
          let fMatch: RegExpExecArray | null;
          while ((fMatch = fillBlockRegex.exec(rawText)) !== null) {
            const xMm = Number(fMatch[1]) / mmToPt;
            const yMm = pageHeightMm - Number(fMatch[2]) / mmToPt;

            for (let colIdx = 0; colIdx < 3; colIdx++) {
              const colX = colStarts[colIdx];
              if (xMm >= colX + 8 && xMm <= colX + 55) {
                const rowIdx = Math.round((yMm - startY) / rowHeight);
                const qNum = colIdx * 20 + rowIdx + 1;
                if (rowIdx >= 0 && rowIdx < 20 && qNum >= 1 && qNum <= 60) {
                  const oIdx = Math.round((xMm - 3.2 - (colX + 14)) / 10.5);
                  if (oIdx >= 0 && oIdx < 4) {
                    parsed[qNum] = OPTIONS[oIdx];
                  }
                }
              }
            }
          }
        }

        const detectedCount = Object.keys(parsed).length;
        setDetectedAnswers(parsed);
        setOverrides({});
        setHasScannedSheet(true);

        // Render visual Annotated OMR Scan Preview on canvas
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const qCount = Math.max(1, questions.length);
            canvas.width = 520;
            canvas.height = Math.max(240, 80 + qCount * 36);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = '#0f172a';
            ctx.font = 'bold 12px sans-serif';
            ctx.fillText(`PDF OMR SCAN • ${file.name} (${detectedCount} detected)`, 20, 30);
            ctx.font = '11px sans-serif';
            ctx.fillStyle = '#64748b';
            ctx.fillText(`Student: ${activeStudent?.rollNumber ?? ''} ${activeStudent?.fullName ?? ''}`, 20, 48);

            questions.forEach((q, idx) => {
              const y = 82 + idx * 36;
              ctx.fillStyle = '#0f172a';
              ctx.font = 'bold 12px sans-serif';
              ctx.fillText(`Q${q.questionNo}`, 24, y + 4);
              const det = parsed[q.questionNo] ?? null;

              OPTIONS.forEach((opt, oIdx) => {
                const cx = 100 + oIdx * 80;
                ctx.beginPath();
                ctx.arc(cx, y, 11, 0, Math.PI * 2);
                if (det === opt) {
                  ctx.fillStyle = '#1e293b';
                  ctx.fill();
                } else {
                  ctx.strokeStyle = '#94a3b8';
                  ctx.lineWidth = 1.5;
                  ctx.stroke();
                }
                ctx.fillStyle = det === opt ? '#ffffff' : '#475569';
                ctx.font = 'bold 10px sans-serif';
                ctx.fillText(opt, cx - 3.5, y + 3.5);

                if (det === opt) {
                  const isCorrect = q.omrAnswerKey && det === q.omrAnswerKey;
                  ctx.beginPath();
                  ctx.arc(cx, y, 15, 0, Math.PI * 2);
                  ctx.strokeStyle = isCorrect ? '#10b981' : '#ef4444';
                  ctx.lineWidth = 2.5;
                  ctx.stroke();
                }
              });
            });
          }
        }

        setFeedback({
          type: 'success',
          message:
            detectedCount > 0
              ? `Detected ${detectedCount} bubble responses from "${file.name}".`
              : `Scanned "${file.name}". Review or override responses in the table and click Confirm & Sync.`,
        });
      } catch (err) {
        console.error(err);
        setFeedback({ type: 'error', message: 'Failed to parse PDF file.' });
      }
      return;
    }

    const img = new window.Image();
    img.onload = () => {
      renderAndDetectOmr('BLANK', img);
    };
    img.src = URL.createObjectURL(file);
  };

  const finalAnswers = useMemo(() => {
    const map: Record<number, string | null> = {};
    for (const q of questions) {
      map[q.questionNo] =
        overrides[q.questionNo] !== undefined
          ? overrides[q.questionNo]
          : detectedAnswers[q.questionNo] ?? null;
    }
    return map;
  }, [questions, detectedAnswers, overrides]);

  const detectedScore = useMemo(() => {
    let total = 0;
    for (const q of questions) {
      const ans = finalAnswers[q.questionNo];
      if (ans && q.omrAnswerKey && ans === q.omrAnswerKey) {
        total += q.maxMarks;
      }
    }
    return total;
  }, [questions, finalAnswers]);

  const coScoreBreakdown = useMemo(() => {
    const map: Record<string, { earned: number; max: number }> = {};
    for (const q of questions) {
      if (!map[q.coCode]) map[q.coCode] = { earned: 0, max: 0 };
      map[q.coCode].max += q.maxMarks;
      const ans = finalAnswers[q.questionNo];
      if (ans && q.omrAnswerKey && ans === q.omrAnswerKey) {
        map[q.coCode].earned += q.maxMarks;
      }
    }
    return map;
  }, [questions, finalAnswers]);

  const handleSyncToDb = async () => {
    if (!activeStudent || !activeAssessment) return;
    setSyncing(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/faculty/marks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: activeStudent.id,
          assessmentId: activeAssessment.id,
          marksObtained: detectedScore,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Failed to sync marks.' });
        return;
      }
      setFeedback({
        type: 'success',
        message: `Synced ${detectedScore} marks for ${activeStudent.fullName} (${activeStudent.rollNumber}) to CO/PO Attainment.`,
      });
      await loadData();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while syncing marks.' });
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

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
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Assessments &amp; OMR Blueprint
              </Link>
              <Link
                href="/faculty/marks"
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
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
            Loading OMR Scanner &amp; Auto-Grader...
          </div>
        )}

        {!loading && activeSection && (
          <>
            {/* Stage 1: Context & Master Key Readiness */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 tabular-nums">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <ScanLine className="w-4 h-4 text-[#F15A24]" />
                    OMR Scanner &amp; Auto-Grader
                  </h1>
                  <p className="text-xs text-slate-500">
                    Scan, verify, override, and sync student OMR scores directly to Prisma CO/PO attainment.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${masterKeyStatus.style}`}>
                    Master Key: {masterKeyStatus.label}
                  </span>
                  <Link
                    href="/faculty/assessments"
                    className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
                  >
                    Edit Key
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Section</label>
                  <select
                    value={activeSection.id}
                    onChange={(e) => setSelectedSectionId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.courseCode} • {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Assessment</label>
                  <select
                    value={activeAssessment?.id ?? ''}
                    onChange={(e) => setSelectedAssessmentId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {activeSection.assessments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.type.replace('_', ' ')} — {a.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Search Student (Name / Roll No)
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => {
                        setStudentSearch(e.target.value);
                        resetScanState();
                      }}
                      placeholder="e.g. Aarav or 22CSE001"
                      className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Student ({filteredStudents.length})
                  </label>
                  <select
                    value={activeStudent?.id ?? ''}
                    onChange={(e) => {
                      setSelectedStudentId(e.target.value);
                      resetScanState();
                    }}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {filteredStudents.map((stu) => (
                      <option key={stu.id} value={stu.id}>
                        {stu.rollNumber} — {stu.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Detection Sensitivity
                  </label>
                  <select
                    value={sensitivity}
                    onChange={(e) => setSensitivity(e.target.value as 'STANDARD' | 'HIGH' | 'STRICT')}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="STANDARD">Standard</option>
                    <option value="HIGH">High Sensitivity</option>
                    <option value="STRICT">Strict</option>
                  </select>
                </div>
              </div>
            </section>

            {/* Stage 2: Sheet Upload & Next Student Controls */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload OMR (PDF / Image)</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf,image/*"
                    onChange={handleUploadOmrImage}
                    className="hidden"
                  />
                </label>
                {activeStudent && (
                  <span className="text-xs text-slate-600">
                    Active: <strong className="text-slate-900">{activeStudent.fullName}</strong> ({activeStudent.rollNumber})
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!activeSection || filteredStudents.length === 0) return;
                  const idx = filteredStudents.findIndex((s) => s.id === activeStudent?.id);
                  const nextIdx = (idx + 1) % filteredStudents.length;
                  setSelectedStudentId(filteredStudents[nextIdx].id);
                  resetScanState();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-50 text-[#F15A24] border border-orange-200 text-xs font-bold hover:bg-orange-100 cursor-pointer"
              >
                Next Student
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </section>

            {/* Stage 3 & 4: Annotated Preview, Verification Table & Sync */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 tabular-nums">
              {/* Annotated OMR Scan Preview */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Annotated OMR Scan Preview</h2>
                  <span className="text-xs font-semibold text-slate-500">
                    Saved DB Score: {savedDbMark !== null ? `${savedDbMark}` : '—'}
                  </span>
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 flex items-center justify-center p-2">
                  <canvas ref={canvasRef} className="max-w-full h-auto" />
                </div>
                {!hasScannedSheet && (
                  <p className="text-xs text-slate-500 text-center">
                    Click &ldquo;Generate Sample Filled OMR&rdquo; or upload an OMR image to run pixel detection.
                  </p>
                )}
              </div>

              {/* Question-by-Question Verification & Sync */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Question-by-Question Verification</h2>
                    <p className="text-xs text-slate-500">
                      Detected Score: <strong className="text-[#F15A24]">{detectedScore}</strong> /{' '}
                      {activeAssessment?.maxMarks ?? 0} Marks
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={syncing || !activeStudent || !activeAssessment}
                    onClick={handleSyncToDb}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {syncing ? 'Syncing...' : 'Confirm & Sync to CO/PO Attainment'}
                  </button>
                </div>

                {/* CO-Wise Score Breakdown */}
                <div className="flex flex-wrap items-center gap-2">
                  {Object.entries(coScoreBreakdown).map(([co, stats]) => (
                    <span
                      key={co}
                      className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
                    >
                      {co}: {stats.earned}/{stats.max}
                    </span>
                  ))}
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                        <th className="py-2 px-3">Q#</th>
                        <th className="py-2 px-3">CO</th>
                        <th className="py-2 px-3">Key</th>
                        <th className="py-2 px-3">Detected</th>
                        <th className="py-2 px-3">Override</th>
                        <th className="py-2 px-3 text-right">Marks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {questions.map((q) => {
                        const detected = detectedAnswers[q.questionNo] ?? null;
                        const finalAns = finalAnswers[q.questionNo];
                        const isCorrect = Boolean(finalAns && q.omrAnswerKey && finalAns === q.omrAnswerKey);
                        return (
                          <tr key={q.id}>
                            <td className="py-2 px-3 font-bold">Q{q.questionNo}</td>
                            <td className="py-2 px-3 font-semibold text-slate-600">{q.coCode}</td>
                            <td className="py-2 px-3 font-bold text-slate-900">{q.omrAnswerKey ?? '—'}</td>
                            <td className="py-2 px-3 font-bold text-[#F15A24]">{detected ?? '—'}</td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-1">
                                {OPTIONS.map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() =>
                                      setOverrides((prev) => ({ ...prev, [q.questionNo]: opt }))
                                    }
                                    className={`w-6 h-6 rounded text-[10px] font-bold border cursor-pointer ${
                                      finalAns === opt
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOverrides((prev) => ({ ...prev, [q.questionNo]: null }))
                                  }
                                  className="px-1.5 h-6 rounded text-[10px] font-semibold text-slate-500 hover:bg-slate-100 cursor-pointer"
                                >
                                  Clear
                                </button>
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right font-extrabold">
                              <span className={isCorrect ? 'text-emerald-600' : 'text-slate-400'}>
                                {isCorrect ? q.maxMarks : 0}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {questions.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                            No questions configured for this assessment. Add questions in Assessments &amp; OMR Blueprint.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
