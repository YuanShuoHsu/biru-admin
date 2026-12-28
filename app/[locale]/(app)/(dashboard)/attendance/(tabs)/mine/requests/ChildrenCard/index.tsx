"use client";

import { useFormatter, useTranslations } from "next-intl";

import {
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";

import type { AttendanceParentalChild } from "@/types/attendance";

interface ChildrenCardProps {
  parentalChildren: AttendanceParentalChild[];
}

const ChildrenCard = ({ parentalChildren }: ChildrenCardProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6">
          {tAttendance("parentalChildren.label")}
        </Typography>
        <List aria-label={tAttendance("parentalChildren.label")} disablePadding>
          {parentalChildren.map(
            ({ birthDate, id, label, reference }, index) => (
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
            ),
          )}
        </List>
      </CardContent>
    </Card>
  );
};

export default ChildrenCard;
