const DISMISSED_KEY = "swipeBackHintDismissed";

export const getSwipeBackHintKey = (userId?: string) =>
  userId ? `${DISMISSED_KEY}:${userId}` : DISMISSED_KEY;
