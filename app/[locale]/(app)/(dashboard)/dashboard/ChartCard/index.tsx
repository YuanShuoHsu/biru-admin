"use client";

import { CardActionArea, Skeleton, Typography } from "@mui/material";

import {
  LinkedBodyCardContent,
  LinkedHeaderCardContent,
  StyledCard,
  StyledCardActionArea,
  StyledCardContent,
} from "@/app/[locale]/(app)/(dashboard)/dashboard/styled";

interface ChartCardProps {
  chartHeight?: number;
  children?: React.ReactNode;
  href?: string;
  linkHeaderOnly?: boolean;
  loading?: boolean;
  period?: string;
  title: string;
  value?: React.ReactNode;
}

const ChartCard = ({
  chartHeight,
  children,
  href,
  linkHeaderOnly = false,
  loading = false,
  period,
  title,
  value,
}: ChartCardProps) => {
  const header = (
    <>
      <Typography component="h3" variant="subtitle2">
        {title}
      </Typography>
      {loading
        ? value !== undefined && (
            <Typography component="p" variant="h4">
              <Skeleton width={120} />
            </Typography>
          )
        : value}
      {(period || loading) && (
        <Typography color="textSecondary" variant="caption">
          {period ?? <Skeleton width={60} />}
        </Typography>
      )}
    </>
  );
  const body = loading
    ? chartHeight !== undefined && (
        <Skeleton height={chartHeight} variant="rounded" />
      )
    : children;

  if (href && linkHeaderOnly)
    return (
      <StyledCard variant="outlined">
        <CardActionArea href={href}>
          <LinkedHeaderCardContent>{header}</LinkedHeaderCardContent>
        </CardActionArea>
        <LinkedBodyCardContent>{body}</LinkedBodyCardContent>
      </StyledCard>
    );

  const content = (
    <StyledCardContent>
      {header}
      {body}
    </StyledCardContent>
  );

  return (
    <StyledCard variant="outlined">
      {href ? (
        <StyledCardActionArea href={href}>{content}</StyledCardActionArea>
      ) : (
        content
      )}
    </StyledCard>
  );
};

export default ChartCard;
