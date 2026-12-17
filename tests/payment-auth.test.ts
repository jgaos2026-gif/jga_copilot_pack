/**
 * Regression: AVA/Stitch must not create money-moving artifacts for an
 * unauthenticated caller (hark/harden-2026-12-17, finding STITCH-PAY-01).
 *
 * Before the fix, middleware only checked that an `sb-access-token` cookie
 * EXISTED (any value), and POST /api/payments/stripe-link never verified the
 * caller, then wrote `transactions` / `projects` with the service-role client.
 * Network boundaries (Stripe, Supabase) are mocked; nothing leaves the sandbox.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const createLink = vi.fn();
const getUser = vi.fn();
const insert = vi.fn();
const update = vi.fn();

vi.mock('@/lib/billing/stripe-payment-link', () => ({
  createStripePaymentLink: (...a: unknown[]) => createLink(...a),
}));
vi.mock('@/lib/supabase', () => ({
  createServerClient: () => ({
    auth: { getUser: (t: string) => getUser(t) },
    from: () => ({
      insert: (...a: unknown[]) => { insert(...a); return Promise.resolve({ error: null }); },
      update: (...a: unknown[]) => { update(...a); return { eq: () => Promise.resolve({ error: null }) }; },
    }),
  }),
}));

import { POST } from '@/app/api/payments/stripe-link/route';
import { middleware } from '@/middleware';

const body = JSON.stringify({
  project_id: '11111111-1111-4111-8111-111111111111',
  amount: 500,
  payment_stage: 'deposit',
});

function req(headers: Record<string, string> = {}) {
  return new NextRequest('http://localhost/api/payments/stripe-link', {
    method: 'POST', body, headers: { 'content-type': 'application/json', ...headers },
  });
}

beforeEach(() => {
  createLink.mockReset().mockResolvedValue({ url: 'https://pay.example/x', paymentLinkId: 'plink_1', processor: 'stripe', paymentStage: 'deposit' });
  getUser.mockReset().mockResolvedValue({ data: { user: null }, error: { message: 'invalid JWT' } });
  insert.mockReset(); update.mockReset();
});

describe('POST /api/payments/stripe-link authentication', () => {
  it('refuses a caller with no credentials and creates nothing', async () => {
    const res = await POST(req());
    expect(res.status).toBe(401);
    expect(createLink).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses a forged cookie value that Supabase does not verify', async () => {
    const res = await POST(req({ cookie: 'sb-access-token=forged' }));
    expect(res.status).toBe(401);
    expect(getUser).toHaveBeenCalledWith('forged');
    expect(createLink).not.toHaveBeenCalled();
  });

  it('refuses a forged bearer token', async () => {
    const res = await POST(req({ authorization: 'Bearer forged' }));
    expect(res.status).toBe(401);
    expect(createLink).not.toHaveBeenCalled();
  });

  it('fails closed when the verifier itself errors', async () => {
    getUser.mockRejectedValue(new Error('network down'));
    const res = await POST(req({ authorization: 'Bearer anything' }));
    expect(res.status).toBe(401);
    expect(createLink).not.toHaveBeenCalled();
  });

  it('allows a token Supabase verifies', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
    const res = await POST(req({ authorization: 'Bearer good' }));
    expect(res.status).toBe(201);
    expect(createLink).toHaveBeenCalledTimes(1);
  });
});

describe('middleware cookie presence is not authentication', () => {
  it('documents that middleware lets any cookie value through (route must verify)', () => {
    const r = middleware(new NextRequest('http://localhost/api/payments/stripe-link', {
      headers: { cookie: 'sb-access-token=forged' },
    }));
    // Middleware cannot verify a Supabase JWT without a network call; it only
    // gates on presence. This is why the route-level check above is required.
    expect(r.headers.get('location')).toBeNull();
  });
});
