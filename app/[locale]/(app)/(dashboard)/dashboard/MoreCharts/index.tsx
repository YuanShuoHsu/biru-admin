"use client";

// https://mui.com/material-ui/react-accordion/

import { useTranslations } from "next-intl";

import { SectionsStack } from "../styled";

import { ExpandMore } from "@mui/icons-material";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Typography,
} from "@mui/material";

interface MoreChartsProps {
  children: React.ReactNode;
}

const MoreCharts = ({ children }: MoreChartsProps) => {
  const tDashboard = useTranslations("dashboard");

  return (
    <Accordion disableGutters variant="outlined">
      <AccordionSummary
        aria-controls="more-charts-content"
        expandIcon={<ExpandMore />}
        id="more-charts-header"
      >
        <Typography component="span" variant="h6">
          {tDashboard("moreCharts")}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <SectionsStack>{children}</SectionsStack>
      </AccordionDetails>
    </Accordion>
  );
};

export default MoreCharts;
