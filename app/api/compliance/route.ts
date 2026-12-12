import { NextResponse } from 'next/server';

/**
 * This endpoint intentionally does not certify compliance.
 * Runtime evidence sources, authorization, and independent verification are
 * not wired into this prototype. Returning a green compliance result would
 * be a false attestation.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: 'unverified',
      compliant: false,
      certification: 'NOT_ESTABLISHED',
      gates: {
        mfa_enforced: 'UNVERIFIED',
        dual_auth_enabled: 'UNVERIFIED',
        encryption_active: 'UNVERIFIED',
        rls_policies: 'UNVERIFIED',
        audit_logging: 'UNVERIFIED',
        state_isolation: 'UNVERIFIED',
      },
      reason: 'No live evidence adapters are connected to this endpoint.',
      timestamp: new Date().toISOString(),
    },
    { status: 503 }
  );
}

export async function POST() {
  return NextResponse.json(
    {
      compliant: false,
      certification: 'NOT_ESTABLISHED',
      error: 'Compliance checks are not implemented as live evidence-backed operations.',
    },
    { status: 501 }
  );
}
