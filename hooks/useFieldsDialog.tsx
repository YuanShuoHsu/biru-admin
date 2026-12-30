import { useTranslations } from "next-intl";

import { Print } from "@mui/icons-material";
import { Button, Grid, Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { printFields } from "@/utils/print";

export const useFieldsDialog = () => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  return (title: string, fields: string[][]) =>
    setDialog({
      content: (
        <Grid container spacing={2}>
          <Grid size={12}>
            <Button
              onClick={() => printFields(title, fields)}
              startIcon={<Print />}
              variant="outlined"
            >
              {tAttendance("withholding.print")}
            </Button>
          </Grid>
          {fields.map(([label, value]) => (
            <Grid key={label} size={{ xs: 12, sm: 6 }}>
              <Typography color="textSecondary" variant="body2">
                {label}
              </Typography>
              <Typography>{value}</Typography>
            </Grid>
          ))}
        </Grid>
      ),
      open: true,
      showConfirm: false,
      title,
    });
};
