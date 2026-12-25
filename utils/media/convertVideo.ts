// https://mediabunny.dev/guide/converting-media-files

import {
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  Conversion,
  ConversionCanceledError,
  Input,
  MP4,
  Mp4OutputFormat,
  Output,
  QTFF,
  Quality,
  UnsupportedInputFormatError,
  canEncodeVideo,
} from "mediabunny";

import {
  MAX_VIDEO_BYTES,
  MAX_VIDEO_SECONDS,
  MAX_VIDEO_SOURCE_BYTES,
} from "@/constants/catalog";

import { canvasToFile } from "./canvasToFile";
import { MediaError } from "./mediaError";

const MAX_EDGE = 1920;
const MAX_FRAME_RATE = 60;
const FRAME_RATE_SAMPLE = 120;
// 手機剪成 15 秒的影片，實際長度常會多出一兩格
const DURATION_TOLERANCE = 0.5;
const VIDEO_QUALITY = new Quality({ bitrate: 5_000_000 });
const DEFAULT_GIF_FRAME_SECONDS = 0.1;

interface ConvertOptions {
  onProgress: (progress: number) => void;
  signal: AbortSignal;
}

// 索引放在檔案開頭，前台下載一部分就能開始播放
const createOutput = () =>
  new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target: new BufferTarget(),
  });

const assertDuration = (seconds: number) => {
  if (seconds > MAX_VIDEO_SECONDS + DURATION_TOLERANCE)
    throw new MediaError("tooLong");
};

const toResult = async ({ target }: ReturnType<typeof createOutput>) => {
  const video = new Blob([target.buffer!], { type: "video/mp4" });
  if (video.size > MAX_VIDEO_BYTES) throw new MediaError("videoTooLarge");

  const input = new Input({ formats: [MP4], source: new BlobSource(video) });
  try {
    const track = await input.getPrimaryVideoTrack();
    const frame =
      track &&
      (await new CanvasSink(track).getCanvas(await track.getFirstTimestamp()));
    if (!frame) throw new MediaError("thumbnail");

    return { file: video, thumbnail: await canvasToFile(frame.canvas) };
  } finally {
    input.dispose();
  }
};

export const convertVideo = async (
  file: File,
  { onProgress, signal }: ConvertOptions,
) => {
  if (file.size > MAX_VIDEO_SOURCE_BYTES)
    throw new MediaError("sourceTooLarge");

  const input = new Input({
    formats: [MP4, QTFF],
    source: new BlobSource(file),
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new MediaError("unsupported");
    if ((await track.getCodec()) === "prores") throw new MediaError("proRes");
    assertDuration(await input.computeDuration());

    const [width, height, { averagePacketRate }, audioTrack] =
      await Promise.all([
        track.getDisplayWidth(),
        track.getDisplayHeight(),
        track.computePacketStats(FRAME_RATE_SAMPLE),
        input.getPrimaryAudioTrack(),
      ]);
    const output = createOutput();
    const conversion = await Conversion.init({
      input,
      output,
      tracks: "primary",
      video: {
        codec: "avc",
        forceTranscode: true,
        quality: VIDEO_QUALITY,
        ...(width >= height
          ? { width: Math.min(width, MAX_EDGE) }
          : { height: Math.min(height, MAX_EDGE) }),
        ...(averagePacketRate > MAX_FRAME_RATE + 1 && {
          frameRate: MAX_FRAME_RATE,
        }),
      },
      audio: { codec: "aac" },
      // 手機影片的標籤帶有拍攝地點，不能跟著公開
      tags: {},
      showWarnings: false,
    });
    if (
      !conversion.isValid ||
      !conversion.utilizedTracks.some((used) => used.isVideoTrack())
    )
      throw new MediaError("undecodable");
    if (
      audioTrack &&
      !conversion.utilizedTracks.some((used) => used.isAudioTrack())
    )
      throw new MediaError("audio");

    const cancel = () => void conversion.cancel();
    signal.addEventListener("abort", cancel, { once: true });
    conversion.onProgress = onProgress;
    try {
      signal.throwIfAborted();
      await conversion.execute();
    } catch (error) {
      if (error instanceof ConversionCanceledError) signal.throwIfAborted();
      throw error;
    } finally {
      signal.removeEventListener("abort", cancel);
    }

    return await toResult(output);
  } catch (error) {
    throw error instanceof UnsupportedInputFormatError
      ? new MediaError("unsupported", { cause: error })
      : error;
  } finally {
    input.dispose();
  }
};

const openGif = async (file: File) => {
  if (!("ImageDecoder" in window)) throw new MediaError("animatedGif");

  const decoder = new ImageDecoder({
    data: await file.arrayBuffer(),
    type: "image/gif",
  });
  await Promise.all([decoder.tracks.ready, decoder.completed]);

  return decoder;
};

// https://developer.mozilla.org/en-US/docs/Web/API/ImageDecoder
export const isAnimatedGif = async (file: File) => {
  const decoder = await openGif(file);
  const animated = (decoder.tracks.selectedTrack?.frameCount ?? 0) > 1;
  decoder.close();

  return animated;
};

export const convertGif = async (
  file: File,
  { onProgress, signal }: ConvertOptions,
) => {
  if (file.size > MAX_VIDEO_SOURCE_BYTES)
    throw new MediaError("sourceTooLarge");

  const decoder = await openGif(file);
  try {
    const { image: first } = await decoder.decode({ frameIndex: 0 });
    const scale = Math.min(
      1,
      MAX_EDGE / Math.max(first.displayWidth, first.displayHeight),
    );
    // H.264 的寬高必須是偶數
    const toEven = (size: number) => Math.max(2, Math.ceil(size * scale) & ~1);
    const canvas = new OffscreenCanvas(
      toEven(first.displayWidth),
      toEven(first.displayHeight),
    );
    first.close();
    const encoding = { codec: "avc", quality: VIDEO_QUALITY } as const;
    if (
      !(await canEncodeVideo("avc", {
        width: canvas.width,
        height: canvas.height,
        quality: VIDEO_QUALITY,
      }))
    )
      throw new MediaError("undecodable");

    const output = createOutput();
    const source = new CanvasSource(canvas, encoding);
    output.addVideoTrack(source);
    await output.start();

    const context = canvas.getContext("2d")!;
    const { frameCount } = decoder.tracks.selectedTrack!;
    let timestamp = 0;
    try {
      for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
        signal.throwIfAborted();
        const { image } = await decoder.decode({ frameIndex });
        const duration =
          (image.duration ?? 0) / 1_000_000 || DEFAULT_GIF_FRAME_SECONDS;
        // 影片沒有透明背景
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        image.close();
        assertDuration(timestamp + duration);
        await source.add(timestamp, duration);
        timestamp += duration;
        onProgress((frameIndex + 1) / frameCount);
      }
    } catch (error) {
      await output.cancel();
      throw error;
    }
    await output.finalize();

    return await toResult(output);
  } finally {
    decoder.close();
  }
};
