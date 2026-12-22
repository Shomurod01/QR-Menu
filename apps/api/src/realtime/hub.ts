import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import {
  ROOMS,
  type AlertPayload,
  type ClientToServerEvents,
  type OrderStatus,
  type ServerToClientEvents,
} from '@qr-menu/shared';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;

export interface StaffIdentity {
  id: string;
  role: 'ADMIN' | 'WAITER' | 'KITCHEN';
  sid: string | null;
}

const staffRoom = (id: string) => `staff:${id}`;

export interface HubAuth {
  verifyStaffCookie(cookieHeader: string | undefined): Promise<StaffIdentity | null>;
  resolveGuestSession(token: string): Promise<string | null>;
}

/**
 * Thin wrapper around Socket.IO. Services call the typed helpers below; when no
 * socket server is attached (unit tests, scripts) every call is a no-op.
 */
export class RealtimeHub {
  private io: IO | null = null;

  attach(server: HttpServer, auth: HubAuth, corsOrigin: string | string[]): void {
    const io: IO = new Server(server, {
      path: '/socket.io',
      cors: { origin: corsOrigin, credentials: true },
    });

    io.on('connection', async (socket) => {
      const guestToken =
        typeof socket.handshake.auth?.sessionToken === 'string'
          ? socket.handshake.auth.sessionToken
          : null;

      if (guestToken) {
        const sessionId = await auth.resolveGuestSession(guestToken);
        if (sessionId) await socket.join(ROOMS.session(sessionId));
      } else {
        const staff = await auth.verifyStaffCookie(socket.handshake.headers.cookie);
        if (staff) {
          socket.data.sid = staff.sid;
          await socket.join(staffRoom(staff.id));
          if (staff.role === 'ADMIN') await socket.join(ROOMS.admins);
          if (staff.role === 'KITCHEN') await socket.join(ROOMS.kitchen);
          if (staff.role === 'WAITER') {
            await socket.join([ROOMS.waiters, ROOMS.waiter(staff.id)]);
          }
        }
      }
      await socket.join(ROOMS.menu);

      socket.on('ping', (cb) => cb(new Date().toISOString()));
    });

    this.io = io;
  }

  async close(): Promise<void> {
    await this.io?.close();
    this.io = null;
  }

  /** A staff member signed in on a new device: the screens still open elsewhere are signed out. */
  staffSignedIn(userId: string, sid: string): void {
    const io = this.io;
    if (!io) return;
    void io
      .in(staffRoom(userId))
      .fetchSockets()
      .then((sockets) => {
        for (const s of sockets) {
          if (s.data.sid === sid) continue;
          s.emit('staff:replaced');
          s.disconnect(true);
        }
      });
  }

  /** Waiter room for a table, or every waiter when the table has nobody assigned. */
  private waiterRooms(waiterId: string | null | undefined): string[] {
    return [waiterId ? ROOMS.waiter(waiterId) : ROOMS.waiters];
  }

  orderChanged(p: {
    orderId: string;
    sessionId: string | null;
    tableId: string | null;
    status: OrderStatus;
    waiterId: string | null;
  }): void {
    if (!this.io) return;
    const rooms = [ROOMS.admins, ROOMS.kitchen, ...this.waiterRooms(p.waiterId)];
    if (p.sessionId) rooms.push(ROOMS.session(p.sessionId));
    this.io.to(rooms).emit('order:changed', {
      orderId: p.orderId,
      sessionId: p.sessionId,
      tableId: p.tableId,
      status: p.status,
    });
    this.io.to([ROOMS.admins, ...this.waiterRooms(p.waiterId)]).emit('floor:changed');
  }

  sessionChanged(p: { sessionId: string; tableId: string; waiterId: string | null }): void {
    if (!this.io) return;
    this.io
      .to([ROOMS.admins, ROOMS.session(p.sessionId), ...this.waiterRooms(p.waiterId)])
      .emit('session:changed', { sessionId: p.sessionId, tableId: p.tableId });
    this.io.to([ROOMS.admins, ...this.waiterRooms(p.waiterId)]).emit('floor:changed');
  }

  callChanged(p: {
    callId: string;
    tableId: string;
    sessionId: string;
    waiterId: string | null;
  }): void {
    if (!this.io) return;
    this.io
      .to([ROOMS.admins, ROOMS.session(p.sessionId), ...this.waiterRooms(p.waiterId)])
      .emit('call:changed', { callId: p.callId, tableId: p.tableId });
    this.io.to([ROOMS.admins, ...this.waiterRooms(p.waiterId)]).emit('floor:changed');
  }

  floorChanged(): void {
    this.io?.to([ROOMS.admins, ROOMS.waiters]).emit('floor:changed');
  }

  menuChanged(): void {
    this.io?.to(ROOMS.menu).emit('menu:changed');
  }

  preOrderChanged(preOrderId: string): void {
    this.io
      ?.to([ROOMS.admins, ROOMS.kitchen, ROOMS.waiters])
      .emit('preorder:changed', { preOrderId });
  }

  alert(
    payload: Omit<AlertPayload, 'createdAt'>,
    target: { admins?: boolean; kitchen?: boolean; waiterId?: string | null; waiters?: boolean },
  ): void {
    if (!this.io) return;
    const rooms: string[] = [];
    if (target.admins) rooms.push(ROOMS.admins);
    if (target.kitchen) rooms.push(ROOMS.kitchen);
    if (target.waiters) rooms.push(ROOMS.waiters);
    if (target.waiterId !== undefined) rooms.push(...this.waiterRooms(target.waiterId));
    if (rooms.length === 0) return;
    this.io.to(rooms).emit('alert', { ...payload, createdAt: new Date().toISOString() });
  }
}

export const hub = new RealtimeHub();
