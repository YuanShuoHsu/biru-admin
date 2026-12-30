"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import UpdateDeliveryPlatformStoreDialog, {
  UPDATE_DELIVERY_PLATFORM_STORE_FORM_ID,
} from "./UpdateDeliveryPlatformStoreDialog";

import DetailsCard from "@/components/DetailsCard";

import { Alert, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { DeliveryPlatformStore } from "@/types/organizations";

const SectionStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

interface OrganizationsSlugDeliveryPlatformsProps {
  organizationId: string;
  stores: DeliveryPlatformStore[];
}

const OrganizationsSlugDeliveryPlatforms = ({
  organizationId,
  stores: initialStores,
}: OrganizationsSlugDeliveryPlatformsProps) => {
  const [stores, setStores] = useState(initialStores);

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();
  const tOrder = useTranslations("order");
  const tOrganizations = useTranslations("organizations");

  return stores.map((store) => {
    const {
      commissionRate,
      externalStoreId,
      isEnabled,
      menuSyncedAt,
      menuSyncError,
      platform,
    } = store;

    const platformName = tOrder(`checkout.payment.${platform}`);
    const updateLabel = tOrganizations("deliveryPlatforms.update", {
      platform: platformName,
    });

    const handleUpdate = () =>
      setDialog({
        content: (
          <UpdateDeliveryPlatformStoreDialog
            onUpdated={setStores}
            organizationId={organizationId}
            store={store}
          />
        ),
        formId: UPDATE_DELIVERY_PLATFORM_STORE_FORM_ID,
        open: true,
        title: updateLabel,
      });

    return (
      <SectionStack key={platform}>
        <Typography variant="subtitle1">{platformName}</Typography>
        <DetailsCard
          action={{ label: updateLabel, onClick: handleUpdate }}
          items={[
            {
              key: "externalStoreId",
              label: tOrganizations("deliveryPlatforms.externalStoreId.label"),
              value:
                externalStoreId ?? tOrganizations("deliveryPlatforms.notSet"),
            },
            {
              key: "isEnabled",
              label: tOrganizations("deliveryPlatforms.isEnabled.label"),
              value: tOrganizations(
                `deliveryPlatforms.isEnabled.${isEnabled ? "on" : "off"}`,
              ),
            },
            {
              key: "commissionRate",
              label: tOrganizations("deliveryPlatforms.commissionRate.label"),
              value:
                commissionRate === null
                  ? tOrganizations("deliveryPlatforms.notSet")
                  : format.number(commissionRate / 100, {
                      maximumFractionDigits: 2,
                      style: "percent",
                    }),
            },
            {
              key: "menuSyncedAt",
              label: tOrganizations("deliveryPlatforms.menuSync.syncedAt"),
              value: menuSyncedAt
                ? format.dateTime(new Date(menuSyncedAt), "short")
                : tOrganizations("deliveryPlatforms.menuSync.never"),
            },
          ]}
        />
        {isEnabled && menuSyncError && (
          <Alert severity="warning">
            {tOrganizations("deliveryPlatforms.menuSync.error", {
              reason: menuSyncError,
            })}
          </Alert>
        )}
      </SectionStack>
    );
  });
};

export default OrganizationsSlugDeliveryPlatforms;
