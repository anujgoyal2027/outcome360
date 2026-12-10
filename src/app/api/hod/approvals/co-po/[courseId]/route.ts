import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const ALLOWED_STATUSES = ['PENDING', 'SUBMITTED', 'APPROVED', 'REVISION_REQUESTED'];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId } = await context.params;
    const body = await req.json();
    const status = String(body.coPoApprovalStatus ?? '').trim().toUpperCase();
    const remarks = typeof body.coPoRemarks === 'string' ? body.coPoRemarks.trim() : undefined;

    if (!ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid coPoApprovalStatus. Allowed: ${ALLOWED_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const existing = await prisma.course.findUnique({ where: { id: courseId } });
    if (!existing) {
      return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
    }

    const updated = await prisma.course.update({
      where: { id: courseId },
      data: {
        coPoApprovalStatus: status,
        ...(remarks !== undefined ? { coPoRemarks: remarks } : {}),
      },
    });

    return NextResponse.json({ course: updated });
  } catch (error) {
    console.error('Error in PATCH /api/hod/approvals/co-po/[courseId]:', error);
    return NextResponse.json(
      { error: 'Failed to update CO-PO approval status.' },
      { status: 500 }
    );
  }
}
