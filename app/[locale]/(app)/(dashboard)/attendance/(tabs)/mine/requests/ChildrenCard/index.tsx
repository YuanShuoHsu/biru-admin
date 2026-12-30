"use client";

import { useFormatter, useTranslations } from "next-intl";

import CollapsibleCard from "../../../../CollapsibleCard";

import { List, ListItem, ListItemText } from "@mui/material";

import type { AttendanceParentalChild } from "@/types/attendance";

interface ChildrenCardProps {
  parentalChildren: AttendanceParentalChild[];
}

const ChildrenCard = ({ parentalChildren }: ChildrenCardProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  return (
    <CollapsibleCard
      count={parentalChildren.length}
      title={tAttendance("parentalChildren.label")}
    >
      <List aria-label={tAttendance("parentalChildren.label")} disablePadding>
        {parentalChildren.map(({ birthDate, id, label, reference }, index) => (
          <ListItem
            disableGutters
            divider={index < parentalChildren.length - 1}
            key={id}
          >
            <ListItemText
              primary={label}
              secondary={
                <>
                  {tAttendance("childBirthDate")}{" "}
                  {format.dateTime(new Date(birthDate), "date")}
                  <br />
                  {tAttendance("childReference")} {reference}
                </>
              }
            />
          </ListItem>
        ))}
      </List>
    </CollapsibleCard>
  );
};

export default ChildrenCard;
