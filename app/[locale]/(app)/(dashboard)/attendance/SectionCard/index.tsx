import type { ReactNode } from "react";

import {
  Button,
  Card,
  CardContent,
  Grid,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const HeaderStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface SectionCardProps {
  actions?: { disabled?: boolean; label: string; onClick: () => void }[];
  empty?: string;
  hint?: string;
  items: { label: string; value: ReactNode }[];
  title: string;
}

const SectionCard = ({
  actions = [],
  empty,
  hint,
  items,
  title,
}: SectionCardProps) => {
  const visibleItems = items.filter(({ value }) => value);

  return (
    <Card aria-label={title} component="section" variant="outlined">
      <CardContent>
        <ContentStack>
          <HeaderStack direction="row">
            <Typography component="h2" variant="h6">
              {title}
            </Typography>
            <ActionsStack direction="row">
              {actions.map(({ disabled, label, onClick }) => (
                <Button
                  disabled={disabled}
                  key={label}
                  onClick={onClick}
                  size="small"
                  variant="outlined"
                >
                  {label}
                </Button>
              ))}
            </ActionsStack>
          </HeaderStack>
          {visibleItems.length ? (
            <Grid container spacing={2}>
              {visibleItems.map(({ label, value }) => (
                <Grid key={label} size={{ xs: 6, md: 4 }}>
                  <Typography color="textSecondary" variant="body2">
                    {label}
                  </Typography>
                  <Typography component="div">{value}</Typography>
                </Grid>
              ))}
            </Grid>
          ) : (
            empty && <Typography color="textSecondary">{empty}</Typography>
          )}
          {hint && (
            <Typography color="textSecondary" variant="body2">
              {hint}
            </Typography>
          )}
        </ContentStack>
      </CardContent>
    </Card>
  );
};

export default SectionCard;
