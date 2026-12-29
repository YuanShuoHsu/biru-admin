"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import FormattedText from "@/components/FormattedText";

import {
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { MarkReadDto, MyAnnouncement } from "@/types/bulletin";

import {
  getAnnouncementsUrl,
  getMyAnnouncementsUrl,
  isPending,
  isUnread,
} from "@/utils/bulletin";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const CardsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const TitleStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledCardActions = styled(CardActions)(({ theme }) => ({
  paddingInline: theme.spacing(2),
}));

interface AnnouncementCardsProps {
  announcements: MyAnnouncement[];
  empty?: string;
  organizationSlug: string;
  pendingOnly?: boolean;
}

const AnnouncementCards = ({
  announcements: initialAnnouncements,
  empty,
  organizationSlug,
  pendingOnly = false,
}: AnnouncementCardsProps) => {
  const [readingId, setReadingId] = useState<string | null>(null);

  const format = useFormatter();

  const tBulletin = useTranslations("bulletin.announcements");
  const tCommon = useTranslations("common");

  const { data = initialAnnouncements, mutate } = useSWR<MyAnnouncement[]>(
    getMyAnnouncementsUrl(organizationSlug),
    { fallbackData: initialAnnouncements },
  );

  const announcements = pendingOnly ? data.filter(isPending) : data;

  const handleRead = async ({ id, version }: MyAnnouncement) => {
    setReadingId(id);

    try {
      await fetcher(`${getAnnouncementsUrl(organizationSlug)}/${id}/read`, {
        body: JSON.stringify({ version } satisfies MarkReadDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
      setReadingId(null);
    }
  };

  if (!announcements.length)
    return empty ? (
      <Typography color="textSecondary">{empty}</Typography>
    ) : null;

  return (
    <CardsStack>
      {announcements.map((announcement) => {
        const {
          content,
          createdByName,
          endsOn,
          id,
          isBrandWide,
          readAt,
          requiresRead,
          startsOn,
          title,
        } = announcement;

        return (
          <Card
            aria-labelledby={id}
            component="article"
            key={id}
            variant="outlined"
          >
            <CardContent>
              <ContentStack>
                <TitleStack direction="row">
                  <Typography component="h3" id={id} variant="subtitle1">
                    {title}
                  </Typography>
                  {isBrandWide && (
                    <Chip label={tBulletin("brandWide")} size="small" />
                  )}
                  {isUnread(announcement) && (
                    <Chip
                      color="warning"
                      label={tBulletin("unread")}
                      size="small"
                    />
                  )}
                </TitleStack>
                <Typography color="textSecondary" variant="caption">
                  {[
                    createdByName,
                    endsOn
                      ? format.dateTimeRange(
                          toStoreDate(startsOn).toDate(),
                          toStoreDate(endsOn).toDate(),
                          "date",
                        )
                      : format.dateTime(toStoreDate(startsOn).toDate(), "date"),
                  ].join(tCommon("middleDot"))}
                </Typography>
                <FormattedText>{content}</FormattedText>
              </ContentStack>
            </CardContent>
            {requiresRead && (
              <StyledCardActions>
                {readAt ? (
                  <Typography color="textSecondary" variant="body2">
                    {tBulletin("readAt", {
                      time: format.dateTime(new Date(readAt), "dateTime"),
                    })}
                  </Typography>
                ) : (
                  <Button
                    loading={readingId === id}
                    onClick={() => void handleRead(announcement)}
                    variant="contained"
                  >
                    {tBulletin("markRead")}
                  </Button>
                )}
              </StyledCardActions>
            )}
          </Card>
        );
      })}
    </CardsStack>
  );
};

export default AnnouncementCards;
