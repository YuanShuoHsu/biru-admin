export const canvasToFile = async (
  canvas: HTMLCanvasElement | OffscreenCanvas,
  type = "image/png",
) => {
  const blob =
    canvas instanceof HTMLCanvasElement
      ? await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, type);
        })
      : await canvas.convertToBlob({ type });
  if (!blob) throw new Error("The canvas is empty");

  return new File([blob], "image", { type: blob.type });
};
