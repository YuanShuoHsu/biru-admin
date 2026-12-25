"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect } from "react";
import useSWR, { useSWRConfig } from "swr";

import QrCardPrintButton from "@/components/QrCardPrintButton";

import { useOrganization, useSelectedMemberRole } from "@/hooks/organizations";
import { useSocketConnection } from "@/hooks/useSocketConnection";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { AdminWaitlistResponse } from "@/types/waitlist";

import { getErrorMessage } from "@/utils/errors";
import { hasRolePermission } from "@/utils/organizations";

const ActionsStack = styled(Stack)({
  justifyContent: "flex-end",
});

const WaitlistControls = () => {
  const organizationSlug = useSearchParams().get("organization");
  const organization = useOrganization(organizationSlug);
  const memberRole = useSelectedMemberRole();

  const tOrganizations = useTranslations("organizations");

  const { mutate: mutateGlobal } = useSWRConfig();

  const waitlistUrl = `/api/organizations/${organizationSlug}/waitlist`;

  const { data: waitlist } = useSWR<AdminWaitlistResponse>(
    organizationSlug ? `${waitlistUrl}/tickets` : null,
  );

  const refreshWaitlist = useCallback(
    () =>
      mutateGlobal(
        (key) =>
          key === `${waitlistUrl}/tickets` ||
          key ===
            `/api/organizations/${organizationSlug}/special-hours/affected` ||
          (Array.isArray(key) && key[0] === `${waitlistUrl}/tickets/list`),
      ),
    [mutateGlobal, organizationSlug, waitlistUrl],
  );

  const { isConnected } = useSocketConnection(menuSocket);

  useEffect(() => {
    if (!isConnected || !organization) return;

    const stopJoining = joinMenuRoom(
      "joinWaitlist",
      { organizationId: organization.id },
      {
        onError: (error, retrying) => {
          if (!retrying)
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });

          refreshWaitlist();
        },
        onJoined: refreshWaitlist,
      },
    );

    menuSocket.on("waitlistUpdated", refreshWaitlist);

    return () => {
      stopJoining();
      menuSocket.off("waitlistUpdated", refreshWaitlist);
      menuSocket.emit("leaveWaitlist", {
        organizationId: organization.id,
      });
    };
  }, [isConnected, organization, refreshWaitlist]);

  if (!organizationSlug || !waitlist?.enabled) return null;

  if (!hasRolePermission(memberRole, { organization: ["update"] })) return null;

  return (
    <ActionsStack direction="row">
      <QrCardPrintButton
        label={tOrganizations("inStore.print.waitlist")}
        organizationSlug={organizationSlug}
        path="waitlist/qr-print"
      />
    </ActionsStack>
  );
};

export default WaitlistControls;
