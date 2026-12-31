// https://developer.mozilla.org/en-US/docs/Web/API/Navigation

interface HistoryEntry {
  key: string;
  url: string | null;
}

declare global {
  interface Window {
    // Safari 26.2 以前沒有 Navigation API
    navigation?: EventTarget & {
      canGoBack: boolean;
      canGoForward: boolean;
      currentEntry: (HistoryEntry & { index: number }) | null;
      entries: () => HistoryEntry[];
      traverseTo: (key: string) => unknown;
    };
  }
}

export const subscribeHistory = (onChange: () => void) => {
  const { navigation } = window;

  navigation?.addEventListener("currententrychange", onChange);
  return () => navigation?.removeEventListener("currententrychange", onChange);
};

export const getCanGoBack = () =>
  window.navigation?.canGoBack ?? window.history.length > 1;

export const getCanGoForward = () =>
  window.navigation?.canGoForward ?? window.history.length > 1;

export const getServerCanGo = () => false;

// 頁內目錄的錨點也算一筆紀錄，要略過才會回到上一個頁面
export const goToPreviousPage = () => {
  const { navigation } = window;
  if (!navigation?.currentEntry) return false;

  const { pathname } = window.location;
  const previous = navigation
    .entries()
    .slice(0, navigation.currentEntry.index)
    .findLast(({ url }) => url && new URL(url).pathname !== pathname);
  if (!previous) return false;

  navigation.traverseTo(previous.key);
  return true;
};
