import { and, count, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "./index.ts";
import { announcementRecipients, announcements, users } from "./schema.ts";

export interface NewAnnouncement {
  title: string;
  body: string;
  userId: string | null;
  credits: number;
  days: number | null;
}

export interface UserAnnouncement {
  id: number;
  title: string;
  body: string;
  credits: number;
  createdAt: string;
  read: boolean;
}

const bonusEligible = and(eq(users.unlimited, false), eq(users.banned, false), eq(users.creditsHeld, false));

export async function createAnnouncement({ title, body, userId, credits, days }: NewAnnouncement) {
  const now = new Date();
  return db().transaction(async (tx) => {
    const [{ insertId }] = await tx.insert(announcements).values({
      title,
      body,
      userId,
      credits,
      createdAt: now,
      expiresAt: days === null ? null : new Date(now.getTime() + days * 24 * 60 * 60 * 1000),
    });
    if (credits === 0) return 0;

    const recipients = await tx
      .select({ id: users.id })
      .from(users)
      .where(userId === null ? bonusEligible : eq(users.id, userId))
      .for("update");
    if (recipients.length === 0) return 0;

    const ids = recipients.map((r) => r.id);
    await tx.insert(announcementRecipients).values(ids.map((id) => ({ announcementId: insertId, userId: id })));
    await tx
      .update(users)
      .set({ credits: sql`${users.credits} + ${credits}` })
      .where(inArray(users.id, ids));
    return ids.length;
  });
}

export async function listAnnouncements() {
  const [rows, reads, [{ eligible }]] = await Promise.all([
    db()
      .select({
        id: announcements.id,
        title: announcements.title,
        body: announcements.body,
        userId: announcements.userId,
        userName: users.name,
        credits: announcements.credits,
        active: announcements.active,
        createdAt: announcements.createdAt,
        expiresAt: announcements.expiresAt,
      })
      .from(announcements)
      .leftJoin(users, eq(users.id, announcements.userId))
      .orderBy(desc(announcements.id)),
    db()
      .select({ id: announcementRecipients.announcementId, total: count() })
      .from(announcementRecipients)
      .where(isNotNull(announcementRecipients.readAt))
      .groupBy(announcementRecipients.announcementId),
    db().select({ eligible: count() }).from(users).where(bonusEligible),
  ]);
  const readBy = new Map(reads.map((r) => [r.id, r.total]));
  return {
    eligible,
    rows: rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt?.toISOString() ?? null,
      reads: readBy.get(row.id) ?? 0,
    })),
  };
}

export async function setAnnouncementActive(id: number, active: boolean) {
  await db().update(announcements).set({ active }).where(eq(announcements.id, id));
}

export async function announcementsFor(userId: string): Promise<UserAnnouncement[]> {
  const rows = await db()
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      credits: announcements.credits,
      createdAt: announcements.createdAt,
      readAt: announcementRecipients.readAt,
    })
    .from(announcements)
    .leftJoin(
      announcementRecipients,
      and(eq(announcementRecipients.announcementId, announcements.id), eq(announcementRecipients.userId, userId)),
    )
    .where(
      and(
        eq(announcements.active, true),
        or(isNull(announcements.expiresAt), gt(announcements.expiresAt, new Date())),
        or(
          eq(announcements.userId, userId),
          and(
            isNull(announcements.userId),
            or(eq(announcements.credits, 0), isNotNull(announcementRecipients.userId)),
          ),
        ),
      ),
    )
    .orderBy(desc(announcements.id))
    .limit(20);
  return rows.map(({ readAt, createdAt, ...row }) => ({
    ...row,
    createdAt: createdAt.toISOString(),
    read: readAt !== null,
  }));
}

export async function markAnnouncementsRead(userId: string, ids: number[]) {
  const visible = (await announcementsFor(userId)).filter((a) => !a.read && ids.includes(a.id));
  if (visible.length === 0) return;
  const readAt = new Date();
  await db()
    .insert(announcementRecipients)
    .values(visible.map((a) => ({ announcementId: a.id, userId, readAt })))
    .onDuplicateKeyUpdate({ set: { readAt } });
}
