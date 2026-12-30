import { inArray } from "drizzle-orm";
import { db } from "./index";
import { config } from "./schema";
import { THEME_IDS } from "./config";
import { NUMBER_FIELDS, numberField, type NumberSettingName } from "../setting-fields";
import { keepMs } from "../share-rules";
import { validStorageAddress } from "../storage-address";

const TEXT_SETTING_NAMES = [
  "default_height",
  "default_theme",
  "retention_hours",
  "instagram_sessionid",
  "storage_url",
  "storage_token",
  "share_default_lifetime",
] as const;

export type SettingName = (typeof TEXT_SETTING_NAMES)[number] | NumberSettingName;
export type Settings = Record<SettingName, string>;

export const SETTING_NAMES: readonly SettingName[] = [
  ...TEXT_SETTING_NAMES,
  ...NUMBER_FIELDS.map((f) => f.name),
];

const isNumberSetting = (name: SettingName): name is NumberSettingName =>
  NUMBER_FIELDS.some((f) => f.name === name);

const THEME_CHOICES = ["mono", "neon", ...THEME_IDS];

export function validateSetting(name: SettingName, raw: string): string | null {
  const value = raw.trim();
  if (isNumberSetting(name)) {
    const { min, max = Infinity } = numberField(name);
    const number = Number(value);
    return value !== "" && Number.isInteger(number) && number >= min && number <= max
      ? String(number)
      : null;
  }
  switch (name) {
    case "default_height": {
      if (value === "" || value === "max") return "max";
      const height = Number(value);
      return Number.isInteger(height) && height > 0 ? String(height) : null;
    }
    case "default_theme":
      return THEME_CHOICES.includes(value) ? value : null;
    case "retention_hours": {
      const hours = Number(value);
      return Number.isFinite(hours) && hours > 0 ? String(hours) : null;
    }
    case "instagram_sessionid":
      return value === "" || /^[\w%:.-]+$/.test(value) ? value : null;
    case "storage_url": {
      const address = value.replace(/\/$/, "");
      return address === "" || validStorageAddress(address) ? address : null;
    }
    case "storage_token":
      return value === "" || /^[\w-]{8,200}$/.test(value) ? value : null;
    case "share_default_lifetime":
      if (value === "") return "7d";
      return keepMs(value) === undefined ? null : value;
  }
}

export async function readSettings(): Promise<Settings> {
  const rows = await db()
    .select()
    .from(config)
    .where(inArray(config.name, [...SETTING_NAMES]));
  const values = Object.fromEntries(rows.map((r) => [r.name, r.value]));
  return Object.fromEntries(
    SETTING_NAMES.map((name) => [
      name,
      values[name] ?? (isNumberSetting(name) ? String(numberField(name).fallback) : ""),
    ]),
  ) as Settings;
}

export async function writeSettings(values: Partial<Settings>) {
  for (const [name, value] of Object.entries(values)) {
    if (["instagram_sessionid", "storage_url", "storage_token"].includes(name) && value === "") {
      await db().delete(config).where(inArray(config.name, [name]));
      continue;
    }
    await db()
      .insert(config)
      .values({ name, value })
      .onDuplicateKeyUpdate({ set: { value } });
  }
}

export const MAINTENANCE_MESSAGE_MAX = 200;

export async function setMaintenance(on: boolean, message?: string) {
  const rows = [{ name: "maintenance", value: on ? "1" : "0" }];
  if (message !== undefined) {
    rows.push({ name: "maintenance_message", value: message.trim().slice(0, MAINTENANCE_MESSAGE_MAX) });
  }
  for (const row of rows) {
    await db()
      .insert(config)
      .values(row)
      .onDuplicateKeyUpdate({ set: { value: row.value } });
  }
}

export { THEME_CHOICES };
