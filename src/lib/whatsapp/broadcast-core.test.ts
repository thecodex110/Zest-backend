import { beforeEach, describe, it, expect, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  createBroadcast,
  deliverBroadcast,
  finalizeBroadcastStatus,
  BroadcastError,
  type BroadcastPlan,
} from './broadcast-core';

// Contact resolution and token decryption are exercised elsewhere — stub
// them so these tests focus on the persistence boundary.
vi.mock('@/lib/whatsapp/encryption', () => ({
  decrypt: () => 'plain-access-token',
}));
vi.mock('@/lib/contacts/bulk', () => ({
  findOrCreateContactIds: vi.fn(
    async (_db: unknown, _acc: string, _user: string, phones: string[]) =>
      new Map(phones.map((phone) => [phone, 'c1'])),
  ),
}));
const send = vi.hoisted(() => vi.fn());
vi.mock('@/lib/whatsapp/meta-api', () => ({ sendTemplateMessage: send }));

// These assertions all fire in the pure validation prologue, before
// any Supabase call — a bare stub is enough.
const db = {} as SupabaseClient;

describe('createBroadcast validation', () => {
  it('rejects a missing template_name', async () => {
    await expect(
      createBroadcast(db, 'acc', 'user', {
        templateName: '',
        recipients: [{ to: '+14155550123' }],
      })
    ).rejects.toMatchObject({ code: 'bad_request', status: 400 });
  });

  it('rejects an empty recipient list', async () => {
    await expect(
      createBroadcast(db, 'acc', 'user', {
        templateName: 'promo',
        recipients: [],
      })
    ).rejects.toBeInstanceOf(BroadcastError);
  });

  it('rejects more than 1000 recipients', async () => {
    const recipients = Array.from({ length: 1001 }, () => ({
      to: '+14155550123',
    }));
    await expect(
      createBroadcast(db, 'acc', 'user', { templateName: 'promo', recipients })
    ).rejects.toMatchObject({ status: 400 });
  });
});

// Build a Supabase-shaped mock that gets createBroadcast past its config +
// template lookups and into persistence. `rpcResult` is what the atomic
// create_broadcast_with_recipients RPC returns.
function makeDb(rpcResult: { data: unknown; error: unknown }) {
  const calls = {
    rpc: [] as { name: string; args: unknown }[],
    // Incremented if the OLD non-atomic path (a direct broadcasts /
    // broadcast_recipients insert) is ever reached — it must not be.
    usedDirectInsert: 0,
  };
  const database = {
    from(table: string) {
      if (table === 'whatsapp_config') {
        const cfgChain: Record<string, unknown> = {
          select: () => cfgChain,
          eq: () => cfgChain,
          order: () => cfgChain,
          limit: () =>
            Promise.resolve({
              data: [{ phone_number_id: 'pn-1', access_token: 'enc' }],
              error: null,
            }),
          single: () =>
            Promise.resolve({
              data: { phone_number_id: 'pn-1', access_token: 'enc' },
              error: null,
            }),
        };
        return cfgChain;
      }
      if (table === 'message_templates') {
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        };
        return chain;
      }
      if (table === 'broadcasts' || table === 'broadcast_recipients') {
        calls.usedDirectInsert++;
        return {
          insert: () => ({
            select: () => ({
              single: () =>
                Promise.resolve({ data: { id: 'orphan' }, error: null }),
            }),
          }),
        };
      }
      throw new Error(`unexpected table: ${table}`);
    },
    rpc(name: string, args: unknown) {
      calls.rpc.push({ name, args });
      return Promise.resolve(rpcResult);
    },
  } as unknown as SupabaseClient;
  return { db: database, calls };
}

describe('createBroadcast recipient validation (#586)', () => {
  it('counts a recipient without a leading + as rejected instead of sending it abroad', async () => {
    const { db } = makeDb({
      data: [{ broadcast_id: 'b-1', recipient_id: 'r-1', contact_id: 'c1' }],
      error: null,
    });

    const plan = await createBroadcast(db, 'acc', 'user', {
      templateName: 'promo',
      recipients: [
        { to: '4155551212' }, // US national → Meta would read +41 (Switzerland)
        { to: '14155550123' }, // country code but no + — indistinguishable
        { to: '+14155550123' },
      ],
    });

    expect(plan.rejected).toBe(2);
    expect(plan.planned).toEqual([
      { recipientRowId: 'r-1', phone: '14155550123', params: [] },
    ]);
  });

  it('counts recipients that resolve to an already-listed contact as duplicates', async () => {
    const { db } = makeDb({
      data: [{ broadcast_id: 'b-1', recipient_id: 'r-1', contact_id: 'c1' }],
      error: null,
    });

    const plan = await createBroadcast(db, 'acc', 'user', {
      templateName: 'promo',
      recipients: [
        { to: '+14155550123', params: ['first'] },
        { to: '+1 415 555 0123', params: ['second'] },
        { to: 'invalid' },
      ],
    });

    expect(plan.rejected).toBe(1);
    expect(plan.duplicates).toBe(1);
    expect(plan.planned).toEqual([
      { recipientRowId: 'r-1', phone: '14155550123', params: ['first'] },
    ]);
  });

  it('fails the whole request when no recipient carries a country code', async () => {
    const { db, calls } = makeDb({ data: [], error: null });
    await expect(
      createBroadcast(db, 'acc', 'user', {
        templateName: 'promo',
        recipients: [{ to: '4155551212' }],
      })
    ).rejects.toMatchObject({ code: 'bad_request', status: 400 });
    expect(calls.rpc).toHaveLength(0);
  });
});

describe('createBroadcast atomicity (#370)', () => {
  it('creates parent + recipients through the atomic RPC, never a bare parent insert', async () => {
    const { db, calls } = makeDb({
      data: [{ broadcast_id: 'b-1', recipient_id: 'r-1', contact_id: 'c1' }],
      error: null,
    });

    const plan = await createBroadcast(db, 'acc', 'user', {
      templateName: 'promo',
      recipients: [{ to: '+14155550123' }],
    });

    expect(calls.rpc).toHaveLength(1);
    expect(calls.rpc[0].name).toBe('create_broadcast_with_recipients');
    expect(calls.usedDirectInsert).toBe(0);
    expect(calls.rpc[0].args).toMatchObject({ p_phone_number_id: 'pn-1' });
    expect(plan.broadcastId).toBe('b-1');
    expect(plan.planned).toEqual([
      { recipientRowId: 'r-1', phone: '14155550123', params: [] },
    ]);
  });

  it('sends one params array per contact, even for a single-variable template', async () => {
    const { db, calls } = makeDb({
      data: [{ broadcast_id: 'b-1', recipient_id: 'r-1', contact_id: 'c1' }],
      error: null,
    });

    await createBroadcast(db, 'acc', 'user', {
      templateName: 'promo',
      recipients: [{ to: '+14155550123', params: ['Ann'] }],
    });

    const args = calls.rpc[0].args as {
      p_contact_ids: string[];
      p_template_params: unknown;
    };
    expect(args.p_contact_ids).toEqual(['c1']);
    expect(args.p_template_params).toEqual([['Ann']]);
  });

  it('throws and leaves no orphaned parent when the atomic create fails', async () => {
    const { db, calls } = makeDb({
      data: null,
      error: { message: 'recipient insert failed' },
    });

    await expect(
      createBroadcast(db, 'acc', 'user', {
        templateName: 'promo',
        recipients: [{ to: '+14155550123' }],
      })
    ).rejects.toBeInstanceOf(BroadcastError);

    // The RPC was the only persistence attempt; because it runs both
    // inserts in a single transaction, its failure rolls the parent back —
    // there is no separate parent insert that could survive as an orphan.
    expect(calls.rpc).toHaveLength(1);
    expect(calls.usedDirectInsert).toBe(0);
  });
});

// ============================================================
// Terminal status (#472). Derived from the recipient rows, not from a
// counter local to one delivery pass — a resume only sends the
// leftovers, so "nothing sent this pass" must not condemn a campaign
// that already delivered hundreds.
// ============================================================

function statusDb(
  counts: Record<string, number>,
  total: number,
  writes: { update?: Record<string, unknown> },
) {
  return {
    from(table: string) {
      let status: string | null = null;
      const b: Record<string, unknown> = {
        select: () => b,
        eq: (col: string, val: unknown) => {
          if (col === 'status') status = val as string;
          return b;
        },
        update: (row: Record<string, unknown>) => {
          if (table === 'broadcasts') writes.update = row;
          return b;
        },
        then: (resolve: (r: { count: number; error: null }) => unknown) =>
          resolve({
            count: status === null ? total : (counts[status] ?? 0),
            error: null,
          }),
      };
      return b;
    },
  } as unknown as SupabaseClient;
}

describe('deliverBroadcast', () => {
  const plan = (size: number): BroadcastPlan => ({
    broadcastId: 'b-1',
    accountId: 'acc',
    templateName: 'promo',
    templateLanguage: 'en_US',
    phoneNumberId: 'pn-1',
    accessToken: 'tok',
    templateRow: null,
    planned: Array.from({ length: size }, (_, i) => ({
      recipientRowId: `r-${i}`,
      phone: `1415555${String(i).padStart(4, '0')}`,
      params: [`p-${i}`],
    })),
    rejected: 0,
  });

  /** `broadcast_recipients` kept in memory; `failSaves` breaks its writes. */
  function deliveryDb(size: number, failSaves = false) {
    const rows = new Map(
      Array.from({ length: size }, (_, i) => [
        `r-${i}`,
        { status: 'pending' } as Record<string, unknown>,
      ]),
    );
    const broadcast: Record<string, unknown> = { status: 'sending' };
    const from = (table: string) => {
      let patch: Record<string, unknown> | null = null;
      const filters: Record<string, unknown> = {};
      const b: Record<string, unknown> = {
        select: () => b,
        update: (row: Record<string, unknown>) => {
          patch = row;
          return b;
        },
        eq: (col: string, val: unknown) => {
          filters[col] = val;
          return b;
        },
        in: () => b,
        then: (resolve: (r: unknown) => unknown) => {
          if (patch && table === 'broadcasts') Object.assign(broadcast, patch);
          if (patch && table === 'broadcast_recipients') {
            if (failSaves) return resolve({ error: { message: 'db down' } });
            Object.assign(rows.get(filters.id as string)!, patch);
          }
          const count = [...rows.values()].filter(
            (r) => !filters.status || r.status === filters.status,
          ).length;
          return resolve({ count, error: null });
        },
      };
      return b;
    };
    return { db: { from } as unknown as SupabaseClient, rows, broadcast };
  }

  beforeEach(() => {
    send.mockReset();
    send.mockImplementation(async ({ to }: { to: string }) => ({ messageId: `wamid.${to}` }));
  });

  it('sends to everybody once, several at a time, and records each result', async () => {
    let running = 0;
    let most = 0;
    send.mockImplementation(async ({ to }: { to: string }) => {
      most = Math.max(most, ++running);
      await new Promise((r) => setTimeout(r, 1));
      running--;
      if (to === '14155550003') throw new Error('blocked');
      return { messageId: `wamid.${to}` };
    });
    const { db, rows, broadcast } = deliveryDb(25);
    await deliverBroadcast(db, plan(25));

    expect(send).toHaveBeenCalledTimes(25);
    expect(most).toBeGreaterThan(1);
    expect(rows.get('r-0')).toMatchObject({ status: 'sent', whatsapp_message_id: 'wamid.14155550000' });
    expect(rows.get('r-3')).toMatchObject({ status: 'failed', error_message: 'blocked' });
    expect(broadcast.status).toBe('sent');
  });

  it('stops sending when results cannot be saved', async () => {
    vi.useFakeTimers();
    const { db, broadcast } = deliveryDb(200, true);
    const run = expect(deliverBroadcast(db, plan(200))).rejects.toThrow('db down');
    await vi.runAllTimersAsync();
    await run;
    vi.useRealTimers();
    expect(send.mock.calls.length).toBeLessThanOrEqual(10);
    expect(broadcast.status).toBe('sending');
  });

  it('leaves the rest pending once its time is up', async () => {
    const { db, rows, broadcast } = deliveryDb(3);
    await deliverBroadcast(db, plan(3), Date.now() - 1);
    expect(send).not.toHaveBeenCalled();
    expect([...rows.values()].every((r) => r.status === 'pending')).toBe(true);
    expect(broadcast.status).toBe('sending');
  });

  it('sends the header picture chosen for the campaign', async () => {
    const { db } = deliveryDb(1);
    await deliverBroadcast(db, { ...plan(1), headerMediaUrl: 'https://cdn.test/a.png' });
    expect(send.mock.calls[0][0].messageParams).toEqual({ headerMediaUrl: 'https://cdn.test/a.png' });
  });
});

describe('finalizeBroadcastStatus', () => {
  it('changes nothing when the recipients cannot be counted', async () => {
    const update = vi.fn();
    const b: Record<string, unknown> = {
      select: () => b,
      eq: () => b,
      update,
      then: (resolve: (r: unknown) => unknown) =>
        resolve({ count: null, error: { message: 'timeout' } }),
    };
    await expect(
      finalizeBroadcastStatus({ from: () => b } as unknown as SupabaseClient, 'b-1'),
    ).rejects.toThrow('timeout');
    expect(update).not.toHaveBeenCalled();
  });

  it('leaves a capped pass in "sending" while recipients are still pending', async () => {
    const writes: { update?: Record<string, unknown> } = {};
    await finalizeBroadcastStatus(statusDb({ pending: 25 }, 1025, writes), 'b-1');
    // No write at all — the UI keeps offering Resume.
    expect(writes.update).toBeUndefined();
  });

  it('marks a fully-failed broadcast failed', async () => {
    const writes: { update?: Record<string, unknown> } = {};
    await finalizeBroadcastStatus(
      statusDb({ pending: 0, failed: 10 }, 10, writes),
      'b-1',
    );
    expect(writes.update?.status).toBe('failed');
  });

  it('marks a partially-failed broadcast sent', async () => {
    const writes: { update?: Record<string, unknown> } = {};
    await finalizeBroadcastStatus(
      statusDb({ pending: 0, failed: 3 }, 10, writes),
      'b-1',
    );
    // 7 people got the message; failed_count carries the other 3.
    expect(writes.update?.status).toBe('sent');
  });

  it('does not condemn a campaign whose resume pass sent nothing new', async () => {
    const writes: { update?: Record<string, unknown> } = {};
    // 800 delivered on the original pass, the 200-recipient resume all
    // failed. Pre-fix this wrote 'failed' off a pass-local counter.
    await finalizeBroadcastStatus(
      statusDb({ pending: 0, failed: 200 }, 1000, writes),
      'b-1',
    );
    expect(writes.update?.status).toBe('sent');
  });
});

describe('createBroadcast — multi-WABA phoneNumberId routing', () => {
  it('uses the requested phoneNumberId and throws 404 when missing/foreign', async () => {
    const configs = [
      { account_id: 'acc', phone_number_id: 'pn-1', access_token: 'enc-1', is_primary: true },
      { account_id: 'acc', phone_number_id: 'pn-2', access_token: 'enc-2', is_primary: false },
    ];
    const multiDb = {
      from(table: string) {
        if (table === 'whatsapp_config') {
          const filters: Record<string, unknown> = {};
          const chain: Record<string, unknown> = {
            select: () => chain,
            eq: (col: string, val: unknown) => {
              filters[col] = val;
              return chain;
            },
            order: () => chain,
            limit: async () => ({
              data: configs
                .filter(
                  (r) =>
                    r.account_id === filters.account_id &&
                    (!filters.phone_number_id || r.phone_number_id === filters.phone_number_id),
                )
                .slice(0, 1),
              error: null,
            }),
          };
          return chain;
        }
        const chain: Record<string, unknown> = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: async () => ({ data: null, error: null }),
        };
        return chain;
      },
      rpc: async () => ({
        data: [{ broadcast_id: 'b-2', recipient_id: 'r-2', contact_id: 'c1' }],
        error: null,
      }),
    } as unknown as SupabaseClient;

    const plan = await createBroadcast(multiDb, 'acc', 'user', {
      templateName: 'promo',
      recipients: [{ to: '+14155550123' }],
      phoneNumberId: 'pn-2',
    });
    expect(plan.phoneNumberId).toBe('pn-2');

    await expect(
      createBroadcast(multiDb, 'acc', 'user', {
        templateName: 'promo',
        recipients: [{ to: '+14155550123' }],
        phoneNumberId: 'pn-other-tenant',
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
