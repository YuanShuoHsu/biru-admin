"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import {
  type EquipmentTaskForm,
  useEquipmentTaskFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { zodResolver } from "@hookform/resolvers/zod";

import { Delete, Edit } from "@mui/icons-material";
import {
  Autocomplete,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemText,
  TextField,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateEquipmentMaintenanceTaskDto,
  Equipment,
  EquipmentListResponse,
  EquipmentMaintenanceTask,
  UpdateEquipmentMaintenanceTaskDto,
} from "@/types/equipment";
import type { OrderMenu } from "@/types/menus";
import type { Organization } from "@/types/organizations";

import { hasNoCountedMenuItems } from "@/utils/equipment";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const WarningSpan = styled("span")(({ theme }) => ({
  display: "block",
  color: theme.vars.palette.warning.main,
}));

const toFormValues = (task?: EquipmentMaintenanceTask): EquipmentTaskForm => ({
  intervalDays: task?.intervalDays ?? null,
  intervalServings: task?.intervalServings ?? null,
  menuItemIds: (task?.menuItemIds ?? []).toSorted(),
  name: task?.name ?? "",
});

interface EquipmentTasksDialogProps {
  editingTask?: EquipmentMaintenanceTask;
  equipment: Equipment;
  mutate: () => Promise<EquipmentListResponse | undefined>;
  organization: Organization;
}

const EquipmentTasksDialog = ({
  editingTask,
  equipment,
  mutate,
  organization,
}: EquipmentTasksDialogProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const [tasks, setTasks] = useState(equipment.tasks);
  const [editingId, setEditingId] = useState(editingTask?.id);

  const format = useFormatter();

  const locale = useLocale();

  const tEquipment = useTranslations("equipment");
  const tCommon = useTranslations("common");

  const { data: menu = null, isLoading: menuLoading } =
    useSWR<OrderMenu | null>(
      `/api/organizations/${organization.id}/order-menu?lang=${locale}`,
    );
  const menuItemOptions = (menu?.sections ?? []).flatMap(({ menuItems }) =>
    menuItems.map(({ id, name }) => ({ id, name })),
  );

  const base = `/api/organizations/${organization.slug}/equipment/${equipment.id}/tasks`;

  const taskFormSchema = useEquipmentTaskFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<EquipmentTaskForm>({
    defaultValues: toFormValues(editingTask),
    resolver: zodResolver(taskFormSchema),
  });

  const [intervalDays, intervalServings, menuItemIds, name] = useWatch({
    control,
    name: ["intervalDays", "intervalServings", "menuItemIds", "name"],
  });

  const itemOptions = [
    ...menuItemOptions,
    ...menuItemIds
      .filter((id) => !menuItemOptions.some((option) => option.id === id))
      .map((id) => ({ id, name: tEquipment("task.menuItemIds.unlisted") })),
  ];

  const edit = (task?: EquipmentMaintenanceTask) => {
    setEditingId(task?.id);

    reset(toFormValues(task));

    setDialog({
      confirmText: tEquipment(
        task ? "task.actions.save" : "task.actions.create.title",
      ),
    });
  };

  const handleDelete = async ({ id, name }: EquipmentMaintenanceTask) => {
    try {
      await fetcher(`${base}/${id}`, { method: "DELETE" });

      setTasks((current) => current.filter((task) => task.id !== id));

      if (id === editingId) edit();

      enqueueSnackbar(tEquipment("task.actions.delete.success", { name }), {
        variant: "success",
      });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    const updated = await mutate();
    const updatedTasks = updated?.data.find(
      (item) => item.id === equipment.id,
    )?.tasks;

    if (!updatedTasks) return;

    setTasks(updatedTasks);

    if (editingId && !updatedTasks.some((task) => task.id === editingId))
      edit();
  };

  const onSubmitHandler = async (values: EquipmentTaskForm) => {
    // 份數與計數品項要整組送出，只送其中一欄會和別人剛存的值混在一起
    const servingsChanged =
      dirtyFields.intervalServings || dirtyFields.menuItemIds;
    const changes: UpdateEquipmentMaintenanceTaskDto = {
      ...(dirtyFields.name && { name: values.name }),
      ...(dirtyFields.intervalDays && { intervalDays: values.intervalDays }),
      ...(servingsChanged && {
        intervalServings: values.intervalServings,
        menuItemIds: values.menuItemIds,
      }),
    };

    if (editingId && !Object.keys(changes).length) {
      edit();

      return;
    }

    try {
      setDialog({ confirmLoading: true });

      const task = await fetcher<EquipmentMaintenanceTask>(
        editingId ? `${base}/${editingId}` : base,
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingId
              ? changes
              : (values satisfies CreateEquipmentMaintenanceTaskDto),
          ),
        },
      );

      setTasks((current) =>
        editingId
          ? current.map((item) => (item.id === task.id ? task : item))
          : [...current, task],
      );

      enqueueSnackbar(
        tEquipment(
          editingId
            ? "task.actions.update.success"
            : "task.actions.create.success",
        ),
        { variant: "success" },
      );

      edit();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDialog({ confirmLoading: false });
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  const describe = (task: EquipmentMaintenanceTask) =>
    [
      task.intervalDays !== null &&
        tEquipment("task.everyDays", { days: task.intervalDays }),
      task.intervalServings !== null &&
        tEquipment("task.everyServings", {
          servings: task.intervalServings,
          since: task.servingsSinceLast ?? 0,
        }),
      task.dueAt &&
        tEquipment("task.dueAt", {
          date: format.dateTime(new Date(task.dueAt), "dateTime"),
        }),
      task.overdue && tEquipment("task.overdue"),
    ]
      .filter(Boolean)
      .join(tCommon("middleDot"));

  return (
    <FormBox id="equipment-task-form" onSubmit={onSubmit}>
      {tasks.length > 0 && (
        <List dense disablePadding>
          {tasks.map((task) => (
            <ListItem
              disableGutters
              key={task.id}
              secondaryAction={
                <>
                  <Tooltip
                    title={tEquipment(
                      editingId === task.id
                        ? "task.actions.cancelEdit"
                        : "task.actions.update.title",
                    )}
                  >
                    <IconButton
                      color={editingId === task.id ? "primary" : "default"}
                      onClick={() =>
                        edit(editingId === task.id ? undefined : task)
                      }
                      size="small"
                    >
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={tEquipment("task.actions.delete.title")}>
                    <IconButton
                      color="error"
                      edge="end"
                      onClick={() => handleDelete(task)}
                      size="small"
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </>
              }
            >
              <ListItemText
                primary={task.name}
                secondary={
                  <>
                    {describe(task)}
                    {hasNoCountedMenuItems(task) && (
                      <WarningSpan>
                        {tEquipment("task.menuItemsDeleted")}
                        <Button onClick={() => edit(task)} size="small">
                          {tEquipment("task.reselectMenuItems")}
                        </Button>
                      </WarningSpan>
                    )}
                  </>
                }
                slotProps={{
                  secondary: {
                    color: task.overdue ? "error" : "textSecondary",
                  },
                }}
              />
            </ListItem>
          ))}
        </List>
      )}
      <TextField
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tEquipment("task.name.label")}
        placeholder={tEquipment("task.name.placeholder")}
        required
        slotProps={{ inputLabel: { shrink: !!name } }}
        {...register("name")}
      />
      <NumberSpinner
        clearable
        error={!!errors.intervalDays}
        fullWidth
        helperText={errors.intervalDays?.message}
        label={`${tEquipment("task.intervalDays")} ${tCommon("optional")}`}
        max={3650}
        min={1}
        onValueChange={(value) =>
          setValue("intervalDays", value, {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        value={intervalDays}
      />
      <NumberSpinner
        clearable
        error={!!errors.intervalServings}
        fullWidth
        helperText={errors.intervalServings?.message}
        label={`${tEquipment("task.intervalServings")} ${tCommon("optional")}`}
        max={1_000_000}
        min={1}
        onValueChange={(value) =>
          setValue("intervalServings", value, {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        value={intervalServings}
      />
      <Autocomplete
        fullWidth
        getOptionLabel={({ name }) => name}
        getOptionKey={({ id }) => id}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        multiple
        onChange={(_, value) =>
          setValue(
            "menuItemIds",
            // 選單依菜單順序回傳，排序後才不會把同一組品項當成有改
            value.map(({ id }) => id).toSorted(),
            { shouldDirty: true, shouldValidate: isSubmitted },
          )
        }
        loading={menuLoading}
        options={itemOptions}
        renderInput={(params) => (
          <TextField
            {...params}
            error={!!errors.menuItemIds}
            helperText={
              errors.menuItemIds?.message ?? tEquipment("task.menuItemIds.hint")
            }
            label={tEquipment("task.menuItemIds.label")}
            placeholder={tEquipment("task.menuItemIds.placeholder")}
          />
        )}
        value={itemOptions.filter(({ id }) => menuItemIds.includes(id))}
      />
    </FormBox>
  );
};

export default EquipmentTasksDialog;
