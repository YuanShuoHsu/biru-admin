"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import UpdateReviewDialog from "./UpdateReviewDialog";

import DetailsCard from "@/components/DetailsCard";

import { Link } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";

interface OrganizationsSlugReviewProps {
  canUpdateReview: boolean;
  organization: OrganizationResponse;
}

const OrganizationsSlugReview = ({
  canUpdateReview,
  organization: initialOrganization,
}: OrganizationsSlugReviewProps) => {
  const [organization, setOrganization] = useState(initialOrganization);

  const { setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const handleUpdateReview = () => {
    setDialog({
      content: (
        <UpdateReviewDialog
          onUpdated={setOrganization}
          organization={organization}
        />
      ),
      formId: "update-review-form",
      open: true,
      title: tOrganizations("review.actions.updateReview.title"),
    });
  };

  const { googleReviewUrl } = organization;

  return (
    <DetailsCard
      action={
        canUpdateReview
          ? {
              label: tOrganizations("review.actions.updateReview.title"),
              onClick: handleUpdateReview,
            }
          : undefined
      }
      items={[
        {
          key: "googleReviewUrl",
          label: tOrganizations("review.googleReviewUrl.label"),
          value: googleReviewUrl ? (
            <Link
              href={googleReviewUrl}
              rel="noopener noreferrer"
              target="_blank"
              underline="hover"
            >
              {googleReviewUrl}
            </Link>
          ) : (
            tOrganizations("review.googleReviewUrl.empty")
          ),
        },
      ]}
    />
  );
};

export default OrganizationsSlugReview;
