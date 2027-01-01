import { Box, type BoxProps } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { ChoiceLine } from "@/hooks/useOrderItemChoiceLines";

const LineBox = styled(Box)<BoxProps>({
  display: "block",
  overflowWrap: "anywhere",
  wordBreak: "keep-all",
});

const DetailBox = styled(Box)<BoxProps>(({ theme }) => ({
  paddingInlineStart: theme.spacing(1.5),
  display: "block",
}));

interface ChoiceLinesProps {
  lines: ChoiceLine[];
}

const ChoiceLines = ({ lines }: ChoiceLinesProps) =>
  lines.map(({ details, text }, index) => (
    <LineBox component="span" key={index}>
      {text}
      {details.map((detail) => (
        <DetailBox component="span" key={detail}>
          {detail}
        </DetailBox>
      ))}
    </LineBox>
  ));

export default ChoiceLines;
