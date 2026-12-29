"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import HandbookSectionDialog, {
  HANDBOOK_SECTION_FORM_ID,
} from "./HandbookSectionDialog";
import PublishHandbookDialog, {
  PUBLISH_HANDBOOK_FORM_ID,
} from "./PublishHandbookDialog";
import { SECTIONS_MAX } from "./definitions";

import FormattedText from "@/components/FormattedText";
import HandbookChanges from "@/components/HandbookChanges";

import {
  Add,
  ArrowDownward,
  ArrowUpward,
  Delete,
  Edit,
  ExpandMore,
  Publish,
} from "@mui/icons-material";
import {
  Accordion,
  AccordionActions,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  DialogContentText,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  HandbookDraft,
  HandbookSection,
  HandbookSectionInput,
  HandbookVersion,
  UpdateHandbookDraftDto,
} from "@/types/bulletin";

import { HANDBOOK_DRAFT_URL, HANDBOOK_VERSIONS_URL } from "@/utils/bulletin";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface HandbookEditorProps {
  draft: HandbookDraft;
  versions: HandbookVersion[];
}

const HandbookEditor = ({
  draft: initialDraft,
  versions: initialVersions,
}: HandbookEditorProps) => {
  const [moving, setMoving] = useState(false);

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tBulletin = useTranslations("bulletin.editor");

  const { data: draft = initialDraft, mutate: mutateDraft } =
    useSWR<HandbookDraft>(HANDBOOK_DRAFT_URL, { fallbackData: initialDraft });
  const { data: versions = initialVersions, mutate: mutateVersions } = useSWR<
    HandbookVersion[]
  >(HANDBOOK_VERSIONS_URL, { fallbackData: initialVersions });

  const { publishable, publishedVersion, sections, updatedAt } = draft;

  const saveSections = async (sections: HandbookSectionInput[]) => {
    const saved = await fetcher<HandbookDraft>(HANDBOOK_DRAFT_URL, {
      body: JSON.stringify({
        expectedUpdatedAt: updatedAt,
        sections: sections.map(({ content, id, title }) => ({
          content,
          id,
          title,
        })),
      } satisfies UpdateHandbookDraftDto),
      headers: { "Content-Type": "application/json" },
      method: "PUT",
    });

    await mutateDraft(saved, { revalidate: false });
  };

  const handleSectionDialog = (section?: HandbookSection) =>
    setDialog({
      content: (
        <HandbookSectionDialog
          onSave={(values) =>
            saveSections(
              section
                ? sections.map((item) =>
                    item.id === section.id ? { ...item, ...values } : item,
                  )
                : [...sections, values],
            )
          }
          section={section}
        />
      ),
      formId: HANDBOOK_SECTION_FORM_ID,
      maxWidth: "md",
      open: true,
      title: tBulletin(section ? "section.update" : "section.create"),
    });

  const handleMove = async (index: number, offset: -1 | 1) => {
    const moved = [...sections];
    const [section] = moved.splice(index, 1);
    moved.splice(index + offset, 0, section);

    setMoving(true);

    try {
      await saveSections(moved);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      await mutateDraft();
    } finally {
      setMoving(false);
    }
  };

  const handleRemove = ({ id, title }: HandbookSection) =>
    setDialog({
      content: (
        <DialogContentText>
          {tBulletin.rich("section.removeConfirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            title,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await saveSections(sections.filter((section) => section.id !== id));

          enqueueSnackbar(tBulletin("saved"), { variant: "success" });
        } catch (error) {
          await mutateDraft();

          throw error;
        }
      },
      open: true,
      title: tBulletin("section.remove"),
    });

  const handlePublish = () =>
    setDialog({
      confirmText: tBulletin("publish.label"),
      content: (
        <PublishHandbookDialog
          draft={draft}
          mutate={() => Promise.all([mutateDraft(), mutateVersions()])}
        />
      ),
      formId: PUBLISH_HANDBOOK_FORM_ID,
      open: true,
      title: tBulletin("publish.title"),
    });

  return (
    <>
      <ToolbarStack direction="row">
        <Button
          disabled={!publishable}
          onClick={handlePublish}
          size="small"
          startIcon={<Publish />}
          variant="contained"
        >
          {tBulletin("publish.label")}
        </Button>
        <Button
          disabled={sections.length >= SECTIONS_MAX}
          onClick={() => handleSectionDialog()}
          size="small"
          startIcon={<Add />}
          variant="outlined"
        >
          {tBulletin("section.create")}
        </Button>
      </ToolbarStack>
      <Alert severity={publishable ? "warning" : "success"}>
        {publishedVersion === null
          ? tBulletin("notPublished")
          : tBulletin(publishable ? "unpublishedChanges" : "upToDate", {
              version: publishedVersion,
            })}
      </Alert>
      <div>
        {sections.map((section, index) => (
          <Accordion
            disableGutters
            key={section.id}
            slotProps={{ transition: { unmountOnExit: true } }}
            variant="outlined"
          >
            <AccordionSummary expandIcon={<ExpandMore />}>
              <Typography>{section.title}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <FormattedText>{section.content}</FormattedText>
            </AccordionDetails>
            <AccordionActions>
              <Tooltip title={tBulletin("section.moveUp")}>
                <span>
                  <IconButton
                    aria-label={tBulletin("section.moveUp")}
                    disabled={moving || !index}
                    onClick={() => void handleMove(index, -1)}
                    size="small"
                  >
                    <ArrowUpward fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={tBulletin("section.moveDown")}>
                <span>
                  <IconButton
                    aria-label={tBulletin("section.moveDown")}
                    disabled={moving || index === sections.length - 1}
                    onClick={() => void handleMove(index, 1)}
                    size="small"
                  >
                    <ArrowDownward fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={tBulletin("section.update")}>
                <IconButton
                  onClick={() => handleSectionDialog(section)}
                  size="small"
                >
                  <Edit fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={tBulletin("section.remove")}>
                <span>
                  <IconButton
                    aria-label={tBulletin("section.remove")}
                    color="error"
                    disabled={sections.length === 1}
                    onClick={() => handleRemove(section)}
                    size="small"
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </AccordionActions>
          </Accordion>
        ))}
      </div>
      <Typography component="h2" variant="h6">
        {tBulletin("versions.label")}
      </Typography>
      {!versions.length && (
        <Typography color="textSecondary">
          {tBulletin("versions.empty")}
        </Typography>
      )}
      {versions.map(
        ({ changes, publishedAt, publishedByName, requiresRead, version }) => (
          <Card key={version} variant="outlined">
            <CardContent>
              <ToolbarStack direction="row">
                <Typography component="h3" variant="subtitle1">
                  {tBulletin("versions.version", { version })}
                </Typography>
                {requiresRead && (
                  <Chip
                    label={tBulletin("versions.requiresRead")}
                    size="small"
                  />
                )}
              </ToolbarStack>
              <Typography color="textSecondary" variant="body2">
                {tBulletin("versions.publishedBy", {
                  name: publishedByName,
                  time: format.dateTime(new Date(publishedAt), "dateTime"),
                })}
              </Typography>
              <HandbookChanges changes={changes} />
            </CardContent>
          </Card>
        ),
      )}
    </>
  );
};

export default HandbookEditor;
