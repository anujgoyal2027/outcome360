import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const courses = await prisma.course.findMany({
      include: {
        outcomes: {
          include: {
            coPoMappings: true,
          },
          orderBy: { code: 'asc' },
        },
      },
      orderBy: { code: 'asc' },
    });

    const formatted = courses.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      targetThreshold: c.targetThreshold,
      coPoApprovalStatus: c.coPoApprovalStatus,
      outcomes: c.outcomes.map((o) => ({
        id: o.id,
        code: o.code,
        description: o.description,
        bloomLevel: o.bloomLevel,
        coPoMappings: o.coPoMappings.map((m) => ({
          id: m.id,
          courseOutcomeId: m.courseOutcomeId,
          poCode: m.poCode,
          correlation: m.correlation,
        })),
      })),
    }));

    return NextResponse.json({ courses: formatted });
  } catch (error) {
    console.error('Error in GET /api/hod/co-po-master:', error);
    return NextResponse.json(
      { error: 'Failed to load Course CO-PO Master.' },
      { status: 500 }
    );
  }
}
