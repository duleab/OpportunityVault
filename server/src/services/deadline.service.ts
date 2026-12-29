import { differenceInDays } from 'date-fns';
import { parseJsonArray, prisma } from '../lib/prisma.js';
import {
  buildDeadlineMessage,
  markNotified,
  sendNotification,
  sendWeeklySummary,
} from './notification.service.js';

/**
 * Builds a deadline notification title that matches the real number of days left.
 * Only a deadline falling today is described as "today".
 */
export function buildDeadlineTitle(name: string, daysLeft: number): string {
  if (daysLeft <= 0) return `🚨 URGENT: Deadline TODAY — ${name}`;
  if (daysLeft === 1) return `🚨 URGENT: Deadline TOMORROW — ${name}`;
  if (daysLeft <= 2) return `🚨 URGENT: ${daysLeft} days left — ${name}`;
  if (daysLeft <= 7) return `⚠️ Deadline Soon (${daysLeft} days): ${name}`;
  return `📅 Upcoming (${daysLeft} days): ${name}`;
}

export async function runDeadlineMonitor(): Promise<void> {
  const now = new Date();
  const allActive = await prisma.opportunity.findMany({
    where: {
      status: { in: ['SAVED', 'PLANNING', 'IN_PROGRESS'] },
      deadline: { not: null, gte: now },
    },
    include: { user: true },
  });

  for (const opp of allActive) {
    if (!opp.deadline) continue;
    const daysLeft = differenceInDays(opp.deadline, now);
    const user = opp.user;

    if (!user.ntfyEnabled || !user.ntfyTopic) continue;

    const notifyDays = parseJsonArray<number>(user.notifyDaysBefore);
    const shouldNotify = notifyDays.includes(daysLeft);
    const alreadyNotified = parseJsonArray<number>(opp.notificationsSent).includes(daysLeft);

    if (shouldNotify && !alreadyNotified) {
      const priority = daysLeft <= 2 ? 'urgent' : daysLeft <= 7 ? 'high' : 'default';
      const title = buildDeadlineTitle(opp.name, daysLeft);

      const delivered = await sendNotification({
        topic: user.ntfyTopic,
        title,
        message: buildDeadlineMessage(opp, daysLeft),
        priority,
        tags: daysLeft <= 2 ? ['warning', 'rotating_light'] : ['warning', 'calendar'],
        clickUrl: opp.applicationLink ?? undefined,
        serverUrl: user.ntfyServerUrl,
      });

      if (delivered) {
        const urgencyLevel = daysLeft <= 2 ? 'critical' : daysLeft <= 7 ? 'high' : 'medium';
        try {
          await markNotified(opp.id, daysLeft, urgencyLevel);
        } catch (err) {
          console.error(`[cron] Failed to mark opportunity ${opp.id} as notified:`, err);
        }
      }
    }
  }

  await prisma.opportunity.updateMany({
    where: {
      deadline: { lt: now },
      status: { in: ['SAVED', 'PLANNING'] },
    },
    data: { status: 'EXPIRED' },
  });
}

export { sendWeeklySummary };
