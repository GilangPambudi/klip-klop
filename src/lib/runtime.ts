import { spawn } from "child_process";
import path from "path";
import fs from "fs";

export const YTDLP_COMMON_ARGS = [
  "--js-runtimes",
  "node",
];

export const INFO_FORMAT_ARGS = [
  "--extractor-args",
  "youtube:player_client=default,web_embedded",
  "-g",
  "-f",
  "best[ext=mp4][vcodec!=none][acodec!=none][protocol=https]/best",
];

export function describeToolError(error: unknown, fallback: string) {
  const text = error instanceof Error ? error.message : "";
  const errors = [...text.matchAll(/ERROR:\s*(.+)/g)];
  const line = errors.at(-1)?.[1];
  if (!line) {
    return text && !/^(Command failed|yt-dlp exited|ffmpeg exited)/.test(text)
      ? text
      : fallback;
  }
  if (/cookies|logged-in|login required|sign in/i.test(line)) {
    return "This post needs a login on its platform, so it can't be loaded here.";
  }
  if (/HTTP Error 403|ffmpeg exited with code 8/i.test(line)) {
    return "The platform refused to send this video to our server. Try again later.";
  }
  return line.replace(/^\[[^\]]+\]\s*[^:\s]+:\s*/, "").split(/(?<=\.)\s/)[0];
}

export type ToolName = "yt-dlp" | "ffmpeg" | "ffprobe" | "gallery-dl";

const INSTALL_HINTS: Record<ToolName, string> = {
  "yt-dlp": "Install it and make sure `yt-dlp` is available on PATH.",
  ffmpeg: "Install it and make sure `ffmpeg` is available on PATH.",
  ffprobe: "It comes with ffmpeg; make sure `ffprobe` is available on PATH.",
  "gallery-dl": "Install it and make sure `gallery-dl` is available on PATH.",
};

export interface ResolvedBinary {
  command: string;
  /** .cmd/.bat shims cannot be launched by execFile/spawn without a shell. */
  useShell: boolean;
}

const cache = new Map<string, ResolvedBinary>();

const isWin = process.platform === "win32";

function isExecutable(filePath: string) {
  try {
    fs.accessSync(filePath, fs.constants.X_OK);
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function searchPath(name: string): string | null {
  const dirs = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  const extensions = isWin ? [".exe", ".cmd", ".bat", ""] : [""];

  for (const dir of dirs) {
    for (const ext of extensions) {
      const candidate = path.join(dir, name + ext);
      if (isExecutable(candidate)) return candidate;
    }
  }
  return null;
}

export function resolveBinary(name: ToolName): ResolvedBinary {
  const cached = cache.get(name);
  if (cached) return cached;

  const found = searchPath(name);

  if (!found) {
    throw new Error(`${name} not found. ${INSTALL_HINTS[name]}`);
  }

  const resolved: ResolvedBinary = {
    command: found,
    useShell: /\.(cmd|bat)$/i.test(found),
  };
  cache.set(name, resolved);
  return resolved;
}

export interface RunOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export const STOPPED_TIME_LIMIT = "Stopped: it took longer than the time limit.";
export const STOPPED_CANCELLED = "Cancelled.";

function launch(
  name: ToolName,
  args: string[],
  { signal, timeoutMs }: RunOptions,
  echo: boolean,
): Promise<{ stdout: string; stderr: string }> {
  const { command, useShell } = resolveBinary(name);

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error(STOPPED_CANCELLED));
      return;
    }

    const child = spawn(command, args, {
      shell: useShell,
      windowsHide: true,
      detached: !isWin,
    });

    let stdout = "";
    let stderr = "";
    let stopped: string | null = null;

    const stop = (why: string) => {
      if (stopped || child.exitCode !== null) return;
      stopped = why;
      try {
        if (!child.pid) child.kill("SIGKILL");
        else if (isWin) spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
        else process.kill(-child.pid, "SIGKILL");
      } catch {}
    };
    const onAbort = () => stop(STOPPED_CANCELLED);
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = timeoutMs ? setTimeout(() => stop(STOPPED_TIME_LIMIT), timeoutMs) : undefined;
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stdout += text;
      if (echo) process.stdout.write(text);
    });

    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      stderr += text;
      if (echo) process.stderr.write(text);
    });

    child.on("error", (error) => {
      finish();
      reject(error);
    });
    child.on("close", (code) => {
      finish();
      if (stopped) reject(new Error(stopped));
      else if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${name} exited with code ${code}\n${stderr}`));
    });
  });
}

export function runTool(name: ToolName, args: string[], options: RunOptions = {}) {
  return launch(name, args, options, false);
}

export function streamTool(name: ToolName, args: string[], options: RunOptions = {}) {
  return launch(name, args, options, true);
}
