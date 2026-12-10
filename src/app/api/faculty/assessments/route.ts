import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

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
        course: {
          include: {
            outcomes: { orderBy: { code: 'asc' } },
          },
        },
        students: {
          select: { id: true, rollNumber: true, fullName: true },
          orderBy: { rollNumber: 'asc' },
        },
        assessments: {
          include: {
            courseOutcome: { select: { id: true, code: true } },
            questions: { orderBy: { questionNo: 'asc' } },
            _count: { select: { marks: true } },
          },
        },
      },
      orderBy: [{ course: { code: 'asc' } }, { name: 'asc' }],
    });

    return NextResponse.json({
      facultyProfile: facultyUser,
      sections: sections.map((sec) => ({
        id: sec.id,
        name: sec.name,
        academicTerm: sec.academicTerm,
        courseId: sec.course.id,
        courseCode: sec.course.code,
        courseTitle: sec.course.title,
        targetThreshold: sec.course.targetThreshold,
        outcomes: sec.course.outcomes.map((o) => ({
          id: o.id,
          code: o.code,
          description: o.description,
          bloomLevel: o.bloomLevel,
        })),
        students: sec.students,
        assessments: sec.assessments.map((a) => ({
          id: a.id,
          title: a.title,
          type: a.type,
          maxMarks: a.maxMarks,
          weightage: a.weightage,
          courseOutcomeId: a.courseOutcomeId,
          courseOutcomeCode: a.courseOutcome.code,
          marksCount: a._count.marks,
          questions: a.questions,
        })),
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/faculty/assessments:', error);
    return NextResponse.json(
      { error: 'Failed to load assessments.' },
      { status: 500 }
    );
  }
}

interface IncomingQuestion {
  questionNo: number;
  coCode: string;
  maxMarks: number;
  bloomLevel: string;
  omrAnswerKey?: string | null;
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const sectionId = String(body.sectionId ?? '').trim();
    const type = String(body.type ?? '').trim();
    const title = String(body.title ?? '').trim();
    const maxMarks = Number(body.maxMarks);
    const weightage = Number(body.weightage);
    const courseOutcomeId = String(body.courseOutcomeId ?? '').trim();
    const questions: IncomingQuestion[] = Array.isArray(body.questions) ? body.questions : [];

    if (!sectionId || !type || !title || !courseOutcomeId || Number.isNaN(maxMarks) || Number.isNaN(weightage)) {
      return NextResponse.json(
        { error: 'sectionId, type, title, courseOutcomeId, maxMarks, and weightage are required.' },
        { status: 400 }
      );
    }

    const assessment = await prisma.assessment.upsert({
      where: {
        sectionId_type: { sectionId, type },
      },
      update: {
        title,
        maxMarks,
        weightage,
        courseOutcomeId,
      },
      create: {
        sectionId,
        type,
        title,
        maxMarks,
        weightage,
        courseOutcomeId,
      },
    });

    await prisma.assessmentQuestion.deleteMany({
      where: { assessmentId: assessment.id },
    });

    if (questions.length > 0) {
      await prisma.assessmentQuestion.createMany({
        data: questions.map((q, idx) => ({
          assessmentId: assessment.id,
          questionNo: idx + 1,
          coCode: String(q.coCode || 'CO1'),
          maxMarks: Number(q.maxMarks) || 1,
          bloomLevel: String(q.bloomLevel || 'Apply'),
          omrAnswerKey: q.omrAnswerKey ? String(q.omrAnswerKey).trim().toUpperCase() : null,
        })),
      });
    }

    const updated = await prisma.assessment.findUnique({
      where: { id: assessment.id },
      include: { questions: { orderBy: { questionNo: 'asc' } } },
    });

    return NextResponse.json({ assessment: updated });
  } catch (error) {
    console.error('Error in PUT /api/faculty/assessments:', error);
    return NextResponse.json(
      { error: 'Failed to save assessment blueprint.' },
      { status: 500 }
    );
  }
}
