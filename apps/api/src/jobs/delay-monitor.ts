import { DELAY_LEVELS, delayLevel } from '@qr-menu/shared';
import type { FastifyBaseLogger } from 'fastify';
import { prisma } from '../lib/prisma.js';
import { hub } from '../realtime/hub.js';
import { orderClockStart } from '../services/serializers.js';
import { getSettings } from '../services/settings.service.js';

/**
 * Section 7.2: when an order exceeds its standard time the table turns yellow, then red,
 * and both the admin and the table's waiter are warned. Each level is alerted only once.
 */
export async function checkDelays(now = Date.now()): Promise<number> {
  const { latePercent } = await getSettings();
  const orders = await prisma.order.findMany({
    where: { status: { in: ['NEW', 'ACCEPTED', 'PREPARING', 'READY'] }, sessionId: { not: null } },
    include: { table: true },
  });

  let alerts = 0;
  for (const o of orders) {
    const level = delayLevel(now - orderClockStart(o).getTime(), {
      targetMinutes: o.targetMinutes,
      latePercent,
    });
    if (DELAY_LEVELS.indexOf(level) <= DELAY_LEVELS.indexOf(o.alertLevel)) continue;

    await prisma.order.update({ where: { id: o.id }, data: { alertLevel: level } });
    hub.alert(
      {
        kind: 'DELAY',
        level,
        orderId: o.id,
        orderNumber: o.number,
        tableId: o.tableId,
        tableNumber: o.table?.number ?? null,
      },
      { admins: true, waiterId: o.table?.waiterId ?? null },
    );
    alerts++;
  }
  if (alerts > 0) hub.floorChanged();
  return alerts;
}

export function startDelayMonitor(log: FastifyBaseLogger, intervalMs = 30_000): () => void {
  const timer = setInterval(() => {
    checkDelays().catch((err) => log.error({ err }, 'delay monitor failed'));
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
