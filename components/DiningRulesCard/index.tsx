"use client";

import { useCallback, useState } from "react";

import DiningRulesSection from "./DiningRulesSection";
import DiningTags from "./DiningTags";

import { Article, RestaurantMenu } from "@mui/icons-material";
import {
  Button,
  type ButtonProps,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { parseDiningRules } from "@/utils/diningRulesText";

const StyledCardHeader = styled(CardHeader)(({ theme }) => ({
  paddingBottom: theme.spacing(1),

  "& .MuiCardHeader-avatar": {
    marginRight: theme.spacing(1),
  },
}));

const NameTypography = styled(Typography)({
  fontWeight: "bold",
  overflowWrap: "anywhere",
});

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  paddingBlock: 0,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1.5),

  "&:last-child": {
    paddingBottom: theme.spacing(2),
  },
}));

const StyledCardActions = styled(CardActions)(({ theme }) => ({
  padding: theme.spacing(2),
  justifyContent: "flex-end",
}));

interface DiningRulesCardProps {
  className?: string;
  description: string;
  name: string;
  readAllProps: ButtonProps;
}

const DiningRulesCard = ({
  className,
  description,
  name,
  readAllProps,
}: DiningRulesCardProps) => {
  const [clamped, setClamped] = useState(false);

  const observeLines = useCallback((element: HTMLElement | null) => {
    if (!element) return;

    const resizeObserver = new ResizeObserver(() =>
      setClamped(element.scrollHeight > element.clientHeight),
    );
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, []);

  const { details, highlights, tags } = parseDiningRules(description);

  return (
    <Card className={className} variant="outlined">
      <StyledCardHeader
        avatar={<RestaurantMenu color="primary" />}
        disableTypography
        title={<NameTypography variant="subtitle1">{name}</NameTypography>}
      />
      {(tags.length > 0 || highlights) && (
        <StyledCardContent>
          {tags.length > 0 && <DiningTags tags={tags} />}
          {highlights && (
            <DiningRulesSection
              dense
              linesRef={observeLines}
              section={highlights}
            />
          )}
        </StyledCardContent>
      )}
      {(details || clamped) && (
        <StyledCardActions disableSpacing>
          <Button
            size="small"
            startIcon={<Article />}
            variant="outlined"
            {...readAllProps}
          />
        </StyledCardActions>
      )}
    </Card>
  );
};

export default DiningRulesCard;
