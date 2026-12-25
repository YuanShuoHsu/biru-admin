import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";

import { Close } from "@mui/icons-material";
import {
  Alert,
  CircularProgress,
  Dialog,
  IconButton,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { CatalogMediaValue } from "@/types/catalog";

const ModelViewer = dynamic(() => import("@/components/ModelViewer"), {
  ssr: false,
});

const PreviewBox = styled("div")(({ theme }) => ({
  width: "100%",
  aspectRatio: "16/9",
  backgroundColor: theme.vars.palette.action.hover,
}));

const PreviewVideo = styled("video")({
  display: "block",
  width: "100%",
  height: "100%",
  objectFit: "contain",
});

const CenteredStack = styled(Stack)({
  width: "100%",
  height: "100%",
  justifyContent: "center",
  alignItems: "center",
});

const CloseButton = styled(IconButton)(({ theme }) => ({
  position: "absolute",
  top: theme.spacing(1),
  right: theme.spacing(1),
  zIndex: 1,
  backgroundColor: theme.vars.palette.background.paper,
  boxShadow: theme.shadows[2],

  "&:hover": { backgroundColor: theme.vars.palette.background.paper },
}));

interface MediaPreviewDialogProps {
  label: string;
  media: CatalogMediaValue | null;
  onClose: () => void;
}

const MediaPreviewDialog = ({
  label,
  media,
  onClose,
}: MediaPreviewDialogProps) => {
  const tCatalog = useTranslations("catalog");
  const tDialog = useTranslations("dialog");

  return (
    <Dialog
      fullWidth
      maxWidth="md"
      onClose={onClose}
      open={!!media}
      slotProps={{ paper: { "aria-label": tCatalog("media.preview") } }}
    >
      <CloseButton aria-label={tDialog("close")} onClick={onClose} size="small">
        <Close fontSize="inherit" />
      </CloseButton>
      <PreviewBox>
        {media?.type === "video" && (
          <PreviewVideo
            aria-label={label}
            autoPlay
            controls
            loop
            muted
            playsInline
            poster={media.image}
            src={media.url ?? undefined}
          />
        )}
        {media?.type === "model" && media.url && (
          <ModelViewer
            fallback={
              <CenteredStack>
                <Alert severity="error">
                  {tCatalog("media.errors.modelPreview")}
                </Alert>
              </CenteredStack>
            }
            label={label}
            loading={
              <CenteredStack>
                <CircularProgress />
              </CenteredStack>
            }
            url={media.url}
          />
        )}
      </PreviewBox>
    </Dialog>
  );
};

export default MediaPreviewDialog;
