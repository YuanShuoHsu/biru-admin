export const isUsableBy =
  (ownerOrganizationId: string | null) =>
  (target: { ownerOrganizationId: string | null }) =>
    target.ownerOrganizationId === null ||
    target.ownerOrganizationId === ownerOrganizationId;
