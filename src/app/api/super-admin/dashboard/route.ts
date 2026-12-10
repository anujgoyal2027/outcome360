import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { computeFacultyDashboardMetrics } from '@/lib/faculty-dashboard';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [users, courses, sections, cqiDirectives] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          department: true,
        },
        orderBy: { fullName: 'asc' },
      }),
      prisma.course.findMany({
        select: {
          id: true,
          code: true,
          title: true,
          department: true,
          targetThreshold: true,
          sections: {
            select: { id: true },
          },
        },
        orderBy: { code: 'asc' },
      }),
      prisma.section.findMany({
        include: {
          course: {
            select: {
              code: true,
              title: true,
              department: true,
            },
          },
          faculty: {
            select: {
              fullName: true,
            },
          },
          students: {
            select: { id: true },
          },
          assessments: {
            include: {
              courseOutcome: { select: { code: true } },
              marks: {
                select: {
                  studentId: true,
                  assessmentId: true,
                  marksObtained: true,
                },
              },
            },
          },
          cqiDirectives: {
            select: { id: true, status: true, targetCo: true, title: true, dueDate: true },
          },
        },
      }),
      prisma.cqiDirective.findMany({
        select: {
          id: true,
          status: true,
        },
      }),
    ]);

    let institutionalSetting: { activeAcademicTerm: string; attainmentThreshold: number } | null = null;
    try {
      if ((prisma as unknown as { institutionalSetting?: typeof prisma.institutionalSetting }).institutionalSetting) {
        institutionalSetting = await prisma.institutionalSetting.findFirst({
          select: { activeAcademicTerm: true, attainmentThreshold: true },
        });
      }
    } catch {
      institutionalSetting = null;
    }

    let deptRecords: Array<{ name: string; code: string }> = [];
    try {
      const deptModel = (prisma as unknown as { department?: typeof prisma.department }).department;
      if (deptModel) {
        deptRecords = await deptModel.findMany({
          select: { name: true, code: true },
          orderBy: { name: 'asc' },
        });
      }
    } catch {
      deptRecords = [];
    }

    const facultyUsers = users.filter((u) => u.role === 'FACULTY');
    const hodUsers = users.filter((u) => u.role === 'HOD');

    type DeptAccumulator = {
      department: string;
      hodName: string | null;
      facultyList: Array<{ id: string; fullName: string }>;
      coursesSummary: Array<{ code: string; title: string; sectionCount: number }>;
      sectionCount: number;
      studentCount: number;
      coScores: number[];
      pendingCqiCount: number;
      approvedCqiCount: number;
    };

    const deptMap = new Map<string, DeptAccumulator>();
    const codeToName = new Map<string, string>();
    const nameLowerToName = new Map<string, string>();

    const ensureDept = (deptNameOrCode: string, explicitCode?: string): DeptAccumulator => {
      const trimmed = deptNameOrCode.trim() || 'Unassigned';
      const lower = trimmed.toLowerCase();
      const canonicalKey =
        nameLowerToName.get(lower) ?? codeToName.get(lower) ?? trimmed;

      let entry = deptMap.get(canonicalKey);
      if (!entry) {
        entry = {
          department: canonicalKey,
          hodName: null,
          facultyList: [],
          coursesSummary: [],
          sectionCount: 0,
          studentCount: 0,
          coScores: [],
          pendingCqiCount: 0,
          approvedCqiCount: 0,
        };
        deptMap.set(canonicalKey, entry);
        nameLowerToName.set(canonicalKey.toLowerCase(), canonicalKey);
        if (explicitCode) {
          codeToName.set(explicitCode.toLowerCase(), canonicalKey);
        }
      } else if (explicitCode) {
        codeToName.set(explicitCode.toLowerCase(), canonicalKey);
      }
      return entry;
    };

    for (const d of deptRecords) {
      ensureDept(d.name, d.code);
    }

    for (const u of hodUsers) {
      const entry = ensureDept(u.department);
      if (!entry.hodName) {
        entry.hodName = u.fullName;
      }
    }

    for (const u of facultyUsers) {
      const entry = ensureDept(u.department);
      entry.facultyList.push({ id: u.id, fullName: u.fullName });
    }

    for (const c of courses) {
      const entry = ensureDept(c.department);
      entry.coursesSummary.push({
        code: c.code,
        title: c.title,
        sectionCount: c.sections.length,
      });
    }

    const allActiveCoScores: number[] = [];
    const termCounts = new Map<string, number>();
    const activeSectionsList: Array<{
      id: string;
      courseCode: string;
      courseTitle: string;
      sectionName: string;
      department: string;
      facultyName: string;
      enrolledCount: number;
      overallCoScore: number;
    }> = [];
    const pendingCqiList: Array<{
      id: string;
      department: string;
      courseCode: string;
      sectionName: string;
      facultyName: string;
      targetCo: string;
      title: string;
      status: string;
      dueDate: string;
    }> = [];

    for (const sec of sections) {
      if (sec.academicTerm?.trim()) {
        const term = sec.academicTerm.trim();
        termCounts.set(term, (termCounts.get(term) ?? 0) + 1);
      }

      const deptEntry = ensureDept(sec.course.department);
      deptEntry.sectionCount += 1;
      deptEntry.studentCount += sec.students.length;

      for (const cqi of sec.cqiDirectives) {
        if (cqi.status === 'PENDING') {
          deptEntry.pendingCqiCount += 1;
          pendingCqiList.push({
            id: cqi.id,
            department: sec.course.department,
            courseCode: sec.course.code,
            sectionName: sec.name,
            facultyName: sec.faculty.fullName,
            targetCo: cqi.targetCo,
            title: cqi.title,
            status: cqi.status,
            dueDate: cqi.dueDate,
          });
        } else if (cqi.status === 'COMPLETED') {
          deptEntry.approvedCqiCount += 1;
        }
      }

      const studentIds = sec.students.map((s) => s.id);
      const assessments = sec.assessments.map((a) => ({
        id: a.id,
        maxMarks: a.maxMarks,
        weightage: a.weightage,
        courseOutcomeCode: a.courseOutcome.code,
      }));
      const marks = sec.assessments.flatMap((a) => a.marks);
      const metrics = computeFacultyDashboardMetrics(studentIds, assessments, marks);

      activeSectionsList.push({
        id: sec.id,
        courseCode: sec.course.code,
        courseTitle: sec.course.title,
        sectionName: sec.name,
        department: sec.course.department,
        facultyName: sec.faculty.fullName,
        enrolledCount: sec.students.length,
        overallCoScore: Math.round(metrics.overallCoScore * 10) / 10,
      });

      if (metrics.overallCoScore > 0) {
        deptEntry.coScores.push(metrics.overallCoScore);
        allActiveCoScores.push(metrics.overallCoScore);
      }
    }

    const overallCoAttainmentPct =
      allActiveCoScores.length > 0
        ? Math.round(
            (allActiveCoScores.reduce((sum, score) => sum + score, 0) / allActiveCoScores.length) *
              10
          ) / 10
        : 0;

    const departments = Array.from(deptMap.values())
      .map((d) => ({
        department: d.department,
        hodName: d.hodName,
        facultyCount: d.facultyList.length,
        facultyList: d.facultyList,
        courseCount: d.coursesSummary.length,
        coursesSummary: d.coursesSummary,
        sectionCount: d.sectionCount,
        studentCount: d.studentCount,
        avgCoAttainmentPct:
          d.coScores.length > 0
            ? Math.round(
                (d.coScores.reduce((sum, s) => sum + s, 0) / d.coScores.length) * 10
              ) / 10
            : 0,
        pendingCqiCount: d.pendingCqiCount,
        approvedCqiCount: d.approvedCqiCount,
      }))
      .sort((a, b) => a.department.localeCompare(b.department));

    const pendingCqiCount = cqiDirectives.filter((c) => c.status === 'PENDING').length;
    const approvedCqiCount = cqiDirectives.filter((c) => c.status === 'COMPLETED').length;
    const inProgressCqiCount = cqiDirectives.filter((c) => c.status === 'IN_PROGRESS').length;

    const departmentsWithHodCount = departments.filter((d) => d.hodName !== null).length;
    const departmentsWithoutHodCount = departments.length - departmentsWithHodCount;

    const obeTargetThreshold =
      institutionalSetting?.attainmentThreshold ??
      (courses.length > 0
        ? Math.round(
            (courses.reduce((sum, c) => sum + (c.targetThreshold || 60), 0) / courses.length) *
              10
          ) / 10
        : 60);

    let activeAcademicTerm = institutionalSetting?.activeAcademicTerm ?? '2026-27 Odd';
    if (!institutionalSetting?.activeAcademicTerm) {
      let maxTermCount = 0;
      for (const [term, count] of termCounts.entries()) {
        if (count > maxTermCount) {
          maxTermCount = count;
          activeAcademicTerm = term;
        }
      }
    }

    const staffDirectory = users
      .filter((u) => u.role === 'HOD' || u.role === 'FACULTY')
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        department: u.department,
      }));

    return NextResponse.json({
      kpis: {
        departmentsCount: departments.length,
        facultyAndHodCount: facultyUsers.length + hodUsers.length,
        facultyCount: facultyUsers.length,
        hodCount: hodUsers.length,
        activeSectionsCount: sections.length,
        overallCoAttainmentPct,
        pendingCqiCount,
      },
      governance: {
        totalCqiCount: cqiDirectives.length,
        approvedCqiCount,
        pendingCqiCount,
        inProgressCqiCount,
        departmentsWithHodCount,
        departmentsWithoutHodCount,
        obeTargetThreshold,
        activeAcademicTerm,
      },
      departments,
      staffDirectory,
      activeSectionsList,
      pendingCqiList,
    });
  } catch (error) {
    console.error('Error loading Super Admin dashboard:', error);
    return NextResponse.json(
      { error: 'Failed to load Super Admin dashboard data' },
      { status: 500 }
    );
  }
}
