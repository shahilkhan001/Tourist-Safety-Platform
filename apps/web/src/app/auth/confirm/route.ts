import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const acceptedOtpTypes = new Set<string>([
  'email',
  'recovery',
]);

function authErrorUrl(
  request: Request,
  reason: string,
): URL {
  const url = new URL('/auth/error', request.url);
  url.searchParams.set('reason', reason);
  return url;
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);

  const code = requestUrl.searchParams.get('code');
  const tokenHash =
    requestUrl.searchParams.get('token_hash');
  const type = requestUrl.searchParams.get('type');
  const flow = requestUrl.searchParams.get('flow');

  const client = await createServerSupabaseClient();

  if (!client) {
    return NextResponse.redirect(
      authErrorUrl(request, 'configuration'),
    );
  }

  let accessToken: string | null = null;

  if (
    tokenHash &&
    type &&
    acceptedOtpTypes.has(type)
  ) {
    const { data, error } =
      await client.auth.verifyOtp({
        token_hash: tokenHash,
        type: type as EmailOtpType,
      });

    if (error) {
      return NextResponse.redirect(
        authErrorUrl(request, 'verification'),
      );
    }

    accessToken =
      data.session?.access_token ?? null;
  } else if (code) {
    const { data, error } =
      await client.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        authErrorUrl(request, 'verification'),
      );
    }

    accessToken =
      data.session?.access_token ?? null;
  } else {
    return NextResponse.redirect(
      authErrorUrl(request, 'missing-token'),
    );
  }

  if (!accessToken) {
    return NextResponse.redirect(
      authErrorUrl(request, 'session'),
    );
  }

  if (flow === 'android-signup') {
    const { error } = await client.auth.signOut();

    if (error) {
      return NextResponse.redirect(
        authErrorUrl(request, 'session-cleanup'),
      );
    }

    return NextResponse.redirect(
      new URL('/auth/verified/android', request.url),
    );
  }

  if (flow === 'recovery') {
    return NextResponse.redirect(
      new URL('/auth/reset-password', request.url),
    );
  }

  if (flow === 'signup') {
    const { error } = await client.auth.signOut();

    if (error) {
      return NextResponse.redirect(
        authErrorUrl(request, 'session-cleanup'),
      );
    }

    return NextResponse.redirect(
      new URL('/auth/verified', request.url),
    );
  }

  return NextResponse.redirect(
    new URL('/', request.url),
  );
}
