import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface IncomingStudentRow {
  rollNo?: string;
  name?: string;
  email?: string;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sectionId } = await context.params;
    const section = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!section) {
      return NextResponse.json({ error: 'Section not found.' }, { status: 404 });
    }

    const body = await req.json();
    const rawRows: IncomingStudentRow[] = Array.isArray(body.students)
      ? body.students
      : [{ rollNo: body.rollNo, name: body.name, email: body.email }];

    const invalidRows: number[] = [];
    const validCandidates: Array<{ rollNumber: string; fullName: string }> = [];

    rawRows.forEach((row, index) => {
      const rollNumber = String(row.rollNo ?? '').trim();
      const fullName = String(row.name ?? '').trim();
      if (!rollNumber || !fullName) {
        invalidRows.push(index + 1);
      } else {
        validCandidates.push({ rollNumber, fullName });
      }
    });

    const duplicateRollNos: string[] = [];
    const toInsert: Array<{ rollNumber: string; fullName: string; sectionId: string }> = [];
    const seenInBatch = new Set<string>();

    if (validCandidates.length > 0) {
      const existingStudents = await prisma.student.findMany({
        where: {
          rollNumber: { in: validCandidates.map((c) => c.rollNumber) },
        },
        select: { rollNumber: true },
      });
      const existingSet = new Set(existingStudents.map((s) => s.rollNumber));

      for (const candidate of validCandidates) {
        if (existingSet.has(candidate.rollNumber) || seenInBatch.has(candidate.rollNumber)) {
          duplicateRollNos.push(candidate.rollNumber);
        } else {
          seenInBatch.add(candidate.rollNumber);
          toInsert.push({
            rollNumber: candidate.rollNumber,
            fullName: candidate.fullName,
            sectionId,
          });
        }
      }
    }

    if (toInsert.length > 0) {
      await prisma.student.createMany({
        data: toInsert,
      });
    }

    const updatedStudents = await prisma.student.findMany({
      where: { sectionId },
      select: { id: true, rollNumber: true, fullName: true },
      orderBy: { rollNumber: 'asc' },
    });

    return NextResponse.json({
      addedCount: toInsert.length,
      duplicateRollNos,
      invalidRows,
      students: updatedStudents,
    });
  } catch (error) {
    console.error('Error in POST /api/hod/sections/[id]/students:', error);
    return NextResponse.json(
      { error: 'Failed to enroll students.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sectionId } = await context.params;
    const studentId = req.nextUrl.searchParams.get('studentId')?.trim() ?? '';

    if (!studentId) {
      return NextResponse.json(
        { error: 'studentId query parameter is required.' },
        { status: 400 }
      );
    }

    const deleted = await prisma.student.deleteMany({
      where: {
        id: studentId,
        sectionId,
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { error: 'Student not found in this section.' },
        { status: 404 }
      );
    }

    const updatedStudents = await prisma.student.findMany({
      where: { sectionId },
      select: { id: true, rollNumber: true, fullName: true },
      orderBy: { rollNumber: 'asc' },
    });

    return NextResponse.json({
      removedCount: deleted.count,
      students: updatedStudents,
    });
  } catch (error) {
    console.error('Error in DELETE /api/hod/sections/[id]/students:', error);
    return NextResponse.json(
      { error: 'Failed to remove student from section.' },
      { status: 500 }
    );
  }
}
