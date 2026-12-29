"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";

import { SectionsStack } from "../styled";

import AnnouncementCards from "@/app/[locale]/(app)/(dashboard)/bulletin/(tabs)/AnnouncementCards";

import { useRoutes } from "@/hooks/useRoutes";

import { Alert, Button, Typography } from "@mui/material";

import type { MyAnnouncement } from "@/types/bulletin";

import { getMyAnnouncementsUrl, isPending } from "@/utils/bulletin";

interface UnreadBulletinProps {
  announcements: MyAnnouncement[];
  handbookNeedsRead: boolean;
  heading?: string;
  onNavigate?: () => void;
  organizationSlug: string;
}

const UnreadBulletin = ({
  announcements: initialAnnouncements,
  handbookNeedsRead,
  heading,
  onNavigate,
  organizationSlug,
}: UnreadBulletinProps) => {
  const tBulletin = useTranslations("bulletin");

  const navItem = useRoutes();

  const { data: announcements = initialAnnouncements } = useSWR<
    MyAnnouncement[]
  >(getMyAnnouncementsUrl(organizationSlug), {
    fallbackData: initialAnnouncements,
  });

  if (!handbookNeedsRead && !announcements.some(isPending))
    return heading ? null : (
      <Typography>{tBulletin("announcements.allRead")}</Typography>
    );

  return (
    <SectionsStack>
      {heading && (
        <Typography component="h2" variant="h6">
          {heading}
        </Typography>
      )}
      {handbookNeedsRead && (
        <Alert
          action={
            <Button
              color="inherit"
              href={navItem("/bulletin/handbook").to}
              onClick={onNavigate}
              size="small"
            >
              {tBulletin("handbook.open")}
            </Button>
          }
          severity="warning"
        >
          {tBulletin("handbook.needsRead")}
        </Alert>
      )}
      <AnnouncementCards
        announcements={initialAnnouncements}
        organizationSlug={organizationSlug}
        pendingOnly
      />
    </SectionsStack>
  );
};

export default UnreadBulletin;
