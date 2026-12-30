"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import DiningRulesCard from "@/components/DiningRulesCard";
import DiningRulesContent from "@/components/DiningRulesCard/DiningRulesContent";

import { Card, CardContent, Collapse, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const PhoneStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  maxWidth: 360,
  marginInline: "auto",
  gap: theme.spacing(1),
}));

interface DiningRulesPreviewProps {
  description: string;
  name: string;
}

const DiningRulesPreview = ({ description, name }: DiningRulesPreviewProps) => {
  const [open, setOpen] = useState(false);

  const id = useId();

  const tMenus = useTranslations("menus");

  return (
    <PhoneStack>
      <Typography color="textSecondary" variant="body2">
        {tMenus("diningRules.preview.label")}
      </Typography>
      <DiningRulesCard
        description={description}
        name={name}
        readAllProps={{
          "aria-controls": id,
          "aria-expanded": open,
          children: tMenus("diningRules.preview.readAll"),
          onClick: () => setOpen((prev) => !prev),
        }}
      />
      <Collapse id={id} in={open} unmountOnExit>
        <Card variant="outlined">
          <CardContent>
            <DiningRulesContent description={description} />
          </CardContent>
        </Card>
      </Collapse>
    </PhoneStack>
  );
};

export default DiningRulesPreview;
