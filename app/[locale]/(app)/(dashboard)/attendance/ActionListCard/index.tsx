"use client";

import CollapsibleCard from "../CollapsibleCard";

import {
  Button,
  type ButtonProps,
  Card,
  CardContent,
  Chip,
  List,
  ListItem,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const TitleStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledListItem = styled(ListItem)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

// 放不下時按鈕換到下一行
const DetailStack = styled(Stack)(({ theme }) => ({
  flex: `1 1 ${theme.spacing(25)}`,
  gap: theme.spacing(0.5),
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

export interface ActionListItem {
  actions: {
    label: string;
    onClick: () => void;
    variant?: ButtonProps["variant"];
  }[];
  details: (string | false | null | undefined)[];
  id: string;
  title: string;
}

interface ActionListCardProps {
  collapsible?: boolean;
  items: ActionListItem[];
  title: string;
}

const ActionListCard = ({
  collapsible = false,
  items,
  title,
}: ActionListCardProps) => {
  const list = (
    <List aria-label={title} disablePadding>
      {items.map(({ actions, details, id, title }, index) => (
        <StyledListItem
          disableGutters
          divider={index < items.length - 1}
          key={id}
        >
          <DetailStack>
            <Typography>{title}</Typography>
            {details
              .filter((detail): detail is string => !!detail)
              .map((detail) => (
                <Typography color="textSecondary" key={detail} variant="body2">
                  {detail}
                </Typography>
              ))}
          </DetailStack>
          <ActionsStack direction="row">
            {actions.map(({ label, onClick, variant = "outlined" }) => (
              <Button
                key={label}
                onClick={onClick}
                size="small"
                variant={variant}
              >
                {label}
              </Button>
            ))}
          </ActionsStack>
        </StyledListItem>
      ))}
    </List>
  );

  if (collapsible)
    return (
      <CollapsibleCard count={items.length} title={title}>
        {list}
      </CollapsibleCard>
    );

  return (
    <Card variant="outlined">
      <CardContent>
        <ContentStack>
          <TitleStack direction="row">
            <Typography component="h2" variant="h6">
              {title}
            </Typography>
            <Chip label={items.length} size="small" />
          </TitleStack>
          {list}
        </ContentStack>
      </CardContent>
    </Card>
  );
};

export default ActionListCard;
