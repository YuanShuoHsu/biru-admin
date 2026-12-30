import { Chip, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const TagsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(0.5),
}));

const TagChip = styled(Chip)(({ theme }) => ({
  borderColor: theme.vars.palette.text.disabled,
}));

interface DiningTagsProps {
  tags: string[];
}

const DiningTags = ({ tags }: DiningTagsProps) => (
  <TagsStack direction="row">
    {tags.map((tag, index) => (
      <TagChip key={index} label={tag} size="small" variant="outlined" />
    ))}
  </TagsStack>
);

export default DiningTags;
