// https://mui.com/material-ui/react-button/#file-upload
// https://dndkit.com/react/hooks/use-sortable/

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { ChangeEvent, DragEvent } from "react";

import { MAX_CATALOG_MEDIA } from "@/constants/catalog";

import { arrayMove } from "@dnd-kit/helpers";
import { DragDropProvider, type DragEndEvent } from "@dnd-kit/react";
import { isSortableOperation, useSortable } from "@dnd-kit/react/sortable";

import {
  AddPhotoAlternate,
  Close,
  DragIndicator,
  Edit,
  StarBorder,
} from "@mui/icons-material";
import {
  Avatar,
  Button,
  Chip,
  FormControl,
  FormHelperText,
  IconButton,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useUploadAvatarStore } from "@/providers/upload-avatar-store-provider";

import { compressImage } from "@/utils/compressImage";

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

const MediaImage = styled(Avatar)(({ theme }) => ({
  width: "100%",
  height: "auto",
  aspectRatio: "16/9",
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

interface MediaItemProps {
  alt: string;
  onRemove: () => void;
  onReplace: (file: File) => void;
  onSetAsCover?: () => void;
  src: string;
}

const MediaItem = ({
  alt,
  onRemove,
  onReplace,
  onSetAsCover,
  src,
}: MediaItemProps) => {
  const processing = useUploadAvatarStore((state) => state.processing);

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  return (
    <>
      <MediaImage
        alt={alt}
        slotProps={{ img: { draggable: false } }}
        src={src}
        variant="square"
      />
      <MediaActions>
        {onSetAsCover && (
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
        <Tooltip title={tCatalog("media.replace")}>
          <span>
            <IconButton
              component="label"
              disabled={processing}
              role={undefined}
              size="small"
              tabIndex={-1}
            >
              <Edit fontSize="inherit" />
              <VisuallyHiddenInput
                accept="image/*"
                aria-label={tCatalog("media.replace")}
                disabled={processing}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) onReplace(file);
                }}
                type="file"
              />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={tCommon("image.remove")}>
          <span>
            <IconButton
              aria-label={tCommon("image.remove")}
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
    id: props.src,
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
  onChange: (images: string[]) => void;
  value: string[];
}

const MediaUpload = ({ onChange, value }: MediaUploadProps) => {
  const { processing, setProcessing } = useUploadAvatarStore((state) => state);

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  const [cover, ...media] = value;
  const altOf = (index: number) => `${tCommon("image.label")} ${index + 1}`;

  const compressFiles = async (files: File[]) => {
    setProcessing(true);

    const images: string[] = [];
    for (const file of files)
      try {
        images.push(await compressImage(file, { highQuality: true }));
      } catch {
        enqueueSnackbar(tCommon("imageProcessingFailed"), { variant: "error" });
      }

    setProcessing(false);

    return images;
  };

  const handleAdd = async (files: File[]) => {
    const accepted = files.slice(0, MAX_CATALOG_MEDIA + 1 - value.length);
    if (accepted.length < files.length)
      enqueueSnackbar(tCatalog("media.max", { max: MAX_CATALOG_MEDIA }), {
        variant: "warning",
      });
    if (!accepted.length) return;

    onChange([...new Set([...value, ...(await compressFiles(accepted))])]);
  };

  const handleReplace = async (index: number, file: File) => {
    const [image] = await compressFiles([file]);
    if (image && !value.includes(image)) onChange(value.with(index, image));
  };

  const handleDragEnd = ({ operation }: DragEndEvent) => {
    if (!isSortableOperation(operation)) return;

    const { canceled, source } = operation;
    if (canceled || !source) return;

    onChange(arrayMove(value, source.initialIndex + 1, source.index + 1));
  };

  const itemProps = (src: string, index: number) => ({
    alt: altOf(index),
    onRemove: () => onChange(value.filter((image) => image !== src)),
    onReplace: (file: File) => void handleReplace(index, file),
    src,
  });

  return (
    <StyledFormControl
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
          <CoverChip label={tCatalog("media.cover")} size="small" />
        </MediaFrame>
      )}
      {media.length > 0 && (
        <DragDropProvider onDragEnd={handleDragEnd}>
          <MediaList>
            {media.map((src, index) => (
              <SortableMediaItem
                {...itemProps(src, index + 1)}
                index={index}
                key={src}
                onSetAsCover={() => onChange(arrayMove(value, index + 1, 0))}
              />
            ))}
          </MediaList>
        </DragDropProvider>
      )}
      <Button
        component="label"
        disabled={value.length > MAX_CATALOG_MEDIA}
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
          accept="image/*"
          disabled={processing || value.length > MAX_CATALOG_MEDIA}
          multiple
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            void handleAdd(files);
          }}
          type="file"
        />
      </Button>
      <FormHelperText>
        {tCatalog("media.helperText", { max: MAX_CATALOG_MEDIA })}
      </FormHelperText>
    </StyledFormControl>
  );
};

export default MediaUpload;
