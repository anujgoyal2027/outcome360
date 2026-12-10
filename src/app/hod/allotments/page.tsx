'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  AlertCircle,
  X,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

interface CourseItem {
  id: string;
  code: string;
  title: string;
  targetThreshold: number;
  coPoAssignedToId: string | null;
  coPoAssignedTo: { id: string; fullName: string; email: string } | null;
  coPoApprovalStatus: string;
}

interface StudentItem {
  id: string;
  rollNumber: string;
  fullName: string;
}

interface SectionItem {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  name: string;
  academicTerm: string;
  facultyId: string;
  facultyName: string;
  facultyEmail: string;
  approvalStatus: string;
  students: StudentItem[];
  studentCount: number;
}

interface FacultyItem {
  id: string;
  fullName: string;
  email: string;
  department: string;
  assignedSectionsCount: number;
  totalStudentsCount: number;
}

interface AllotmentsResponse {
  courses: CourseItem[];
  sections: SectionItem[];
  faculty: FacultyItem[];
}

interface AlertItem {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  status: string;
}

interface ParsedStudentRow {
  rollNo: string;
  name: string;
  email?: string;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^(Dr\.|Prof\.)\s+/i, '')
    .trim()
    .split(/\s+/);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function HodAllotmentsPage() {
  const router = useRouter();
  const [data, setData] = useState<AllotmentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Feedback banner
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Create Section Form
  const [newCourseId, setNewCourseId] = useState('');
  const [newSectionName, setNewSectionName] = useState('');
  const [newAcademicTerm, setNewAcademicTerm] = useState('2026-27 Odd');
  const [newFacultyId, setNewFacultyId] = useState('');
  const [creatingSection, setCreatingSection] = useState(false);

  // CO-PO Owner state per course
  const [coPoSelections, setCoPoSelections] = useState<Record<string, string>>({});
  const [savingCoPoId, setSavingCoPoId] = useState<string | null>(null);

  // Section & Student Manager
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [reassignFacultyId, setReassignFacultyId] = useState('');
  const [savingReassign, setSavingReassign] = useState(false);

  // Single student form
  const [singleRollNo, setSingleRollNo] = useState('');
  const [singleName, setSingleName] = useState('');
  const [singleEmail, setSingleEmail] = useState('');
  const [addingStudent, setAddingStudent] = useState(false);

  // Bulk upload state
  const [parsedRows, setParsedRows] = useState<ParsedStudentRow[]>([]);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const [rosterFilter, setRosterFilter] = useState('');
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [studentToRemove, setStudentToRemove] = useState<StudentItem | null>(null);
  const [removingStudent, setRemovingStudent] = useState(false);
  const [uploadResult, setUploadResult] = useState<{
    addedCount: number;
    duplicateRollNos: string[];
    invalidRows: number[];
  } | null>(null);

  const loadAllotments = useCallback(async () => {
    try {
      const [res, dashRes] = await Promise.all([
        fetch('/api/hod/allotments'),
        fetch('/api/hod/dashboard'),
      ]);
      if (!res.ok) throw new Error('Failed to load allotments');
      const json: AllotmentsResponse = await res.json();
      setData(json);

      if (dashRes.ok) {
        const dashJson = await dashRes.json();
        const combinedAlerts: AlertItem[] = [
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
        ];
        setAlerts(combinedAlerts);
      }

      if (json.courses.length > 0 && !newCourseId) {
        setNewCourseId(json.courses[0].id);
      }
      if (json.faculty.length > 0 && !newFacultyId) {
        setNewFacultyId(json.faculty[0].id);
      }

      const ownerMap: Record<string, string> = {};
      for (const c of json.courses) {
        ownerMap[c.id] = c.coPoAssignedToId ?? '';
      }
      setCoPoSelections(ownerMap);

      if (json.sections.length > 0) {
        setSelectedSectionId((prev) => {
          const exists = json.sections.some((s) => s.id === prev);
          return exists ? prev : json.sections[0].id;
        });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Failed to load allotment data from server.' });
    } finally {
      setLoading(false);
    }
  }, [newCourseId, newFacultyId]);

  useEffect(() => {
    loadAllotments();
  }, [loadAllotments]);

  const selectedSection = useMemo(() => {
    if (!data) return null;
    return data.sections.find((s) => s.id === selectedSectionId) ?? data.sections[0] ?? null;
  }, [data, selectedSectionId]);

  useEffect(() => {
    if (selectedSection) {
      setReassignFacultyId(selectedSection.facultyId);
    }
  }, [selectedSection]);

  const handleSignOut = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('outcome360_user');
    }
    router.push('/login');
  };

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingSection(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/hod/sections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: newCourseId,
          name: newSectionName.trim(),
          academicTerm: newAcademicTerm.trim(),
          facultyId: newFacultyId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Could not create section.' });
        return;
      }
      setNewSectionName('');
      setFeedback({
        type: 'success',
        message: `Created ${json.section.course.code} • ${json.section.name} (${json.section.academicTerm}).`,
      });
      await loadAllotments();
      setSelectedSectionId(json.section.id);
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while creating section.' });
    } finally {
      setCreatingSection(false);
    }
  };

  const handleSaveCoPoOwner = async (courseId: string) => {
    setSavingCoPoId(courseId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/hod/courses/${courseId}/co-po-owner`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ coPoAssignedToId: coPoSelections[courseId] || null }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Could not update CO-PO owner.' });
        return;
      }
      setFeedback({
        type: 'success',
        message: `Updated CO-PO owner for ${json.course.code}.`,
      });
      await loadAllotments();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while updating CO-PO owner.' });
    } finally {
      setSavingCoPoId(null);
    }
  };

  const handleReassignFaculty = async () => {
    if (!selectedSection) return;
    setSavingReassign(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/hod/sections/${selectedSection.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facultyId: reassignFacultyId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Could not reassign faculty.' });
        return;
      }
      setFeedback({
        type: 'success',
        message: `Reassigned ${selectedSection.courseCode} • ${selectedSection.name} to ${json.section.faculty.fullName}.`,
      });
      await loadAllotments();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while reassigning faculty.' });
    } finally {
      setSavingReassign(false);
    }
  };

  const handleAddSingleStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSection) return;
    setAddingStudent(true);
    setFeedback(null);
    setUploadResult(null);
    try {
      const res = await fetch(`/api/hod/sections/${selectedSection.id}/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rollNo: singleRollNo.trim(),
          name: singleName.trim(),
          email: singleEmail.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Could not add student.' });
        return;
      }
      setUploadResult({
        addedCount: json.addedCount,
        duplicateRollNos: json.duplicateRollNos,
        invalidRows: json.invalidRows,
      });
      if (json.addedCount > 0) {
        setSingleRollNo('');
        setSingleName('');
        setSingleEmail('');
      }
      await loadAllotments();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while adding student.' });
    } finally {
      setAddingStudent(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadFileName(file.name);
    setUploadResult(null);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

      const mapped: ParsedStudentRow[] = rawRows.map((r) => {
        const rollNo = String(
          r.rollNo ?? r.RollNo ?? r.rollNumber ?? r.RollNumber ?? r['Roll No'] ?? ''
        ).trim();
        const name = String(
          r.name ?? r.Name ?? r.fullName ?? r.FullName ?? r['Student Name'] ?? ''
        ).trim();
        const email = String(r.email ?? r.Email ?? '').trim();
        return { rollNo, name, email };
      });
      setParsedRows(mapped);
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Unable to parse CSV/XLSX file.' });
    }
  };

  const handleBulkUpload = async () => {
    if (!selectedSection || parsedRows.length === 0) return;
    setUploadingBulk(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/hod/sections/${selectedSection.id}/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: parsedRows }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Bulk upload failed.' });
        return;
      }
      setUploadResult({
        addedCount: json.addedCount,
        duplicateRollNos: json.duplicateRollNos,
        invalidRows: json.invalidRows,
      });
      setParsedRows([]);
      setUploadFileName('');
      await loadAllotments();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error during bulk upload.' });
    } finally {
      setUploadingBulk(false);
    }
  };

  const handleConfirmRemoveStudent = async () => {
    if (!selectedSection || !studentToRemove) return;
    setRemovingStudent(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/hod/sections/${selectedSection.id}/students?studentId=${encodeURIComponent(studentToRemove.id)}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Could not remove student.' });
        return;
      }
      setFeedback({
        type: 'success',
        message: `Removed ${studentToRemove.fullName} (${studentToRemove.rollNumber}) from ${selectedSection.courseCode} • ${selectedSection.name}.`,
      });
      setStudentToRemove(null);
      await loadAllotments();
    } catch (err) {
      console.error(err);
      setFeedback({ type: 'error', message: 'Network error while removing student.' });
    } finally {
      setRemovingStudent(false);
    }
  };

  const filteredFaculty = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.faculty;
    return data.faculty.filter(
      (f) =>
        f.fullName.toLowerCase().includes(q) ||
        f.email.toLowerCase().includes(q)
    );
  }, [data, searchQuery]);

  const filteredStudents = useMemo(() => {
    if (!selectedSection) return [];
    const q = (rosterFilter || searchQuery).trim().toLowerCase();
    if (!q) return selectedSection.students;
    return selectedSection.students.filter(
      (s) =>
        s.rollNumber.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q)
    );
  }, [selectedSection, searchQuery, rosterFilter]);

  const coPoOwnerIds = useMemo(() => {
    if (!data) return new Set<string>();
    return new Set(
      data.courses.map((c) => c.coPoAssignedToId).filter((id): id is string => Boolean(id))
    );
  }, [data]);

  const handleDownloadSampleCsv = () => {
    const csv = 'rollNo,name,email\n22CSE099,Rohan Sharma,rohan.sharma@lpu.in\n22CSE100,Ananya Gupta,ananya.gupta@lpu.in\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample-students.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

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
                placeholder="Search faculty or enrolled students..."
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
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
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
            Loading live allotments, faculty workload, and student rosters...
          </div>
        )}

        {!loading && data && (
          <>
            {/* 1. Faculty Workload Overview */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 tabular-nums">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#F15A24]" />
                    Faculty Workload Overview ({filteredFaculty.length}
                    {searchQuery.trim() ? ` of ${data.faculty.length}` : ''})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Live section allotments and enrolled student counts across the CSE department pool
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {filteredFaculty.map((fac) => {
                  const isActiveSecOwner = selectedSection?.facultyId === fac.id;
                  const isCoPoOwner = coPoOwnerIds.has(fac.id);
                  const isHighlighted = isActiveSecOwner || isCoPoOwner;
                  return (
                    <div
                      key={fac.id}
                      className={`p-3.5 rounded-xl border space-y-2 transition-colors ${
                        isHighlighted
                          ? 'bg-orange-50/50 border-[#F15A24]/40'
                          : 'bg-slate-50 border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#F15A24]/15 text-[#EA580C] text-xs font-extrabold flex items-center justify-center shrink-0">
                          {getInitials(fac.fullName)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{fac.fullName}</p>
                          <p className="text-[11px] text-slate-500 truncate">{fac.email}</p>
                        </div>
                      </div>
                      {(isActiveSecOwner || isCoPoOwner) && (
                        <div className="flex flex-wrap gap-1">
                          {isActiveSecOwner && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F15A24] text-white text-[10px] font-bold">
                              Active Sec
                            </span>
                          )}
                          {isCoPoOwner && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              CO-PO Owner
                            </span>
                          )}
                        </div>
                      )}
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/60">
                        <span className="font-semibold text-slate-700">
                          {fac.assignedSectionsCount} {fac.assignedSectionsCount === 1 ? 'Sec' : 'Secs'}
                        </span>
                        <span className="font-bold text-[#F15A24]">
                          {fac.totalStudentsCount} Students
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 2. Create New Section Form */}
            <section>
              {/* Create New Section */}
              <form
                onSubmit={handleCreateSection}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#F15A24]" />
                    Create New Section
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Creates a new section in Prisma, allots it to the selected faculty, and adds it to the Section Manager.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Course</label>
                    <select
                      value={newCourseId}
                      onChange={(e) => setNewCourseId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                    >
                      {data.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Section Name
                    </label>
                    <input
                      type="text"
                      value={newSectionName}
                      onChange={(e) => setNewSectionName(e.target.value)}
                      placeholder="e.g. Sec C"
                      required
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Academic Term
                    </label>
                    <input
                      type="text"
                      value={newAcademicTerm}
                      onChange={(e) => setNewAcademicTerm(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Allot Faculty
                    </label>
                    <select
                      value={newFacultyId}
                      onChange={(e) => setNewFacultyId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                    >
                      {data.faculty.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-200/80 text-xs text-slate-700">
                  <span className="font-bold text-[#EA580C]">Preview:</span> Will create{' '}
                  <strong>
                    {data.courses.find((c) => c.id === newCourseId)?.code ?? 'Course'} •{' '}
                    {newSectionName.trim() || 'Section'}
                  </strong>{' '}
                  ({newAcademicTerm.trim() || 'Term'}) allotted to{' '}
                  <strong>
                    {data.faculty.find((f) => f.id === newFacultyId)?.fullName ?? 'Selected Faculty'}
                  </strong>
                  .
                </div>

                <button
                  type="submit"
                  disabled={creatingSection}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F15A24] text-white text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {creatingSection ? 'Creating...' : 'Create Section'}
                </button>
              </form>
            </section>

            {/* 3. Section & Student Enrollment Manager */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5 tabular-nums">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Section &amp; Student Enrollment Manager
                  </h2>
                  <p className="text-xs text-slate-500">
                    Switch sections, reassign faculty, add students manually, or bulk upload CSV/XLSX rosters
                  </p>
                </div>

                {/* Section Switcher */}
                <div className="flex flex-wrap items-center gap-2">
                  {data.sections.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        setSelectedSectionId(sec.id);
                        setUploadResult(null);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        selectedSection?.id === sec.id
                          ? 'bg-[#F15A24] text-white border-[#F15A24]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {sec.courseCode} • {sec.name} ({sec.studentCount})
                    </button>
                  ))}
                </div>
              </div>

              {selectedSection && (
                <div className="space-y-6">
                  {/* Reassign Faculty */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {selectedSection.courseCode} • {selectedSection.name} ({selectedSection.academicTerm})
                      </p>
                      <p className="text-xs text-slate-500">
                        Current Faculty: <span className="font-semibold text-slate-800">{selectedSection.facultyName}</span> • Transfers section ownership &amp; marks/CO tracking immediately.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={reassignFacultyId}
                        onChange={(e) => setReassignFacultyId(e.target.value)}
                        className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                      >
                        {data.faculty.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.fullName}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={savingReassign}
                        onClick={handleReassignFaculty}
                        className="px-3.5 py-1.5 rounded-lg bg-[#F15A24] text-white text-xs font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
                      >
                        {savingReassign ? 'Updating...' : 'Reassign Faculty'}
                      </button>
                    </div>
                  </div>

                  {/* Single Student + Bulk CSV/XLSX Upload */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Add Single Student */}
                    <form
                      onSubmit={handleAddSingleStudent}
                      className="p-4 rounded-xl border border-slate-200 space-y-3"
                    >
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <UserPlus className="w-4 h-4 text-[#F15A24]" />
                          Add Single Student
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Enrolls one student by unique Roll Number into {selectedSection.courseCode} • {selectedSection.name}.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={singleRollNo}
                          onChange={(e) => setSingleRollNo(e.target.value)}
                          placeholder="Roll No (e.g. 22CSE011)"
                          required
                          className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                        />
                        <input
                          type="text"
                          value={singleName}
                          onChange={(e) => setSingleName(e.target.value)}
                          placeholder="Full Name"
                          required
                          className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                        />
                        <input
                          type="email"
                          value={singleEmail}
                          onChange={(e) => setSingleEmail(e.target.value)}
                          placeholder="Email (optional)"
                          className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={addingStudent}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        {addingStudent ? 'Adding...' : 'Enroll Student'}
                      </button>
                    </form>

                    {/* Bulk CSV/XLSX Upload */}
                    <div className="p-4 rounded-xl border border-slate-200 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-[#F15A24]" />
                          Bulk Upload Students (.csv / .xlsx)
                        </h3>
                        <button
                          type="button"
                          onClick={handleDownloadSampleCsv}
                          className="text-[11px] font-bold text-[#F15A24] hover:underline cursor-pointer"
                        >
                          Download Sample CSV
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadFileName || 'Choose CSV / XLSX File'}</span>
                          <input
                            type="file"
                            accept=".csv,.xlsx,.xls"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>
                        {parsedRows.length > 0 && (
                          <button
                            type="button"
                            disabled={uploadingBulk}
                            onClick={handleBulkUpload}
                            className="px-3.5 py-2 rounded-lg bg-[#F15A24] text-white text-xs font-bold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
                          >
                            {uploadingBulk
                              ? 'Uploading...'
                              : `Upload ${parsedRows.length} Rows`}
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Expected columns: <code>rollNo</code>, <code>name</code>, optional <code>email</code>.
                        {uploadFileName && parsedRows.length > 0 && (
                          <span className="ml-1 font-semibold text-slate-700">
                            Ready: {uploadFileName} ({parsedRows.length} rows)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Upload / Add Result Banner */}
                  {uploadResult && (
                    <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-200 text-xs text-slate-800 flex flex-wrap items-center gap-4">
                      <span>
                        <strong>Added:</strong> {uploadResult.addedCount}
                      </span>
                      <span>
                        <strong>Duplicates Skipped:</strong>{' '}
                        {uploadResult.duplicateRollNos.length > 0
                          ? uploadResult.duplicateRollNos.join(', ')
                          : '0'}
                      </span>
                      <span>
                        <strong>Invalid Rows:</strong>{' '}
                        {uploadResult.invalidRows.length > 0
                          ? uploadResult.invalidRows.join(', ')
                          : '0'}
                      </span>
                    </div>
                  )}

                  {/* Enrolled Students Table */}
                  <div className="space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">Enrolled Student Roster</h3>
                        <span className="px-2 py-0.5 rounded-full bg-orange-50 text-[#F15A24] border border-orange-200 text-xs font-bold">
                          {filteredStudents.length} / {selectedSection.studentCount}
                        </span>
                      </div>
                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={rosterFilter}
                          onChange={(e) => setRosterFilter(e.target.value)}
                          placeholder="Filter roster by roll or name..."
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                        />
                      </div>
                    </div>

                    <div className="overflow-x-auto max-h-[420px] overflow-y-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 z-10">
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          <th className="py-2.5 px-4">#</th>
                          <th className="py-2.5 px-4">Roll Number</th>
                          <th className="py-2.5 px-4">Student Name</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredStudents.map((stu, idx) => (
                          <tr key={stu.id} className="hover:bg-orange-50/40 transition-colors">
                            <td className="py-2.5 px-4 text-xs text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-4 font-bold text-slate-900">{stu.rollNumber}</td>
                            <td className="py-2.5 px-4 text-slate-700 font-medium">{stu.fullName}</td>
                            <td className="py-2.5 px-4">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Enrolled
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setStudentToRemove(stu)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                        {filteredStudents.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-6 px-4 text-center text-xs text-slate-500">
                              No enrolled students match your filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Remove Student Confirmation Modal */}
      {studentToRemove && selectedSection && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Remove Student from Section</h3>
              <button
                type="button"
                onClick={() => setStudentToRemove(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Are you sure you want to unenroll{' '}
              <strong className="text-slate-900">{studentToRemove.fullName}</strong> (
              <span className="font-mono font-bold">{studentToRemove.rollNumber}</span>) from{' '}
              <strong>
                {selectedSection.courseCode} • {selectedSection.name}
              </strong>
              ?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStudentToRemove(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={removingStudent}
                onClick={handleConfirmRemoveStudent}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {removingStudent ? 'Removing...' : 'Confirm Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
