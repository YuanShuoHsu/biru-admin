"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { useId, useState } from "react";

import UpdateMenuDialog from "../UpdateMenuDialog";

import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import {
  Edit,
  ExpandMore,
  Gavel,
  History,
  PictureAsPdf,
  RestaurantMenu,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Card,
  CardActions,
  CardContent,
  CardMedia,
  Chip,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { type CSSObject, styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import theme from "@/theme";

import type { Menu } from "@/types/menus";

import { fetchFile, getExportFileName, saveFile } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";

const StyledCard = styled(Card)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",

  [theme.breakpoints.up("sm")]: {
    flexDirection: "row",
  },
}));

const StyledCardMedia = styled(CardMedia)(({ theme }) => ({
  width: "100%",
  backgroundColor: theme.palette.action.hover,
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  aspectRatio: "16 / 9",
  flexShrink: 0,

  [theme.breakpoints.up("sm")]: {
    width: theme.spacing(25),
    aspectRatio: "auto",
  },
}));

const InfoStack = styled(Stack)({
  flex: 1,
  minWidth: 0,
});

const StyledCardContent = styled(CardContent)({
  paddingBottom: 0,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
});

const wrapStyle: CSSObject = {
  overflowWrap: "anywhere",
};

// 全文很長，先收起來，才不用捲很遠才看到下面的表格
const RulesAccordion = styled(Accordion)({
  backgroundColor: "transparent",
});

const RulesAccordionSummary = styled(AccordionSummary)({
  padding: 0,
});

const RulesAccordionDetails = styled(AccordionDetails)({
  padding: 0,
});

const NameStack = styled(Stack)({
  alignItems: "center",
  flexDirection: "row",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}) as typeof Stack;

const NameTypography = styled(Typography)({
  ...wrapStyle,
  fontWeight: "bold",
}) as typeof Typography;

const WrapTypography = styled(Typography)({
  ...wrapStyle,
  whiteSpace: "pre-line",
});

const StyledCardActions = styled(CardActions)(({ theme }) => ({
  padding: theme.spacing(2),
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const PdfFrame = styled("iframe")(({ theme }) => ({
  display: "block",
  width: "100%",
  aspectRatio: "210 / 297",
  border: `1px solid ${theme.palette.divider}`,
}));

interface MenuCardProps {
  canViewAuditLog?: boolean;
  canWrite?: boolean;
  loading?: boolean;
  menu?: Menu;
  organizationName?: string;
  organizationSlug?: string;
}

const MenuCard = ({
  canViewAuditLog = false,
  canWrite = false,
  loading = false,
  menu,
  organizationName = "",
  organizationSlug = "",
}: MenuCardProps) => {
  const id = useId();

  const [loadingPdf, setLoadingPdf] = useState(false);

  const { setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const router = useRouter();

  const searchParams = useSearchParams();

  const isPlatformAdmin = useSession()?.user.role === "admin";

  const diningRules = menu?.diningRules;

  const tAudit = useTranslations("audit");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");
  const tOrganizations = useTranslations("organizations");

  const handleEditMenu = () => {
    if (!menu) return;

    setDialog({
      content: (
        <UpdateMenuDialog
          menu={menu}
          mutate={router.refresh}
          organizationSlug={organizationSlug}
        />
      ),
      formId: "update-menu-form",
      open: true,
      title: tMenus("diningRules.title"),
    });
  };

  const handlePreviewPdf = async () => {
    if (!menu) return;

    try {
      setLoadingPdf(true);

      const url = URL.createObjectURL(
        await fetchFile(
          `/api/organizations/${menu.organizationId}/order-menu/pdf`,
          { fallbackMessage: tCommon("error.title"), locale },
        ),
      );
      const fileName = getExportFileName(
        organizationName,
        tMenus("printMenu.label"),
      );

      setDialog({
        confirmText: tMenus("printMenu.download"),
        // https://developer.mozilla.org/docs/Web/API/Navigator/pdfViewerEnabled
        ...(navigator.pdfViewerEnabled
          ? {
              content: <PdfFrame src={url} title={tMenus("printMenu.title")} />,
            }
          : { contentText: tMenus("printMenu.previewUnsupported") }),
        maxWidth: "md",
        onConfirm: async () => saveFile(url, `${fileName}.pdf`),
        onExited: () => URL.revokeObjectURL(url),
        open: true,
        title: tMenus("printMenu.title"),
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setLoadingPdf(false);
    }
  };

  return (
    <StyledCard variant="outlined">
      <StyledCardMedia image={menu?.imageUrl || undefined}>
        {!menu?.imageUrl && (
          <RestaurantMenu color="disabled" fontSize="large" />
        )}
      </StyledCardMedia>
      <InfoStack>
        <StyledCardContent>
          {loading && (
            <NameTypography variant="subtitle1">
              <Skeleton width={160} />
            </NameTypography>
          )}
          {diningRules && (
            <RulesAccordion disableGutters elevation={0}>
              <RulesAccordionSummary
                aria-controls={`${id}-content`}
                expandIcon={<ExpandMore />}
                id={`${id}-header`}
              >
                <NameStack component="span">
                  <NameTypography component="span" variant="subtitle1">
                    {localize(diningRules.name, locale)}
                  </NameTypography>
                  <Chip
                    color={diningRules.followsBrand ? "default" : "primary"}
                    component="span"
                    label={tMenus(
                      `diningRules.source.${diningRules.followsBrand ? "brand" : "own"}.chip`,
                    )}
                    size="small"
                    variant="outlined"
                  />
                </NameStack>
              </RulesAccordionSummary>
              <RulesAccordionDetails>
                <WrapTypography color="textSecondary" variant="body2">
                  {localize(diningRules.description, locale)}
                </WrapTypography>
              </RulesAccordionDetails>
            </RulesAccordion>
          )}
          {diningRules?.hidesWifi && (
            <Alert
              action={
                canWrite && (
                  <Button
                    color="inherit"
                    href={`/organizations/${organizationSlug}/in-store`}
                    size="small"
                  >
                    {tOrganizations("inStore.wifi.update")}
                  </Button>
                )
              }
              severity="info"
            >
              {tMenus("diningRules.wifiHidden")}
            </Alert>
          )}
        </StyledCardContent>
        <StyledCardActions disableSpacing>
          {canWrite && (
            <Button
              onClick={handleEditMenu}
              size="small"
              startIcon={<Edit fontSize="small" />}
              variant="outlined"
            >
              {tMenus("diningRules.title")}
            </Button>
          )}
          {isPlatformAdmin && diningRules?.followsBrand && (
            <Button
              href="/dining-rules"
              size="small"
              startIcon={<Gavel fontSize="small" />}
              variant="outlined"
            >
              {tMenus("diningRules.brand.edit")}
            </Button>
          )}
          {canViewAuditLog && (
            <Button
              href={getHref("/menus/audit-logs", {
                ...DEFAULT_PAGINATION_QUERY,
                organization: searchParams.get("organization"),
              })}
              size="small"
              startIcon={<History fontSize="small" />}
              variant="outlined"
            >
              {tAudit("title")}
            </Button>
          )}
          {menu && (
            <Button
              loading={loadingPdf}
              loadingPosition="start"
              onClick={handlePreviewPdf}
              size="small"
              startIcon={<PictureAsPdf fontSize="small" />}
              variant="outlined"
            >
              {tMenus("printMenu.label")}
            </Button>
          )}
        </StyledCardActions>
      </InfoStack>
    </StyledCard>
  );
};

export default MenuCard;
