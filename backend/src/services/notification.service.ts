import { NotificationType, Role } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { Actor } from "../middleware/scope";
import { AppError } from "../utils/AppError";

const ROLE_ALLOW: Record<NotificationType, Role[]> = {
  ENQUIRY_ASSIGNED: [Role.SALES_EXECUTIVE, Role.SALES_HEAD, Role.REGIONAL_SALES_MANAGER, Role.SUPER_ADMIN],
  LEAD_ASSIGNED: [Role.SALES_EXECUTIVE, Role.REGIONAL_SALES_MANAGER, Role.SALES_HEAD, Role.SUPER_ADMIN],
  QUOTATION_NEEDS_APPROVAL: [Role.SALES_HEAD, Role.DIRECTOR_MANAGEMENT, Role.SUPER_ADMIN],
  QUOTATION_APPROVED: [Role.SALES_EXECUTIVE, Role.SALES_HEAD, Role.REGIONAL_SALES_MANAGER, Role.SUPER_ADMIN],
  QUOTATION_REJECTED: [Role.SALES_EXECUTIVE, Role.SALES_HEAD, Role.REGIONAL_SALES_MANAGER, Role.SUPER_ADMIN],
  COUNTER_OFFER_RECEIVED: [Role.SALES_EXECUTIVE, Role.SALES_HEAD, Role.REGIONAL_SALES_MANAGER, Role.SUPER_ADMIN],
  ORDER_CONFIRMED: [
    Role.SALES_EXECUTIVE,
    Role.SALES_HEAD,
    Role.REGIONAL_SALES_MANAGER,
    Role.OPERATIONS_TEAM,
    Role.CUSTOMER_DEALER,
    Role.SUPER_ADMIN,
  ],
  DISPATCH_UPDATE: [
    Role.SALES_EXECUTIVE,
    Role.SALES_HEAD,
    Role.REGIONAL_SALES_MANAGER,
    Role.OPERATIONS_TEAM,
    Role.CUSTOMER_DEALER,
    Role.SUPER_ADMIN,
  ],
  PAYMENT_RECORDED: [Role.ACCOUNTS_TEAM, Role.DIRECTOR_MANAGEMENT, Role.SUPER_ADMIN, Role.CUSTOMER_DEALER],
  FOLLOW_UP_DUE: [Role.SALES_EXECUTIVE, Role.REGIONAL_SALES_MANAGER, Role.SALES_HEAD, Role.SUPER_ADMIN],
};

async function sendPush(userIds: string[], title: string, body: string, data: Record<string, string>) {
  if (!userIds.length) return;
  const devices = await prisma.pushDevice.findMany({ where: { userId: { in: userIds } } });
  if (!devices.length) return;

  const messages = devices.map((device) => ({
    to: device.token,
    title,
    body,
    data,
    sound: "default",
  }));

  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
      },
      body: JSON.stringify(messages),
    });
  } catch (error) {
    console.error("Expo push failed", error);
  }
}

export async function notifyUsers(
  userIds: Array<string | null | undefined>,
  type: NotificationType,
  title: string,
  body: string,
  entity?: { entityType?: string; entityId?: string },
) {
  const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  if (!ids.length) return;

  const users = await prisma.user.findMany({
    where: { id: { in: ids }, isActive: true, role: { in: ROLE_ALLOW[type] } },
    select: { id: true },
  });
  if (!users.length) return;

  await prisma.notification.createMany({
    data: users.map((user) => ({
      userId: user.id,
      type,
      title,
      body,
      entityType: entity?.entityType,
      entityId: entity?.entityId,
    })),
  });

  await sendPush(
    users.map((user) => user.id),
    title,
    body,
    { type, entityType: entity?.entityType ?? "", entityId: entity?.entityId ?? "" },
  );
}

export async function notifyRoles(
  roles: Role[],
  type: NotificationType,
  title: string,
  body: string,
  entity?: { entityType?: string; entityId?: string },
  exceptUserId?: string,
) {
  const users = await prisma.user.findMany({
    where: { role: { in: roles }, isActive: true, ...(exceptUserId ? { id: { not: exceptUserId } } : {}) },
    select: { id: true },
  });
  await notifyUsers(
    users.map((user) => user.id),
    type,
    title,
    body,
    entity,
  );
}

export async function notifyCustomerUsers(
  customerId: string,
  type: NotificationType,
  title: string,
  body: string,
  entity?: { entityType?: string; entityId?: string },
) {
  const users = await prisma.user.findMany({
    where: { customerId, role: Role.CUSTOMER_DEALER, isActive: true },
    select: { id: true },
  });
  await notifyUsers(
    users.map((user) => user.id),
    type,
    title,
    body,
    entity,
  );
}

export async function safeNotify(task: () => Promise<void>) {
  try {
    await task();
  } catch (error) {
    console.error("Notification failed", error);
  }
}

export async function createDueFollowUpReminders(userId: string) {
  const due = await prisma.followUp.findMany({
    where: { salespersonId: userId, completedAt: null, dueAt: { lte: new Date() } },
    select: { id: true, note: true },
    take: 50,
  });
  if (!due.length) return;

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const existing = await prisma.notification.findMany({
    where: {
      userId,
      type: NotificationType.FOLLOW_UP_DUE,
      entityId: { in: due.map((item) => item.id) },
      createdAt: { gte: startOfDay },
    },
    select: { entityId: true },
  });
  const seen = new Set(existing.map((item) => item.entityId));
  for (const item of due) {
    if (seen.has(item.id)) continue;
    await notifyUsers([userId], NotificationType.FOLLOW_UP_DUE, "Follow-up reminder due", item.note, {
      entityType: "FOLLOW_UP",
      entityId: item.id,
    });
  }
}

export async function listNotifications(actor: Actor) {
  await createDueFollowUpReminders(actor.id);
  const rows = await prisma.notification.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const unread = await prisma.notification.count({ where: { userId: actor.id, readAt: null } });
  return { unread, items: rows };
}

export async function markNotificationRead(actor: Actor, id: string) {
  const existing = await prisma.notification.findFirst({ where: { id, userId: actor.id } });
  if (!existing) throw new AppError(404, "Notification not found");
  return prisma.notification.update({ where: { id }, data: { readAt: existing.readAt ?? new Date() } });
}

export async function markAllNotificationsRead(actor: Actor) {
  await prisma.notification.updateMany({
    where: { userId: actor.id, readAt: null },
    data: { readAt: new Date() },
  });
  return listNotifications(actor);
}

export async function registerPushDevice(actor: Actor, token: string, platform?: string) {
  if (!token.trim()) throw new AppError(400, "Push token is required");
  return prisma.pushDevice.upsert({
    where: { token: token.trim() },
    update: { userId: actor.id, platform: platform ?? null },
    create: { userId: actor.id, token: token.trim(), platform: platform ?? null },
  });
}
