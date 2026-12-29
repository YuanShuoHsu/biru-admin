"use client";

import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import {
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { StaffReaders } from "@/types/bulletin";

import { getErrorMessage } from "@/utils/errors";

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

interface ReadersDialogProps {
  url: string;
}

const ReadersDialog = ({ url }: ReadersDialogProps) => {
  const format = useFormatter();

  const tBulletin = useTranslations("bulletin.readers");

  const { data, error } = useSWR<StaffReaders>(url);

  if (error)
    return <Typography color="error">{getErrorMessage(error)}</Typography>;
  if (!data) return <LinearProgress />;

  return (
    <ContentStack>
      <Typography color="textSecondary" variant="body2">
        {tBulletin("notConsent")}
      </Typography>
      {(["unread", "read"] as const).map((group) => (
        <section key={group}>
          <Typography component="h3" variant="subtitle2">
            {tBulletin(group, { count: data[group].length })}
          </Typography>
          <List dense disablePadding>
            {data[group].map(({ email, name, readAt }) => (
              <ListItem disableGutters key={email}>
                <ListItemText
                  primary={name}
                  secondary={
                    readAt
                      ? format.dateTime(new Date(readAt), "dateTime")
                      : email
                  }
                />
              </ListItem>
            ))}
          </List>
        </section>
      ))}
    </ContentStack>
  );
};

export default ReadersDialog;
