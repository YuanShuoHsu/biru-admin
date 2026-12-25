"use client";

import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";

import CopyField from "@/components/CopyField";
import { StyledCardContent } from "@/components/FormCard";

import { Card, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const QR_CODE_SIZE = 160;

const TABLET_URL = `${process.env.NEXT_PUBLIC_NEXT_URL}/tablet`;

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const ContentStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(2),

  [theme.breakpoints.up("md")]: {
    flexDirection: "row",
  },
}));

const StyledQRCodeSVG = styled(QRCodeSVG)({
  flexShrink: 0,
});

const DetailsStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  minWidth: 0,
  gap: theme.spacing(2),
}));

const StepList = styled("ul")(({ theme }) => ({
  ...theme.typography.body2,
  margin: 0,
  paddingInlineStart: theme.spacing(3),
  listStyle: "disc",
}));

// https://support.apple.com/guide/ipad/ipad8f1f7a29/ipados
// https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid
const TabletLinkCard = () => {
  const tTablets = useTranslations("organizations.tablets");

  return (
    <Card variant="outlined">
      <StyledCardContent>
        <BoldTypography color="textSecondary" variant="subtitle2">
          {tTablets("link.title")}
        </BoldTypography>
        <ContentStack>
          <StyledQRCodeSVG
            marginSize={2}
            size={QR_CODE_SIZE}
            title={tTablets("link.qrCode")}
            value={TABLET_URL}
          />
          <DetailsStack>
            <Typography variant="body2">
              {tTablets("link.description")}
            </Typography>
            <CopyField label={tTablets("link.url")} value={TABLET_URL} />
            <StepList>
              <li>{tTablets("link.steps.order")}</li>
              <li>{tTablets("link.steps.ipad")}</li>
              <li>{tTablets("link.steps.android")}</li>
              <li>{tTablets("link.steps.restore")}</li>
            </StepList>
          </DetailsStack>
        </ContentStack>
      </StyledCardContent>
    </Card>
  );
};

export default TabletLinkCard;
