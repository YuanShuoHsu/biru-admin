// https://mui.com/material-ui/react-accordion/

import { type ReactNode, useId, useState } from "react";

import { ExpandMore } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const FieldsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

interface MoreFieldsProps {
  children: ReactNode;
  description: string;
  filled: boolean;
  invalid: boolean;
  title: string;
}

// 填過資料或有錯誤時展開，才不會漏看
const MoreFields = ({
  children,
  description,
  filled,
  invalid,
  title,
}: MoreFieldsProps) => {
  const id = useId();

  const [isExpanded, setIsExpanded] = useState<boolean | null>(null);

  return (
    <Accordion
      disableGutters
      expanded={invalid || (isExpanded ?? filled)}
      onChange={(_, expanded) => setIsExpanded(expanded)}
      variant="outlined"
    >
      <AccordionSummary
        aria-controls={`${id}-content`}
        expandIcon={<ExpandMore />}
        id={`${id}-header`}
      >
        <Stack>
          <Typography component="span">{title}</Typography>
          <Typography color="textSecondary" component="span" variant="body2">
            {description}
          </Typography>
        </Stack>
      </AccordionSummary>
      <AccordionDetails>
        <FieldsStack>{children}</FieldsStack>
      </AccordionDetails>
    </Accordion>
  );
};

export default MoreFields;
