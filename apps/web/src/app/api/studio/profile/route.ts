import { NextRequest, NextResponse } from 'next/server';
import { defaultAuthEngine } from '@waims/db';
import { requireUser } from '../../../../lib/api-auth';

export async function GET(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) {
    return auth.response;
  }

  const user = defaultAuthEngine.getUser(auth.user.id);
  return NextResponse.json({
    success: true,
    user: {
      id: auth.user.id,
      name: user?.name ?? auth.user.name,
      email: user?.email ?? auth.user.email,
      role: user?.role ?? auth.user.role,
      mobile: user?.mobile ?? '',
      about: user?.about ?? '',
      achievements: user?.achievements ?? '',
      designation: user?.designation ?? '',
      institution: user?.institution ?? '',
      orcidId: user?.orcidId ?? '',
      googleScholarId: user?.googleScholarId ?? '',
      websiteUrl: user?.websiteUrl ?? '',
      twoFactorEnabled: Boolean(user?.twoFactorEnabled),
      emailVerified: Boolean(user?.emailVerified),
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = requireUser(req);
  if ('response' in auth) {
    return auth.response;
  }

  try {
    const body = await req.json().catch(() => ({}));
    const {
      name,
      email,
      mobile,
      about,
      achievements,
      designation,
      institution,
      orcidId,
      googleScholarId,
      websiteUrl,
      currentPassword,
      newPassword,
    } = body;

    // Handle password change if provided
    if (newPassword) {
      const pwdRes = defaultAuthEngine.changePassword(
        auth.user.id,
        currentPassword,
        newPassword
      );
      if (!pwdRes.ok) {
        return NextResponse.json(
          { success: false, error: pwdRes.error || 'Password update failed' },
          { status: 400 }
        );
      }
    }

    // Update profile info
    const updated = defaultAuthEngine.updateProfile(auth.user.id, {
      name,
      email,
      mobile,
      about,
      achievements,
      designation,
      institution,
      orcidId,
      googleScholarId,
      websiteUrl,
    });

    return NextResponse.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        mobile: updated.mobile ?? '',
        about: updated.about ?? '',
        achievements: updated.achievements ?? '',
        designation: updated.designation ?? '',
        institution: updated.institution ?? '',
        orcidId: updated.orcidId ?? '',
        googleScholarId: updated.googleScholarId ?? '',
        websiteUrl: updated.websiteUrl ?? '',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update profile' },
      { status: 500 }
    );
  }
}
