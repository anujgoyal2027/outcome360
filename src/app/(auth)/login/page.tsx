'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { 
  User, 
  Eye, 
  EyeOff, 
  ChevronDown, 
  CheckCircle2, 
  ShieldCheck, 
  AlertCircle, 
  HelpCircle,
  Phone,
  Mail,
  X,
  Award,
  BookOpen,
  Building2,
  Check,
  ArrowRight,
  Sparkles,
  FileText,
  Clock
} from 'lucide-react';
import { useRouter } from 'next/navigation';

const panelPresets = {
  'HOD Panel': { id: 'hod', pass: 'Hod@123', name: 'HOD Office (CSE Department)' },
  'Faculty Panel': { id: 'faculty', pass: 'Faculty@123', name: 'Course Faculty (CSE)' },
  'Admin Panel': { id: 'admin@outcome360.edu', pass: 'Admin@123', name: 'Super Admin' }
} as const;

const campusOptions = [
  'Main Campus (Phagwara)'
] as const;

type PanelType = keyof typeof panelPresets;
type CampusType = typeof campusOptions[number];

export default function LoginPage() {
  const [selectedCampus, setSelectedCampus] = useState<CampusType>('Main Campus (Phagwara)');
  const [selectedPanel, setSelectedPanel] = useState<PanelType>('HOD Panel');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);
  const router = useRouter();

  const handlePanelChange = (newPanel: PanelType) => {
    setSelectedPanel(newPanel);
    const preset = panelPresets[newPanel];
    if (preset) {
      setUserId(preset.id);
    }
    setPassword('');
    setShowPassword(false);
  };

  // Slide content for presentation side
  const slides = [
    {
      badge: 'Outcome360 OBE Platform • Washington Accord Tier-I',
      badgeIcon: ShieldCheck,
      badgeColor: 'text-[#38BDF8]',
      subtitle: 'Outcome-Based Education System',
      title: 'Outcome360',
      titleSub: 'University Management System (UMS)',
      description: 'Outcome360 powers automated Academic & Outcome-Based Education (OBE) Governance for Lovely Professional University. Real-time Course Outcome (CO) & Program Outcome (PO) attainment calculation, multi-section marks ledgers, and automated NBA SAR Criterion 3 compliance.',
      metrics: [
        { value: '8.23', label: 'Average Institutional CGPA', color: 'text-white' },
        { value: '100%', label: 'NBA Tier-I Compliance', color: 'text-[#38BDF8]' }
      ]
    },
    {
      badge: 'NBA SAR Criterion 3 & Continuous Analytics',
      badgeIcon: Award,
      badgeColor: 'text-[#FDBA74]',
      subtitle: 'Accreditation & Evaluation Engine',
      title: 'Outcome360 Core Engine',
      titleSub: 'Automated Attainment & Audit Matrices',
      description: 'Unified Outcome360 evaluation engine powering direct & indirect assessment metrics, multi-tiered course outcome matrices, student performance ledgers, and automated accreditation audit trails across all departments.',
      metrics: [
        { value: '140+', label: 'OBE Accredited Programs', color: 'text-white' },
        { value: '24/7', label: 'Cloud Examination Portal', color: 'text-[#38BDF8]' }
      ]
    },
    {
      badge: 'OBE & NBA Accreditation Management',
      badgeIcon: Sparkles,
      badgeColor: 'text-[#86EFAC]',
      subtitle: 'Faculty & Student Governance',
      title: 'Outcome360 Course Portfolios',
      titleSub: 'Digital Course Files & Ledgers',
      description: 'Zero-friction academic workflow from syllabus CO mapping, continuous internal evaluation (CIA) rubrics, end-term university examinations, to comprehensive NBA SAR Criterion 3 audit documentation.',
      metrics: [
        { value: 'CO–PO', label: 'Articulation Matrix', color: 'text-white' },
        { value: 'SAR C3', label: 'Attainment Governance', color: 'text-[#86EFAC]' }
      ]
    }
  ];

  // Auto-advance presentation slides every 6 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    if (!userId.trim()) {
      setErrorMessage('Please enter your University User ID.');
      setIsLoading(false);
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your Account Password.');
      setIsLoading(false);
      return;
    }

    try {
      const inputId = userId.trim().toLowerCase();
      const facultyAliases = ['faculty', 'anuj', 'anujgoyal226@gmail.com'];
      const hodAliases = ['hod', 'hod.cse@lpu.in'];
      const adminAliases = ['admin@outcome360.edu', 'admin'];

      const matchedPanel: PanelType | null =
        facultyAliases.includes(inputId) && password === panelPresets['Faculty Panel'].pass
          ? 'Faculty Panel'
          : hodAliases.includes(inputId) && password === panelPresets['HOD Panel'].pass
          ? 'HOD Panel'
          : adminAliases.includes(inputId) && password === panelPresets['Admin Panel'].pass
          ? 'Admin Panel'
          : null;

      if (!matchedPanel) {
        setErrorMessage('Invalid credentials. Please select a panel preset or verify your User ID and Password.');
        setIsLoading(false);
        return;
      }

      const matchedPreset = panelPresets[matchedPanel];
      const role =
        matchedPanel === 'Admin Panel' ? 'ADMIN' :
        matchedPanel === 'HOD Panel' ? 'HOD' :
        'FACULTY';

      const roleTarget =
        role === 'ADMIN' ? '/super-admin/dashboard' :
        role === 'HOD' ? '/hod/dashboard' :
        '/faculty/dashboard';

      if (typeof window !== 'undefined') {
        localStorage.setItem(
          'outcome360_user',
          JSON.stringify({
            id: matchedPreset.id,
            fullName: matchedPreset.name,
            role,
            campus: selectedCampus,
          })
        );
      }

      setSuccessMessage(`Welcome back, ${matchedPreset.name}! Redirecting to University Portal...`);

      setTimeout(() => {
        router.push(roleTarget);
      }, 400);
    } catch (err) {
      console.error(err);
      setErrorMessage('Unable to complete sign in. Please try again.');
      setIsLoading(false);
    }
  };

  const activeSlideData = slides[currentSlide];
  const BadgeIcon = activeSlideData.badgeIcon;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row font-sans selection:bg-[#FFE3D4] selection:text-[#F15A24] bg-[#FAF5F2]">
      
      {/* ============================================================ */}
      {/* 1. LEFT SIDE - DEEP CHARCOAL + LPU SAFFRON ORANGE            */}
      {/* ============================================================ */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-10 xl:p-14 text-white flex-col justify-between overflow-hidden select-none">
        
        {/* Subtle Background Radial Gradient & Architectural Mesh Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:32px_32px]"></div>
        
        {/* Ambient Glow Orbs */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#EA580C]/15 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-10 right-10 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none"></div>

        {/* Top Header: LPU Official Logo + Outcome360 Co-Branding + Carousel Dots */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/95 backdrop-blur-xs rounded-xl px-3.5 py-1.5 shadow-sm">
              <Image 
                src="/lpu-logo-trimmed.png" 
                alt="Lovely Professional University" 
                width={140} 
                height={46}
                className="h-8 xl:h-9 w-auto object-contain"
                priority
              />
            </div>
            <div className="flex items-center px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 backdrop-blur-xs">
              <span className="text-xs font-black tracking-wider text-[#FF7A29]">OUTCOME</span>
              <span className="text-xs font-black tracking-wider text-white">360</span>
            </div>
          </div>

          {/* Carousel Pagination Dots Matching Screenshot ums.lpu.in */}
          <div className="flex items-center gap-2">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentSlide(idx)}
                aria-label={`Go to sl
                  ide ${idx + 1}`}
                className={`transition-all duration-300 rounded-full cursor-pointer ${
                  currentSlide === idx 
                    ? 'w-3.5 h-3.5 bg-[#FF7A29] shadow-xs' 
                    : 'w-2.5 h-2.5 bg-[#FF7A29]/35 hover:bg-[#FF7A29]/70'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Center Presentation Slides (Dynamic Transition) */}
        <div className="relative z-10 max-w-lg my-auto py-10 space-y-6">
          
          <div key={currentSlide} className="space-y-6 animate-in fade-in duration-500">
            {/* Top Accreditation Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-bold text-white border border-white/15 backdrop-blur-xs">
              <BadgeIcon className={`w-3.5 h-3.5 ${activeSlideData.badgeColor}`} />
              <span>{activeSlideData.badge}</span>
            </div>

            {/* Slide Title */}
            <div className="space-y-1.5">
              <div className="text-xs uppercase tracking-widest font-black text-[#FF7A29]">
                {activeSlideData.subtitle}
              </div>
              <h1 className="text-3xl xl:text-4xl font-black tracking-tight leading-tight text-white">
                {activeSlideData.title}
                <span className="text-xl xl:text-2xl font-medium text-blue-200 block mt-1">
                  {activeSlideData.titleSub}
                </span>
              </h1>
            </div>

            {/* Description */}
            <p className="text-sm text-blue-100/90 leading-relaxed font-normal">
              {activeSlideData.description}
            </p>

            {/* Metric Tiles */}
            <div className="grid grid-cols-2 gap-4 pt-2">
              {activeSlideData.metrics.map((metric, mIdx) => (
                <div key={mIdx} className="p-4 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs shadow-xs hover:bg-white/15 transition">
                  <div className={`text-3xl font-black tracking-tight leading-none ${metric.color}`}>
                    {metric.value}
                  </div>
                  <div className="text-xs text-blue-200 mt-1.5 font-medium">
                    {metric.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Institutional Benchmark Badges */}
          <div className="pt-2 flex items-center gap-2 text-[11px] text-blue-200/80">
            <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 font-semibold">OBE &amp; NBA Accreditation Management</span>
            <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 font-semibold">CO–PO Mapping</span>
            <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 font-semibold">SAR Criterion 3</span>
          </div>

        </div>

        {/* Footer info */}
        <div className="relative z-10 text-[11px] text-blue-200/70 font-medium flex items-center justify-between border-t border-white/10 pt-4">
          <span>Lovely Professional University • Jalandhar - Delhi G.T. Road, Phagwara, Punjab</span>
          <button 
            type="button" 
            onClick={() => setShowSupportModal(true)}
            className="text-blue-200 hover:text-white underline cursor-pointer flex items-center gap-1"
          >
            <HelpCircle className="w-3 h-3" />
            <span>ICT Support</span>
          </button>
        </div>

      </div>

      {/* ============================================================ */}
      {/* 2. RIGHT SIDE - WARM PEACH CANVAS & EXACT UMS LOGIN FORM CARD */}
      {/* ============================================================ */}
      <div className="flex-1 bg-[#FAF5F2] flex flex-col justify-center items-center px-4 sm:px-8 py-10 min-h-screen">
        
        <div className="w-full max-w-[425px] space-y-5">
          
          {/* ======================================================== */}
          {/* TOP BRANDING: OFFICIAL LPU EMBLEM + UMS LOGO (SCREENSHOT) */}
          {/* ======================================================== */}
          <div className="flex items-center justify-between px-1">
            
            {/* LPU Official Circular Seal from User Logo */}
            <div className="flex items-center">
              <Image 
                src="/lpu-seal.png" 
                alt="Lovely Professional University Seal" 
                width={76} 
                height={76}
                className="w-16 h-16 sm:w-[72px] sm:h-[72px] object-contain drop-shadow-xs"
                priority
              />
            </div>

            {/* UMS Brandmark with Mortarboard Graduation Cap over Orange U */}
            <div className="flex items-center gap-3">
              <div className="flex items-center select-none">
                {/* Stylized U with graduation cap */}
                <div className="relative inline-flex items-center justify-center">
                  <div className="absolute -top-3.5 -left-1.5 z-10">
                    <svg className="w-6 h-6 text-[#262626] drop-shadow-2xs" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 3L1 9L12 15L21 10.09V17H23V9M5 13.18V17.18C5 19.39 8.13 21.2 12 21.2C15.87 21.2 19 19.39 19 17.18V13.18L12 17L5 13.18Z" />
                    </svg>
                  </div>
                  <span className="text-[36px] sm:text-[40px] font-black tracking-tight text-[#F15A24] leading-none pl-1">
                    U
                  </span>
                </div>
                <span className="text-[36px] sm:text-[40px] font-black tracking-tight text-slate-900 leading-none">
                  MS
                </span>
              </div>

              {/* Vertical Divider & Stacked Text */}
              <div className="border-l-2 border-slate-300 pl-3 flex flex-col justify-center select-none">
                <div className="flex items-center gap-1.5 leading-tight">
                  <span className="text-[12px] sm:text-[13px] font-black uppercase tracking-[0.12em] text-slate-800">
                    UMS
                  </span>
                  <span className="text-[10px] text-slate-400 font-bold">•</span>
                  <span className="text-[12px] sm:text-[13px] font-black tracking-[0.02em] text-[#F15A24]">
                    Outcome360
                  </span>
                </div>
                <span className="text-[9px] sm:text-[9.5px] font-semibold uppercase tracking-[0.16em] text-slate-500 leading-tight mt-0.5">
                  Outcome-Based Education
                </span>
              </div>
            </div>

          </div>

          {/* ======================================================== */}
          {/* FLOATING WHITE LOGIN CARD (100% Real, Clean & Authentic)   */}
          {/* ======================================================== */}
          <div className="bg-white rounded-[32px] p-7 sm:p-9 shadow-[0_20px_50px_rgba(35,56,118,0.06),0_1px_3px_rgba(0,0,0,0.03)] border border-slate-200/80 space-y-5">
            
            {/* Header: "Log in" + Exact UMS Campus Selector matching Official Portal */}
            <div className="flex items-center justify-between pb-1 gap-2">
              <div>
                <h2 className="text-[26px] font-bold text-slate-800 tracking-tight leading-none">
                  Log in
                </h2>
                <span className="text-[11px] font-medium text-slate-500 block mt-1">
                  UMS Authentication Gateway
                </span>
              </div>

              {/* Exact UMS Campus Selector from Official Portal */}
              <div className="relative">
                <select
                  value={selectedCampus}
                  onChange={(e) => setSelectedCampus(e.target.value as CampusType)}
                  className="appearance-none bg-[#EBF0F5] hover:bg-[#E2E8F0] text-slate-700 text-xs font-semibold py-2 pl-3.5 pr-8 rounded-2xl border-2 border-[#FCA5A5]/60 hover:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F15A24]/30 transition cursor-pointer shadow-xs"
                >
                  {campusOptions.map((campus) => (
                    <option key={campus} value={campus}>
                      {campus}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Outcome360 Quick Role Presets (HOD, Faculty, Admin, etc.) */}
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold uppercase tracking-wider text-slate-500">
                  Select Portal Role:
                </span>
                <span className="font-bold text-[#F15A24]">
                  {panelPresets[selectedPanel].name}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#f4f1ea]/90 rounded-full border border-slate-200/80 backdrop-blur-xs">
                {(Object.keys(panelPresets) as PanelType[]).map((panel) => {
                  const isSelected = selectedPanel === panel;
                  const shortLabel = panel === 'HOD Panel' ? 'HOD' : panel === 'Faculty Panel' ? 'Faculty' : 'Admin';
                  return (
                    <button
                      key={panel}
                      type="button"
                      onClick={() => handlePanelChange(panel)}
                      className={`py-1.5 text-[11px] rounded-full transition text-center cursor-pointer ${
                        isSelected
                          ? 'bg-white text-slate-900 font-semibold shadow-sm'
                          : 'text-slate-600 font-medium hover:text-slate-900 hover:bg-white/60'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error Notification */}
            {errorMessage && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700 font-medium animate-in fade-in">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Success Notification */}
            {successMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-800 font-bold animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Real Form Fields matching ums.lpu.in */}
            <form onSubmit={handleLogin} className="space-y-4">
              
              {/* Field 1: User ID */}
              <div>
                <div className="relative rounded-2xl bg-[#F4F5F7] border border-transparent focus-within:border-[#F15A24]/50 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F15A24]/10 transition">
                  <input
                    type="text"
                    required
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="User ID"
                    className="w-full py-3.5 pl-4 pr-11 bg-transparent text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                    <User className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Field 2: Password */}
              <div>
                <div className="relative rounded-2xl bg-[#F4F5F7] border border-transparent focus-within:border-[#F15A24]/50 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#F15A24]/10 transition">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full py-3.5 pl-4 pr-11 bg-transparent text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Quick Options: Remember Me & Trouble Logging In */}
              <div className="flex items-center justify-between text-xs text-slate-500 pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-700">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-[#F15A24] focus:ring-[#F15A24] cursor-pointer"
                  />
                  <span>Remember User ID</span>
                </label>

                <div className="flex items-center gap-3">
                  <a
                    href="/forgot-password"
                    className="hover:text-[#F15A24] transition font-bold text-slate-700"
                  >
                    Forgot Password?
                  </a>
                  <button
                    type="button"
                    onClick={() => setShowSupportModal(true)}
                    className="hover:text-[#F15A24] transition cursor-pointer flex items-center gap-1 font-medium"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Trouble logging in?</span>
                  </button>
                </div>
              </div>

              {/* Solid Vibrant Orange Login Button */}
              <div className="pt-1.5">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 px-4 rounded-xl shadow-[0_4px_14px_rgba(241,90,36,0.3)] hover:shadow-[0_8px_22px_rgba(241,90,36,0.4)] text-sm font-bold text-white bg-gradient-to-r from-[#F15A24] via-[#F26522] to-[#E5501B] hover:brightness-105 active:scale-[0.99] transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <span>Login</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

              {/* Session / System Status Footer inside Card */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>OBE Portal Online</span>
                </div>
                <span>Session: Spring 2026-27</span>
              </div>

            </form>

          </div>

          {/* Subtext Footer */}
          <div className="text-center text-[11px] text-slate-500 font-medium">
            Lovely Professional University Management System • <span className="font-bold text-[#F15A24]">Outcome360 OBE Platform</span>
          </div>

        </div>

      </div>

      {/* ============================================================ */}
      {/* 3. UNIVERSITY ICT SUPPORT MODAL (100% Real Institutional Help) */}
      {/* ============================================================ */}
      {showSupportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#F15A24]" />
                <h3 className="font-bold text-slate-800 text-base">UMS Help &amp; IT Support Desk</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="text-slate-400 hover:text-slate-600 rounded-lg p-1 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              If you have forgotten your password or are facing login issues, please contact your University Department Coordinator or the central ICT Division.
            </p>

            <div className="space-y-2.5 pt-1 text-xs">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-700">
                <Phone className="w-4 h-4 text-[#F15A24] shrink-0" />
                <div>
                  <div className="font-semibold text-slate-800">Helpline Numbers</div>
                  <div className="text-[11px] text-slate-500">01824-517000 / 01824-520000 (Ext. 201)</div>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-slate-700">
                <Mail className="w-4 h-4 text-[#F15A24] shrink-0" />
                <div>
                  <div className="font-semibold text-slate-800">Official Support Email</div>
                  <div className="text-[11px] text-slate-500">ums.support@lpu.co.in</div>
                </div>
              </div>

              {/* Institutional Role Quick-Reference */}
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/60 text-slate-700 space-y-1.5">
                <div className="font-semibold text-amber-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  <span>Institutional Access Reference</span>
                </div>
                <div className="text-[11px] text-slate-600 leading-relaxed">
                  Use your assigned institutional credentials:
                  <div className="grid grid-cols-2 gap-1 pt-1 font-mono text-[10px]">
                    <div>HOD: <span className="font-bold text-slate-800">hod</span></div>
                    <div>Faculty: <span className="font-bold text-slate-800">faculty</span></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition cursor-pointer"
              >
                Close Support Information
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
