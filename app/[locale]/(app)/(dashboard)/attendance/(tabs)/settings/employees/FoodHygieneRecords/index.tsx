import { useTranslations } from "next-intl";
import { useState } from "react";

import { Block, Edit } from "@mui/icons-material";
import {
  Button,
  Chip,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Tooltip,
} from "@mui/material";

interface FoodHygieneRecord {
  id: string;
  primary: string;
  secondary?: string;
  voidedAt: string | null;
}

interface FoodHygieneRecordsProps {
  editingId?: string;
  onEdit: (id?: string) => void;
  onVoid: (id: string) => void;
  records: FoodHygieneRecord[];
}

const FoodHygieneRecords = ({
  editingId,
  onEdit,
  onVoid,
  records,
}: FoodHygieneRecordsProps) => {
  const [voidingId, setVoidingId] = useState<string>();

  const tAttendance = useTranslations("attendance");

  if (!records.length) return null;

  return (
    <List dense disablePadding>
      {records.map(({ id, primary, secondary, voidedAt }) => (
        <ListItem
          disableGutters
          key={id}
          secondaryAction={
            voidedAt ? (
              <Chip
                label={tAttendance("foodHygiene.voided")}
                size="small"
                variant="outlined"
              />
            ) : voidingId === id ? (
              <>
                <Button onClick={() => setVoidingId(undefined)} size="small">
                  {tAttendance("foodHygiene.actions.cancelVoid")}
                </Button>
                <Button color="error" onClick={() => onVoid(id)} size="small">
                  {tAttendance("foodHygiene.actions.confirmVoid")}
                </Button>
              </>
            ) : (
              <>
                <Tooltip
                  title={tAttendance(
                    editingId === id
                      ? "foodHygiene.actions.cancelEdit"
                      : "foodHygiene.actions.update",
                  )}
                >
                  <IconButton
                    color={editingId === id ? "primary" : "default"}
                    onClick={() => onEdit(editingId === id ? undefined : id)}
                    size="small"
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={tAttendance("foodHygiene.actions.void")}>
                  <IconButton
                    color="error"
                    edge="end"
                    onClick={() => setVoidingId(id)}
                    size="small"
                  >
                    <Block fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            )
          }
        >
          <ListItemText
            primary={primary}
            secondary={secondary}
            slotProps={{
              primary: { color: voidedAt ? "textDisabled" : undefined },
            }}
          />
        </ListItem>
      ))}
    </List>
  );
};

export default FoodHygieneRecords;
