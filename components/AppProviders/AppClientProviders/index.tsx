// https://mui.com/material-ui/integrations/nextjs/

"use client";

import { SnackbarProvider } from "notistack";
import { Suspense } from "react";
import { SWRConfiguration } from "swr";

import LocaleProvider from "@/components/LocaleProvider";
import OAuthSnackbar from "@/components/OAuthSnackbar";
import SnackbarCloseButton from "@/components/SnackbarCloseButton";

import { useFullscreenContainer } from "@/hooks/useFullscreenContainer";

import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";

import { AuthStoreProvider } from "@/providers/auth-store-provider";
import { CountdownStoreProvider } from "@/providers/countdown-store-provider";
import { DialogStoreProvider } from "@/providers/dialog-store-provider";
import { DrawerStoreProvider } from "@/providers/drawer-store-provider";
import SWRProvider from "@/providers/SWRProvider";
import { UploadAvatarStoreProvider } from "@/providers/upload-avatar-store-provider";

import type { Session } from "@/types/auth";

interface AppClientProvidersProps {
  children: React.ReactNode;
  fallback: SWRConfiguration["fallback"];
  sessionPromise: Promise<Session | null>;
}

const AppClientProviders = ({
  children,
  fallback,
  sessionPromise,
}: AppClientProvidersProps) => {
  const snackbarContainer = useFullscreenContainer();

  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <LocaleProvider>
        <SnackbarProvider
          action={(snackbarId) => (
            <SnackbarCloseButton snackbarId={snackbarId} />
          )}
          anchorOrigin={{ vertical: "top", horizontal: "right" }}
          classes={{
            containerAnchorOriginTopRight:
              "notistack-container-top-right-offset",
          }}
          domRoot={snackbarContainer}
          maxSnack={3}
        >
          <Suspense>
            <OAuthSnackbar />
          </Suspense>
          <AuthStoreProvider sessionPromise={sessionPromise}>
            <SWRProvider fallback={fallback}>
              <CountdownStoreProvider>
                <DialogStoreProvider>
                  <DrawerStoreProvider>
                    <UploadAvatarStoreProvider>
                      {children}
                    </UploadAvatarStoreProvider>
                  </DrawerStoreProvider>
                </DialogStoreProvider>
              </CountdownStoreProvider>
            </SWRProvider>
          </AuthStoreProvider>
        </SnackbarProvider>
      </LocaleProvider>
    </AppRouterCacheProvider>
  );
};

export default AppClientProviders;
