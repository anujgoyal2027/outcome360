import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { computeFacultyDashboardMetrics } from '@/lib/faculty-dashboard';

export const dynamic = 'force-dynamic';

const ASSESSMENT_SLOTS = ['CA1', 'CA2', 'CA3', 'MID_TERM', 'END_TERM'] as const;

export async function GET(req: NextRequest) {
  try {
    const emailParam = req.nextUrl.searchParams.get('email')?.trim().toLowerCase();
    const targetEmail =
      emailParam && emailParam !== 'faculty' && emailParam !== 'anuj'
        ? emailParam
        : 'anujgoyal226@gmail.com';

    let facultyUser = await prisma.user.findUnique({
      where: { email: targetEmail },
      select: { id: true, fullName: true, email: true, department: true, role: true },
    });

    if (!facultyUser) {
      facultyUser = await prisma.user.findFirst({
        where: { role: 'FACULTY' },
        select: { id: true, fullName: true, email: true, department: true, role: true },
      });
    }

    if (!facultyUser) {
      return NextResponse.json({ error: 'No faculty user found.' }, { status: 404 });
    }

    const sections = await prisma.section.findMany({
      where: { facultyId: facultyUser.id },
      include: {
        course: {
          include: {
            outcomes: {
              include: { coPoMappings: true },
              orderBy: { code: 'asc' },
            },
          },
        },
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
        cqiDirectives: {
          orderBy: { dueDate: 'asc' },
        },
      },
      orderBy: [{ course: { code: 'asc' } }, { name: 'asc' }],
    });

    const formattedSections = sections.map((sec) => {
      const studentIds = sec.students.map((s) => s.id);
      const assessments = sec.assessments.map((a) => ({
        id: a.id,
        maxMarks: a.maxMarks,
        weightage: a.weightage,
        courseOutcomeCode: a.courseOutcome.code,
      }));
      const marks = sec.assessments.flatMap((a) => a.marks);
      const metrics = computeFacultyDashboardMetrics(studentIds, assessments, marks);

      // Compute 5-bucket Grade Distribution strictly from live student marks
      const totalWeight = assessments.reduce((sum, a) => sum + a.weightage, 0) || 100;
      const assessmentMap = new Map(assessments.map((a) => [a.id, a]));
      const studentPctMap = new Map<string, number>();
      for (const sid of studentIds) {
        studentPctMap.set(sid, 0);
      }
      for (const m of marks) {
        const a = assessmentMap.get(m.assessmentId);
        if (!a || a.maxMarks <= 0) continue;
        const pct = (m.marksObtained / a.maxMarks) * 100;
        const weighted = (pct * a.weightage) / totalWeight;
        studentPctMap.set(m.studentId, (studentPctMap.get(m.studentId) ?? 0) + weighted);
      }
      const hasAnyMarks = marks.length > 0;
      const pctValues = hasAnyMarks ? Array.from(studentPctMap.values()) : [];
      const customGradeDistribution = [
        { label: 'O / A+ (>=85%)', count: pctValues.filter((p) => p >= 85).length },
        { label: 'A (75–84%)', count: pctValues.filter((p) => p >= 75 && p < 85).length },
        { label: 'B+ (65–74%)', count: pctValues.filter((p) => p >= 65 && p < 75).length },
        { label: 'B (55–64%)', count: pctValues.filter((p) => p >= 55 && p < 65).length },
        { label: 'Below 55%', count: pctValues.filter((p) => p < 55).length },
      ];

      const assessmentSlots = ASSESSMENT_SLOTS.map((slot) => {
        const found = sec.assessments.find((a) => a.type === slot);
        return {
          type: slot,
          configured: Boolean(found),
          marksCount: found ? found.marks.length : 0,
        };
      });

      return {
        id: sec.id,
        courseId: sec.course.id,
        courseCode: sec.course.code,
        courseTitle: sec.course.title,
        targetThreshold: sec.course.targetThreshold,
        name: sec.name,
        academicTerm: sec.academicTerm,
        approvalStatus: sec.approvalStatus,
        hodRemarks: sec.hodRemarks ?? '',
        enrolledCount: metrics.enrolledCount,
        classAverage: metrics.classAverage,
        overallCoScore: metrics.overallCoScore,
        overallCoOutOf3: Math.round(((metrics.overallCoScore / 100) * 3) * 100) / 100,
        atRiskCount: metrics.atRiskCount,
        coAttainment: metrics.coAttainment,
        gradeDistribution: customGradeDistribution,
        outcomes: sec.course.outcomes.map((o) => {
          const mappings: Record<string, number> = {};
          for (const m of o.coPoMappings) {
            mappings[m.poCode] = m.correlation;
          }
          return {
            id: o.id,
            code: o.code,
            description: o.description,
            bloomLevel: o.bloomLevel,
            mappings,
          };
        }),
        assessmentSlots,
        openCqiCount: sec.cqiDirectives.filter((d) => d.status !== 'COMPLETED').length,
      };
    });

    const totalStudents = formattedSections.reduce((sum, s) => sum + s.enrolledCount, 0);
    const totalAtRisk = formattedSections.reduce((sum, s) => sum + s.atRiskCount, 0);
    const assessedSections = formattedSections.filter((s) => s.overallCoScore > 0);
    const avgCoScore =
      assessedSections.length > 0
        ? Math.round(
            (assessedSections.reduce((sum, s) => sum + s.overallCoScore, 0) /
              assessedSections.length) *
              10
          ) / 10
        : 0;

    const incomingAlerts = [
      ...formattedSections
        .filter((s) => s.approvalStatus === 'REVISION_REQUESTED')
        .map((s) => ({
          id: `rev-${s.id}`,
          type: 'HOD Revision Requested',
          courseCode: s.courseCode,
          sectionName: s.name,
          title: s.hodRemarks || 'HOD requested revision on section attainment.',
          status: s.approvalStatus,
          dueDate: s.academicTerm,
        })),
      ...sections.flatMap((sec) =>
        sec.cqiDirectives
          .filter((d) => d.status !== 'COMPLETED')
          .map((d) => ({
            id: d.id,
            type: `CQI Directive (${d.targetCo})`,
            courseCode: sec.course.code,
            sectionName: sec.name,
            title: d.title,
            status: d.status,
            dueDate: d.dueDate,
          }))
      ),
    ];

    const seenStudentKeys = new Set<string>();
    const enrolledStudents: Array<{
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
    }> = [];

    for (const sec of sections) {
      const allSecMarks = sec.assessments.flatMap((a) => a.marks);
      const secAssessments = sec.assessments.map((a) => ({
        id: a.id,
        type: a.type,
        title: a.title,
        maxMarks: a.maxMarks,
        weightage: a.weightage,
      }));
      const totalWeight = secAssessments.reduce((sum, a) => sum + a.weightage, 0) || 100;
      const aMap = new Map(secAssessments.map((a) => [a.id, a]));

      for (const stu of sec.students) {
        const key = `${sec.id}:${stu.id}`;
        if (seenStudentKeys.has(key)) continue;
        seenStudentKeys.add(key);

        const stuMarks = allSecMarks.filter((m) => m.studentId === stu.id);
        let scorePct: number | null = null;
        const assessmentsBreakdown: Array<{
          type: string;
          title: string;
          marksObtained: number;
          maxMarks: number;
        }> = [];

        if (stuMarks.length > 0) {
          let weightedSum = 0;
          for (const m of stuMarks) {
            const a = aMap.get(m.assessmentId);
            if (!a || a.maxMarks <= 0) continue;
            weightedSum += ((m.marksObtained / a.maxMarks) * 100 * a.weightage) / totalWeight;
            assessmentsBreakdown.push({
              type: a.type,
              title: a.title,
              marksObtained: m.marksObtained,
              maxMarks: a.maxMarks,
            });
          }
          scorePct = Math.round(weightedSum * 10) / 10;
        }

        enrolledStudents.push({
          id: stu.id,
          rollNumber: stu.rollNumber,
          fullName: stu.fullName,
          sectionId: sec.id,
          courseCode: sec.course.code,
          sectionName: sec.name,
          academicTerm: sec.academicTerm,
          marksCount: stuMarks.length,
          scorePct,
          assessmentsBreakdown,
        });
      }
    }

    return NextResponse.json({
      facultyProfile: facultyUser,
      kpis: {
        allottedSections: formattedSections.length,
        totalStudents,
        avgCoScore,
        avgCoOutOf3: Math.round(((avgCoScore / 100) * 3) * 100) / 100,
        atRiskStudents: totalAtRisk,
        openAlertsCount: incomingAlerts.length,
      },
      sections: formattedSections,
      incomingAlerts,
      enrolledStudents,
    });
  } catch (error) {
    console.error('Error in GET /api/faculty/dashboard:', error);
    return NextResponse.json(
      { error: 'Failed to load Faculty dashboard.' },
      { status: 500 }
    );
  }
}
