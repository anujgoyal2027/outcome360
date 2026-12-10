import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { computeFacultyDashboardMetrics } from '@/lib/faculty-dashboard';

export const dynamic = 'force-dynamic';

const PO_CODES = [
  'PO1', 'PO2', 'PO3', 'PO4', 'PO5', 'PO6',
  'PO7', 'PO8', 'PO9', 'PO10', 'PO11', 'PO12',
];

export async function GET() {
  try {
    const [hodUser, facultyUsers, courses, sections] = await Promise.all([
      prisma.user.findFirst({
        where: { role: 'HOD' },
        select: { id: true, fullName: true, email: true, department: true, role: true },
      }),
      prisma.user.findMany({
        where: { role: 'FACULTY' },
        select: { id: true, fullName: true, email: true, department: true },
        orderBy: { fullName: 'asc' },
      }),
      prisma.course.findMany({
        include: {
          coPoAssignedTo: { select: { id: true, fullName: true } },
          outcomes: {
            include: {
              coPoMappings: true,
            },
          },
        },
        orderBy: { code: 'asc' },
      }),
      prisma.section.findMany({
        include: {
          course: {
            include: {
              coPoAssignedTo: { select: { id: true, fullName: true } },
              outcomes: {
                include: {
                  coPoMappings: true,
                },
              },
            },
          },
          faculty: { select: { id: true, fullName: true, email: true } },
          students: {
            select: { id: true, rollNumber: true, fullName: true },
            orderBy: { rollNumber: 'asc' },
          },
          assessments: {
            include: {
              courseOutcome: { select: { code: true } },
              marks: { select: { studentId: true, assessmentId: true, marksObtained: true } },
            },
          },
          cqiDirectives: true,
        },
        orderBy: [{ course: { code: 'asc' } }, { name: 'asc' }],
      }),
    ]);

    // Section-wise governance & performance rows
    const sectionRows = sections.map((sec) => {
      const studentIds = sec.students.map((s) => s.id);
      const assessments = sec.assessments.map((a) => ({
        id: a.id,
        maxMarks: a.maxMarks,
        weightage: a.weightage,
        courseOutcomeCode: a.courseOutcome.code,
      }));
      const marks = sec.assessments.flatMap((a) => a.marks);

      const metrics = computeFacultyDashboardMetrics(studentIds, assessments, marks);

      return {
        id: sec.id,
        courseId: sec.course.id,
        courseCode: sec.course.code,
        courseTitle: sec.course.title,
        sectionName: sec.name,
        academicTerm: sec.academicTerm,
        facultyId: sec.faculty.id,
        facultyName: sec.faculty.fullName,
        enrolledCount: metrics.enrolledCount,
        coPoOwnerName: sec.course.coPoAssignedTo?.fullName ?? 'Unassigned',
        coPoApprovalStatus: sec.course.coPoApprovalStatus,
        sectionApprovalStatus: sec.approvalStatus,
        classAverage: metrics.classAverage,
        overallCoScore: metrics.overallCoScore,
        coAttainment: metrics.coAttainment,
      };
    });

    // Faculty workload summary
    const workloadMap = new Map<string, { facultyId: string; fullName: string; sectionCount: number; studentCount: number }>();
    for (const fac of facultyUsers) {
      workloadMap.set(fac.id, {
        facultyId: fac.id,
        fullName: fac.fullName,
        sectionCount: 0,
        studentCount: 0,
      });
    }
    for (const row of sectionRows) {
      const entry = workloadMap.get(row.facultyId);
      if (entry) {
        entry.sectionCount += 1;
        entry.studentCount += row.enrolledCount;
      }
    }
    const facultyWorkload = Array.from(workloadMap.values()).filter((w) => w.sectionCount > 0);

    // Department average CO score (out of 3.0 scale: percentage / 100 * 3)
    const activeSections = sectionRows.filter((s) => s.overallCoScore > 0);
    const deptAvgCoPct =
      activeSections.length > 0
        ? activeSections.reduce((sum, s) => sum + s.overallCoScore, 0) / activeSections.length
        : 0;
    const deptAvgCoOutOf3 = Math.round(((deptAvgCoPct / 100) * 3) * 100) / 100;

    // PO1-PO12 attainment health summary from CoPoMapping correlations + CO attainment
    const poHealth = PO_CODES.map((poCode) => {
      let weightedSum = 0;
      let totalWeight = 0;

      for (const sec of sections) {
        const secRow = sectionRows.find((r) => r.id === sec.id);
        if (!secRow) continue;

        for (const outcome of sec.course.outcomes) {
          const mapping = outcome.coPoMappings.find((m) => m.poCode === poCode);
          if (!mapping || mapping.correlation <= 0) continue;

          const coMetric = secRow.coAttainment.find((c) => c.code === outcome.code);
          const coScore = coMetric ? coMetric.attainment : 0;
          if (coScore > 0) {
            weightedSum += coScore * mapping.correlation;
            totalWeight += mapping.correlation;
          }
        }
      }

      const attainmentPct = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : 0;
      return {
        poCode,
        attainmentPct,
        attainmentOutOf3: Math.round(((attainmentPct / 100) * 3) * 100) / 100,
      };
    });

    // Pending approvals (sections in DRAFT/SUBMITTED + courses with CO-PO SUBMITTED/PENDING)
    const pendingApprovals = [
      ...courses
        .filter((c) => c.coPoApprovalStatus !== 'APPROVED')
        .map((c) => ({
          id: `course-${c.id}`,
          type: 'CO-PO Matrix',
          title: `${c.code} • ${c.title}`,
          owner: c.coPoAssignedTo?.fullName ?? 'Unassigned',
          status: c.coPoApprovalStatus,
        })),
      ...sections
        .filter((s) => s.approvalStatus !== 'APPROVED')
        .map((s) => ({
          id: `section-${s.id}`,
          type: 'Section Allotment',
          title: `${s.course.code} • ${s.name}`,
          owner: s.faculty.fullName,
          status: s.approvalStatus,
        })),
    ];

    // Active CQI directives
    const activeCqiDirectives = sections.flatMap((sec) =>
      sec.cqiDirectives
        .filter((d) => d.status !== 'COMPLETED')
        .map((d) => ({
          id: d.id,
          title: d.title,
          targetCo: d.targetCo,
          status: d.status,
          dueDate: d.dueDate,
          baselineScore: d.baselineScore,
          courseCode: sec.course.code,
          sectionName: sec.name,
          facultyName: sec.faculty.fullName,
        }))
    );

    // Individual Student CO & PO Attainment rows
    const studentAttainments = sections.flatMap((sec) => {
      const assessmentById = new Map(
        sec.assessments.map((a) => [
          a.id,
          {
            id: a.id,
            maxMarks: a.maxMarks,
            coCode: a.courseOutcome.code,
          },
        ])
      );

      const marksByStudent = new Map<string, Array<{ assessmentId: string; marksObtained: number }>>();
      for (const a of sec.assessments) {
        for (const m of a.marks) {
          const list = marksByStudent.get(m.studentId) ?? [];
          list.push({ assessmentId: m.assessmentId, marksObtained: m.marksObtained });
          marksByStudent.set(m.studentId, list);
        }
      }

      const courseOutcomeCodes =
        sec.course.outcomes.length > 0
          ? sec.course.outcomes.map((o) => o.code)
          : ['CO1', 'CO2', 'CO3', 'CO4', 'CO5'];

      return sec.students.map((stu) => {
        const stuMarks = marksByStudent.get(stu.id) ?? [];

        // Per-CO percentages for this student
        const coPctMap = new Map<string, number[]>();
        for (const code of courseOutcomeCodes) {
          coPctMap.set(code, []);
        }

        for (const m of stuMarks) {
          const assess = assessmentById.get(m.assessmentId);
          if (!assess || assess.maxMarks <= 0) continue;
          const pct = (m.marksObtained / assess.maxMarks) * 100;
          const bucket = coPctMap.get(assess.coCode) ?? [];
          bucket.push(pct);
          coPctMap.set(assess.coCode, bucket);
        }

        const coBreakdown = courseOutcomeCodes.map((code) => {
          const vals = coPctMap.get(code) ?? [];
          const pct =
            vals.length > 0
              ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10
              : 0;
          return { code, pct };
        });

        const assessedCos = coBreakdown.filter((c) => {
          const vals = coPctMap.get(c.code) ?? [];
          return vals.length > 0;
        });

        const coAttainmentPct =
          assessedCos.length > 0
            ? Math.round(
                (assessedCos.reduce((s, c) => s + c.pct, 0) / assessedCos.length) * 10
              ) / 10
            : 0;

        // Per-PO percentages using CourseOutcome -> CoPoMapping correlations
        const coScoreLookup = new Map(coBreakdown.map((c) => [c.code, c.pct]));
        const poBreakdown = PO_CODES.map((poCode) => {
          let weightedSum = 0;
          let totalWeight = 0;

          for (const outcome of sec.course.outcomes) {
            const mapping = outcome.coPoMappings.find((m) => m.poCode === poCode);
            if (!mapping || mapping.correlation <= 0) continue;

            const hasStudentMarksForCo = (coPctMap.get(outcome.code) ?? []).length > 0;
            if (!hasStudentMarksForCo) continue;

            const coScore = coScoreLookup.get(outcome.code) ?? 0;
            weightedSum += coScore * mapping.correlation;
            totalWeight += mapping.correlation;
          }

          const pct =
            totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : 0;
          return { poCode, pct };
        }).filter((po) => po.pct > 0 || stuMarks.length === 0);

        const mappedPos = poBreakdown.filter((p) => p.pct > 0);
        const poAttainmentPct =
          mappedPos.length > 0
            ? Math.round(
                (mappedPos.reduce((s, p) => s + p.pct, 0) / mappedPos.length) * 10
              ) / 10
            : 0;

        return {
          studentId: stu.id,
          rollNumber: stu.rollNumber,
          fullName: stu.fullName,
          sectionId: sec.id,
          courseCode: sec.course.code,
          courseTitle: sec.course.title,
          sectionName: sec.name,
          marksCount: stuMarks.length,
          totalAssessments: sec.assessments.length,
          coAttainmentPct,
          poAttainmentPct,
          coBreakdown,
          poBreakdown: mappedPos,
        };
      });
    });

    return NextResponse.json({
      hodProfile: hodUser ?? {
        id: 'hod',
        fullName: 'Dr. Rajesh Sharma',
        email: 'hod.cse@lpu.in',
        department: 'Computer Science & Engineering',
        role: 'HOD',
      },
      kpis: {
        totalCourses: courses.length,
        totalSections: sections.length,
        totalFacultyCount: facultyUsers.length,
        allottedFacultyCount: facultyWorkload.length,
        deptAvgCoOutOf3,
        pendingApprovalsCount: pendingApprovals.length,
        activeCqiCount: activeCqiDirectives.length,
      },
      facultyWorkload,
      poHealth,
      sectionRows,
      pendingApprovals,
      activeCqiDirectives,
      studentAttainments,
    });
  } catch (error) {
    console.error('Error in GET /api/hod/dashboard:', error);
    return NextResponse.json(
      { error: 'Failed to load HOD dashboard data.' },
      { status: 500 }
    );
  }
}
