import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [users, courses, sections] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          fullName: true,
          role: true,
          department: true,
        },
      }),
      prisma.course.findMany({
        select: {
          id: true,
          department: true,
        },
      }),
      prisma.section.findMany({
        select: {
          id: true,
          course: {
            select: { department: true },
          },
        },
      }),
    ]);

    let deptRecords: Array<{
      id: string;
      name: string;
      code: string;
    }> = [];
    try {
      const deptModel = (prisma as unknown as { department?: typeof prisma.department }).department;
      if (deptModel) {
        deptRecords = await deptModel.findMany({
          orderBy: { name: 'asc' },
          select: {
            id: true,
            name: true,
            code: true,
          },
        });
      }
    } catch {
      deptRecords = [];
    }

    let setting = {
      id: 'default',
      activeAcademicTerm: '2026-27 Odd Term',
      attainmentThreshold: 60.0,
      assessmentStructure: '3 Continuous Assessments, 1 Mid-Term, 1 End-Term',
    };
    try {
      const settingModel = (
        prisma as unknown as { institutionalSetting?: typeof prisma.institutionalSetting }
      ).institutionalSetting;
      if (settingModel) {
        const existingSetting = await settingModel.findFirst();
        if (existingSetting) {
          setting = existingSetting;
        } else {
          setting = await settingModel.create({
            data: {
              activeAcademicTerm: '2026-27 Odd Term',
              attainmentThreshold: 60.0,
              assessmentStructure: '3 Continuous Assessments, 1 Mid-Term, 1 End-Term',
            },
          });
        }
      }
    } catch {
      // Fallback to default settings if Prisma Client has not been regenerated yet
    }

    type DeptRow = {
      id?: string;
      name: string;
      code: string;
      hodId: string | null;
      hodName: string | null;
      facultyCount: number;
      courseCount: number;
      sectionCount: number;
    };

    const deptMap = new Map<string, DeptRow>();
    const codeToName = new Map<string, string>();
    const nameLowerToName = new Map<string, string>();

    const ensureDept = (rawNameOrCode: string, explicitCode?: string, explicitId?: string): DeptRow => {
      const trimmed = rawNameOrCode.trim() || 'Unassigned';
      const lower = trimmed.toLowerCase();
      const canonicalKey =
        nameLowerToName.get(lower) ?? codeToName.get(lower) ?? trimmed;

      let entry = deptMap.get(canonicalKey);
      if (!entry) {
        const derivedCode =
          explicitCode ??
          canonicalKey
            .split(/\s+/)
            .filter(Boolean)
            .map((w) => w[0])
            .join('')
            .toUpperCase()
            .slice(0, 6);
        entry = {
          id: explicitId,
          name: canonicalKey,
          code: derivedCode || 'DEPT',
          hodId: null,
          hodName: null,
          facultyCount: 0,
          courseCount: 0,
          sectionCount: 0,
        };
        deptMap.set(canonicalKey, entry);
        nameLowerToName.set(canonicalKey.toLowerCase(), canonicalKey);
        if (entry.code) {
          codeToName.set(entry.code.toLowerCase(), canonicalKey);
        }
      } else {
        if (explicitCode) {
          entry.code = explicitCode;
          codeToName.set(explicitCode.toLowerCase(), canonicalKey);
        }
        if (explicitId) {
          entry.id = explicitId;
        }
      }
      return entry;
    };

    for (const d of deptRecords) {
      ensureDept(d.name, d.code, d.id);
    }

    for (const u of users) {
      if (!u.department?.trim()) continue;
      const entry = ensureDept(u.department);
      if (u.role === 'HOD' && !entry.hodName) {
        entry.hodId = u.id;
        entry.hodName = u.fullName;
      } else if (u.role === 'FACULTY') {
        entry.facultyCount += 1;
      }
    }

    for (const c of courses) {
      if (!c.department?.trim()) continue;
      const entry = ensureDept(c.department);
      entry.courseCount += 1;
    }

    for (const s of sections) {
      if (!s.course.department?.trim()) continue;
      const entry = ensureDept(s.course.department);
      entry.sectionCount += 1;
    }

    const departments = Array.from(deptMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    return NextResponse.json({
      departments,
      setting,
    });
  } catch (error) {
    console.error('Error loading Super Admin settings:', error);
    return NextResponse.json(
      { error: 'Failed to load settings' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? '').trim();
    const code = String(body.code ?? '').trim().toUpperCase();

    if (!name || !code) {
      return NextResponse.json(
        { error: 'Department name and code are required.' },
        { status: 400 }
      );
    }

    const existing = await prisma.department.findFirst({
      where: {
        OR: [{ name }, { code }],
      },
      select: { id: true, name: true, code: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Department "${existing.name}" (${existing.code}) already exists.` },
        { status: 409 }
      );
    }

    const created = await prisma.department.create({
      data: { name, code },
    });

    return NextResponse.json({ department: created }, { status: 201 });
  } catch (error) {
    console.error('Error creating department:', error);
    return NextResponse.json(
      { error: 'Failed to create department' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const activeAcademicTerm = String(body.activeAcademicTerm ?? '').trim();
    const attainmentThreshold = Number(body.attainmentThreshold);
    const assessmentStructure = String(body.assessmentStructure ?? '').trim();

    if (!activeAcademicTerm || !assessmentStructure || Number.isNaN(attainmentThreshold)) {
      return NextResponse.json(
        { error: 'Valid academic term, threshold, and assessment structure are required.' },
        { status: 400 }
      );
    }

    if (attainmentThreshold < 0 || attainmentThreshold > 100) {
      return NextResponse.json(
        { error: 'Attainment threshold must be between 0 and 100.' },
        { status: 400 }
      );
    }

    const existing = await prisma.institutionalSetting.findFirst();

    const updated = existing
      ? await prisma.institutionalSetting.update({
          where: { id: existing.id },
          data: {
            activeAcademicTerm,
            attainmentThreshold,
            assessmentStructure,
          },
        })
      : await prisma.institutionalSetting.create({
          data: {
            activeAcademicTerm,
            attainmentThreshold,
            assessmentStructure,
          },
        });

    return NextResponse.json({ setting: updated });
  } catch (error) {
    console.error('Error updating institutional settings:', error);
    return NextResponse.json(
      { error: 'Failed to update settings' },
      { status: 500 }
    );
  }
}
