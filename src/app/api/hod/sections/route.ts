import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const courseId = String(body.courseId ?? '').trim();
    const name = String(body.name ?? '').trim();
    const academicTerm = String(body.academicTerm ?? '2026-27 Odd').trim();
    const facultyId = body.facultyId ? String(body.facultyId).trim() : '';

    if (!courseId || !name || !academicTerm) {
      return NextResponse.json(
        { error: 'courseId, name, and academicTerm are required.' },
        { status: 400 }
      );
    }

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
    }

    const duplicate = await prisma.section.findFirst({
      where: {
        courseId,
        name,
        academicTerm,
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `Section "${name}" already exists for ${course.code} (${academicTerm}).` },
        { status: 409 }
      );
    }

    let resolvedFacultyId = facultyId;
    if (!resolvedFacultyId) {
      const fallbackFaculty = await prisma.user.findFirst({
        where: { role: 'FACULTY' },
        select: { id: true },
      });
      if (!fallbackFaculty) {
        return NextResponse.json(
          { error: 'No faculty user available to allot.' },
          { status: 400 }
        );
      }
      resolvedFacultyId = fallbackFaculty.id;
    }

    const section = await prisma.section.create({
      data: {
        courseId,
        name,
        academicTerm,
        facultyId: resolvedFacultyId,
        approvalStatus: 'DRAFT',
      },
      include: {
        course: { select: { code: true, title: true } },
        faculty: { select: { id: true, fullName: true, email: true } },
      },
    });

    return NextResponse.json({ section }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/hod/sections:', error);
    return NextResponse.json(
      { error: 'Failed to create section.' },
      { status: 500 }
    );
  }
}
