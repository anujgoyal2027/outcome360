import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const courseId = String(body.courseId ?? '').trim();
    const title = String(body.title ?? '').trim();
    const actionPlan = String(body.actionPlan ?? '').trim();
    const baselineScore = Number(body.baselineScore);
    const dueDate = String(body.dueDate ?? '2026-05-15').trim();
    let sectionId = body.sectionId ? String(body.sectionId).trim() : '';
    let targetCo = body.targetCo ? String(body.targetCo).trim() : 'CO1';

    if (!courseId || !title || !actionPlan || Number.isNaN(baselineScore)) {
      return NextResponse.json(
        { error: 'courseId, title, actionPlan, and numeric baselineScore are required.' },
        { status: 400 }
      );
    }

    if (!sectionId) {
      const firstSection = await prisma.section.findFirst({
        where: { courseId },
        select: { id: true },
        orderBy: { name: 'asc' },
      });
      if (!firstSection) {
        return NextResponse.json(
          { error: 'No section found for the selected course.' },
          { status: 404 }
        );
      }
      sectionId = firstSection.id;
    }

    if (body.courseOutcomeId) {
      const outcome = await prisma.courseOutcome.findUnique({
        where: { id: String(body.courseOutcomeId) },
        select: { code: true },
      });
      if (outcome) {
        targetCo = outcome.code;
      }
    }

    const directive = await prisma.cqiDirective.create({
      data: {
        title,
        description: actionPlan,
        targetCo,
        status: 'PENDING',
        dueDate,
        baselineScore,
        sectionId,
      },
    });

    return NextResponse.json({ directive }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/hod/cqi-directives:', error);
    return NextResponse.json(
      { error: 'Failed to create CQI directive.' },
      { status: 500 }
    );
  }
}
