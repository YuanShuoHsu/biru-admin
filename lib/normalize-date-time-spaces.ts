// Node 與各瀏覽器的 ICU 在日期和時間之間用不同的空白字元，不統一會讓 hydration 對不上
const SPECIAL_SPACES = /[\u2009\u202f]/g;

const prototype = Intl.DateTimeFormat.prototype;
const { formatRange } = prototype;
const getFormat = Object.getOwnPropertyDescriptor(prototype, "format")?.get;

// Playwright 的 page.clock 會換成沒有這個 getter 的版本
if (getFormat) {
  Object.defineProperty(prototype, "format", {
    configurable: true,
    get(this: Intl.DateTimeFormat) {
      const format: Intl.DateTimeFormat["format"] = getFormat.call(this);

      return (date?: Date | number) =>
        format(date).replace(SPECIAL_SPACES, " ");
    },
  });

  prototype.formatRange = function (...args) {
    return formatRange.apply(this, args).replace(SPECIAL_SPACES, " ");
  };
}

export {};
