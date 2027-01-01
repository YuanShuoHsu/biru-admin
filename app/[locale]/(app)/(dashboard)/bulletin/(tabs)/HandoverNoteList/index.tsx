"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";

import FormattedText from "@/components/FormattedText";

import { Delete } from "@mui/icons-material";
import {
  Button,
  Card,
  CardActions,
  CardContent,
  DialogContentText,
  IconButton,
  Pagination,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  HandoverNote,
  HandoverNoteListResponse,
  UpdateHandoverNoteDto,
} from "@/types/bulletin";

import {
  getHandoverNotesPageUrl,
  getHandoverNotesUrl,
  HANDOVER_NOTES_PAGE_SIZE,
} from "@/utils/bulletin";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const NotesStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const ConfirmStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const ConfirmTypography = styled(Typography)({
  overflowWrap: "anywhere",
  whiteSpace: "pre-line",
});

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledCardActions = styled(CardActions)(({ theme }) => ({
  paddingInline: theme.spacing(2),
}));

interface HandoverNoteListProps {
  empty: string;
  notes: HandoverNoteListResponse;
  organizationSlug: string;
  resolved: boolean;
}

const HandoverNoteList = ({
  empty,
  notes: initialNotes,
  organizationSlug,
  resolved,
}: HandoverNoteListProps) => {
  const [page, setPage] = useState(0);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tBulletin = useTranslations("bulletin.handovers");

  const { mutate } = useSWRConfig();

  const { data: { data: notes, total } = initialNotes } =
    useSWR<HandoverNoteListResponse>(
      getHandoverNotesPageUrl(organizationSlug, resolved, page),
      {
        fallbackData: page ? undefined : initialNotes,
        keepPreviousData: true,
      },
    );

  const pageCount = Math.max(1, Math.ceil(total / HANDOVER_NOTES_PAGE_SIZE));
  if (page >= pageCount) setPage(pageCount - 1);

  const notesUrl = getHandoverNotesUrl(organizationSlug);

  const refresh = () =>
    mutate((key) => typeof key === "string" && key.startsWith(notesUrl));

  const handleResolve = async ({ id }: HandoverNote) => {
    setPendingId(id);

    try {
      await fetcher(`${notesUrl}/${id}`, {
        body: JSON.stringify({
          resolved: !resolved,
        } satisfies UpdateHandoverNoteDto),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await refresh();
      setPendingId(null);
    }
  };

  const handleRemove = ({ content, id }: HandoverNote) =>
    setDialog({
      content: (
        <ConfirmStack>
          <DialogContentText>{tBulletin("remove.confirm")}</DialogContentText>
          <ConfirmTypography>{content}</ConfirmTypography>
        </ConfirmStack>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`${notesUrl}/${id}`, { method: "DELETE" });

          enqueueSnackbar(tBulletin("remove.success"), { variant: "success" });
        } finally {
          await refresh();
        }
      },
      open: true,
      title: tBulletin("remove.title"),
    });

  if (!notes.length)
    return <Typography color="textSecondary">{empty}</Typography>;

  return (
    <NotesStack>
      {notes.map((note) => (
        <Card key={note.id} variant="outlined">
          <CardContent>
            <ContentStack>
              <FormattedText>{note.content}</FormattedText>
              <Typography color="textSecondary" variant="caption">
                {tBulletin("createdBy", {
                  name: note.createdByName,
                  time: format.dateTime(new Date(note.createdAt), "dateTime"),
                })}
              </Typography>
              {note.resolvedAt && (
                <Typography color="textSecondary" variant="caption">
                  {tBulletin("resolvedBy", {
                    name: note.resolvedByName ?? "",
                    time: format.dateTime(
                      new Date(note.resolvedAt),
                      "dateTime",
                    ),
                  })}
                </Typography>
              )}
            </ContentStack>
          </CardContent>
          <StyledCardActions>
            <Button
              loading={pendingId === note.id}
              onClick={() => void handleResolve(note)}
              variant="outlined"
            >
              {tBulletin(resolved ? "reopen" : "resolve")}
            </Button>
            {note.canDelete && (
              <Tooltip title={tBulletin("remove.title")}>
                <IconButton
                  color="error"
                  onClick={() => handleRemove(note)}
                  size="small"
                >
                  <Delete fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </StyledCardActions>
        </Card>
      ))}
      {pageCount > 1 && (
        <Pagination
          count={pageCount}
          onChange={(_event, value) => setPage(value - 1)}
          page={page + 1}
        />
      )}
    </NotesStack>
  );
};

export default HandoverNoteList;
