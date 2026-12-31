// iPadOS 的 Safari 預設送出 Mac 的 user agent，只能靠觸控點數分辨
export const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

// https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/display-mode
export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches;
