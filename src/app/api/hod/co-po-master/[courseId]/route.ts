import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface IncomingOutcome {
  id?: string;
  code: string;
  description: string;
  bloomLevel?: string;
  mappings: Record<string, number>;
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId } = await context.params;
    const body = await req.json();

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
    }

    const targetThreshold = Number(body.targetThreshold);
    if (Number.isNaN(targetThreshold) || targetThreshold < 0 || targetThreshold > 100) {
      return NextResponse.json(
        { error: 'targetThreshold must be a number between 0 and 100.' },
        { status: 400 }
      );
    }

    const outcomes: IncomingOutcome[] = Array.isArray(body.outcomes) ? body.outcomes : [];

    await prisma.course.update({
      where: { id: courseId },
      data: {
        targetThreshold,
        coPoApprovalStatus: 'APPROVED',
        coPoRemarks: 'Standardized CO-PO Master published by HOD.',
      },
    });

    for (const co of outcomes) {
      const savedOutcome = await prisma.courseOutcome.upsert({
        where: {
          courseId_code: {
            courseId,
            code: co.code,
          },
        },
        update: {
          description: co.description.trim(),
          ...(co.bloomLevel ? { bloomLevel: co.bloomLevel.trim() } : {}),
        },
        create: {
          courseId,
          code: co.code,
          description: co.description.trim(),
          bloomLevel: co.bloomLevel?.trim() || 'Apply',
        },
      });

      const mappings = co.mappings ?? {};
      for (const [poCode, rawVal] of Object.entries(mappings)) {
        const correlation = Math.max(0, Math.min(3, Math.round(Number(rawVal) || 0)));
        await prisma.coPoMapping.upsert({
          where: {
            courseOutcomeId_poCode: {
              courseOutcomeId: savedOutcome.id,
              poCode,
            },
          },
          update: { correlation },
          create: {
            courseOutcomeId: savedOutcome.id,
            poCode,
            correlation,
          },
        });
      }
    }

    const updatedCourse = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        outcomes: {
          include: { coPoMappings: true },
          orderBy: { code: 'asc' },
        },
      },
    });

    return NextResponse.json({ course: updatedCourse });
  } catch (error) {
    console.error('Error in PUT /api/hod/co-po-master/[courseId]:', error);
    return NextResponse.json(
      { error: 'Failed to save Course CO-PO Master.' },
      { status: 500 }
    );
  }
}
