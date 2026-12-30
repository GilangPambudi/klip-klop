export const CODE_MIN = 3;
export const CODE_MAX = 40;
export const TITLE_MAX = 200;
export const MAX_KEEP_DAYS = 3650;
export const KEEP_PRESETS = ["1d", "7d", "30d", "forever"] as const;

const CODE_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const RANDOM_CODE_LENGTH = 6;
const HOUR_MS = 60 * 60 * 1000;

export const MESSAGES = {
  codeTaken: "That link is taken. Try another.",
  codeInvalid: "Use 3 to 40 lowercase letters, numbers or hyphens.",
  keepInvalid: "Enter how long to keep it.",
  titleMissing: "Enter a title.",
  notAllowed: "You can't share clips.",
  notSetUp: "Storage is not set up",
  onlyVideo: "Only video can be shared",
  offline: "Storage is offline. Links will work again when it is back.",
};

export function validCode(code: string) {
  return code.length >= CODE_MIN && code.length <= CODE_MAX && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(code);
}

export function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(64));
  let code = "";
  for (const byte of bytes) {
    if (byte < 252 && code.length < RANDOM_CODE_LENGTH) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return code.length === RANDOM_CODE_LENGTH ? code : randomCode();
}

export function cleanTitle(raw: unknown) {
  if (typeof raw !== "string") return "";
  const title = raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return [...title].slice(0, TITLE_MAX).join("");
}

export function keepMs(keep: string): number | null | undefined {
  if (keep === "forever") return null;
  const match = /^([1-9]\d{0,4})([hd])$/.exec(keep);
  if (!match) return undefined;
  const ms = Number(match[1]) * HOUR_MS * (match[2] === "d" ? 24 : 1);
  return ms <= MAX_KEEP_DAYS * 24 * HOUR_MS ? ms : undefined;
}

export function expiryFor(keep: string, now = Date.now()): Date | null | undefined {
  const ms = keepMs(keep);
  if (ms === undefined || ms === null) return ms;
  return new Date(now + ms);
}

const UPLOAD_PREFIX = "upload:";

export function uploadSource(id: string) {
  return `${UPLOAD_PREFIX}${id}`;
}

export function uploadIdFrom(source: string) {
  const id = source.startsWith(UPLOAD_PREFIX) ? source.slice(UPLOAD_PREFIX.length) : "";
  return /^[a-f0-9]{32}$/.test(id) ? id : null;
}

export function isUploadSource(source: string) {
  return uploadIdFrom(source) !== null;
}
