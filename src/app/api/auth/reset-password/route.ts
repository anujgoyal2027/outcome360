import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/password';

export const dynamic = 'force-dynamic';

type TokenRow = {
  id: string;
  token: string;
  email: string;
  expiresAt: Date | string;
  usedAt: Date | string | null;
};

async function findToken(token: string): Promise<TokenRow | null> {
  const resetModel = (prisma as unknown as { passwordResetToken?: typeof prisma.passwordResetToken })
    .passwordResetToken;

  if (resetModel) {
    return resetModel.findUnique({ where: { token } });
  }

  const rows = await prisma.$queryRaw<TokenRow[]>`
    SELECT id, token, email, expiresAt, usedAt FROM PasswordResetToken WHERE token = ${token} LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const token = String(searchParams.get('token') ?? '').trim();

    if (!token) {
      return NextResponse.json({ valid: false, error: 'Missing reset token.' }, { status: 400 });
    }

    const record = await findToken(token);

    if (!record || record.usedAt !== null || new Date(record.expiresAt) < new Date()) {
      return NextResponse.json(
        { valid: false, error: 'Reset link is invalid or has expired.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ valid: true, email: record.email });
  } catch (error) {
    console.error('Error validating reset token:', error);
    return NextResponse.json({ valid: false, error: 'Failed to validate token.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const token = String(body.token ?? '').trim();
    const password = String(body.password ?? '').trim();

    if (!token || !password) {
      return NextResponse.json(
        { error: 'Token and new password are required.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const record = await findToken(token);

    if (!record || record.usedAt !== null || new Date(record.expiresAt) < new Date()) {
      return NextResponse.json(
        { error: 'Reset link is invalid or has expired.' },
        { status: 400 }
      );
    }

    const hashed = hashPassword(password);
    const now = new Date();
    const resetModel = (prisma as unknown as { passwordResetToken?: typeof prisma.passwordResetToken })
      .passwordResetToken;

    if (resetModel) {
      await prisma.$transaction([
        prisma.user.update({
          where: { email: record.email },
          data: { passwordHash: hashed },
        }),
        resetModel.update({
          where: { id: record.id },
          data: { usedAt: now },
        }),
      ]);
    } else {
      await prisma.$executeRaw`UPDATE User SET passwordHash = ${hashed} WHERE email = ${record.email}`;
      await prisma.$executeRaw`UPDATE PasswordResetToken SET usedAt = ${now.toISOString()} WHERE id = ${record.id}`;
    }

    return NextResponse.json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Error resetting password:', error);
    return NextResponse.json({ error: 'Failed to reset password.' }, { status: 500 });
  }
}
