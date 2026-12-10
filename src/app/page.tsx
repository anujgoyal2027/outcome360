'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Outcome360Logo } from '@/components/Outcome360Logo';
import {
  ShieldCheck,
  BookOpen,
  PieChart,
  BarChart4,
  FileText,
  ArrowRight,
  Lock,
  FileCheck2,
  Database,
  GraduationCap,
  Activity,
} from 'lucide-react';

const ROLES = [
  {
    role: 'HOD',
    title: 'Head of Department (HOD)',
    name: 'Department Governance',
    email: 'Department Oversight & Approvals',
    target: '/hod/dashboard',
    badgeStyle: 'bg-slate-100 text-slate-800 border-slate-200',
    desc: 'Department Course & Section Allotment, Batch Enrollment, CO-PO Matrix Approval & Read-Only Audit.',
  },
  {
    role: 'FACULTY',
    title: 'Course Faculty',
    name: 'Course & Marks Execution',
    email: 'Assessments & Attainment',
    target: '/faculty/dashboard',
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    desc: 'Allotted Section CO Tracking, CA-1/2/3, MTE, ETE Blueprints & Student Marks Entry.',
  },
];

const MODULES = [
  {
    id: 'm1',
    code: 'Module 1',
    title: 'Curriculum & Course Master Dossiers',
    href: '/courses',
    icon: BookOpen,
    desc: 'L-T-P contact hours, stored explicit credits, CO1–CO5 generator, and section allotment.',
    badge: 'Approved Workflow',
  },
  {
    id: 'm2',
    code: 'Module 2',
    title: 'CO–PO & CO–PSO Articulation Matrix',
    href: '/co-po-mapping',
    icon: PieChart,
    desc: 'Click-to-cycle correlation matrix (1–3), Bloom auto-fill, and SAR Criterion 3.1 rollup.',
    badge: 'SAR Criterion 3.1',
  },
  {
    id: 'm3',
    code: 'Module 3',
    title: 'LPU Exam Blueprints & Marks Ledger',
    href: '/assessments',
    icon: FileCheck2,
    desc: 'CA-1, CA-2, CA-3, MTE & ETE question mapping, CSV import/export, and 60% target tracking.',
    badge: 'LPU Exam Structure',
  },
  {
    id: 'm4',
    code: 'Module 4',
    title: 'Student Marks & Live CO Engine',
    href: '/student-marks',
    icon: BarChart4,
    desc: 'Question-wise marks entry with instant AttainmentRun CO1–CO5 recalculation.',
    badge: 'SAR Criterion 3.2',
  },
];

export default function LandingPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (res.ok) setIsAuthenticated(true);
      })
      .catch(() => {});
  }, []);
  const [launchingRole, setLaunchingRole] = useState<string | null>(null);

  const handleQuickLaunch = (roleObj: (typeof ROLES)[number]) => {
    setLaunchingRole(roleObj.role);
    window.location.href = `/login?role=${roleObj.role.toLowerCase()}`;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col font-sans">
      {/* 1. Clean White / Frosted Top Navbar */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Outcome360Logo size={38} className="shadow-xs" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-black tracking-tight text-slate-900">
                  Outcome<span className="text-[#EA580C]">360</span>
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                  LPU Edition
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-500 hidden sm:block">
                Lovely Professional University • School of Computer Science &amp; Engineering
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/courses"
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-xl transition"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#EA580C]" />
              <span>Courses</span>
            </Link>
            <Link
              href="/reports"
              className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-xl transition"
            >
              <FileText className="w-3.5 h-3.5 text-[#EA580C]" />
              <span>SAR Reports</span>
            </Link>
            <Link
              href={isAuthenticated ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-[#EA580C] rounded-xl transition shadow-xs"
            >
              {isAuthenticated ? <ArrowRight className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{isAuthenticated ? 'Go to Dashboard' : 'Sign In'}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Light Architectural Hero Section */}
      <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-orange-50/80 via-white to-slate-50 border-b border-slate-200 py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 border border-orange-200/80 text-xs font-bold text-orange-700 shadow-2xs">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Outcome-Based Education &amp; NBA Tier-I Platform</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-[1.12]">
                Precision <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#EA580C] to-amber-600">NBA Accreditation Engine</span> for Modern Universities
              </h1>
              <p className="text-sm sm:text-base text-slate-600 font-medium leading-relaxed max-w-2xl">
                End-to-end CO–PO articulation, LPU exam blueprints (CA-1, CA-2, CA-3, MTE, ETE), live student marks attainment, and SHA-256 locked SAR Criterion 3 governance.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={isAuthenticated ? '/dashboard' : '/login'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-[#EA580C] rounded-xl transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  <span>{isAuthenticated ? 'Open Workspace' : 'Get Started'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/courses"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl transition-all duration-200 shadow-2xs"
                >
                  <BookOpen className="w-4 h-4 text-[#EA580C]" />
                  <span>Explore Courses</span>
                </Link>
              </div>
            </div>

            {/* Right: Live Attainment Preview Card */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-200/50 p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center">
                      <BarChart4 className="w-4 h-4 text-[#EA580C]" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-slate-900">CO–PO Attainment Snapshot</div>
                      <div className="text-[11px] font-medium text-slate-500">NBA Tier-I • SAR Criterion 3</div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black">
                    <ShieldCheck className="w-3 h-3" />
                    SHA-256 Sealed
                  </span>
                </div>

                <div className="space-y-3">
                  {[
                    { label: 'CO1 • Knowledge & Fundamentals', pct: 84, color: 'bg-emerald-500' },
                    { label: 'CO2 • Problem Analysis & Design', pct: 78, color: 'bg-[#EA580C]' },
                    { label: 'CO3 • Modern Tool & Testing', pct: 72, color: 'bg-blue-600' },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700">{item.label}</span>
                        <span className="font-black text-slate-900">{item.pct}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 text-center">
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Direct</div>
                    <div className="text-sm font-black text-slate-900 mt-0.5">80%</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50">
                    <div className="text-[10px] font-bold text-slate-500 uppercase">Indirect</div>
                    <div className="text-sm font-black text-slate-900 mt-0.5">20%</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-orange-50/80 border border-orange-100">
                    <div className="text-[10px] font-bold text-orange-700 uppercase">PO Index</div>
                    <div className="text-sm font-black text-[#EA580C] mt-0.5">2.7 / 3.0</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Clean White KPI Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white/90 backdrop-blur-xs rounded-2xl border border-slate-200/90 hover:border-orange-200 p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                SAR Criterion 3
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
                120 <span className="text-sm font-bold text-orange-600">Marks</span>
              </div>
              <div className="text-xs font-medium text-slate-500 mt-1">Automated PO1–PO12 rollup</div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                LPU Exam Model
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
                5 <span className="text-sm font-bold text-emerald-600">Components</span>
              </div>
              <div className="text-xs font-medium text-slate-500 mt-1">CA-1, CA-2, CA-3, MTE, ETE</div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Attainment Lock
              </div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
                SHA-256
              </div>
              <div className="text-xs font-medium text-slate-500 mt-1">Tamper-evident HOD seal</div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                CO Benchmark
              </div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1.5">
                60% <span className="text-sm font-bold text-slate-500">Target</span>
              </div>
              <div className="text-xs font-medium text-slate-500 mt-1">Live Direct + Indirect</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2.5. 3-Step Accreditation Workflow */}
      <section className="py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-6 border-b border-slate-800">
            <div>
              <span className="text-[11px] font-black uppercase tracking-widest text-[#EA580C]">
                End-to-End OBE Pipeline
              </span>
              <h2 className="text-lg sm:text-xl font-black mt-0.5">
                From Syllabus Mapping to NBA SAR Criterion 3 in 3 Steps
              </h2>
            </div>
            <Link
              href={isAuthenticated ? '/dashboard' : '/login'}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-400 hover:text-orange-300 transition"
            >
              <span>Start Workflow</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
            {[
              {
                step: '01',
                title: 'Map COs to POs & PSOs',
                desc: 'Define CO1–CO5 outcomes, set 1–3 correlation levels, and validate Bloom’s Taxonomy articulation.',
              },
              {
                step: '02',
                title: 'Enter Marks & OMR Scores',
                desc: 'Record CA-1, CA-2, CA-3, MTE & ETE marks question-by-question with automatic 60% target tracking.',
              },
              {
                step: '03',
                title: 'Seal & Export SAR Dossier',
                desc: 'HOD locks attainment with a SHA-256 audit seal and exports NBA-ready Criterion 3 reports.',
              },
            ].map((item) => (
              <div key={item.step} className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-5 space-y-2">
                <span className="inline-block text-xs font-black text-[#EA580C] bg-orange-500/10 border border-orange-500/20 px-2.5 py-0.5 rounded-lg">
                  STEP {item.step}
                </span>
                <h3 className="text-sm font-black text-white">{item.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. 1-Click Role Cockpit Launcher (Exact 3-Role LPU Hierarchy) */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              1-Click Role Cockpit Launcher
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
              Sign in instantly as HOD or Course Faculty to inspect live Prisma-backed workflows.
            </p>
          </div>
          <Link
            href="/login"
            className="text-xs font-bold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1"
          >
            <span>Standard Login</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ROLES.map((r) => (
            <div
              key={r.role}
              className="bg-white rounded-2xl border border-slate-200 hover:border-orange-300 p-6 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${r.badgeStyle}`}
                  >
                    {r.title}
                  </span>
                </div>
                <div>
                  <div className="text-base font-black text-slate-900">{r.name}</div>
                  <div className="text-xs font-mono text-slate-500">{r.email}</div>
                </div>
                <p className="text-xs text-slate-600 font-medium leading-relaxed">{r.desc}</p>
              </div>

              <button
                type="button"
                onClick={() => handleQuickLaunch(r)}
                disabled={launchingRole !== null}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-orange-600 text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>
                  {launchingRole === r.role ? 'Launching...' : 'Launch Cockpit'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Academic Governance Modules & NBA Criterion 3 Highlight */}
      <section className="py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full space-y-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900">
            Academic Governance Modules
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Direct Prisma-backed modules powering NBA SAR Criterion 3 compliance.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.id}
                href={mod.href}
                className="bg-white rounded-2xl border border-slate-200 hover:border-orange-300 p-5 shadow-xs transition flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="p-2 rounded-xl bg-slate-100 text-slate-900 group-hover:bg-orange-50 group-hover:text-orange-600 transition">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {mod.badge}
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 group-hover:text-orange-600 transition">
                    {mod.title}
                  </h3>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed">{mod.desc}</p>
                </div>
                <div className="text-xs font-bold text-slate-900 group-hover:text-orange-600 inline-flex items-center gap-1">
                  <span>Open Module</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Sleek Dark Charcoal NBA Criterion 3 Highlight */}
        <div className="bg-slate-900 text-white border-2 border-orange-500 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-md">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500 text-white text-[11px] font-black uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Directly Automated</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white">
              C3: Course Outcomes &amp; POs (120 Marks)
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 font-medium leading-relaxed">
              Outcome360 dynamically computes and synthesizes Criterion 3 (120 marks) with institutional evidence, CO–PO articulation rollups, and SHA-256 locked SAR exports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/co-po-mapping"
              className="px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold transition"
            >
              View CO–PO Matrix
            </Link>
            <Link
              href="/hod/dashboard"
              className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition inline-flex items-center gap-1.5"
            >
              <span>HOD SAR Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Dark Charcoal Footer */}
      <footer className="mt-auto bg-slate-950 text-slate-300 border-t border-slate-800 py-8 px-4 sm:px-6 lg:px-8 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-[#EA580C] text-white flex items-center justify-center font-black text-sm">
              O
            </span>
            <span className="font-bold text-white">
              Outcome<span className="text-[#EA580C]">360</span>
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-400">LPU SCSE NBA Accreditation Platform</span>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/api/health"
              className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span>System Health</span>
            </Link>
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Database className="w-3.5 h-3.5" />
              <span>Prisma + Next.js</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
