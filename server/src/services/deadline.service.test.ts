import { afterEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { prisma } from '../lib/prisma.js';
import { runDeadlineMonitor } from './deadline.service.js';

describe('deadline reminder delivery ordering (R8)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('marks opportunity notified only when ntfy delivery succeeds', async () => {
    const deadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000);
    const baseOpp = {
      name: 'ETH Zurich Excellence Scholarship',
      status: 'PLANNING',
      deadline,
      applicationLink: 'https://ethz.ch/apply',
      notificationsSent: '[]',
      user: {
        ntfyEnabled: true,
        ntfyTopic: 'ov-test-topic',
        ntfyServerUrl: 'https://ntfy.sh',
        notifyDaysBefore: '[3]',
      },
    };

    vi.spyOn(prisma.opportunity, 'findMany').mockResolvedValueOnce([
      { ...baseOpp, id: 'opp-fail' } as never,
      { ...baseOpp, id: 'opp-ok' } as never,
    ]);
    vi.spyOn(prisma.opportunity, 'findUnique').mockImplementation((async ({ where }: { where: { id: string } }) => ({
      id: where.id,
      notificationsSent: '[]',
    })) as never);
    const updateSpy = vi.spyOn(prisma.opportunity, 'update').mockResolvedValue({} as never);
    const updateManySpy = vi.spyOn(prisma.opportunity, 'updateMany').mockResolvedValue({ count: 0 } as never);

    const postSpy = vi
      .spyOn(axios, 'post')
      .mockRejectedValueOnce(new Error('ntfy unreachable'))
      .mockResolvedValueOnce({ status: 200 });

    await runDeadlineMonitor();

    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'opp-ok' },
      })
    );
    expect(updateManySpy).toHaveBeenCalledTimes(1);
  });
});
