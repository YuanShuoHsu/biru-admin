"use client";

import { useRoutes } from "@/hooks/useRoutes";

import { Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

const RecordsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface RecordLinksProps {
  label: string;
  paths: string[];
}

const RecordLinks = ({ label, paths }: RecordLinksProps) => {
  const navItem = useRoutes();

  return (
    <RecordsStack direction="row">
      <Typography color="textSecondary" variant="body2">
        {label}
      </Typography>
      {paths.map((path) => {
        const { label, to } = navItem(path);

        return (
          <Button href={to} key={path} size="small">
            {label}
          </Button>
        );
      })}
    </RecordsStack>
  );
};

export default RecordLinks;
