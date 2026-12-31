// https://developer.mozilla.org/en-US/docs/Web/API/Navigation

declare global {
  interface Window {
    // Safari 26.2 以前沒有 Navigation API
    navigation?: { canGoBack: boolean };
  }
}

export const canGoBack = () =>
  window.navigation?.canGoBack ?? window.history.length > 1;
