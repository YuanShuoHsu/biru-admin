"use client";

import { useTranslations } from "next-intl";

import AnnouncementCards from "../AnnouncementCards";

import { Typography } from "@mui/material";

import type { MyAnnouncement } from "@/types/bulletin";

interface AnnouncementsProps {
  announcements: MyAnnouncement[];
  organizationSlug: string;
}

const Announcements = ({
  announcements,
  organizationSlug,
}: AnnouncementsProps) => {
  const tBulletin = useTranslations("bulletin.announcements");

  return (
    <>
      <Typography color="textSecondary" variant="body2">
        {tBulletin("notConsent")}
      </Typography>
      <AnnouncementCards
        announcements={announcements}
        empty={tBulletin("empty")}
        organizationSlug={organizationSlug}
      />
    </>
  );
};

export default Announcements;
