import type { HistoryRow } from "./links";

export function clipRange({ start, end }: Pick<HistoryRow, "start" | "end">) {
  if (start === end) return "Whole video";
  return end === "00:00:00" ? `${start} to the end` : `${start} to ${end}`;
}

export function clipFormat({ format, height }: Pick<HistoryRow, "format" | "height">) {
  return format === "mp4" && height ? `MP4 ${height}p` : format.toUpperCase();
}
