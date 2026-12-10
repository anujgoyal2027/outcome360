'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

interface StudentRecord {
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
}

interface SectionMeta {
  id: string;
  courseCode: string;
  name: string;
  enrolledCount: number;
}

export default function FacultyStudentsPage() {
  const router = useRouter();
  const [facultyName, setFacultyName] = useState('Prof. Anuj');
  const [facultyEmail, setFacultyEmail] = useState('anujgoyal226@gmail.com');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [sections, setSections] = useState<SectionMeta[]>([]);
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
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
      if (!res.ok) throw new Error('Failed to load student records');
      const json = await res.json();
      setFacultyName(json.facultyProfile?.fullName ?? 'Prof. Anuj');
      setFacultyEmail(json.facultyProfile?.email ?? 'anujgoyal226@gmail.com');
      setSections(json.sections ?? []);
      const list: StudentRecord[] = json.enrolledStudents ?? [];
      setStudents(list);
      if (list.length > 0 && !selectedKey) {
        setSelectedKey(`${list[0].sectionId}:${list[0].id}`);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [selectedKey]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSection = sectionFilter === 'ALL' || s.sectionId === sectionFilter;
      const matchesQuery =
        !q || s.fullName.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q);
      return matchesSection && matchesQuery;
    });
  }, [students, sectionFilter, searchQuery]);

  const selectedStudent = useMemo(() => {
    return (
      filteredStudents.find((s) => `${s.sectionId}:${s.id}` === selectedKey) ??
      filteredStudents[0] ??
      null
    );
  }, [filteredStudents, selectedKey]);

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
                UMS • OUTCOME360 | STUDENT PROFILES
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
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
                Student Profiles
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 tabular-nums">
        {/* Search & Filter Bar */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-[#F15A24]" />
                Student Search &amp; Live Profile ({filteredStudents.length})
              </h1>
              <p className="text-xs text-slate-500">
                Search by student Name or Roll Number to inspect live Prisma assessment marks.
              </p>
            </div>
            <button
              type="button"
              onClick={loadStudents}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh Live Data
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSectionFilter('ALL')}
                className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                  sectionFilter === 'ALL'
                    ? 'bg-[#F15A24] text-white border-[#F15A24]'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                All Sections ({students.length})
              </button>
              {sections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSectionFilter(sec.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                    sectionFilter === sec.id
                      ? 'bg-[#F15A24] text-white border-[#F15A24]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {sec.courseCode} • {sec.name} ({sec.enrolledCount})
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Name or Roll No..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
              />
            </div>
          </div>
        </section>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Loading live student records...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Student List */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden max-h-[520px] overflow-y-auto">
              <div className="divide-y divide-slate-100">
                {filteredStudents.map((stu) => {
                  const key = `${stu.sectionId}:${stu.id}`;
                  const isSelected = selectedStudent && `${selectedStudent.sectionId}:${selectedStudent.id}` === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedKey(key)}
                      className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isSelected ? 'bg-orange-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{stu.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {stu.rollNumber} • {stu.courseCode} {stu.sectionName}
                        </p>
                      </div>
                      <span className="text-xs font-extrabold text-[#F15A24]">
                        {typeof stu.scorePct === 'number' ? `${stu.scorePct}%` : '—'}
                      </span>
                    </button>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <p className="p-6 text-center text-xs text-slate-500">
                    No students match your search.
                  </p>
                )}
              </div>
            </div>

            {/* Selected Student Profile & Live Marks */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
              {selectedStudent ? (
                <>
                  <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-[#F15A24] border border-orange-200 text-[10px] font-bold uppercase">
                        {selectedStudent.courseCode} • {selectedStudent.sectionName} ({selectedStudent.academicTerm})
                      </span>
                      <h2 className="mt-2 text-xl font-extrabold text-slate-900">
                        {selectedStudent.fullName}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Registration / Roll No: <strong className="text-slate-800">{selectedStudent.rollNumber}</strong>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-extrabold text-[#F15A24]">
                        {typeof selectedStudent.scorePct === 'number' ? `${selectedStudent.scorePct}%` : '—'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {selectedStudent.marksCount} / 5 Exams Recorded
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Recorded Assessment Marks
                    </h3>
                    {selectedStudent.assessmentsBreakdown.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4">
                        No assessment marks recorded yet for this student.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedStudent.assessmentsBreakdown.map((a) => (
                          <div
                            key={a.type}
                            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-900">{a.type.replace('_', ' ')}</p>
                              <p className="text-[11px] text-slate-500">{a.title}</p>
                            </div>
                            <span className="text-sm font-extrabold text-[#F15A24]">
                              {a.marksObtained} / {a.maxMarks}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">Select a student to view their live profile.</p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
