export type MediaErrorCode =
  | "animatedGif"
  | "audio"
  | "modelInvalid"
  | "modelTooLarge"
  | "proRaw"
  | "proRes"
  | "sourceTooLarge"
  | "thumbnail"
  | "tooLong"
  | "undecodable"
  | "unsupported"
  | "videoTooLarge";

export class MediaError extends Error {
  constructor(
    readonly code: MediaErrorCode,
    options?: ErrorOptions,
  ) {
    super(code, options);
  }
}
