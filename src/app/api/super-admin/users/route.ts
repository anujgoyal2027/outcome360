import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';

export const dynamic = 'force-dynamic';

const ALLOWED_ROLES = new Set(['HOD', 'FACULTY']);

type DeptLookupRow = {
  id: string;
  name: string;
  code: string;
};

async function getAllDepartmentRecords(): Promise<DeptLookupRow[]> {
  try {
    const deptModel = (prisma as unknown as { department?: typeof prisma.department }).department;
    if (deptModel) {
      return await deptModel.findMany({
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
      });
    }
  } catch {
    // ignore if client isn't regenerated locally
  }
  return [];
}

async function resolveDepartment(input: string): Promise<{
  departmentName: string;
  matchedDept: DeptLookupRow | null;
}> {
  const trimmed = input.trim();
  if (!trimmed) {
    return { departmentName: 'Unassigned', matchedDept: null };
  }
  const records = await getAllDepartmentRecords();
  const lower = trimmed.toLowerCase();
  const matched =
    records.find(
      (d) =>
        d.id === trimmed ||
        d.code.toLowerCase() === lower ||
        d.name.toLowerCase() === lower
    ) ?? null;

  return {
    departmentName: matched ? matched.name : trimmed,
    matchedDept: matched,
  };
}

export async function GET() {
  try {
    const [users, courses, deptRecords] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: { in: ['HOD', 'FACULTY'] },
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          department: true,
          createdAt: true,
        },
        orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
      }),
      prisma.course.findMany({
        select: { department: true },
      }),
      getAllDepartmentRecords(),
    ]);

    const deptCodeByLowerName = new Map<string, string>();
    const departmentSet = new Set<string>();

    for (const d of deptRecords) {
      departmentSet.add(d.name);
      deptCodeByLowerName.set(d.name.toLowerCase(), d.code);
    }
    for (const u of users) {
      if (u.department?.trim()) {
        const matched = deptRecords.find(
          (d) =>
            d.code.toLowerCase() === u.department.trim().toLowerCase() ||
            d.name.toLowerCase() === u.department.trim().toLowerCase()
        );
        departmentSet.add(matched ? matched.name : u.department.trim());
      }
    }
    for (const c of courses) {
      if (c.department?.trim()) departmentSet.add(c.department.trim());
    }

    const hodCount = users.filter((u) => u.role === 'HOD').length;
    const facultyCount = users.filter((u) => u.role === 'FACULTY').length;
    const unassignedDeptCount = users.filter(
      (u) => !u.department || !u.department.trim() || u.department.trim().toLowerCase() === 'unassigned'
    ).length;

    const departments = Array.from(departmentSet).sort((a, b) => a.localeCompare(b));
    const departmentOptions = departments.map((name) => ({
      name,
      code: deptCodeByLowerName.get(name.toLowerCase()) ?? '',
    }));

    return NextResponse.json({
      kpis: {
        totalUsers: users.length,
        hodCount,
        facultyCount,
        unassignedDeptCount,
      },
      departments,
      departmentOptions,
      users,
    });
  } catch (error) {
    console.error('Error loading Super Admin users:', error);
    return NextResponse.json(
      { error: 'Failed to load users directory' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const role = String(body.role ?? 'FACULTY').trim().toUpperCase();
    const rawDept = String(body.departmentId ?? body.department ?? '').trim();
    const password = String(body.password ?? '').trim();

    if (!fullName || !email) {
      return NextResponse.json(
        { error: 'Full name and email are required.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_ROLES.has(role)) {
      return NextResponse.json(
        { error: 'Role must be HOD or FACULTY.' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: `A user with email "${email}" already exists.` },
        { status: 409 }
      );
    }

    const { departmentName } = await resolveDepartment(rawDept);

    const created = await prisma.user.create({
      data: {
        fullName,
        email,
        role,
        department: departmentName,
        ...(password ? { passwordHash: hashPassword(password) } : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        department: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json(
      { error: 'Failed to create user' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const id = String(body.id ?? '').trim();
    const email =
      body.email !== undefined ? String(body.email).trim().toLowerCase() : undefined;
    const role = body.role !== undefined ? String(body.role).trim().toUpperCase() : undefined;
    const rawDeptInput =
      body.departmentId !== undefined
        ? String(body.departmentId)
        : body.department !== undefined
        ? String(body.department)
        : undefined;
    const password = body.password !== undefined ? String(body.password).trim() : '';

    if (!id) {
      return NextResponse.json({ error: 'User ID is required.' }, { status: 400 });
    }

    if (email !== undefined) {
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
      }
      const duplicate = await prisma.user.findFirst({
        where: { email, NOT: { id } },
        select: { id: true },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: `A user with email "${email}" already exists.` },
          { status: 409 }
        );
      }
    }

    if (role !== undefined && !ALLOWED_ROLES.has(role)) {
      return NextResponse.json(
        { error: 'Role must be HOD or FACULTY.' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const resolvedDept =
      rawDeptInput !== undefined ? await resolveDepartment(rawDeptInput) : null;

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(email !== undefined ? { email } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(resolvedDept ? { department: resolvedDept.departmentName } : {}),
        ...(password ? { passwordHash: hashPassword(password) } : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        department: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json(
      { error: 'Failed to update user' },
      { status: 500 }
    );
  }
}
