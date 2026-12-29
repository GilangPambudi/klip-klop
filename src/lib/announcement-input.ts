import type { NewAnnouncement } from "./db/announcements.ts";

export const MAX_BONUS = 1000;
export const MAX_DAYS = 365;

const wholeNumber = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

export function readAnnouncementInput(body: unknown): NewAnnouncement | { error: string } {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const text = typeof input.body === "string" ? input.body.trim() : "";
  const { userId = null, credits = 0, days = null } = input;

  if (!title || title.length > 100) return { error: "The title needs 1 to 100 characters" };
  if (text.length > 1000) return { error: "The message can have at most 1000 characters" };
  if (userId !== null && (typeof userId !== "string" || !userId)) return { error: "Pick who gets it" };
  if (!wholeNumber(credits, 0, MAX_BONUS)) return { error: `Bonus credits must be a whole number from 0 to ${MAX_BONUS}` };
  if (days !== null && !wholeNumber(days, 1, MAX_DAYS)) return { error: `Days must be a whole number from 1 to ${MAX_DAYS}` };
  return { title, body: text, userId, credits, days };
}
