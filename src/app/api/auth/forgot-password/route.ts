import { NextResponse } from 'next/server';
import { randomBytes, randomUUID } from 'crypto';
import nodemailer from 'nodemailer';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email ?? '').trim().toLowerCase();

    if (!email) {
      return NextResponse.json({ error: 'Email is required.' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullName: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'No account found with this registered email.' },
        { status: 404 }
      );
    }

    const cleanEnv = (val?: string) =>
      (val ?? '').trim().replace(/^['"]|['"]$/g, '');

    const smtpUser = cleanEnv(process.env.SMTP_USER);
    const smtpPass = cleanEnv(process.env.SMTP_PASS).replace(/\s+/g, '');
    const smtpHost = cleanEnv(process.env.SMTP_HOST) || 'smtp.gmail.com';
    const smtpPort = Number(cleanEnv(process.env.SMTP_PORT) || '587');
    const smtpFrom = cleanEnv(process.env.SMTP_FROM) || `Outcome360 <${smtpUser}>`;

    if (!smtpUser || !smtpPass) {
      return NextResponse.json(
        { error: 'Email service is not configured. Please add SMTP credentials in .env.' },
        { status: 503 }
      );
    }

    const token = randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    const resetModel = (prisma as unknown as { passwordResetToken?: typeof prisma.passwordResetToken })
      .passwordResetToken;

    if (resetModel) {
      await resetModel.deleteMany({
        where: { email: user.email, usedAt: null },
      });
      await resetModel.create({
        data: {
          token,
          email: user.email,
          expiresAt,
        },
      });
    } else {
      await prisma.$executeRaw`DELETE FROM PasswordResetToken WHERE email = ${user.email} AND usedAt IS NULL`;
      const id = randomUUID();
      await prisma.$executeRaw`INSERT INTO PasswordResetToken (id, token, email, expiresAt, createdAt) VALUES (${id}, ${token}, ${user.email}, ${expiresAt.toISOString()}, ${new Date().toISOString()})`;
    }

    const originHeader = req.headers.get('origin')?.trim();
    const forwardedHost = req.headers.get('x-forwarded-host')?.trim() || req.headers.get('host')?.trim();
    const forwardedProto = req.headers.get('x-forwarded-proto')?.trim() || (forwardedHost?.includes('localhost') ? 'http' : 'https');
    const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : '';

    const appUrl = (
      cleanEnv(process.env.NEXT_PUBLIC_APP_URL) ||
      originHeader ||
      (forwardedHost ? `${forwardedProto}://${forwardedHost}` : '') ||
      vercelUrl ||
      'http://localhost:3000'
    ).replace(/\/+$/, '');
    const resetLink = `${appUrl}/reset-password?token=${token}`;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    try {
      await transporter.sendMail({
        from: smtpFrom,
        to: user.email,
        subject: 'Outcome360 • Password Reset Request',
        text: `Hello ${user.fullName},\n\nWe received a request to reset your Outcome360 account password.\n\nReset your password using this link (valid for 1 hour):\n${resetLink}\n\nIf you did not request this, you can safely ignore this email.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a; margin-top: 0;">Outcome360 Password Reset</h2>
            <p style="color: #475569; font-size: 14px; line-height: 1.6;">
              Hello <strong>${user.fullName}</strong>,
            </p>
            <p style="color: #475569; font-size: 14px; line-height: 1.6;">
              We received a request to reset your Outcome360 account password. Click the button below to set a new password (valid for 1 hour):
            </p>
            <p style="margin: 24px 0;">
              <a href="${resetLink}" style="display: inline-block; background-color: #F15A24; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 20px; border-radius: 10px;">
                Reset Password
              </a>
            </p>
            <p style="color: #64748b; font-size: 12px; line-height: 1.5;">
              If you did not request this, you can safely ignore this email.
            </p>
          </div>
        `,
      });
    } catch (mailErr) {
      // Remove the unsent token so no orphaned token remains
      if (resetModel) {
        await resetModel.deleteMany({ where: { token } });
      } else {
        await prisma.$executeRaw`DELETE FROM PasswordResetToken WHERE token = ${token}`;
      }
      throw mailErr;
    }

    return NextResponse.json({
      message: 'A password reset link has been sent to your registered email address.',
    });
  } catch (error) {
    console.error('Error sending password reset email:', error);
    const message =
      error instanceof Error && error.message
        ? `Unable to send reset email: ${error.message}`
        : 'Unable to send reset email. Please try again later.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
