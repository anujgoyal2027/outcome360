import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyPassword } from '@/lib/password';

export const dynamic = 'force-dynamic';

const DEMO_PRESETS = {
  FACULTY: {
    aliases: ['faculty', 'anuj', 'anujgoyal226@gmail.com'],
    email: 'anujgoyal226@gmail.com',
    pass: 'Faculty@123',
    defaultName: 'Course Faculty (CSE)',
    target: '/faculty/dashboard',
  },
  HOD: {
    aliases: ['hod', 'hod.cse@lpu.in'],
    email: 'hod.cse@lpu.in',
    pass: 'Hod@123',
    defaultName: 'HOD Office (CSE Department)',
    target: '/hod/dashboard',
  },
  ADMIN: {
    aliases: ['admin@outcome360.edu', 'admin'],
    email: 'admin@outcome360.edu',
    pass: 'Admin@123',
    defaultName: 'Super Admin',
    target: '/super-admin/dashboard',
  },
} as const;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawUserId = String(body.userId ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const selectedPanel = String(body.selectedPanel ?? '').trim();

    if (!rawUserId || !password) {
      return NextResponse.json(
        { error: 'Please enter your University User ID and Password.' },
        { status: 400 }
      );
    }

    // 1. Check Super Admin preset
    if (
      DEMO_PRESETS.ADMIN.aliases.includes(rawUserId as never) &&
      password === DEMO_PRESETS.ADMIN.pass
    ) {
      return NextResponse.json({
        user: {
          id: DEMO_PRESETS.ADMIN.email,
          fullName: DEMO_PRESETS.ADMIN.defaultName,
          role: 'ADMIN',
        },
        target: DEMO_PRESETS.ADMIN.target,
      });
    }

    // 2. Map demo aliases to canonical email when checking Prisma
    const lookupEmail =
      rawUserId === 'hod'
        ? DEMO_PRESETS.HOD.email
        : rawUserId === 'faculty' || rawUserId === 'anuj'
        ? DEMO_PRESETS.FACULTY.email
        : rawUserId;

    const dbUser = await prisma.user.findUnique({
      where: { email: lookupEmail },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        department: true,
        passwordHash: true,
      },
    });

    if (dbUser) {
      const hasCustomPassword = Boolean(dbUser.passwordHash);
      const isPasswordValid = hasCustomPassword
        ? verifyPassword(password, dbUser.passwordHash!)
        : (dbUser.role === 'HOD' &&
            DEMO_PRESETS.HOD.aliases.includes(rawUserId as never) &&
            password === DEMO_PRESETS.HOD.pass) ||
          (dbUser.role === 'FACULTY' &&
            DEMO_PRESETS.FACULTY.aliases.includes(rawUserId as never) &&
            password === DEMO_PRESETS.FACULTY.pass);

      if (!isPasswordValid) {
        return NextResponse.json(
          { error: 'Invalid credentials. Please check your User ID and Password.' },
          { status: 401 }
        );
      }

      // Enforce panel match if selectedPanel was provided
      const expectedRole =
        selectedPanel === 'Admin Panel'
          ? 'ADMIN'
          : selectedPanel === 'HOD Panel'
          ? 'HOD'
          : selectedPanel === 'Faculty Panel'
          ? 'FACULTY'
          : null;

      if (expectedRole && dbUser.role !== expectedRole) {
        return NextResponse.json(
          {
            error: `This account is registered as ${dbUser.role}. Please select the ${
              dbUser.role === 'HOD' ? 'HOD Panel' : 'Faculty Panel'
            }.`,
          },
          { status: 403 }
        );
      }

      const target =
        dbUser.role === 'HOD'
          ? '/hod/dashboard'
          : dbUser.role === 'ADMIN'
          ? '/super-admin/dashboard'
          : '/faculty/dashboard';

      return NextResponse.json({
        user: {
          id: dbUser.email,
          fullName: dbUser.fullName,
          role: dbUser.role,
          department: dbUser.department,
        },
        target,
      });
    }

    // 3. Fallback for demo HOD/Faculty aliases if not in DB
    if (
      DEMO_PRESETS.HOD.aliases.includes(rawUserId as never) &&
      password === DEMO_PRESETS.HOD.pass
    ) {
      return NextResponse.json({
        user: {
          id: DEMO_PRESETS.HOD.email,
          fullName: DEMO_PRESETS.HOD.defaultName,
          role: 'HOD',
        },
        target: DEMO_PRESETS.HOD.target,
      });
    }

    if (
      DEMO_PRESETS.FACULTY.aliases.includes(rawUserId as never) &&
      password === DEMO_PRESETS.FACULTY.pass
    ) {
      return NextResponse.json({
        user: {
          id: DEMO_PRESETS.FACULTY.email,
          fullName: DEMO_PRESETS.FACULTY.defaultName,
          role: 'FACULTY',
        },
        target: DEMO_PRESETS.FACULTY.target,
      });
    }

    return NextResponse.json(
      { error: 'Invalid credentials. Please select a panel preset or verify your User ID and Password.' },
      { status: 401 }
    );
  } catch (error) {
    console.error('Error in POST /api/auth/login:', error);
    return NextResponse.json(
      { error: 'Unable to complete sign in. Please try again.' },
      { status: 500 }
    );
  }
}
