"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Alert, Button, Snackbar } from "@mui/material";

import { isChimeRunning, startChime, subscribeChime } from "@/utils/chime";
import { getErrorMessage } from "@/utils/errors";

interface ChimeSnackbarProps {
  hint: string;
}

const ChimeSnackbar = ({ hint }: ChimeSnackbarProps) => {
  const tOrders = useTranslations("orders");

  const [starting, setStarting] = useState(false);

  const running = useSyncExternalStore(
    subscribeChime,
    isChimeRunning,
    () => true,
  );

  // 從主畫面開啟時瀏覽器允許直接出聲；不允許時會等使用者按「開始」
  // https://developer.chrome.com/blog/autoplay
  useEffect(() => {
    startChime().catch(() => undefined);
  }, []);

  const handleStart = async () => {
    setStarting(true);

    try {
      await startChime();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setStarting(false);
    }
  };

  return (
    <Snackbar
      data-bottom-notice
      anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
      open={!running}
    >
      <Alert
        action={
          <Button
            color="inherit"
            loading={starting}
            onClick={handleStart}
            size="small"
          >
            {tOrders("kitchen.sound.start")}
          </Button>
        }
        severity="info"
        variant="filled"
      >
        {hint}
      </Alert>
    </Snackbar>
  );
};

export default ChimeSnackbar;
