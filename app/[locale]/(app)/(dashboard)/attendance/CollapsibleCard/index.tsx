// https://mui.com/material-ui/react-accordion/

import { type ReactNode, useId } from "react";

import { ExpandMore } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const TitleStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface CollapsibleCardProps {
  children: ReactNode;
  count: number;
  defaultExpanded?: boolean;
  title: string;
}

const CollapsibleCard = ({
  children,
  count,
  defaultExpanded = false,
  title,
}: CollapsibleCardProps) => {
  const id = useId();

  return (
    <Accordion
      defaultExpanded={defaultExpanded}
      disableGutters
      variant="outlined"
    >
      <AccordionSummary
        aria-controls={`${id}-content`}
        expandIcon={<ExpandMore />}
        id={`${id}-header`}
      >
        <TitleStack direction="row">
          <Typography component="span" variant="h6">
            {title}
          </Typography>
          <Chip label={count} size="small" />
        </TitleStack>
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </Accordion>
  );
};

export default CollapsibleCard;
