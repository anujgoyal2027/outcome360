import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { computeFacultyDashboardMetrics } from '@/lib/faculty-dashboard';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const emailParam = req.nextUrl.searchParams.get('email')?.trim().toLowerCase();
    const targetEmail =
      emailParam && emailParam !== 'faculty' && emailParam !== 'anuj'
        ? emailParam
        : 'anujgoyal226@gmail.com';

    let facultyUser = await prisma.user.findUnique({
      where: { email: targetEmail },
      select: { id: true, fullName: true, email: true, department: true },
    });

    if (!facultyUser) {
      facultyUser = await prisma.user.findFirst({
        where: { role: 'FACULTY' },
        select: { id: true, fullName: true, email: true, department: true },
      });
    }

    if (!facultyUser) {
      return NextResponse.json({ error: 'No faculty user found.' }, { status: 404 });
    }

    const sections = await prisma.section.findMany({
      where: { facultyId: facultyUser.id },
      include: {
        course: { select: { id: true, code: true, title: true, targetThreshold: true } },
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

      const atRiskByCo: Record<
        string,
        Array<{ id: string; rollNumber: string; fullName: string; coPct: number; deficit: number }>
      > = { CO1: [], CO2: [], CO3: [], CO4: [], CO5: [] };

      for (const coCode of ['CO1', 'CO2', 'CO3', 'CO4', 'CO5']) {
        const coAssessments = sec.assessments.filter((a) => a.courseOutcome.code === coCode);
        if (coAssessments.length === 0) continue;
        for (const stu of sec.students) {
          let earned = 0;
          let max = 0;
          for (const a of coAssessments) {
            const m = a.marks.find((mk) => mk.studentId === stu.id);
            if (m) {
              earned += m.marksObtained;
              max += a.maxMarks;
            }
          }
          if (max > 0) {
            const coPct = Math.round(((earned / max) * 100) * 10) / 10;
            if (coPct < sec.course.targetThreshold) {
              atRiskByCo[coCode].push({
                id: stu.id,
                rollNumber: stu.rollNumber,
                fullName: stu.fullName,
                coPct,
                deficit: Math.round((sec.course.targetThreshold - coPct) * 10) / 10,
              });
            }
          }
        }
      }

      return {
        id: sec.id,
        name: sec.name,
        academicTerm: sec.academicTerm,
        approvalStatus: sec.approvalStatus,
        hodRemarks: sec.hodRemarks ?? '',
        courseCode: sec.course.code,
        courseTitle: sec.course.title,
        targetThreshold: sec.course.targetThreshold,
        enrolledCount: metrics.enrolledCount,
        atRiskCount: metrics.atRiskCount,
        coAttainment: metrics.coAttainment,
        atRiskByCo,
        directives: sec.cqiDirectives,
      };
    });

    return NextResponse.json({
      facultyProfile: facultyUser,
      sections: formattedSections,
    });
  } catch (error) {
    console.error('Error in GET /api/faculty/cqi:', error);
    return NextResponse.json(
      { error: 'Failed to load CQI data.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sectionId = String(body.sectionId ?? '').trim();
    const targetCo = String(body.targetCo ?? '').trim();
    const title = String(body.title ?? '').trim();
    const description = String(body.description ?? '').trim();
    const dueDate = String(body.dueDate ?? '2026-05-15').trim();
    const baselineScore =
      body.baselineScore !== undefined && body.baselineScore !== null
        ? Number(body.baselineScore)
        : null;

    if (!sectionId || !targetCo || !title || !description) {
      return NextResponse.json(
        { error: 'sectionId, targetCo, title, and description are required.' },
        { status: 400 }
      );
    }

    // Prevent duplicate CQI plan for the same section + targetCo
    const existing = await prisma.cqiDirective.findFirst({
      where: { sectionId, targetCo },
    });

    if (existing) {
      const updated = await prisma.cqiDirective.update({
        where: { id: existing.id },
        data: {
          title,
          description,
          dueDate,
          baselineScore,
          status: 'PENDING',
        },
      });
      return NextResponse.json({ directive: updated });
    }

    const created = await prisma.cqiDirective.create({
      data: {
        sectionId,
        targetCo,
        title,
        description,
        dueDate,
        baselineScore,
        status: 'PENDING',
      },
    });

    return NextResponse.json({ directive: created }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/faculty/cqi:', error);
    return NextResponse.json(
      { error: 'Failed to save CQI action plan.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id ?? '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Directive id is required.' }, { status: 400 });
    }

    const existing = await prisma.cqiDirective.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'CQI directive not found.' }, { status: 404 });
    }

    const updated = await prisma.cqiDirective.update({
      where: { id },
      data: {
        ...(body.title ? { title: String(body.title).trim() } : {}),
        ...(body.description ? { description: String(body.description).trim() } : {}),
        ...(body.dueDate ? { dueDate: String(body.dueDate).trim() } : {}),
        ...(body.status ? { status: String(body.status).trim().toUpperCase() } : {}),
      },
    });

    return NextResponse.json({ directive: updated });
  } catch (error) {
    console.error('Error in PATCH /api/faculty/cqi:', error);
    return NextResponse.json(
      { error: 'Failed to update CQI directive.' },
      { status: 500 }
    );
  }
}
