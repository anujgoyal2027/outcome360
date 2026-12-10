import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body.code ?? '').trim().toUpperCase();
    const title = String(body.title ?? '').trim();
    const targetThreshold =
      body.targetThreshold !== undefined ? Number(body.targetThreshold) : 60;

    if (!code || !title) {
      return NextResponse.json(
        { error: 'Course Code and Course Title are required.' },
        { status: 400 }
      );
    }

    if (Number.isNaN(targetThreshold) || targetThreshold < 0 || targetThreshold > 100) {
      return NextResponse.json(
        { error: 'Target Threshold must be between 0 and 100.' },
        { status: 400 }
      );
    }

    const existing = await prisma.course.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json(
        { error: `Course "${code}" already exists.` },
        { status: 409 }
      );
    }

    const defaultOutcomes = [
      { code: 'CO1', description: `Understand core ${title} fundamentals`, bloomLevel: 'Understand' },
      { code: 'CO2', description: `Apply ${title} concepts to structured problems`, bloomLevel: 'Apply' },
      { code: 'CO3', description: `Analyze ${code} models and performance trade-offs`, bloomLevel: 'Analyze' },
      { code: 'CO4', description: `Design scalable solutions using ${code} principles`, bloomLevel: 'Create' },
      { code: 'CO5', description: `Evaluate real-world ${title} case studies`, bloomLevel: 'Evaluate' },
    ];

    const course = await prisma.course.create({
      data: {
        code,
        title,
        targetThreshold,
        coPoApprovalStatus: 'PENDING',
        outcomes: {
          create: defaultOutcomes,
        },
      },
      include: {
        outcomes: {
          include: { coPoMappings: true },
          orderBy: { code: 'asc' },
        },
      },
    });

    return NextResponse.json({ course }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/hod/courses:', error);
    return NextResponse.json(
      { error: 'Failed to create course.' },
      { status: 500 }
    );
  }
}
