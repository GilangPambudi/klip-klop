import fs from "fs";
import type { AudioFormat } from "./formats";
import { runTool, type RunOptions } from "./runtime";

export interface MediaInfo {
  container: string;
  durationMs: number;
  width: number;
  height: number;
  videoCodec: string;
  pixelFormat: string;
  audioCodec: string | null;
}

interface ProbeStream {
  codec_type?: string;
  codec_name?: string;
  pix_fmt?: string;
  width?: number;
  height?: number;
  tags?: { rotate?: string };
  side_data_list?: { rotation?: number }[];
  disposition?: { attached_pic?: number };
}

export async function probeMedia(filePath: string, run?: RunOptions): Promise<MediaInfo | null> {
  const { stdout } = await runTool(
    "ffprobe",
    ["-v", "error", "-protocol_whitelist", "file", "-show_format", "-show_streams", "-of", "json", filePath],
    { timeoutMs: 30_000, ...run },
  );
  const data = JSON.parse(stdout) as {
    format?: { format_name?: string; duration?: string };
    streams?: ProbeStream[];
  };
  const streams = data.streams ?? [];
  const video = streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
  const durationMs = Math.round(Number(data.format?.duration) * 1000);
  if (!video?.width || !video.height || !(durationMs > 0)) return null;

  const rotation = Number(video.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? video.tags?.rotate ?? 0);
  const sideways = Math.abs(rotation) % 180 === 90;
  return {
    container: data.format?.format_name ?? "",
    durationMs,
    width: sideways ? video.height : video.width,
    height: sideways ? video.width : video.height,
    videoCodec: video.codec_name ?? "",
    pixelFormat: video.pix_fmt ?? "",
    audioCodec: streams.find((s) => s.codec_type === "audio")?.codec_name ?? null,
  };
}

const playableVideo = (info: MediaInfo) =>
  info.videoCodec === "h264" && ["yuv420p", "yuvj420p"].includes(info.pixelFormat);

const VIDEO_ENCODE = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"];
const AUDIO_ENCODE = ["-c:a", "aac", "-b:a", "160k"];

const evenScale = (maxHeight?: number) =>
  maxHeight ? `scale=-2:'trunc(min(${maxHeight},ih)/2)*2'` : "scale='trunc(iw/2)*2':'trunc(ih/2)*2'";

const COMMON = ["-hide_banner", "-nostdin", "-y", "-protocol_whitelist", "file"];
const MP4_TAIL = ["-map", "0:v:0", "-map", "0:a:0?", "-sn", "-dn", "-map_metadata", "-1", "-movflags", "+faststart", "-f", "mp4"];

export async function makeWebMp4(source: string, target: string, info: MediaInfo, run?: RunOptions) {
  const video = playableVideo(info) ? ["-c:v", "copy"] : ["-vf", evenScale(), ...VIDEO_ENCODE];
  const audio = info.audioCodec === "aac" || !info.audioCodec ? ["-c:a", "copy"] : AUDIO_ENCODE;
  await runTool("ffmpeg", [...COMMON, "-i", source, ...video, ...audio, ...MP4_TAIL, target], run);
}

const MAX_THUMB_BYTES = 290_000;

export async function makeThumbnail(source: string, target: string, durationMs: number, run?: RunOptions) {
  const at = Math.min(1, durationMs / 2000).toFixed(2);
  for (const [width, quality] of [[1280, 4], [1280, 8], [960, 10], [640, 14]]) {
    await runTool(
      "ffmpeg",
      [
        ...COMMON,
        "-ss", at,
        "-i", source,
        "-frames:v", "1",
        "-vf", `scale='min(${width},iw)':-2`,
        "-q:v", String(quality),
        "-f", "image2",
        "-update", "1",
        target,
      ],
      { timeoutMs: 60_000, ...run },
    );
    if (fs.existsSync(target) && fs.statSync(target).size <= MAX_THUMB_BYTES) return;
  }
}

export async function makePreviewClip(image: string, target: string, width: number, height: number) {
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  const scale = width > 0 && height > 0 ? `scale=${even(width)}:${even(height)},setsar=1` : evenScale();
  await runTool(
    "ffmpeg",
    [
      ...COMMON,
      "-loop", "1",
      "-framerate", "5",
      "-i", image,
      "-t", "1",
      "-vf", scale,
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "35",
      "-pix_fmt", "yuv420p",
      "-movflags", "+faststart",
      "-f", "mp4",
      target,
    ],
    { timeoutMs: 8_000 },
  );
}

const AUDIO_ARGS: Record<AudioFormat, string[]> = {
  mp3: ["-c:a", "libmp3lame", "-q:a", "0", "-f", "mp3"],
  m4a: ["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-f", "ipod"],
  ogg: ["-c:a", "libvorbis", "-q:a", "6", "-f", "ogg"],
  opus: ["-c:a", "libopus", "-b:a", "160k", "-f", "opus"],
};

interface CutOptions {
  source: string;
  target: string;
  startSec: number;
  endSec: number;
  height?: number;
  audio?: AudioFormat;
  run?: RunOptions;
}

export async function cutMedia({ source, target, startSec, endSec, height, audio, run }: CutOptions) {
  const input = [...(startSec > 0 ? ["-ss", String(startSec)] : []), "-i", source];
  const length = endSec > startSec ? ["-t", String(endSec - startSec)] : [];
  if (audio) {
    await runTool("ffmpeg", [...COMMON, ...input, ...length, "-vn", "-map", "0:a:0", "-map_metadata", "-1", ...AUDIO_ARGS[audio], target], run);
    return;
  }
  await runTool(
    "ffmpeg",
    [...COMMON, ...input, ...length, "-vf", evenScale(height), ...VIDEO_ENCODE, ...AUDIO_ENCODE, ...MP4_TAIL, target],
    run,
  );
}
