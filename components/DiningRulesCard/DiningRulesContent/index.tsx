import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import DiningRulesSection from "../DiningRulesSection";
import DiningTags from "../DiningTags";

import { parseDiningRules } from "@/utils/diningRulesText";

const SectionsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

interface DiningRulesContentProps {
  description: string;
}

const DiningRulesContent = ({ description }: DiningRulesContentProps) => {
  const { details, highlights, tags } = parseDiningRules(description);

  return (
    <SectionsStack>
      {tags.length > 0 && <DiningTags tags={tags} />}
      {[highlights, ...details.split(/\n\s*\n/)]
        .filter(Boolean)
        .map((section, index) => (
          <DiningRulesSection key={index} section={section} />
        ))}
    </SectionsStack>
  );
};

export default DiningRulesContent;
