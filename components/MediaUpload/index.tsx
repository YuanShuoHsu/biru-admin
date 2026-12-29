// https://mui.com/material-ui/react-button/#file-upload
// https://dndkit.com/react/hooks/use-sortable/

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import {
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
  useState,
} from "react";

import MediaPreviewDialog from "@/components/MediaPreviewDialog";

import {
  CATALOG_MEDIA_ACCEPT,
  MAX_CATALOG_MEDIA,
  MAX_MODEL_BYTES,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_SECONDS,
  MAX_VIDEO_SOURCE_BYTES,
  MEGABYTE,
  PREVIEW_IMAGE_ACCEPT,
} from "@/constants/catalog";

import { arrayMove } from "@dnd-kit/helpers";
import { DragDropProvider, type DragEndEvent } from "@dnd-kit/react";
import { isSortableOperation, useSortable } from "@dnd-kit/react/sortable";

import {
  AddPhotoAlternate,
  Close,
  DragIndicator,
  Edit,
  PhotoCamera,
  PlayCircle,
  StarBorder,
  ViewInAr,
} from "@mui/icons-material";
import {
  Avatar,
  Button,
  Chip,
  FormControl,
  FormHelperText,
  IconButton,
  LinearProgress,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useUploadAvatarStore } from "@/providers/upload-avatar-store-provider";

import type { CatalogMediaValue } from "@/types/catalog";

import { withCover } from "@/utils/catalog";
import { MediaError } from "@/utils/media/mediaError";
import {
  processMediaFile,
  processPreviewImage,
} from "@/utils/media/processMediaFile";

const StyledFormControl = styled(FormControl)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const MediaList = styled("ul")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: theme.spacing(1),
  margin: 0,
  padding: 0,
  listStyle: "none",

  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  },
}));

const MediaFrame = styled("div")({ position: "relative" });

const SortableFrame = styled("li", {
  shouldForwardProp: (prop) => prop !== "isDragging",
})<{ isDragging: boolean }>(({ isDragging }) => ({
  position: "relative",
  opacity: isDragging ? 0.5 : 1,
}));

const MediaImage = styled(Avatar, {
  shouldForwardProp: (prop) => prop !== "aspectRatio",
})<{ aspectRatio: string }>(({ aspectRatio, theme }) => ({
  width: "100%",
  height: "auto",
  aspectRatio,
  borderRadius: theme.shape.borderRadius,
}));

const CoverChip = styled(Chip)(({ theme }) => ({
  position: "absolute",
  bottom: theme.spacing(0.5),
  left: theme.spacing(0.5),
}));

const MediaActions = styled(Stack)(({ theme }) => ({
  position: "absolute",
  top: theme.spacing(0.5),
  right: theme.spacing(0.5),
  flexDirection: "row",
  backgroundColor: theme.vars.palette.background.paper,
  borderRadius: theme.shape.borderRadius,
  boxShadow: theme.shadows[2],
}));

const DragHandleButton = styled(IconButton)(({ theme }) => ({
  position: "absolute",
  bottom: theme.spacing(0.5),
  left: theme.spacing(0.5),
  backgroundColor: theme.vars.palette.background.paper,
  borderRadius: theme.shape.borderRadius,
  boxShadow: theme.shadows[2],
  cursor: "grab",
  touchAction: "none",

  "&:hover": { backgroundColor: theme.vars.palette.background.paper },
}));

const PreviewButton = styled(IconButton)(({ theme }) => ({
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  backgroundColor: theme.vars.palette.background.paper,
  boxShadow: theme.shadows[2],

  "&:hover": { backgroundColor: theme.vars.palette.background.paper },
}));

const ProgressStack = styled(Stack)(({ theme }) => ({
  flexDirection: "row",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledLinearProgress = styled(LinearProgress)({ flexGrow: 1 });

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

const mediaKeyOf = ({ image, url }: CatalogMediaValue) => url ?? image;

const FileIconButton = ({
  accept,
  children,
  label,
  onSelect,
}: {
  accept: string;
  children: ReactNode;
  label: string;
  onSelect: (file: File) => void;
}) => {
  const processing = useUploadAvatarStore((state) => state.processing);

  return (
    <Tooltip title={label}>
      <span>
        <IconButton
          component="label"
          disabled={processing}
          role={undefined}
          size="small"
          tabIndex={-1}
        >
          {children}
          <VisuallyHiddenInput
            accept={accept}
            aria-label={label}
            disabled={processing}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onSelect(file);
            }}
            type="file"
          />
        </IconButton>
      </span>
    </Tooltip>
  );
};

interface MediaItemProps {
  alt: string;
  aspectRatio?: string;
  media: CatalogMediaValue;
  onPreview: () => void;
  onRemove: () => void;
  onReplace: (file: File) => void;
  onReplaceImage: (file: File) => void;
  onSetAsCover?: () => void;
}

const MediaItem = ({
  alt,
  aspectRatio = "16/9",
  media: { image, type },
  onPreview,
  onRemove,
  onReplace,
  onReplaceImage,
  onSetAsCover,
}: MediaItemProps) => {
  const processing = useUploadAvatarStore((state) => state.processing);

  const tCatalog = useTranslations("catalog");

  const isImage = type === "image";

  return (
    <>
      <MediaImage
        alt={alt}
        aspectRatio={aspectRatio}
        slotProps={{ img: { draggable: false } }}
        src={image}
        variant="square"
      />
      {!isImage && (
        <PreviewButton
          aria-label={tCatalog(
            type === "video" ? "media.playVideo" : "media.viewModel",
          )}
          onClick={onPreview}
        >
          {type === "video" ? <PlayCircle /> : <ViewInAr />}
        </PreviewButton>
      )}
      <MediaActions>
        {onSetAsCover && isImage && (
          <Tooltip title={tCatalog("media.setAsCover")}>
            <span>
              <IconButton
                aria-label={tCatalog("media.setAsCover")}
                disabled={processing}
                onClick={onSetAsCover}
                size="small"
              >
                <StarBorder fontSize="inherit" />
              </IconButton>
            </span>
          </Tooltip>
        )}
        {!isImage && (
          <FileIconButton
            accept={PREVIEW_IMAGE_ACCEPT}
            label={tCatalog("media.replaceImage")}
            onSelect={onReplaceImage}
          >
            <PhotoCamera fontSize="inherit" />
          </FileIconButton>
        )}
        <FileIconButton
          accept={CATALOG_MEDIA_ACCEPT}
          label={tCatalog("media.replace")}
          onSelect={onReplace}
        >
          <Edit fontSize="inherit" />
        </FileIconButton>
        <Tooltip title={tCatalog("media.remove")}>
          <span>
            <IconButton
              aria-label={tCatalog("media.remove")}
              color="error"
              disabled={processing}
              onClick={onRemove}
              size="small"
            >
              <Close fontSize="inherit" />
            </IconButton>
          </span>
        </Tooltip>
      </MediaActions>
    </>
  );
};

const SortableMediaItem = ({
  index,
  ...props
}: MediaItemProps & { index: number }) => {
  const processing = useUploadAvatarStore((state) => state.processing);

  const tCatalog = useTranslations("catalog");

  const { handleRef, isDragging, ref } = useSortable({
    disabled: processing,
    id: mediaKeyOf(props.media),
    index,
  });

  return (
    <SortableFrame isDragging={isDragging} ref={ref}>
      <MediaItem {...props} />
      <DragHandleButton
        aria-label={tCatalog("media.move")}
        disabled={processing}
        ref={handleRef}
        size="small"
      >
        <DragIndicator fontSize="inherit" />
      </DragHandleButton>
    </SortableFrame>
  );
};

interface MediaUploadProps {
  aspectRatio?: string;
  error?: string;
  helperText?: string;
  onChange: (media: CatalogMediaValue[]) => void;
  single?: boolean;
  value: CatalogMediaValue[];
}

const MediaUpload = ({
  aspectRatio,
  error,
  helperText,
  onChange,
  single = false,
  value,
}: MediaUploadProps) => {
  const [conversion, setConversion] = useState<{
    controller: AbortController;
    progress: number;
  } | null>(null);
  const [previewed, setPreviewed] = useState<CatalogMediaValue | null>(null);

  const { processing, setProcessing } = useUploadAvatarStore((state) => state);

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  const [cover, ...media] = value;
  const maxItems = single ? 1 : MAX_CATALOG_MEDIA + 1;
  const arrange = (items: CatalogMediaValue[]) =>
    (single ? items : withCover(items)).slice(0, maxItems);
  const altOf = (index: number) => `${tCommon("image.label")} ${index + 1}`;

  const showError = (error: unknown) =>
    enqueueSnackbar(
      error instanceof MediaError
        ? tCatalog(`media.errors.${error.code}`, {
            maxModelSize: MAX_MODEL_BYTES / MEGABYTE,
            maxSeconds: MAX_VIDEO_SECONDS,
            maxSourceSize: MAX_VIDEO_SOURCE_BYTES / MEGABYTE,
            maxVideoSize: MAX_VIDEO_BYTES / MEGABYTE,
          })
        : tCommon("imageProcessingFailed"),
      { variant: "error" },
    );

  const processFiles = async (files: File[]) => {
    const controller = new AbortController();
    const { signal } = controller;
    setProcessing(true);

    const processed: CatalogMediaValue[] = [];
    for (const file of files) {
      if (signal.aborted) break;

      try {
        processed.push(
          await processMediaFile(file, {
            fallbackImage: cover?.image,
            onProgress: (progress) => setConversion({ controller, progress }),
            signal,
          }),
        );
      } catch (error) {
        if (!signal.aborted) showError(error);
      } finally {
        setConversion(null);
      }
    }

    setProcessing(false);

    return processed;
  };

  const handleAdd = async (files: File[]) => {
    const accepted = files.slice(0, maxItems - value.length);
    if (accepted.length < files.length)
      enqueueSnackbar(
        single
          ? tCatalog("media.maxSingle")
          : tCatalog("media.max", { max: MAX_CATALOG_MEDIA }),
        { variant: "warning" },
      );
    if (!accepted.length) return;

    const added = new Map(
      [...value, ...(await processFiles(accepted))].map((item) => [
        mediaKeyOf(item),
        item,
      ]),
    );
    onChange(arrange([...added.values()]));
  };

  const handleReplace = async (index: number, file: File) => {
    const [replaced] = await processFiles([file]);
    if (
      replaced &&
      !value.some((item) => mediaKeyOf(item) === mediaKeyOf(replaced))
    )
      onChange(arrange(value.with(index, replaced)));
  };

  const handleReplaceImage = async (index: number, file: File) => {
    setProcessing(true);

    try {
      const image = await processPreviewImage(file);
      onChange(value.with(index, { ...value[index], image }));
    } catch (error) {
      showError(error);
    } finally {
      setProcessing(false);
    }
  };

  const handleDragEnd = ({ operation }: DragEndEvent) => {
    if (!isSortableOperation(operation)) return;

    const { canceled, source } = operation;
    if (canceled || !source) return;

    onChange(arrayMove(value, source.initialIndex + 1, source.index + 1));
  };

  const itemProps = (item: CatalogMediaValue, index: number) => ({
    alt: altOf(index),
    aspectRatio,
    media: item,
    onPreview: () => setPreviewed(item),
    onRemove: () => onChange(arrange(value.toSpliced(index, 1))),
    onReplace: (file: File) => void handleReplace(index, file),
    onReplaceImage: (file: File) => void handleReplaceImage(index, file),
  });

  return (
    <StyledFormControl
      error={!!error}
      fullWidth
      onDragOver={(event: DragEvent) => event.preventDefault()}
      onDrop={(event: DragEvent) => {
        event.preventDefault();
        if (!processing) void handleAdd([...event.dataTransfer.files]);
      }}
    >
      {cover && (
        <MediaFrame>
          <MediaItem {...itemProps(cover, 0)} />
          {!single && (
            <CoverChip label={tCatalog("media.cover")} size="small" />
          )}
        </MediaFrame>
      )}
      {media.length > 0 && (
        <DragDropProvider onDragEnd={handleDragEnd}>
          <MediaList>
            {media.map((item, index) => (
              <SortableMediaItem
                {...itemProps(item, index + 1)}
                index={index}
                key={mediaKeyOf(item)}
                onSetAsCover={() => onChange(arrayMove(value, index + 1, 0))}
              />
            ))}
          </MediaList>
        </DragDropProvider>
      )}
      <Button
        component="label"
        disabled={value.length >= maxItems}
        fullWidth
        loading={processing}
        loadingPosition="start"
        role={undefined}
        startIcon={<AddPhotoAlternate />}
        tabIndex={-1}
        variant="outlined"
      >
        {tCatalog("media.add")}
        <VisuallyHiddenInput
          accept={CATALOG_MEDIA_ACCEPT}
          disabled={processing || value.length >= maxItems}
          multiple={!single}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            void handleAdd(files);
          }}
          type="file"
        />
      </Button>
      {conversion && (
        <ProgressStack>
          <StyledLinearProgress
            aria-label={tCatalog("media.converting")}
            value={conversion.progress * 100}
            variant="determinate"
          />
          <Button onClick={() => conversion.controller.abort()} size="small">
            {tCatalog("media.cancelConversion")}
          </Button>
        </ProgressStack>
      )}
      <FormHelperText>
        {error ??
          helperText ??
          tCatalog("media.helperText", {
            max: MAX_CATALOG_MEDIA,
            maxSeconds: MAX_VIDEO_SECONDS,
          })}
      </FormHelperText>
      <MediaPreviewDialog
        label={tCatalog("media.preview")}
        media={previewed}
        onClose={() => setPreviewed(null)}
      />
    </StyledFormControl>
  );
};

export default MediaUpload;
