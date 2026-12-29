"use client";

import { useTranslations } from "next-intl";

import HandoverNoteList from "../HandoverNoteList";
import OpenHandoverNotes from "../OpenHandoverNotes";

import { Typography } from "@mui/material";

import type { HandoverNoteListResponse } from "@/types/bulletin";

interface HandoversProps {
  openNotes: HandoverNoteListResponse;
  organizationSlug: string;
  resolvedNotes: HandoverNoteListResponse;
}

const Handovers = ({
  openNotes,
  organizationSlug,
  resolvedNotes,
}: HandoversProps) => {
  const tBulletin = useTranslations("bulletin.handovers");

  return (
    <>
      <OpenHandoverNotes
        notes={openNotes}
        organizationSlug={organizationSlug}
      />
      <Typography component="h2" variant="h6">
        {tBulletin("resolved")}
      </Typography>
      <Typography color="textSecondary" variant="body2">
        {tBulletin("retention")}
      </Typography>
      <HandoverNoteList
        empty={tBulletin("emptyResolved")}
        notes={resolvedNotes}
        organizationSlug={organizationSlug}
        resolved
      />
    </>
  );
};

export default Handovers;
