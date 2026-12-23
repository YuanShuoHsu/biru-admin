// https://mui.com/material-ui/react-avatar/#UploadAvatars.tsx
// https://mui.com/material-ui/react-button/#InputFileUpload.tsx

import imageCompression, { type Options } from "browser-image-compression";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import BadgeAvatars from "@/components/BadgeAvatars";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { CameraAlt, Close, RestartAlt } from "@mui/icons-material";
import {
  Avatar,
  ButtonBase,
  IconButton,
  type ButtonBaseProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useUploadAvatarStore } from "@/providers/upload-avatar-store-provider";

interface ShapeProps {
  aspectRatio: string;
  fullWidth: boolean;
  shape: "circle" | "square";
}

const StyledButtonBase = styled(ButtonBase, {
  shouldForwardProp: (prop) =>
    prop !== "aspectRatio" && prop !== "fullWidth" && prop !== "shape",
})<ButtonBaseProps & ShapeProps>(({ fullWidth, shape, theme }) => ({
  alignSelf: "center",
  borderRadius: shape === "square" ? theme.shape.borderRadius : "50%",
  ...(fullWidth && {
    width: "100%",

    "& .MuiBadge-root": { width: "100%" },
  }),

  "&:has(input:focus-visible)": {
    outline: "2px solid",
    outlineOffset: "2px",
  },
}));

const StyledAvatar = styled(Avatar, {
  shouldForwardProp: (prop) =>
    prop !== "aspectRatio" && prop !== "fullWidth" && prop !== "shape",
})<ShapeProps>(({ aspectRatio, fullWidth, shape, theme }) => ({
  width: "100%",
  maxWidth: fullWidth ? "100%" : "100px",
  height: "auto",
  aspectRatio,
  borderRadius: shape === "square" ? theme.shape.borderRadius : "50%",
}));

const VisuallyHiddenInput = styled("input")({
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: "1px",
});

const COMPRESSION_OPTIONS: Options = {
  maxSizeMB: 0.1,
  maxWidthOrHeight: 512,
  fileType: "image/webp",
  initialQuality: 0.8,
  useWebWorker: true,
};

const HIGH_QUALITY_COMPRESSION_OPTIONS: Options = {
  maxSizeMB: 0.4,
  maxWidthOrHeight: 1920,
  fileType: "image/webp",
  initialQuality: 0.8,
  useWebWorker: true,
};

const COMPRESSION_TIMEOUT_MS = 30_000;

const PHOTO_TYPES = ["image/heic", "image/heif", "image/jpeg"];

// https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toDataURL
// Safari 不能輸出 WebP，會默默改成 PNG，照片要縮得很小才壓得進大小上限
const canEncodeWebp = () =>
  document
    .createElement("canvas")
    .toDataURL("image/webp")
    .startsWith("data:image/webp");

interface UploadAvatarsProps {
  aspectRatio?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  highQuality?: boolean;
  initialSrc?: string | null;
  onChange?: (src: string | null) => void;
  shape?: "circle" | "square";
  uploadKey: string;
}

const UploadAvatars = ({
  aspectRatio = "1/1",
  disabled = false,
  fullWidth = false,
  highQuality = false,
  initialSrc,
  onChange,
  shape = "circle",
  uploadKey,
}: UploadAvatarsProps) => {
  const { processing, resetAvatarSrc, setAvatarSrc, setProcessing } =
    useUploadAvatarStore((state) => state);

  const tCommon = useTranslations("common");

  const avatarSrc = useUploadAvatarSrc(uploadKey, initialSrc);
  const canRestore = !!initialSrc && avatarSrc !== initialSrc;

  const handleAvatarChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setProcessing(true);

    try {
      const compressed = await imageCompression(file, {
        ...(highQuality
          ? HIGH_QUALITY_COMPRESSION_OPTIONS
          : COMPRESSION_OPTIONS),
        ...(PHOTO_TYPES.includes(file.type) &&
          !canEncodeWebp() && { fileType: "image/jpeg" }),
        signal: AbortSignal.timeout(COMPRESSION_TIMEOUT_MS),
      });

      const src = await imageCompression.getDataUrlFromFile(compressed);

      setAvatarSrc(uploadKey, src);
      onChange?.(src);
    } catch {
      enqueueSnackbar(tCommon("imageProcessingFailed"), { variant: "error" });
    } finally {
      setProcessing(false);
    }
  };

  const handleRemoveAvatar = (e: React.MouseEvent) => {
    e.preventDefault();

    setAvatarSrc(uploadKey, null);
    onChange?.(null);
  };

  const handleRestoreAvatar = (e: React.MouseEvent) => {
    e.preventDefault();

    resetAvatarSrc(uploadKey);
    onChange?.(initialSrc ?? null);
  };

  return (
    <StyledButtonBase
      aria-label={tCommon("image.upload")}
      aspectRatio={aspectRatio}
      component="label"
      disabled={disabled}
      fullWidth={fullWidth}
      role={undefined}
      shape={shape}
      tabIndex={-1}
    >
      <BadgeAvatars
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
        badgeContent={
          canRestore && !disabled ? (
            <IconButton
              aria-label={tCommon("image.restore")}
              component="span"
              onClick={handleRestoreAvatar}
              size="small"
            >
              <RestartAlt fontSize="inherit" />
            </IconButton>
          ) : null
        }
        slotProps={{ badge: { "aria-hidden": !canRestore } }}
      >
        <BadgeAvatars
          badgeContent={
            disabled ? null : avatarSrc ? (
              <IconButton
                aria-label={tCommon("image.remove")}
                component="span"
                onClick={handleRemoveAvatar}
                size="small"
              >
                <Close fontSize="inherit" />
              </IconButton>
            ) : (
              <IconButton
                component="span"
                role={undefined}
                size="small"
                tabIndex={-1}
              >
                <CameraAlt fontSize="inherit" />
              </IconButton>
            )
          }
          slotProps={{ badge: { "aria-hidden": !avatarSrc } }}
        >
          <StyledAvatar
            alt={tCommon("image.label")}
            aspectRatio={aspectRatio}
            fullWidth={fullWidth}
            shape={shape}
            src={avatarSrc || undefined}
          />
          <VisuallyHiddenInput
            accept="image/*"
            disabled={disabled || processing}
            onChange={handleAvatarChange}
            type="file"
          />
        </BadgeAvatars>
      </BadgeAvatars>
    </StyledButtonBase>
  );
};

export default UploadAvatars;
