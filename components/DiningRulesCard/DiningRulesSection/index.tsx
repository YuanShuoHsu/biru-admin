import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const LinesStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "dense",
})<{ dense: boolean }>(({ dense, theme }) =>
  dense
    ? { ...theme.typography.body2, maxHeight: "12lh", overflow: "hidden" }
    : { gap: theme.spacing(0.5) },
);

const HeadingTypography = styled(Typography)({
  fontWeight: "bold",
  overflowWrap: "anywhere",
}) as typeof Typography;

const LineTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "bulleted",
})<{ bulleted: boolean }>({
  overflowWrap: "anywhere",

  variants: [
    {
      props: { bulleted: true },
      style: {
        paddingLeft: "1em",
        textIndent: "-1em",
      },
    },
  ],
});

interface DiningRulesSectionProps {
  dense?: boolean;
  linesRef?: React.Ref<HTMLDivElement>;
  section: string;
}

const DiningRulesSection = ({
  dense = false,
  linesRef,
  section,
}: DiningRulesSectionProps) => (
  <LinesStack dense={dense} ref={linesRef}>
    {section.split("\n").map((line, index) =>
      /^【.+】\s*$/.test(line) ? (
        <HeadingTypography component="h3" key={index} variant="subtitle2">
          {line}
        </HeadingTypography>
      ) : (
        <LineTypography
          bulleted={line.startsWith("・")}
          color={
            dense && line.startsWith("・") ? "textPrimary" : "textSecondary"
          }
          key={index}
          variant="body2"
        >
          {line}
        </LineTypography>
      ),
    )}
  </LinesStack>
);

export default DiningRulesSection;
