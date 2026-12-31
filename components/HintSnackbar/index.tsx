import { Snackbar, type SnackbarProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledSnackbar = styled(Snackbar)<SnackbarProps>(({ theme }) => ({
  [theme.breakpoints.down("sm")]: {
    "&&": {
      left: theme.spacing(2),
      right: theme.spacing(2),
    },
  },
}));

// https://mui.com/material-ui/react-snackbar/#use-with-alerts
const HintSnackbar = (props: SnackbarProps) => (
  <StyledSnackbar
    anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
    {...props}
  />
);

export default HintSnackbar;
