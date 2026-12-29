"use client";

import WeekToolbar from "../../../../WeekToolbar";

import { useUpdateQuery } from "@/hooks/useUpdateQuery";

interface StaffingWeekToolbarProps {
  date: string;
}

const StaffingWeekToolbar = ({ date }: StaffingWeekToolbarProps) => {
  const updateQuery = useUpdateQuery();

  return (
    <WeekToolbar
      date={date}
      onDateChange={(value) => updateQuery({ date: value })}
    />
  );
};

export default StaffingWeekToolbar;
