import fs from "fs";
import { Readable } from "stream";

export function rangedFile(filePath: string, range: string | null, headers: Record<string, string>) {
  const size = fs.statSync(filePath).size;
  const base = { ...headers, "Accept-Ranges": "bytes" };
  const match = range?.match(/^bytes=(\d*)-(\d*)$/);
  const stream = (options?: { start: number; end: number }) =>
    Readable.toWeb(fs.createReadStream(filePath, options)) as ReadableStream;

  if (!match || (!match[1] && !match[2])) {
    return new Response(stream(), { status: 200, headers: { ...base, "Content-Length": String(size) } });
  }
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  return new Response(stream({ start, end }), {
    status: 206,
    headers: { ...base, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
  });
}
