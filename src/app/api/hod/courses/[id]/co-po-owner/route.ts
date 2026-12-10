import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const coPoAssignedToId = body.coPoAssignedToId ? String(body.coPoAssignedToId).trim() : null;

    const course = await prisma.course.findUnique({ where: { id } });
    if (!course) {
      return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
    }

    if (coPoAssignedToId) {
      const faculty = await prisma.user.findUnique({ where: { id: coPoAssignedToId } });
      if (!faculty) {
        return NextResponse.json({ error: 'Faculty user not found.' }, { status: 404 });
      }
    }

    const updated = await prisma.course.update({
      where: { id },
      data: { coPoAssignedToId },
      include: {
        coPoAssignedTo: { select: { id: true, fullName: true, email: true } },
      },
    });

    return NextResponse.json({ course: updated });
  } catch (error) {
    console.error('Error in PATCH /api/hod/courses/[id]/co-po-owner:', error);
    return NextResponse.json(
      { error: 'Failed to update CO-PO owner.' },
      { status: 500 }
    );
  }
}
