import {
  bigint,
  boolean,
  datetime,
  foreignKey,
  index,
  int,
  mysqlTable,
  primaryKey,
  varchar,
} from "drizzle-orm/mysql-core";

/** What a new account starts with. Credits never refill on their own. */
export const STARTING_CREDITS = 3;

export const users = mysqlTable("users", {
  /** "<provider>:<account id>", e.g. discord:123456789012345678. */
  id: varchar("id", { length: 80 }).primaryKey(),
  provider: varchar("provider", { length: 20 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  image: varchar("image", { length: 512 }),
  credits: int("credits").notNull().default(STARTING_CREDITS),
  /** Never charged. */
  unlimited: boolean("unlimited").notNull().default(false),
  /** Cannot download. */
  banned: boolean("banned").notNull().default(false),
  admin: boolean("admin").notNull().default(false),
  creditsHeld: boolean("credits_held").notNull().default(false),
  canShare: boolean("can_share").notNull().default(false),
  createdAt: datetime("created_at").notNull(),
  lastLoginAt: datetime("last_login_at").notNull(),
});

export const events = mysqlTable(
  "events",
  {
    id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
    type: varchar("type", { length: 20 }).notNull(),
    ip: varchar("ip", { length: 45 }).notNull(),
    userId: varchar("user_id", { length: 80 }),
    detail: varchar("detail", { length: 255 }),
    createdAt: datetime("created_at").notNull(),
  },
  (table) => [
    index("events_created_idx").on(table.createdAt),
    index("events_ip_idx").on(table.ip, table.createdAt),
  ],
);

export const blockedIps = mysqlTable("blocked_ips", {
  ip: varchar("ip", { length: 45 }).primaryKey(),
  reason: varchar("reason", { length: 255 }).notNull().default(""),
  createdAt: datetime("created_at").notNull(),
  expiresAt: datetime("expires_at").notNull(),
});

// Site-wide settings, edited by hand in the database. See config.ts for the names and their fallbacks.
export const config = mysqlTable("config", {
  name: varchar("name", { length: 40 }).primaryKey(),
  value: varchar("value", { length: 255 }).notNull(),
});

export const proxies = mysqlTable("proxies", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 60 }).notNull(),
  url: varchar("url", { length: 255 }).notNull(),
  position: int("position").notNull().default(0),
  enabled: boolean("enabled").notNull().default(true),
  platforms: varchar("platforms", { length: 60 }).notNull().default("youtube"),
});

// Rows are kept after the file is gone, so this doubles as the download history.
export const downloads = mysqlTable(
  "downloads",
  {
    /** The public share token in /api/d/<token>. */
    token: varchar("token", { length: 24 }).primaryKey(),
    userId: varchar("user_id", { length: 80 })
      .notNull()
      .references(() => users.id),
    /** Name on disk inside the download folder, owner prefix included. */
    file: varchar("file", { length: 255 }).notNull(),
    sourceUrl: varchar("source_url", { length: 512 }).notNull(),
    startTime: varchar("start_time", { length: 8 }).notNull(),
    endTime: varchar("end_time", { length: 8 }).notNull(),
    format: varchar("format", { length: 8 }).notNull(),
    height: int("height"),
    fileDownloads: int("file_downloads").notNull().default(0),
    createdAt: datetime("created_at").notNull(),
    /** The file is gone after this: retention ran out, or the owner deleted it. */
    expiresAt: datetime("expires_at").notNull(),
  },
  (table) => [index("downloads_user_idx").on(table.userId)],
);

export const shares = mysqlTable(
  "shares",
  {
    id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
    code: varchar("code", { length: 40 }).notNull(),
    activeCode: varchar("active_code", { length: 40 }).unique("shares_active_code_unique"),
    userId: varchar("user_id", { length: 80 })
      .notNull()
      .references(() => users.id),
    downloadToken: varchar("download_token", { length: 24 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    storageKey: varchar("storage_key", { length: 24 }).notNull().unique("shares_storage_key_unique"),
    size: bigint("size", { mode: "number" }).notNull().default(0),
    sha256: varchar("sha256", { length: 64 }).notNull().default(""),
    durationMs: int("duration_ms").notNull().default(0),
    width: int("width").notNull().default(0),
    height: int("height").notNull().default(0),
    allowDownload: boolean("allow_download").notNull().default(true),
    views: int("views").notNull().default(0),
    status: varchar("status", { length: 10 }).notNull(),
    purgePending: boolean("purge_pending").notNull().default(false),
    createdAt: datetime("created_at").notNull(),
    expiresAt: datetime("expires_at"),
    endedAt: datetime("ended_at"),
  },
  (table) => [
    index("shares_user_idx").on(table.userId, table.createdAt),
    index("shares_status_idx").on(table.status, table.expiresAt),
    index("shares_download_idx").on(table.downloadToken),
  ],
);

export const shareOldCodes = mysqlTable(
  "share_old_codes",
  {
    code: varchar("code", { length: 40 }).primaryKey(),
    shareId: bigint("share_id", { mode: "number" })
      .notNull()
      .references(() => shares.id, { onDelete: "cascade" }),
  },
  (table) => [index("share_old_codes_share_idx").on(table.shareId)],
);

export const shareViews = mysqlTable(
  "share_views",
  {
    shareId: bigint("share_id", { mode: "number" }).notNull(),
    ipHash: varchar("ip_hash", { length: 64 }).notNull(),
    seenAt: datetime("seen_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.shareId, table.ipHash] }),
    index("share_views_seen_idx").on(table.seenAt),
  ],
);

export const announcements = mysqlTable("announcements", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 100 }).notNull(),
  body: varchar("body", { length: 1000 }).notNull().default(""),
  userId: varchar("user_id", { length: 80 }).references(() => users.id, { onDelete: "cascade" }),
  credits: int("credits").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: datetime("created_at").notNull(),
  expiresAt: datetime("expires_at"),
});

export const announcementRecipients = mysqlTable(
  "announcement_recipients",
  {
    announcementId: int("announcement_id").notNull(),
    userId: varchar("user_id", { length: 80 }).notNull(),
    readAt: datetime("read_at"),
  },
  (table) => [
    primaryKey({ columns: [table.announcementId, table.userId] }),
    foreignKey({
      name: "announcement_recipients_announcement_fk",
      columns: [table.announcementId],
      foreignColumns: [announcements.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "announcement_recipients_user_fk",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
  ],
);
