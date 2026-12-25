"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";

import UpdateEcpayMerchantDialog from "./UpdateEcpayMerchantDialog";
import UpdateOperatingTypeDialog, {
  UPDATE_OPERATING_TYPE_FORM_ID,
} from "./UpdateOperatingTypeDialog";

import DetailsCard from "@/components/DetailsCard";

import { Button, DialogContentText, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { ecpayMerchantKindValues } from "@/types/api";
import type {
  EcpayMerchantKind,
  EcpayMerchants,
  OrganizationOperatingType,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const SectionStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

interface OrganizationsSlugEcpayMerchantsProps {
  merchants: EcpayMerchants;
  operatingType: OrganizationOperatingType;
  organizationId: string;
}

const OrganizationsSlugEcpayMerchants = ({
  merchants: initialMerchants,
  operatingType: initialOperatingType,
  organizationId,
}: OrganizationsSlugEcpayMerchantsProps) => {
  const [merchants, setMerchants] = useState(initialMerchants);
  const [operatingType, setOperatingType] = useState(initialOperatingType);

  const { setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const handleOperatingTypeUpdated = async (
    updated: OrganizationOperatingType,
  ) => {
    setOperatingType(updated);

    try {
      setMerchants(
        await fetcher<EcpayMerchants>(
          `/api/organizations/${organizationId}/ecpay-merchants`,
        ),
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }
  };

  const handleUpdateOperatingType = () =>
    setDialog({
      content: (
        <UpdateOperatingTypeDialog
          onUpdated={handleOperatingTypeUpdated}
          operatingType={operatingType}
          organizationId={organizationId}
        />
      ),
      formId: UPDATE_OPERATING_TYPE_FORM_ID,
      open: true,
      title: tOrganizations("operatingType.update"),
    });

  const handleUpdate = (kind: EcpayMerchantKind) =>
    setDialog({
      content: (
        <UpdateEcpayMerchantDialog
          creditCheckCodeConfigured={
            merchants.payment.creditCheckCodeConfigured
          }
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

  const { payment, paymentResolution } = merchants;

  const paymentItems = [
    {
      key: "creditCheckCode",
      label: tOrganizations("ecpayMerchants.creditCheckCode.label"),
      value: tOrganizations(
        payment.creditCheckCodeConfigured
          ? "ecpayMerchants.creditCheckCode.set"
          : "ecpayMerchants.notSet",
      ),
    },
    {
      key: "paymentResolution",
      label: tOrganizations("ecpayMerchants.paymentResolution.label"),
      value: tOrganizations(
        `ecpayMerchants.paymentResolution.${paymentResolution.source ?? paymentResolution.reason ?? "unclassified"}`,
      ),
    },
  ];

  return (
    <>
      <SectionStack>
        <Typography variant="subtitle1">
          {tOrganizations("operatingType.label")}
        </Typography>
        <DetailsCard
          action={{
            label: tOrganizations("operatingType.update"),
            onClick: handleUpdateOperatingType,
          }}
          items={[
            {
              key: "operatingType",
              label: tOrganizations("operatingType.label"),
              value: tOrganizations(`operatingType.options.${operatingType}`),
            },
          ]}
        />
      </SectionStack>
      {ecpayMerchantKindValues.map((kind) => {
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
                ...(kind === "payment" ? paymentItems : []),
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
      })}
    </>
  );
};

export default OrganizationsSlugEcpayMerchants;
