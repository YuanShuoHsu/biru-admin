"use client";

import { startTransition, useOptimistic } from "react";

import { useTranslations } from "next-intl";

import { DASHBOARD_RANGES, type DashboardRange } from "../definitions";

import { usePathname, useRouter } from "@/i18n/navigation";

import {
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  styled,
  toggleButtonGroupClasses,
} from "@mui/material";

const StyledToggleButtonGroup = styled(ToggleButtonGroup)(({ theme }) => ({
  backgroundColor: theme.vars.palette.background.paper,

  [`& .${toggleButtonGroupClasses.grouped}`]: {
    flex: "1 0 auto",
    width: "auto",
    whiteSpace: "nowrap",
    transition: theme.transitions.create([
      "background-color",
      "border-color",
      "color",
    ]),
  },

  [theme.breakpoints.up("sm")]: {
    width: "auto",
  },
}));

const ScrollStack = styled(Stack)({ overflowX: "auto" });

interface DashboardRangeToggleProps {
  organizationSlug: string;
  range: DashboardRange;
}

const DashboardRangeToggle = ({
  organizationSlug,
  range,
}: DashboardRangeToggleProps) => {
  const pathname = usePathname();
  const router = useRouter();

  // https://nextjs.org/docs/app/guides/interactive-apps#step-3-filter-with-pending-feedback
  const [optimisticRange, setOptimisticRange] = useOptimistic(range);
  const [isPending, setIsPending] = useOptimistic(false);

  const tDashboard = useTranslations("dashboard");

  const handleChange = (
    _event: React.MouseEvent<HTMLElement>,
    value: DashboardRange | null,
  ) => {
    if (!value) return;

    const params = new URLSearchParams({
      ...(organizationSlug && { organization: organizationSlug }),
      range: value,
    });

    startTransition(() => {
      setOptimisticRange(value);
      setIsPending(true);
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  return (
    <ScrollStack direction="row">
      <StyledToggleButtonGroup
        data-pending={isPending ? "" : undefined}
        exclusive
        fullWidth
        onChange={handleChange}
        size="small"
        value={optimisticRange}
      >
        {(Object.keys(DASHBOARD_RANGES) as DashboardRange[]).map((value) => (
          <ToggleButton key={value} value={value}>
            {tDashboard(`stats.period.${value}`)}
          </ToggleButton>
        ))}
      </StyledToggleButtonGroup>
    </ScrollStack>
  );
};

export default DashboardRangeToggle;
