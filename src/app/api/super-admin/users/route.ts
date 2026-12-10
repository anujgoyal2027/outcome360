import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';

export const dynamic = 'force-dynamic';

const ALLOWED_ROLES = new Set(['HOD', 'FACULTY']);

export async function GET() {
  try {
    const [users, courses] = await Promise.all([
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
    ]);

    const departmentSet = new Set<string>();
    for (const u of users) {
      if (u.department?.trim()) departmentSet.add(u.department.trim());
    }
    for (const c of courses) {
      if (c.department?.trim()) departmentSet.add(c.department.trim());
    }

    const hodCount = users.filter((u) => u.role === 'HOD').length;
    const facultyCount = users.filter((u) => u.role === 'FACULTY').length;
    const unassignedDeptCount = users.filter(
      (u) => !u.department || !u.department.trim() || u.department.trim().toLowerCase() === 'unassigned'
    ).length;

    return NextResponse.json({
      kpis: {
        totalUsers: users.length,
        hodCount,
        facultyCount,
        unassignedDeptCount,
      },
      departments: Array.from(departmentSet).sort((a, b) => a.localeCompare(b)),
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
    const department = String(body.department ?? '').trim() || 'Unassigned';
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

    const created = await prisma.user.create({
      data: {
        fullName,
        email,
        role,
        department,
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
    const department =
      body.department !== undefined ? String(body.department).trim() || 'Unassigned' : undefined;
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

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(email !== undefined ? { email } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(department !== undefined ? { department } : {}),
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
