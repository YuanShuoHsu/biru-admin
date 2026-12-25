"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, type ChangeEvent, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";

import { useImportCsvFormSchema, type ImportCsvForm } from "./definitions";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import FormBox from "@/components/FormBox";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";

import { zodResolver } from "@hookform/resolvers/zod";

import { useCsvDownload } from "@/hooks/useCsvDownload";

import { Download, UploadFile } from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  DialogContentText,
  FormControl,
  FormHelperText,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { ImportResult, ImportRowResult } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ACTION_COLORS = {
  create: "success",
  error: "error",
  update: "info",
} as const;

const ButtonsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const FileName = styled(Typography)({
  overflowWrap: "anywhere",
});

const GridBox = styled(Box)({
  height: 400,
});

// https://mui.com/material-ui/react-button/#file-upload
const VisuallyHiddenInput = styled("input")({
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  height: 1,
  overflow: "hidden",
  position: "absolute",
  bottom: 0,
  left: 0,
  whiteSpace: "nowrap",
  width: 1,
});

const countRows = (
  rows: ImportRowResult[],
  action: ImportRowResult["action"],
) => rows.filter((row) => row.action === action).length;

const getReviewPriority = ({
  action,
  removedIngredients,
  removedModifierGroups,
  replacedModifier,
  replacedRecipe,
}: ImportRowResult) => {
  if (action === "error") return 0;

  return removedIngredients?.length ||
    removedModifierGroups?.length ||
    replacedModifier ||
    replacedRecipe
    ? 1
    : 2;
};

const toGridRows = (rows: ImportRowResult[]) =>
  rows
    .toSorted((a, b) => getReviewPriority(a) - getReviewPriority(b))
    .flatMap(({ errors, ...result }) =>
      errors.length
        ? errors.map(({ column, message }, index) => ({
            ...result,
            column,
            id: `${result.row}-${index}`,
            message,
          }))
        : [{ ...result, id: String(result.row) }],
    );

interface ImportCsvDialogProps {
  basePath: string;
  hint: string;
  kind:
    | "ingredients"
    | "items"
    | "modifier-groups"
    | "modifiers"
    | "recipes"
    | "sections"
    | "suppliers";
  mutate: () => void;
}

const ImportCsvDialog = ({
  basePath,
  hint,
  kind,
  mutate,
}: ImportCsvDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const { download, downloading } = useCsvDownload();

  const format = useFormatter();

  const tInventory = useTranslations("inventory");

  const importCsvFormSchema = useImportCsvFormSchema();
  const {
    clearErrors,
    control,
    formState: { errors, isSubmitting },
    getValues,
    handleSubmit,
    setValue,
  } = useForm<ImportCsvForm>({
    resolver: zodResolver(importCsvFormSchema),
  });

  const [file, preview] = useWatch({ control, name: ["file", "preview"] });

  const path = `${basePath}/${kind}`;

  const importCsv = (file: File, dryRun: boolean) => {
    const body = new FormData();
    body.append("file", file);

    return fetcher<ImportResult>(`${path}?dryRun=${dryRun}`, {
      method: "POST",
      body,
    });
  };

  const previewFile = async (file: File) => {
    const setPreview = (preview: ImportCsvForm["preview"]) => {
      if (getValues("file") !== file) return;

      setValue("preview", preview);
      clearErrors();
    };

    setValue("file", file);
    setPreview({ status: "pending" });

    try {
      const { rows } = await importCsv(file, true);

      setPreview({ rows, status: "ready" });
    } catch (error) {
      setPreview({ message: getErrorMessage(error), status: "failed" });
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;

    try {
      // 磁碟上的檔案在預覽後可能被改過，寫入的必須是預覽過的內容
      const content = await selected.arrayBuffer();

      await previewFile(new File([content], selected.name));
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  const onSubmitHandler = async ({ file }: ImportCsvForm) => {
    try {
      setDialog({ confirmLoading: true });

      const { rows } = await importCsv(file, false);

      enqueueSnackbar(
        tInventory("imports.success", {
          created: countRows(rows, "create"),
          updated: countRows(rows, "update"),
        }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });

      mutate();

      void previewFile(file);
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  const fileError =
    errors.file?.message ||
    (preview?.status === "failed" ? preview.message : undefined);

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "row",
        headerName: tInventory("imports.row"),
        type: "number",
      },
      {
        field: "name",
        headerName: tInventory("imports.name"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "action",
        headerName: tInventory("imports.action.label"),
        renderCell: ({
          formattedValue,
          row: { action },
        }: GridRenderCellParams<ImportRowResult>) => (
          <Chip
            color={ACTION_COLORS[action]}
            label={formattedValue}
            size="small"
            variant="outlined"
          />
        ),
        valueGetter: (value: ImportRowResult["action"]) =>
          tInventory(`imports.action.options.${value}`),
      },
      ...(kind === "ingredients"
        ? [
            {
              field: "replacedRecipe",
              headerName: tInventory("imports.replacedRecipe"),
              renderCell: renderEmptyableCell,
            },
          ]
        : []),
      ...(kind === "recipes"
        ? [
            {
              field: "replacedModifier",
              headerName: tInventory("imports.replacedModifier"),
              renderCell: renderEmptyableCell,
            },
            {
              field: "removedIngredients",
              headerName: tInventory("imports.removedIngredients"),
              renderCell: renderEmptyableCell,
              valueGetter: (value: ImportRowResult["removedIngredients"]) =>
                value && format.list(value),
            },
          ]
        : []),
      ...(kind === "items"
        ? [
            {
              field: "removedModifierGroups",
              headerName: tInventory("imports.removedModifierGroups"),
              renderCell: renderEmptyableCell,
              valueGetter: (value: ImportRowResult["removedModifierGroups"]) =>
                value && format.list(value),
            },
          ]
        : []),
      {
        field: "column",
        headerName: tInventory("imports.column"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "message",
        headerName: tInventory("imports.message"),
        renderCell: renderEmptyableCell,
      },
    ],
    [format, kind, tInventory],
  );

  return (
    <FormBox id="import-csv-form" onSubmit={onSubmit}>
      <DialogContentText>{hint}</DialogContentText>
      <FormControl error={!!fileError}>
        <ButtonsStack direction="row">
          <Button
            loading={downloading}
            loadingPosition="start"
            onClick={() => download(`${path}/template.csv`, kind)}
            startIcon={<Download />}
            variant="outlined"
          >
            {tInventory("imports.downloadTemplate")}
          </Button>
          <Button
            component="label"
            disabled={isSubmitting}
            role={undefined}
            startIcon={<UploadFile />}
            tabIndex={-1}
            variant="contained"
          >
            {tInventory("imports.chooseFile")}
            <VisuallyHiddenInput
              accept=".csv,text/csv"
              disabled={isSubmitting}
              onChange={handleFileChange}
              type="file"
            />
          </Button>
          {file && <FileName variant="body2">{file.name}</FileName>}
        </ButtonsStack>
        {fileError && <FormHelperText>{fileError}</FormHelperText>}
      </FormControl>
      {preview?.status === "pending" && <LinearProgress />}
      {preview?.status === "ready" && (
        <>
          <Typography>
            {tInventory("imports.summary", {
              created: countRows(preview.rows, "create"),
              failed: countRows(preview.rows, "error"),
              updated: countRows(preview.rows, "update"),
            })}
          </Typography>
          <GridBox>
            <DataGrid
              {...DATA_GRID_PROPS}
              columns={columns}
              rows={toGridRows(preview.rows)}
              showToolbar={false}
            />
          </GridBox>
        </>
      )}
    </FormBox>
  );
};

export default ImportCsvDialog;
