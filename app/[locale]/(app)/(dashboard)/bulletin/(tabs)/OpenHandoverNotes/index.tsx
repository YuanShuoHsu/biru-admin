"use client";

import { useTranslations } from "next-intl";

import HandoverNoteDialog, {
  HANDOVER_NOTE_FORM_ID,
} from "../HandoverNoteDialog";
import HandoverNoteList from "../HandoverNoteList";

import { Add } from "@mui/icons-material";
import { Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { HandoverNoteListResponse } from "@/types/bulletin";

const HeaderStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

interface OpenHandoverNotesProps {
  notes: HandoverNoteListResponse;
  organizationSlug: string;
}

const OpenHandoverNotes = ({
  notes,
  organizationSlug,
}: OpenHandoverNotesProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const tBulletin = useTranslations("bulletin.handovers");

  const handleCreate = () =>
    setDialog({
      content: <HandoverNoteDialog organizationSlug={organizationSlug} />,
      formId: HANDOVER_NOTE_FORM_ID,
      open: true,
      title: tBulletin("create.title"),
    });

  return (
    <>
      <HeaderStack direction="row">
        <Typography component="h2" variant="h6">
          {tBulletin("open")}
        </Typography>
        <Button
          onClick={handleCreate}
          size="small"
          startIcon={<Add />}
          variant="outlined"
        >
          {tBulletin("create.title")}
        </Button>
      </HeaderStack>
      <HandoverNoteList
        empty={tBulletin("emptyOpen")}
        notes={notes}
        organizationSlug={organizationSlug}
        resolved={false}
      />
    </>
  );
};

export default OpenHandoverNotes;
