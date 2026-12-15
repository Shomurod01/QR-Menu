import { loadConfig } from './config.js';
import { buildApp } from './app.js';
import { startDelayMonitor } from './jobs/delay-monitor.js';
import { startKeepAwake } from './jobs/keep-awake.js';
import { prisma } from './lib/prisma.js';
import { hub } from './realtime/hub.js';

async function main() {
  const config = loadConfig();
  const app = await buildApp(config);

  hub.attach(
    app.server,
    {
      verifyStaffCookie: (cookie) => app.verifyStaffCookie(cookie),
      resolveGuestSession: async (token) => {
        const s = await prisma.tableSession.findUnique({ where: { guestToken: token } });
        return s && s.status !== 'CLOSED' ? s.id : null;
      },
    },
    config.WEB_ORIGIN.split(','),
  );
  const stopMonitor = startDelayMonitor(app.log);
  const stopKeepAwake = startKeepAwake(process.env.RENDER_EXTERNAL_URL, app.log);

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} received, shutting down`);
    stopMonitor();
    stopKeepAwake();
    await hub.close();
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: config.PORT, host: config.HOST });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
