import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import { createServerClient } from '@/lib/supabase';

/**
 * Verify the caller's Supabase access token server-side.
 *
 * Middleware only checks that a session cookie is PRESENT; it cannot verify a
 * JWT. Any route that writes with the service-role client or creates a payment
 * artifact must call this first. Fails closed: missing token, a token Supabase
 * rejects, or a verifier error all return 401 and nothing else runs.
 */
export async function requireUser(
  request: NextRequest,
): Promise<{ userId: string } | NextResponse> {
  const header = request.headers.get('authorization') ?? '';
  const bearer = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  const token =
    bearer ||
    request.cookies.get('sb-access-token')?.value ||
    request.cookies.get('supabase-auth-token')?.value ||
    '';

  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { data, error } = await createServerClient().auth.getUser(token);
    const userId = data?.user?.id;
    if (error || !userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return { userId };
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
