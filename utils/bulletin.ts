import type { Announcement, MyAnnouncement } from "@/types/bulletin";

export const HANDOVER_NOTES_PAGE_SIZE = 10;

export const getAnnouncementsUrl = (organizationSlug: string) =>
  `/api/organizations/${organizationSlug}/announcements`;

export const getMyAnnouncementsUrl = (organizationSlug: string) =>
  `${getAnnouncementsUrl(organizationSlug)}/mine`;

export const getHandbookUrl = (organizationSlug: string) =>
  `/api/organizations/${organizationSlug}/handbook`;

export const getHandoverNotesUrl = (organizationSlug: string) =>
  `/api/organizations/${organizationSlug}/handover-notes`;

export const getHandoverNotesPageUrl = (
  organizationSlug: string,
  resolved: boolean,
  page = 0,
) =>
  `${getHandoverNotesUrl(organizationSlug)}?${new URLSearchParams({
    limit: String(HANDOVER_NOTES_PAGE_SIZE),
    offset: String(page * HANDOVER_NOTES_PAGE_SIZE),
    resolved: String(resolved),
  })}`;

export const isUnread = ({
  readAt,
  requiresRead,
}: Pick<MyAnnouncement, "readAt" | "requiresRead">) => requiresRead && !readAt;

export const isPending = ({ readAt, requiresRead }: MyAnnouncement) =>
  !requiresRead || !readAt;

export const getAnnouncementsPageUrl = (
  organizationSlug: string,
  { page, pageSize }: { page: number; pageSize: number },
) =>
  `${getAnnouncementsUrl(organizationSlug)}?${new URLSearchParams({
    limit: String(pageSize),
    offset: String(page * pageSize),
  })}`;

export const getEditableAnnouncementUrl = (
  organizationSlug: string,
  { id, isBrandWide }: Pick<Announcement, "id" | "isBrandWide">,
) =>
  `${isBrandWide ? "/api/announcements" : getAnnouncementsUrl(organizationSlug)}/${id}`;

export const HANDBOOK_DRAFT_URL = "/api/handbook/draft";

export const HANDBOOK_VERSIONS_URL = "/api/handbook/versions";
