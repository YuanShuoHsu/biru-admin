"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import {
  type MaintenanceLogForm,
  useMaintenanceLogFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { DEFAULT_PAGE_SIZE } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { Delete } from "@mui/icons-material";
import {
  Alert,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListSubheader,
  MenuItem,
  TextField,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateEquipmentMaintenanceLogDto,
  Equipment,
  EquipmentListResponse,
  EquipmentMaintenanceLogListResponse,
  EquipmentMaintenanceTask,
} from "@/types/equipment";

import { getGridSearchParams } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ConfirmAlert = styled(Alert)({
  flexWrap: "wrap",
  width: "100%",

  "& .MuiAlert-message": {
    flex: "1 1 200px",
  },
});

interface MaintenanceLogsDialogProps {
  canDelete: boolean;
  closed: boolean;
  equipment: Equipment;
  mutate: () => Promise<EquipmentListResponse | undefined>;
  organizationSlug: string;
}

const MaintenanceLogsDialog = ({
  canDelete,
  closed,
  equipment,
  mutate,
  organizationSlug,
}: MaintenanceLogsDialogProps) => {
  const { closeDialog, confirmLoading, setDialog } = useDialogStore(
    (state) => state,
  );

  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);
  const [tasks, setTasks] = useState(equipment.tasks);

  const format = useFormatter();

  const tEquipment = useTranslations("equipment");
  const tCommon = useTranslations("common");
  const tDialog = useTranslations("dialog");

  const maintenanceLogFormSchema = useMaintenanceLogFormSchema();
  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<MaintenanceLogForm>({
    defaultValues: {
      note: "",
      performedAt: null,
      taskId: (tasks.find(({ overdue }) => overdue) ?? tasks[0])?.id,
    },
    resolver: zodResolver(maintenanceLogFormSchema),
  });

  const [note, performedAt, taskId] = useWatch({
    control,
    name: ["note", "performedAt", "taskId"],
  });
  const performedAtDate = useMemo(
    () => (performedAt ? dayjs(performedAt) : null),
    [performedAt],
  );

  const logsUrl = `/api/organizations/${organizationSlug}/equipment/${equipment.id}/tasks/${taskId}/logs`;

  const {
    data: { data: logs, total } = { data: [], total: 0 },
    isLoading: logsLoading,
    mutate: mutateLogs,
  } = useSWR<EquipmentMaintenanceLogListResponse>(
    taskId &&
      `${logsUrl}?${getGridSearchParams({ pageSize: DEFAULT_PAGE_SIZE })}`,
  );

  const onSubmitHandler = async (values: MaintenanceLogForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(logsUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note: values.note || null,
          performedAt: values.performedAt,
        } satisfies CreateEquipmentMaintenanceLogDto),
      });

      enqueueSnackbar(
        tEquipment("log.actions.create.success", {
          name: tasks.find(({ id }) => id === values.taskId)?.name ?? "",
        }),
        { variant: "success" },
      );

      reset({ note: "", performedAt: null, taskId: values.taskId });

      const updatedTasks = await refresh();
      const nextTask = updatedTasks?.find(
        ({ id, overdue }) => overdue && id !== values.taskId,
      );
      if (nextTask) setValue("taskId", nextTask.id);
      else if (!updatedTasks || updatedTasks.every(({ overdue }) => !overdue))
        closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDialog({ confirmLoading: false });
  };

  const refresh = async () => {
    mutateLogs();

    const updated = await mutate();
    const updatedTasks = updated?.data.find(
      ({ id }) => id === equipment.id,
    )?.tasks;

    if (updatedTasks) setTasks(updatedTasks);

    return updatedTasks;
  };

  const handleDelete = async (id: string) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(`${logsUrl}/${id}`, { method: "DELETE" });

      enqueueSnackbar(tEquipment("log.actions.delete.success"), {
        variant: "success",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDeletingLogId(null);

    await refresh();

    setDialog({ confirmLoading: false });
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  const describeDue = ({
    dueAt,
    intervalServings,
    overdue,
    servingsSinceLast,
  }: EquipmentMaintenanceTask) => {
    if (overdue) return tEquipment("task.overdue");

    if (dueAt)
      return tEquipment("task.dueAt", {
        date: format.dateTime(new Date(dueAt), "dateTime"),
      });

    return (
      intervalServings !== null &&
      tEquipment("task.everyServings", {
        servings: intervalServings,
        since: servingsSinceLast ?? 0,
      })
    );
  };

  return (
    <FormBox id="equipment-maintenance-log-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.taskId}
        fullWidth
        helperText={errors.taskId?.message}
        label={tEquipment("log.taskId.label")}
        onChange={(event) =>
          setValue("taskId", event.target.value, {
            shouldValidate: isSubmitted,
          })
        }
        required
        select
        slotProps={{
          select: {
            renderValue: (selected) =>
              tasks.find(({ id }) => id === selected)?.name,
          },
        }}
        value={taskId ?? ""}
      >
        {tasks.map((task) => (
          <MenuItem key={task.id} value={task.id}>
            <ListItemText
              primary={task.name}
              secondary={describeDue(task)}
              slotProps={{
                secondary: {
                  variant: "caption",
                  ...(task.overdue && { color: "error" }),
                },
              }}
            />
          </MenuItem>
        ))}
      </TextField>
      <DateTimePicker
        disabled={closed}
        disableFuture
        label={`${tEquipment("log.performedAt.label")} ${tCommon("optional")}`}
        onChange={(date) =>
          setValue(
            "performedAt",
            !date ? null : date.isValid() ? date.toISOString() : "Invalid Date",
            { shouldValidate: isSubmitted },
          )
        }
        slotProps={{
          field: { clearable: true },
          textField: {
            error: !!errors.performedAt,
            fullWidth: true,
            helperText:
              errors.performedAt?.message ?? tEquipment("log.performedAt.hint"),
          },
        }}
        timezone={STORE_TIMEZONE}
        value={performedAtDate}
      />
      <TextField
        disabled={closed}
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tEquipment("note.label")} ${tCommon("optional")}`}
        minRows={2}
        multiline
        placeholder={tEquipment("note.placeholder")}
        slotProps={{ inputLabel: { shrink: !!note } }}
        {...register("note")}
      />
      {taskId && (
        <List
          dense
          disablePadding
          subheader={
            <ListSubheader disableGutters>
              {logsLoading
                ? tEquipment("log.loading")
                : tEquipment("log.history", {
                    count: total,
                    more: String(total > logs.length),
                    shown: logs.length,
                  })}
            </ListSubheader>
          }
        >
          {logs.map((log) =>
            log.id === deletingLogId ? (
              <ListItem disableGutters key={log.id}>
                <ConfirmAlert
                  action={
                    <>
                      <Button
                        color="inherit"
                        disabled={confirmLoading}
                        onClick={() => setDeletingLogId(null)}
                        size="small"
                      >
                        {tDialog("cancel")}
                      </Button>
                      <Button
                        color="error"
                        loading={confirmLoading}
                        onClick={() => handleDelete(log.id)}
                        size="small"
                      >
                        {tEquipment("log.actions.delete.label")}
                      </Button>
                    </>
                  }
                  severity="warning"
                >
                  {tEquipment.rich("log.actions.delete.confirm", {
                    bold: (chunks) => <strong>{chunks}</strong>,
                    date: format.dateTime(
                      new Date(log.performedAt),
                      "dateTime",
                    ),
                  })}
                </ConfirmAlert>
              </ListItem>
            ) : (
              <ListItem
                disableGutters
                key={log.id}
                secondaryAction={
                  canDelete && (
                    <Tooltip title={tEquipment("log.actions.delete.title")}>
                      <span>
                        <IconButton
                          aria-label={tEquipment("log.actions.delete.title")}
                          color="error"
                          disabled={confirmLoading}
                          edge="end"
                          onClick={() => setDeletingLogId(log.id)}
                          size="small"
                        >
                          <Delete fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  )
                }
              >
                <ListItemText
                  primary={format.dateTime(
                    new Date(log.performedAt),
                    "dateTime",
                  )}
                  secondary={[
                    log.performedByName ?? tCommon("deletedAccount"),
                    log.performedByEmail,
                    log.note,
                  ]
                    .filter(Boolean)
                    .join(tCommon("middleDot"))}
                />
              </ListItem>
            ),
          )}
        </List>
      )}
    </FormBox>
  );
};

export default MaintenanceLogsDialog;
