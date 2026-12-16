"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";

import UpdateEcpayMerchantDialog from "./UpdateEcpayMerchantDialog";

import DetailsCard from "@/components/DetailsCard";

import { Button, DialogContentText, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { ecpayMerchantKindValues } from "@/types/api";
import type { EcpayMerchantKind, EcpayMerchants } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const SectionStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

interface OrganizationsSlugEcpayMerchantsProps {
  merchants: EcpayMerchants;
  organizationId: string;
}

const OrganizationsSlugEcpayMerchants = ({
  merchants: initialMerchants,
  organizationId,
}: OrganizationsSlugEcpayMerchantsProps) => {
  const [merchants, setMerchants] = useState(initialMerchants);

  const { setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const handleUpdate = (kind: EcpayMerchantKind) =>
    setDialog({
      content: (
        <UpdateEcpayMerchantDialog
          kind={kind}
          merchantId={merchants[kind].merchantId}
          onUpdated={setMerchants}
          organizationId={organizationId}
        />
      ),
      formId: "update-ecpay-merchant-form",
      open: true,
      title: tOrganizations(`ecpayMerchants.${kind}.update`),
    });

  const handleRemove = (kind: EcpayMerchantKind) =>
    setDialog({
      content: (
        <DialogContentText>
          {tOrganizations(`ecpayMerchants.${kind}.remove.confirm`)}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          setMerchants(
            await fetcher<EcpayMerchants>(
              `/api/organizations/${organizationId}/ecpay-merchants/${kind}`,
              { method: "DELETE" },
            ),
          );

          enqueueSnackbar(
            tOrganizations(`ecpayMerchants.${kind}.remove.success`),
            { variant: "success" },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tOrganizations(`ecpayMerchants.${kind}.remove.title`),
    });

  return ecpayMerchantKindValues.map((kind) => {
    const { configured, merchantId } = merchants[kind];

    return (
      <SectionStack key={kind}>
        <Typography variant="subtitle1">
          {tOrganizations(`ecpayMerchants.${kind}.label`)}
        </Typography>
        <DetailsCard
          action={{
            label: tOrganizations(`ecpayMerchants.${kind}.update`),
            onClick: () => handleUpdate(kind),
          }}
          items={[
            {
              key: "merchantId",
              label: tOrganizations("ecpayMerchants.merchantId"),
              value: merchantId ?? tOrganizations("ecpayMerchants.notSet"),
            },
          ]}
        >
          {configured && (
            <Stack direction="row">
              <Button
                color="error"
                onClick={() => handleRemove(kind)}
                size="small"
              >
                {tOrganizations(`ecpayMerchants.${kind}.remove.title`)}
              </Button>
            </Stack>
          )}
        </DetailsCard>
      </SectionStack>
    );
  });
};

export default OrganizationsSlugEcpayMerchants;
