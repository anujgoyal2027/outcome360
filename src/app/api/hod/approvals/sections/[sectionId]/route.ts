import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const ALLOWED_STATUSES = ['DRAFT', 'SUBMITTED', 'APPROVED', 'REVISION_REQUESTED'];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ sectionId: string }> }
) {
  try {
    const { sectionId } = await context.params;
    const body = await req.json();
    const status = String(body.approvalStatus ?? '').trim().toUpperCase();
    const remarks = typeof body.hodRemarks === 'string' ? body.hodRemarks.trim() : undefined;

    if (!ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid approvalStatus. Allowed: ${ALLOWED_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const existing = await prisma.section.findUnique({
      where: { id: sectionId },
      include: {
        assessments: {
          include: {
            _count: { select: { marks: true } },
          },
        },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Section not found.' }, { status: 404 });
    }

    const totalMarks = existing.assessments.reduce((sum, a) => sum + a._count.marks, 0);
    if (status === 'APPROVED' && totalMarks === 0) {
      return NextResponse.json(
        { error: 'Cannot approve an unassessed section with 0 recorded marks.' },
        { status: 400 }
      );
    }

    const updated = await prisma.section.update({
      where: { id: sectionId },
      data: {
        approvalStatus: status,
        ...(remarks !== undefined ? { hodRemarks: remarks } : {}),
      },
    });

    return NextResponse.json({ section: updated });
  } catch (error) {
    console.error('Error in PATCH /api/hod/approvals/sections/[sectionId]:', error);
    return NextResponse.json(
      { error: 'Failed to update section approval status.' },
      { status: 500 }
    );
  }
}
