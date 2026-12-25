import { LocaleEnum } from "@/enums/Locale";

import type { Locale } from "@/i18n/routing";

export const networkErrorMessages: Record<Locale, string> = {
  [LocaleEnum.ZhTW]: "無法連線，請確認網路後再試一次",
  [LocaleEnum.En]:
    "Couldn't connect. Please check your connection and try again.",
  [LocaleEnum.Ja]:
    "接続できませんでした。ネットワークを確認して、もう一度お試しください",
  [LocaleEnum.Ko]:
    "연결하지 못했습니다. 네트워크를 확인한 후 다시 시도해 주세요",
  [LocaleEnum.ZhCN]: "无法连接，请检查网络后重试",
};

export const serverErrorMessages: Record<Locale, string> = {
  [LocaleEnum.ZhTW]: "系統發生錯誤，請稍後再試",
  [LocaleEnum.En]: "Something went wrong. Please try again later.",
  [LocaleEnum.Ja]:
    "システムエラーが発生しました。しばらくしてからもう一度お試しください",
  [LocaleEnum.Ko]: "시스템 오류가 발생했습니다. 잠시 후 다시 시도해 주세요",
  [LocaleEnum.ZhCN]: "系统发生错误，请稍后再试",
};

export const tooManyRequestsMessages: Record<Locale, string> = {
  [LocaleEnum.ZhTW]: "操作太頻繁，請稍後再試",
  [LocaleEnum.En]: "Too many attempts. Please try again later.",
  [LocaleEnum.Ja]:
    "操作の回数が多すぎます。しばらくしてからもう一度お試しください",
  [LocaleEnum.Ko]: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요",
  [LocaleEnum.ZhCN]: "操作太频繁，请稍后再试",
};
