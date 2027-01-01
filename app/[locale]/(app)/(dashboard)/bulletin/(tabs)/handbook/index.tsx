"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import ReadersDialog from "../ReadersDialog";

import FormattedText from "@/components/FormattedText";
import HandbookChanges from "@/components/HandbookChanges";

import { Groups } from "@mui/icons-material";
import {
  Alert,
  AlertTitle,
  Button,
  Card,
  CardContent,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Handbook as HandbookData, MarkReadDto } from "@/types/bulletin";

import { getHandbookUrl } from "@/utils/bulletin";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(2),
}));

const SectionCard = styled(Card)({
  scrollMarginTop: 80,
}) as typeof Card;

const SectionStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const ConfirmStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

interface HandbookProps {
  canViewReaders: boolean;
  handbook: HandbookData | null;
  organizationSlug: string;
}

const Handbook = ({
  canViewReaders,
  handbook: initialHandbook,
  organizationSlug,
}: HandbookProps) => {
  const [keyword, setKeyword] = useState("");
  const [reading, setReading] = useState(false);

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tBulletin = useTranslations("bulletin.handbook");
  const tReaders = useTranslations("bulletin.readers");

  const handbookUrl = getHandbookUrl(organizationSlug);

  const { data: handbook = initialHandbook, mutate } =
    useSWR<HandbookData | null>(handbookUrl, {
      fallbackData: initialHandbook,
    });

  if (!handbook) return <Alert severity="info">{tBulletin("empty")}</Alert>;

  const { changes, needsRead, publishedAt, readAt, readVersion, version } =
    handbook;

  const search = keyword.trim().toLowerCase();
  const sections = handbook.sections.filter(({ content, title }) =>
    `${title}\n${content}`.toLowerCase().includes(search),
  );

  const handleRead = async () => {
    setReading(true);

    try {
      await fetcher(`${handbookUrl}/read`, {
        body: JSON.stringify({ version } satisfies MarkReadDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      enqueueSnackbar(tBulletin("read.success"), { variant: "success" });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
      setReading(false);
    }
  };

  const handleViewReaders = () =>
    setDialog({
      cancelText: tReaders("close"),
      content: <ReadersDialog url={`${handbookUrl}/readers`} />,
      open: true,
      showConfirm: false,
      title: tCommon("titleWithTarget", {
        target: tBulletin("label"),
        title: tReaders("title"),
      }),
    });

  return (
    <>
      <ToolbarStack direction="row">
        <TextField
          label={tBulletin("search")}
          onChange={({ target }) => setKeyword(target.value)}
          size="small"
          type="search"
          value={keyword}
        />
        {canViewReaders && (
          <Button
            onClick={handleViewReaders}
            size="small"
            startIcon={<Groups />}
            variant="outlined"
          >
            {tReaders("title")}
          </Button>
        )}
        <Typography color="textSecondary" variant="body2">
          {tBulletin("version", {
            time: format.dateTime(new Date(publishedAt), "date"),
            version,
          })}
        </Typography>
      </ToolbarStack>
      {(needsRead || !!changes.length) && (
        <Alert severity={needsRead ? "warning" : "info"}>
          <AlertTitle>
            {tBulletin(needsRead ? "needsRead" : "updated")}
          </AlertTitle>
          {!!changes.length && (
            <>
              <Typography variant="body2">{tBulletin("changes")}</Typography>
              <HandbookChanges changes={changes} linked={!search} />
            </>
          )}
        </Alert>
      )}
      {sections.map(({ content, id, title }) => (
        <SectionCard component="section" id={id} key={id} variant="outlined">
          <CardContent>
            <SectionStack>
              <Typography component="h2" variant="h6">
                {title}
              </Typography>
              <FormattedText>{content}</FormattedText>
            </SectionStack>
          </CardContent>
        </SectionCard>
      ))}
      {!sections.length && (
        <Typography color="textSecondary">{tBulletin("noResults")}</Typography>
      )}
      {needsRead && !search && (
        <ConfirmStack>
          <Typography color="textSecondary" variant="body2">
            {tBulletin("read.notConsent")}
          </Typography>
          <Button
            loading={reading}
            onClick={() => void handleRead()}
            variant="contained"
          >
            {tBulletin("read.confirm")}
          </Button>
        </ConfirmStack>
      )}
      {!needsRead && readAt && readVersion !== null && (
        <Typography color="textSecondary" variant="body2">
          {tBulletin("read.at", {
            time: format.dateTime(new Date(readAt), "dateTime"),
            version: readVersion,
          })}
        </Typography>
      )}
    </>
  );
};

export default Handbook;
