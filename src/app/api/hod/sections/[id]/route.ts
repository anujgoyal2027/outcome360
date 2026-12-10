import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.section.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Section not found.' }, { status: 404 });
    }

    const updateData: { facultyId?: string; academicTerm?: string } = {};
    if (typeof body.facultyId === 'string' && body.facultyId.trim()) {
      updateData.facultyId = body.facultyId.trim();
    }
    if (typeof body.academicTerm === 'string' && body.academicTerm.trim()) {
      updateData.academicTerm = body.academicTerm.trim();
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: 'Provide facultyId or academicTerm to update.' },
        { status: 400 }
      );
    }

    const updated = await prisma.section.update({
      where: { id },
      data: updateData,
      include: {
        course: { select: { code: true, title: true } },
        faculty: { select: { id: true, fullName: true, email: true } },
      },
    });

    return NextResponse.json({ section: updated });
  } catch (error) {
    console.error('Error in PATCH /api/hod/sections/[id]:', error);
    return NextResponse.json(
      { error: 'Failed to update section.' },
      { status: 500 }
    );
  }
}
