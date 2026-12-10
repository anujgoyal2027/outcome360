import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.cqiDirective.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'CQI directive not found.' }, { status: 404 });
    }

    const status = body.status ? String(body.status).trim().toUpperCase() : 'COMPLETED';
    const postActionScore =
      body.postActionScore !== undefined && body.postActionScore !== ''
        ? Number(body.postActionScore)
        : undefined;

    if (postActionScore !== undefined && Number.isNaN(postActionScore)) {
      return NextResponse.json(
        { error: 'postActionScore must be a valid number.' },
        { status: 400 }
      );
    }

    const updated = await prisma.cqiDirective.update({
      where: { id },
      data: {
        status,
        ...(postActionScore !== undefined ? { postActionScore } : {}),
        ...(status === 'COMPLETED' ? { verifiedAt: new Date() } : {}),
      },
    });

    return NextResponse.json({ directive: updated });
  } catch (error) {
    console.error('Error in PATCH /api/hod/cqi-directives/[id]:', error);
    return NextResponse.json(
      { error: 'Failed to update CQI directive.' },
      { status: 500 }
    );
  }
}
