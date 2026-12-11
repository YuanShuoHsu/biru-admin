"use client";

import { useFormatter, useTranslations } from "next-intl";

import ChartCard from "../ChartCard";
import { MAINTENANCE_DUE_WITHIN_DAYS } from "../definitions";

import { useRoutes } from "@/hooks/useRoutes";

import { Grid, List, ListItem, ListItemText, Typography } from "@mui/material";

import type { EquipmentMaintenanceDue } from "@/types/equipment";

interface MaintenanceProps {
  dueTasks: EquipmentMaintenanceDue[];
}

const Maintenance = ({ dueTasks }: MaintenanceProps) => {
  const format = useFormatter();

  const tDashboard = useTranslations("dashboard");
  const tEquipment = useTranslations("equipment");
  const tCommon = useTranslations("common");

  const navItem = useRoutes();

  const getStatus = ({
    dueAt,
    intervalServings,
    overdue,
    servingsSinceLast,
  }: EquipmentMaintenanceDue) =>
    [
      overdue && tDashboard("maintenance.overdue"),
      dueAt &&
        tDashboard("maintenance.dueAt", {
          date: format.dateTime(new Date(dueAt), "date"),
        }),
      intervalServings !== null &&
        servingsSinceLast !== null &&
        tDashboard("maintenance.servings", {
          interval: intervalServings,
          servings: servingsSinceLast,
        }),
    ]
      .filter(Boolean)
      .join(tCommon("middleDot"));

  return (
    <>
      <Typography component="h2" variant="h6">
        {tEquipment("label")}
      </Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ChartCard
            href={navItem("/equipment").to}
            period={tDashboard("maintenance.period", {
              days: MAINTENANCE_DUE_WITHIN_DAYS,
            })}
            title={tDashboard("maintenance.due")}
            value={
              <Typography component="p" variant="h4">
                {tDashboard("maintenance.dueValue", { count: dueTasks.length })}
              </Typography>
            }
          >
            <List dense disablePadding>
              {dueTasks.map((task) => (
                <ListItem disableGutters key={task.id}>
                  <ListItemText
                    primary={tDashboard("maintenance.task", {
                      equipment: task.equipmentName,
                      task: task.name,
                    })}
                    secondary={getStatus(task)}
                    slotProps={{
                      secondary: task.overdue ? { color: "error" } : undefined,
                    }}
                  />
                </ListItem>
              ))}
            </List>
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
};

export default Maintenance;
