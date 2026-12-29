import { useTranslations } from "next-intl";

import {
  Chip,
  Link as MuiLink,
  List,
  ListItem,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { HandbookChange } from "@/types/bulletin";

const ChangeStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface HandbookChangesProps {
  changes: HandbookChange[];
  linked?: boolean;
}

const HandbookChanges = ({ changes, linked = false }: HandbookChangesProps) => {
  const tBulletin = useTranslations("bulletin");

  return (
    <List dense disablePadding>
      {changes.map(({ sectionId, title, type }) => (
        <ListItem disableGutters key={sectionId}>
          <ChangeStack direction="row">
            <Chip
              label={tBulletin(`handbook.changeType.${type}`)}
              size="small"
              variant="outlined"
            />
            {linked && type !== "removed" ? (
              <MuiLink href={`#${sectionId}`} variant="body2">
                {title}
              </MuiLink>
            ) : (
              <Typography variant="body2">{title}</Typography>
            )}
          </ChangeStack>
        </ListItem>
      ))}
    </List>
  );
};

export default HandbookChanges;
