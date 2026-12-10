import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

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
            questions: { orderBy: { questionNo: 'asc' } },
            marks: { select: { studentId: true, marksObtained: true } },
          },
          orderBy: { type: 'asc' },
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
        courseCode: sec.course.code,
        courseTitle: sec.course.title,
        students: sec.students,
        assessments: sec.assessments.map((a) => ({
          id: a.id,
          title: a.title,
          type: a.type,
          maxMarks: a.maxMarks,
          questions: a.questions,
          marks: a.marks,
        })),
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/faculty/marks:', error);
    return NextResponse.json(
      { error: 'Failed to load marks and OMR data.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const studentId = String(body.studentId ?? '').trim();
    const assessmentId = String(body.assessmentId ?? '').trim();
    const marksObtained = Number(body.marksObtained);

    if (!studentId || !assessmentId || Number.isNaN(marksObtained) || marksObtained < 0) {
      return NextResponse.json(
        { error: 'studentId, assessmentId, and valid marksObtained are required.' },
        { status: 400 }
      );
    }

    const saved = await prisma.studentMark.upsert({
      where: {
        studentId_assessmentId: {
          studentId,
          assessmentId,
        },
      },
      update: { marksObtained },
      create: {
        studentId,
        assessmentId,
        marksObtained,
      },
    });

    return NextResponse.json({ mark: saved });
  } catch (error) {
    console.error('Error in POST /api/faculty/marks:', error);
    return NextResponse.json(
      { error: 'Failed to sync student marks.' },
      { status: 500 }
    );
  }
}
