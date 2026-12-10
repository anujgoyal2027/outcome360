import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { computeFacultyDashboardMetrics } from '@/lib/faculty-dashboard';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [courses, sections, directives] = await Promise.all([
      prisma.course.findMany({
        include: {
          coPoAssignedTo: { select: { id: true, fullName: true } },
          outcomes: {
            include: {
              coPoMappings: { where: { correlation: { gt: 0 } } },
            },
            orderBy: { code: 'asc' },
          },
        },
        orderBy: { code: 'asc' },
      }),
      prisma.section.findMany({
        include: {
          course: { select: { id: true, code: true, title: true, targetThreshold: true } },
          faculty: { select: { id: true, fullName: true } },
          students: { select: { id: true } },
          assessments: {
            include: {
              courseOutcome: { select: { code: true } },
              marks: { select: { studentId: true, assessmentId: true, marksObtained: true } },
            },
          },
        },
        orderBy: [{ course: { code: 'asc' } }, { name: 'asc' }],
      }),
      prisma.cqiDirective.findMany({
        include: {
          section: {
            include: {
              course: { select: { id: true, code: true, title: true } },
              faculty: { select: { id: true, fullName: true } },
            },
          },
        },
        orderBy: { dueDate: 'asc' },
      }),
    ]);

    const coPoItems = courses.map((c) => {
      const mappedCount = c.outcomes.reduce((sum, o) => sum + o.coPoMappings.length, 0);
      return {
        courseId: c.id,
        code: c.code,
        title: c.title,
        targetThreshold: c.targetThreshold,
        coPoAssignedToId: c.coPoAssignedToId,
        coPoAssignedToName: c.coPoAssignedTo?.fullName ?? 'Unassigned',
        coPoApprovalStatus: c.coPoApprovalStatus,
        coPoRemarks: c.coPoRemarks ?? '',
        mappedCount,
        outcomes: c.outcomes.map((o) => ({ id: o.id, code: o.code, description: o.description })),
      };
    });

    const weakCoItems: Array<{
      courseId: string;
      courseCode: string;
      sectionId: string;
      sectionName: string;
      coCode: string;
      attainment: number;
      targetThreshold: number;
    }> = [];

    const sectionItems = sections.map((sec) => {
      const studentIds = sec.students.map((s) => s.id);
      const assessments = sec.assessments.map((a) => ({
        id: a.id,
        maxMarks: a.maxMarks,
        weightage: a.weightage,
        courseOutcomeCode: a.courseOutcome.code,
      }));
      const marks = sec.assessments.flatMap((a) => a.marks);
      const metrics = computeFacultyDashboardMetrics(studentIds, assessments, marks);

      for (const co of metrics.coAttainment) {
        if (co.attainment > 0 && co.attainment < sec.course.targetThreshold) {
          weakCoItems.push({
            courseId: sec.course.id,
            courseCode: sec.course.code,
            sectionId: sec.id,
            sectionName: sec.name,
            coCode: co.code,
            attainment: co.attainment,
            targetThreshold: sec.course.targetThreshold,
          });
        }
      }

      return {
        sectionId: sec.id,
        courseId: sec.course.id,
        courseCode: sec.course.code,
        courseTitle: sec.course.title,
        targetThreshold: sec.course.targetThreshold,
        name: sec.name,
        academicTerm: sec.academicTerm,
        facultyId: sec.faculty.id,
        facultyName: sec.faculty.fullName,
        studentCount: metrics.enrolledCount,
        assessmentCount: sec.assessments.length,
        marksCount: marks.length,
        approvalStatus: sec.approvalStatus,
        hodRemarks: sec.hodRemarks ?? '',
        classAverage: metrics.classAverage,
        overallCoScore: metrics.overallCoScore,
        overallCoOutOf3: Math.round(((metrics.overallCoScore / 100) * 3) * 100) / 100,
        coBreakdown: metrics.coAttainment.map((co) => ({
          code: co.code,
          attainmentPct: co.attainment,
          attainmentOutOf3: Math.round(((co.attainment / 100) * 3) * 100) / 100,
          targetThreshold: sec.course.targetThreshold,
          met: co.attainment >= sec.course.targetThreshold,
        })),
      };
    });

    const formattedDirectives = directives.map((d) => ({
      id: d.id,
      title: d.title,
      actionPlan: d.description,
      targetCo: d.targetCo,
      status: d.status,
      dueDate: d.dueDate,
      baselineScore: d.baselineScore,
      postActionScore: d.postActionScore,
      verifiedAt: d.verifiedAt,
      sectionId: d.sectionId,
      sectionName: d.section.name,
      courseId: d.section.course.id,
      courseCode: d.section.course.code,
      courseTitle: d.section.course.title,
      facultyName: d.section.faculty.fullName,
    }));

    return NextResponse.json({
      coPoItems,
      sectionItems,
      directives: formattedDirectives,
      weakCoItems,
    });
  } catch (error) {
    console.error('Error in GET /api/hod/cqi-approvals:', error);
    return NextResponse.json(
      { error: 'Failed to load approvals and CQI data.' },
      { status: 500 }
    );
  }
}
