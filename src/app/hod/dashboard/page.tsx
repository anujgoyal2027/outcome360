'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Download,
  FileText,
  LogOut,
  Search,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  AlertTriangle,
  ArrowRight,
  Eye,
  Layers,
  X,
} from 'lucide-react';
import { Outcome360Logo } from '@/components/Outcome360Logo';

interface HodDashboardData {
  hodProfile: {
    id: string;
    fullName: string;
    email: string;
    department: string;
    role: string;
  };
  kpis: {
    totalCourses: number;
    totalSections: number;
    totalFacultyCount: number;
    allottedFacultyCount: number;
    deptAvgCoOutOf3: number;
    pendingApprovalsCount: number;
    activeCqiCount: number;
  };
  facultyWorkload: Array<{
    facultyId: string;
    fullName: string;
    sectionCount: number;
    studentCount: number;
  }>;
  poHealth: Array<{
    poCode: string;
    attainmentPct: number;
    attainmentOutOf3: number;
  }>;
  sectionRows: Array<{
    id: string;
    courseId: string;
    courseCode: string;
    courseTitle: string;
    sectionName: string;
    academicTerm: string;
    facultyId: string;
    facultyName: string;
    enrolledCount: number;
    coPoOwnerName: string;
    coPoApprovalStatus: string;
    sectionApprovalStatus: string;
    classAverage: number;
    overallCoScore: number;
  }>;
  pendingApprovals: Array<{
    id: string;
    type: string;
    title: string;
    owner: string;
    status: string;
  }>;
  activeCqiDirectives: Array<{
    id: string;
    title: string;
    targetCo: string;
    status: string;
    dueDate: string;
    baselineScore: number | null;
    courseCode: string;
    sectionName: string;
    facultyName: string;
  }>;
  studentAttainments: Array<{
    studentId: string;
    rollNumber: string;
    fullName: string;
    sectionId: string;
    courseCode: string;
    courseTitle: string;
    sectionName: string;
    marksCount: number;
    totalAssessments: number;
    coAttainmentPct: number;
    poAttainmentPct: number;
    coBreakdown: Array<{ code: string; pct: number }>;
    poBreakdown: Array<{ poCode: string; pct: number }>;
  }>;
}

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

function getInitials(name: string): string {
  const parts = name
    .replace(/^(Dr\.|Prof\.)\s+/i, '')
    .trim()
    .split(/\s+/);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getNbaLevel(pct: number): { label: string; style: string } {
  if (pct <= 0) return { label: 'Unassessed', style: 'bg-slate-100 text-slate-500 border-slate-200' };
  if (pct >= 75) return { label: 'Level 3', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (pct >= 60) return { label: 'Level 2', style: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { label: 'Level 1', style: 'bg-rose-50 text-rose-700 border-rose-200' };
}

export default function HodDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<HodDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [showAllPending, setShowAllPending] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [studentSectionFilter, setStudentSectionFilter] = useState<string>('ALL');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<
    HodDashboardData['studentAttainments'][number] | null
  >(null);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const res = await fetch('/api/hod/dashboard', { cache: 'no-store' });
        if (!res.ok) throw new Error('Failed to fetch HOD dashboard');
        const json: HodDashboardData = await res.json();
        if (active) setData(json);
      } catch (err) {
        console.error(err);
        if (active) setError('Unable to load HOD Governance Cockpit.');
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

  const handleExportNbaXlsx = () => {
    if (!data) return;
    try {
      const wb = XLSX.utils.book_new();
      const exportedAt = new Date().toLocaleString();

      const kpiRows = [
        ['Outcome360 — OBE & Accreditation Report | LPU School of Computer Science & Engineering'],
        [`Generated: ${exportedAt}`, `HOD: ${data.hodProfile.fullName}`],
        [],
        ['Metric', 'Value'],
        ['Department', data.hodProfile.department],
        ['Head of Department', data.hodProfile.fullName],
        ['Total Courses', data.kpis.totalCourses],
        ['Total Sections', data.kpis.totalSections],
        ['Allotted Faculty', `${data.kpis.allottedFacultyCount} / ${data.kpis.totalFacultyCount}`],
        ['Dept Avg CO Score (out of 3.0)', data.kpis.deptAvgCoOutOf3],
        ['Pending Approvals', data.kpis.pendingApprovalsCount],
        ['Active CQI Directives', data.kpis.activeCqiCount],
      ];
      const kpiSheet = XLSX.utils.aoa_to_sheet(kpiRows);
      kpiSheet['!cols'] = [{ wch: 36 }, { wch: 42 }];
      XLSX.utils.book_append_sheet(wb, kpiSheet, 'Department KPIs');

      const poSheet = XLSX.utils.json_to_sheet(
        data.poHealth.map((po) => ({
          PO: po.poCode,
          Label: PO_LABELS[po.poCode] ?? po.poCode,
          Attainment_Pct: po.attainmentPct,
          Score_Out_Of_3: po.attainmentOutOf3,
          Status: po.attainmentPct >= 60 ? 'Met' : 'Below Target',
        }))
      );
      poSheet['!cols'] = [{ wch: 8 }, { wch: 28 }, { wch: 15 }, { wch: 15 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, poSheet, 'PO1-PO12 Health');

      const secSheet = XLSX.utils.json_to_sheet(
        data.sectionRows.map((s) => ({
          Course: s.courseCode,
          Title: s.courseTitle,
          Section: s.sectionName,
          Term: s.academicTerm,
          Faculty: s.facultyName,
          Enrolled: s.enrolledCount,
          CO_PO_Status: s.coPoApprovalStatus,
          Section_Status: s.sectionApprovalStatus,
          Class_Avg_Pct: s.classAverage,
          Overall_CO_Pct: s.overallCoScore,
        }))
      );
      secSheet['!cols'] = [
        { wch: 10 }, { wch: 28 }, { wch: 10 }, { wch: 14 }, { wch: 22 },
        { wch: 10 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 14 },
      ];
      XLSX.utils.book_append_sheet(wb, secSheet, 'Section Governance');

      const cqiSheet = XLSX.utils.json_to_sheet(
        data.activeCqiDirectives.map((d) => ({
          Course: d.courseCode,
          Section: d.sectionName,
          Target_CO: d.targetCo,
          Title: d.title,
          Faculty: d.facultyName,
          Baseline_Pct: d.baselineScore ?? 'N/A',
          Status: d.status,
          Due_Date: d.dueDate,
        }))
      );
      cqiSheet['!cols'] = [
        { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 34 },
        { wch: 22 }, { wch: 12 }, { wch: 14 }, { wch: 12 },
      ];
      XLSX.utils.book_append_sheet(wb, cqiSheet, 'Active CQI');

      XLSX.writeFile(wb, 'Outcome360_NBA_Report.xlsx');
      setExportStatus('Exported Outcome360_NBA_Report.xlsx');
      setTimeout(() => setExportStatus(null), 3000);
    } catch (err) {
      console.error(err);
      setExportStatus('Failed to export NBA report.');
    }
  };

  const handleExportOutcome360Pdf = () => {
    if (!data) return;
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const exportedAt = new Date().toLocaleString();

      // Branded Header Banner
      doc.setFillColor(241, 90, 36);
      doc.rect(14, 14, 182, 26, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('OUTCOME360 • OBE & NBA ACCREDITATION REPORT', 18, 22);
      doc.setFontSize(13);
      doc.text(`Lovely Professional University | ${data.hodProfile.department}`, 18, 29);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text(`HOD: ${data.hodProfile.fullName}  |  Term: 2026-27 Odd  |  Exported: ${exportedAt}`, 18, 36);

      // Department KPI Summary
      let y = 48;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Department KPI Summary', 14, y);
      y += 6;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `Courses & Sections: ${data.kpis.totalCourses} Courses, ${data.kpis.totalSections} Sections   |   Allotted Faculty: ${data.kpis.allottedFacultyCount} / ${data.kpis.totalFacultyCount}`,
        14,
        y
      );
      y += 5;
      doc.text(
        `Dept Avg CO Score: ${data.kpis.deptAvgCoOutOf3.toFixed(2)} / 3.0   |   Pending Approvals: ${data.kpis.pendingApprovalsCount}   |   Active CQI: ${data.kpis.activeCqiCount}`,
        14,
        y
      );

      // PO1-PO12 Attainment Bars
      y += 10;
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('PO1–PO12 Attainment (%) vs 60% Target', 14, y);
      y += 6;
      doc.setFontSize(8);
      for (const po of data.poHealth) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(`${po.poCode} (${PO_LABELS[po.poCode] ?? po.poCode})`, 14, y);
        doc.setFillColor(226, 232, 240);
        doc.rect(82, y - 3, 80, 3.5, 'F');
        if (po.attainmentPct >= 60) {
          doc.setFillColor(16, 185, 129);
        } else {
          doc.setFillColor(241, 90, 36);
        }
        doc.rect(82, y - 3, Math.min(80, (po.attainmentPct / 100) * 80), 3.5, 'F');
        doc.setFont('helvetica', 'normal');
        doc.text(`${po.attainmentPct}% (${po.attainmentOutOf3.toFixed(2)}/3)`, 166, y);
        y += 5.5;
      }

      // Section Governance Table
      y += 5;
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('Section Governance & Performance', 14, y);
      y += 6;
      doc.setFontSize(8);
      for (const s of data.sectionRows) {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        doc.setFont('helvetica', 'bold');
        doc.text(`${s.courseCode} • ${s.sectionName}`, 14, y);
        doc.setFont('helvetica', 'normal');
        doc.text(
          `${s.facultyName} | Enrolled: ${s.enrolledCount} | Status: ${s.sectionApprovalStatus} | Avg: ${s.classAverage}% | CO: ${s.overallCoScore}%`,
          50,
          y
        );
        y += 5.5;
      }

      // Active CQI Directives
      y += 5;
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Active CQI Directives', 14, y);
      y += 6;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      if (data.activeCqiDirectives.length === 0) {
        doc.text('No active CQI directives.', 14, y);
      } else {
        for (const d of data.activeCqiDirectives) {
          if (y > 275) {
            doc.addPage();
            y = 20;
          }
          doc.text(
            `${d.courseCode} • ${d.sectionName} (${d.targetCo}) — ${d.title} [${d.status}, Due ${d.dueDate}]`,
            14,
            y
          );
          y += 5;
        }
      }

      doc.save('Outcome360_NBA_Report.pdf');
      setExportStatus('Downloaded Outcome360_NBA_Report.pdf');
      setTimeout(() => setExportStatus(null), 3000);
    } catch (err) {
      console.error(err);
      setExportStatus('Failed to generate Outcome360 PDF.');
    }
  };

  const filteredSections = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.sectionRows;
    return data.sectionRows.filter(
      (row) =>
        row.courseCode.toLowerCase().includes(q) ||
        row.courseTitle.toLowerCase().includes(q) ||
        row.sectionName.toLowerCase().includes(q) ||
        row.facultyName.toLowerCase().includes(q) ||
        row.coPoOwnerName.toLowerCase().includes(q)
    );
  }, [data, searchQuery]);

  const filteredWorkload = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.facultyWorkload;
    return data.facultyWorkload.filter((w) => w.fullName.toLowerCase().includes(q));
  }, [data, searchQuery]);

  const filteredCqiDirectives = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.activeCqiDirectives;
    return data.activeCqiDirectives.filter(
      (dir) =>
        dir.title.toLowerCase().includes(q) ||
        dir.courseCode.toLowerCase().includes(q) ||
        dir.sectionName.toLowerCase().includes(q) ||
        dir.facultyName.toLowerCase().includes(q) ||
        dir.targetCo.toLowerCase().includes(q)
    );
  }, [data, searchQuery]);

  const filteredStudents = useMemo(() => {
    if (!data?.studentAttainments) return [];
    const q = (studentSearch.trim() || searchQuery.trim()).toLowerCase();
    return data.studentAttainments.filter((s) => {
      const matchesSection =
        studentSectionFilter === 'ALL' || s.sectionId === studentSectionFilter;
      const matchesQuery =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.rollNumber.toLowerCase().includes(q) ||
        s.courseCode.toLowerCase().includes(q) ||
        s.sectionName.toLowerCase().includes(q);
      return matchesSection && matchesQuery;
    });
  }, [data, studentSectionFilter, studentSearch, searchQuery]);

  const scrollToAndHighlight = (sectionId: string, itemId?: string) => {
    setNotificationsOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (itemId) {
      setHighlightedId(itemId);
      setTimeout(() => {
        setHighlightedId((prev) => (prev === itemId ? null : prev));
      }, 2500);
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'APPROVED' || status === 'COMPLETED') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (status === 'SUBMITTED' || status === 'IN_PROGRESS') {
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const totalNotifications =
    (data?.kpis.pendingApprovalsCount ?? 0) + (data?.kpis.activeCqiCount ?? 0);

  return (
    <div className="min-h-screen bg-[#FAF5F2] text-slate-900 font-sans">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: LPU Emblem + Outcome360 + School */}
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

          {/* Center: Working Search Input */}
          <div className="flex-1 max-w-md hidden sm:block">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sections, courses, or faculty..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
              />
            </div>
          </div>

          {/* Right: Role Badge + Notification + Profile */}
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
                {totalNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F15A24] text-white text-[10px] font-bold flex items-center justify-center">
                    {totalNotifications}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-40 max-h-96 overflow-y-auto">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Governance Notifications ({totalNotifications})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {totalNotifications === 0 ? (
                    <p className="px-4 py-4 text-xs text-slate-500 text-center">
                      No pending approvals or active CQI directives.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {data?.pendingApprovals.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setShowAllPending(true);
                            scrollToAndHighlight('pending-approvals-section', item.id);
                          }}
                          className="w-full text-left px-4 py-2.5 hover:bg-orange-50/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase text-[#F15A24]">
                              {item.type}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500">
                              {item.status}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-0.5">{item.title}</p>
                          <p className="text-[11px] text-slate-500">Owner: {item.owner}</p>
                        </button>
                      ))}

                      {data?.activeCqiDirectives.map((dir) => (
                        <button
                          key={dir.id}
                          type="button"
                          onClick={() => scrollToAndHighlight('active-cqi-section', dir.id)}
                          className="w-full text-left px-4 py-2.5 hover:bg-amber-50/60 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase text-amber-700">
                              CQI • {dir.courseCode} {dir.sectionName} ({dir.targetCo})
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500">
                              {dir.status}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-0.5">{dir.title}</p>
                          <p className="text-[11px] text-slate-500">Faculty: {dir.facultyName}</p>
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
                    <p className="text-xs font-bold text-slate-900">
                      {data?.hodProfile.fullName ?? 'Dr. Rajesh Sharma'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {data?.hodProfile.email ?? 'hod.cse@lpu.in'}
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

        {/* Sub-Navigation Bar */}
        <div className="border-t border-slate-100/80 bg-white/60 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5">
            <nav
              aria-label="HOD Navigation"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-[#f4f1ea] border border-slate-200/80 overflow-x-auto max-w-full"
            >
              <Link
                href="/hod/dashboard"
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F15A24]" />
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
                className="inline-flex items-center px-4 py-1.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-white/60 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
              >
                Approvals &amp; CQI
              </Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Hero Banner Card */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EA580C] via-[#F15A24] to-[#FB923C] text-white p-6 sm:p-8 shadow-md">
          {/* Subtle layered radial/glass accents */}
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-24 left-1/3 w-80 h-80 rounded-full bg-amber-300/15 blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-bold tracking-wider uppercase border border-white/20">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  HOD GOVERNANCE COCKPIT
                </span>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-950/20 backdrop-blur-xs text-xs font-semibold text-orange-50 border border-white/15">
                  Academic Term 2026-27 Odd • NBA Target &ge; 60%
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {data?.hodProfile.fullName ?? 'Dr. Rajesh Sharma'}
              </h1>
              <p className="text-sm text-orange-50 max-w-2xl">
                {data?.hodProfile.department ?? 'Computer Science & Engineering'} — Live OBE Attainment,
                Faculty Section Allotments, CO-PO Matrix Approvals &amp; CQI Oversight.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/hod/allotments"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#EA580C] text-xs sm:text-sm font-bold shadow-sm hover:bg-orange-50 transition-all whitespace-nowrap"
              >
                Course &amp; Student Allotment
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/hod/cqi-approvals"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 backdrop-blur-xs text-white border border-white/30 text-xs sm:text-sm font-bold hover:bg-white/25 transition-all whitespace-nowrap"
              >
                Approvals &amp; CQI
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                disabled={!data}
                onClick={handleExportNbaXlsx}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900/80 text-white border border-white/20 text-xs sm:text-sm font-bold hover:bg-slate-900 disabled:opacity-50 transition-all cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Export NBA (.xlsx)
              </button>
              <button
                type="button"
                disabled={!data}
                onClick={handleExportOutcome360Pdf}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 backdrop-blur-xs text-white border border-white/30 text-xs sm:text-sm font-bold hover:bg-white/25 disabled:opacity-50 transition-all cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                Export Outcome360 PDF
              </button>
            </div>
          </div>
        </section>

        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            Loading live department governance metrics...
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-4 text-sm font-medium">
            {error}
          </div>
        )}

        {exportStatus && (
          <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 shadow-lg text-sm font-semibold">
            {exportStatus}
          </div>
        )}

        {!loading && data && (
          <>
            {/* 4 KPI Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
              <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-[#F15A24] p-5 shadow-xs hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Courses &amp; Sections
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-orange-50 text-[#F15A24] flex items-center justify-center">
                    <BookOpen className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.kpis.totalCourses} Courses • {data.kpis.totalSections} Secs
                </p>
                <p className="mt-1 text-xs text-slate-500">Active 2026-27 Odd Term</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 p-5 shadow-xs hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Allotted Faculty
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.kpis.allottedFacultyCount} <span className="text-base font-semibold text-slate-400">/ {data.kpis.totalFacultyCount}</span>
                </p>
                <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{
                      width: `${
                        data.kpis.totalFacultyCount > 0
                          ? Math.min(100, (data.kpis.allottedFacultyCount / data.kpis.totalFacultyCount) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">Department Faculty Pool</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-500 p-5 shadow-xs hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Dept Avg CO Score
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.kpis.deptAvgCoOutOf3.toFixed(2)} <span className="text-base font-semibold text-slate-400">/ 3.0</span>
                </p>
                <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${Math.min(100, (data.kpis.deptAvgCoOutOf3 / 3) * 100)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">NBA Tier-I Target: 1.80+</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-slate-700 p-5 shadow-xs hover:shadow-sm transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Pending &amp; CQI
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                    <ClipboardCheck className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold text-slate-900">
                  {data.kpis.pendingApprovalsCount} Approvals • {data.kpis.activeCqiCount} CQI
                </p>
                <p className="mt-1 text-xs text-slate-500">Requires HOD Governance</p>
              </div>
            </section>

            {/* OBE Governance & Readiness Strip */}
            <section className="bg-white rounded-2xl border border-slate-200 px-5 py-4 shadow-sm space-y-3 tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-[#F15A24]" />
                  <span>OBE Governance &amp; Readiness:</span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-slate-600">
                  <span>
                    Published CO–PO Masters:{' '}
                    <strong className="text-emerald-700">
                      {new Set(data.sectionRows.filter((s) => s.coPoApprovalStatus === 'APPROVED').map((s) => s.courseId)).size}
                      /{data.kpis.totalCourses}
                    </strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    Assessed Sections:{' '}
                    <strong className="text-slate-900">
                      {data.sectionRows.filter((s) => s.classAverage > 0 || s.overallCoScore > 0).length}
                    </strong>{' '}
                    • Unassessed:{' '}
                    <strong className="text-amber-700">
                      {data.sectionRows.filter((s) => s.classAverage === 0 && s.overallCoScore === 0).length}
                    </strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    Open CQI Directives:{' '}
                    <strong className="text-[#F15A24]">{data.kpis.activeCqiCount}</strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-3 flex-1 max-w-md">
                  <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                    Assessment Readiness
                  </span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#F15A24] to-emerald-500 rounded-full transition-all"
                      style={{
                        width: `${
                          data.sectionRows.length > 0
                            ? Math.round(
                                (data.sectionRows.filter((s) => s.classAverage > 0 || s.overallCoScore > 0).length /
                                  data.sectionRows.length) *
                                  100
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-[#F15A24]">
                  <button
                    type="button"
                    onClick={() => scrollToAndHighlight('po-health-section')}
                    className="hover:underline cursor-pointer"
                  >
                    PO1–PO12 Attainment ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToAndHighlight('section-governance-table')}
                    className="hover:underline cursor-pointer"
                  >
                    Section Governance ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToAndHighlight('active-cqi-section')}
                    className="hover:underline cursor-pointer"
                  >
                    Active CQI Directives ↓
                  </button>
                </div>
              </div>
            </section>

            {/* PO1-PO12 Health Overview + Faculty Workload */}
            <section id="po-health-section" className="grid grid-cols-1 lg:grid-cols-3 gap-6 scroll-mt-24 tabular-nums">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Target className="w-4 h-4 text-[#F15A24]" />
                      PO1–PO12 Attainment Health
                    </h2>
                    <p className="text-xs text-slate-500">
                      Weighted from CoPoMapping correlations &amp; live section CO attainment
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {data.poHealth.map((po) => {
                    const isMet = po.attainmentPct >= 60;
                    const level = getNbaLevel(po.attainmentPct);
                    return (
                      <div
                        key={po.poCode}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-orange-200 transition-colors space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold text-slate-900">{po.poCode}</span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${level.style}`}>
                            {level.label}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-slate-600 truncate" title={PO_LABELS[po.poCode] ?? po.poCode}>
                          {PO_LABELS[po.poCode] ?? po.poCode}
                        </p>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isMet ? 'bg-emerald-500' : 'bg-[#F15A24]'}`}
                            style={{ width: `${Math.min(100, po.attainmentPct)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-semibold">
                          <span className="text-slate-600">{po.attainmentPct}%</span>
                          <span className="text-[#F15A24] font-bold">
                            {po.attainmentOutOf3.toFixed(2)}/3
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#F15A24]" />
                    Faculty Section Workload
                  </h2>
                  <div className="space-y-3">
                    {filteredWorkload.map((w) => (
                      <div
                        key={w.facultyId}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-orange-200 transition-colors space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-[#F15A24]/15 text-[#EA580C] text-xs font-extrabold flex items-center justify-center shrink-0">
                              {getInitials(w.fullName)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800 truncate">{w.fullName}</p>
                              <p className="text-xs text-slate-500">{w.studentCount} Enrolled Students</p>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-orange-50 text-[#F15A24] border border-orange-200 shrink-0">
                            {w.sectionCount} {w.sectionCount === 1 ? 'Sec' : 'Secs'}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#F15A24] rounded-full"
                            style={{ width: `${Math.min(100, (w.sectionCount / Math.max(1, data.kpis.totalSections)) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                    {filteredWorkload.length === 0 && (
                      <p className="text-xs text-slate-500">No matching faculty workload found.</p>
                    )}
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Active Allotted: <strong className="text-slate-800">{data.kpis.allottedFacultyCount}</strong></span>
                  <span>Available Pool: <strong className="text-slate-800">{Math.max(0, data.kpis.totalFacultyCount - data.kpis.allottedFacultyCount)}</strong></span>
                </div>
              </div>
            </section>

            {/* Section-wise Governance & Performance Table */}
            <section id="section-governance-table" className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden tabular-nums scroll-mt-24">
              <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Section-wise Governance &amp; Performance
                  </h2>
                  <p className="text-xs text-slate-500">
                    Live section allotments, CO-PO ownership, approval status, and attainment
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  Showing {filteredSections.length} of {data.sectionRows.length} sections
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Course &amp; Section</th>
                      <th className="py-3 px-4">Term</th>
                      <th className="py-3 px-4">Allotted Faculty</th>
                      <th className="py-3 px-4">Enrolled</th>
                      <th className="py-3 px-4">CO-PO Matrix</th>
                      <th className="py-3 px-4">Section Status</th>
                      <th className="py-3 px-4">Class Avg</th>
                      <th className="py-3 px-4">CO Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredSections.map((row) => (
                      <tr key={row.id} className="hover:bg-orange-50/40 transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-900">
                            {row.courseCode} • {row.sectionName}
                          </p>
                          <p className="text-xs text-slate-500">{row.courseTitle}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">{row.academicTerm}</td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center justify-center shrink-0">
                              {getInitials(row.facultyName)}
                            </span>
                            <span className="font-medium text-slate-800">{row.facultyName}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-medium">{row.enrolledCount}</td>
                        <td className="py-3.5 px-4">
                          <p className="text-xs font-medium text-slate-700">{row.coPoOwnerName}</p>
                          <span
                            className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(
                              row.coPoApprovalStatus
                            )}`}
                          >
                            {row.coPoApprovalStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge(
                              row.sectionApprovalStatus
                            )}`}
                          >
                            {row.sectionApprovalStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-slate-800">{row.classAverage}%</span>
                          <div className="mt-1 w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-slate-600 rounded-full"
                              style={{ width: `${Math.min(100, row.classAverage)}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-[#F15A24]">{row.overallCoScore}%</span>
                          <div className="mt-1 w-16 h-1.5 bg-orange-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#F15A24] rounded-full"
                              style={{ width: `${Math.min(100, row.overallCoScore)}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredSections.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-8 px-4 text-center text-xs text-slate-500">
                          No sections or faculty match &ldquo;{searchQuery}&rdquo;.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Pending Approvals & Active CQI Directives Snapshot */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div
                id="pending-approvals-section"
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 scroll-mt-24"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#F15A24]" />
                    Pending Approvals Snapshot ({data.pendingApprovals.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllPending((prev) => !prev);
                      scrollToAndHighlight('pending-approvals-section');
                    }}
                    className="text-xs font-bold text-[#F15A24] hover:underline cursor-pointer"
                  >
                    {showAllPending ? 'Show Less' : 'Review All'}
                  </button>
                </div>
                <div className="space-y-2.5">
                  {(showAllPending ? data.pendingApprovals : data.pendingApprovals.slice(0, 3)).map((item) => (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl bg-slate-50 border flex items-center justify-between gap-3 transition-all ${
                        highlightedId === item.id
                          ? 'border-[#F15A24] ring-2 ring-[#F15A24]/30'
                          : 'border-slate-200/80'
                      }`}
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {item.type}
                        </span>
                        <p className="text-sm font-bold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500">Owner: {item.owner}</p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 ${statusBadge(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                    </div>
                  ))}
                  {data.pendingApprovals.length === 0 && (
                    <p className="text-xs text-slate-500">All approvals are up to date.</p>
                  )}
                </div>
              </div>

              <div
                id="active-cqi-section"
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 scroll-mt-24"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    Active CQI Directives Snapshot ({filteredCqiDirectives.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => scrollToAndHighlight('active-cqi-section')}
                    className="text-xs font-bold text-[#F15A24] hover:underline cursor-pointer"
                  >
                    Manage CQI
                  </button>
                </div>
                <div className="space-y-2.5">
                  {filteredCqiDirectives.map((dir) => (
                    <div
                      key={dir.id}
                      className={`p-3.5 rounded-xl bg-slate-50 border space-y-1.5 transition-all ${
                        highlightedId === dir.id
                          ? 'border-amber-500 ring-2 ring-amber-400/40'
                          : 'border-slate-200/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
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
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Faculty: {dir.facultyName}</span>
                        <span>
                          Baseline: {dir.baselineScore !== null ? `${dir.baselineScore}%` : 'N/A'} • Due {dir.dueDate}
                        </span>
                      </div>
                    </div>
                  ))}
                  {filteredCqiDirectives.length === 0 && (
                    <p className="text-xs text-slate-500">
                      {searchQuery.trim()
                        ? `No active CQI directives match "${searchQuery}".`
                        : 'No active CQI directives.'}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Student CO & PO Attainment Section (Read-Only Compliance Analytics) */}
            <section
              id="student-attainment-section"
              className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden scroll-mt-24"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#F15A24]" />
                    Student CO &amp; PO Attainment ({filteredStudents.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Individual student CO and PO attainment percentages computed live from assessment marks and CO–PO articulation mappings.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Filter by roll no or name..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 focus:border-[#F15A24]"
                    />
                  </div>
                  <select
                    value={studentSectionFilter}
                    onChange={(e) => setStudentSectionFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30"
                  >
                    <option value="ALL">All Courses &amp; Sections</option>
                    {data.sectionRows.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.courseCode} • {sec.sectionName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Roll No.</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Course &amp; Section</th>
                      <th className="px-4 py-3 text-right">Assessments</th>
                      <th className="px-4 py-3">CO Attainment</th>
                      <th className="px-4 py-3">PO Attainment</th>
                      <th className="px-5 py-3 text-right">Breakdown</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-8 text-center text-xs text-slate-500">
                          No students match the selected course/section or search filter.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((stu) => {
                        const isPending = stu.marksCount === 0;
                        const coColor =
                          isPending
                            ? 'bg-slate-300'
                            : stu.coAttainmentPct >= 60
                            ? 'bg-emerald-500'
                            : 'bg-amber-500';
                        const poColor =
                          isPending
                            ? 'bg-slate-300'
                            : stu.poAttainmentPct >= 60
                            ? 'bg-emerald-500'
                            : 'bg-amber-500';
                        return (
                          <tr
                            key={`${stu.sectionId}-${stu.studentId}`}
                            className="transition-colors hover:bg-slate-50/80"
                          >
                            <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                              {stu.rollNumber}
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-slate-900">
                              {stu.fullName}
                            </td>
                            <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                              <span className="font-semibold text-slate-800">{stu.courseCode}</span> •{' '}
                              {stu.sectionName}
                            </td>
                            <td className="px-4 py-3.5 text-right text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                              {stu.marksCount} / {stu.totalAssessments}
                            </td>
                            <td className="px-4 py-3.5 min-w-[140px]">
                              {isPending ? (
                                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                                  0% (Pending)
                                </span>
                              ) : (
                                <div>
                                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 tabular-nums mb-1">
                                    <span>{stu.coAttainmentPct}%</span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${coColor}`}
                                      style={{ width: `${Math.min(100, Math.max(0, stu.coAttainmentPct))}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3.5 min-w-[140px]">
                              {isPending ? (
                                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500 tabular-nums">
                                  0% (Pending)
                                </span>
                              ) : (
                                <div>
                                  <div className="flex items-center justify-between text-xs font-bold text-slate-800 tabular-nums mb-1">
                                    <span>{stu.poAttainmentPct}%</span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${poColor}`}
                                      style={{ width: `${Math.min(100, Math.max(0, stu.poAttainmentPct))}%` }}
                                    />
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedStudent(stu)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-500" />
                                Inspect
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
          </>
        )}
      </main>

      {/* Read-Only Student CO & PO Breakdown Modal */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 sm:p-6"
          onClick={() => setSelectedStudent(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F15A24]">
                  Student Attainment Breakdown • {selectedStudent.courseCode} ({selectedStudent.sectionName})
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  {selectedStudent.fullName}{' '}
                  <span className="text-sm font-mono font-semibold text-slate-500">
                    ({selectedStudent.rollNumber})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Overall CO Attainment
                  </p>
                  <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                    {selectedStudent.coAttainmentPct}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Overall PO Attainment
                  </p>
                  <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                    {selectedStudent.poAttainmentPct}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Assessments Graded
                  </p>
                  <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                    {selectedStudent.marksCount} / {selectedStudent.totalAssessments}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Course Outcome (CO) Attainment
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {selectedStudent.coBreakdown.map((co) => (
                    <div
                      key={co.code}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-center"
                    >
                      <p className="text-xs font-bold text-[#F15A24]">{co.code}</p>
                      <p className="mt-1 text-base font-extrabold text-slate-900 tabular-nums">
                        {co.pct}%
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Mapped Program Outcome (PO) Attainment
                </h4>
                {selectedStudent.poBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-500 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    No mapped PO attainment recorded yet (marks pending or no CO–PO mappings).
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {selectedStudent.poBreakdown.map((po) => (
                      <div
                        key={po.poCode}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">{po.poCode}</span>
                          <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                            {po.pct}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-slate-500 truncate">
                          {PO_LABELS[po.poCode] ?? po.poCode}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-slate-200 bg-slate-50/80 px-6 py-3.5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 cursor-pointer"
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
