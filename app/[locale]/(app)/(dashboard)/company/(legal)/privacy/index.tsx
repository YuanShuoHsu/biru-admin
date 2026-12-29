// https://mui.com/legal/privacy/
// https://vercel.com/legal/privacy-policy

"use client";

import { LocaleEnum } from "@/enums/Locale";

import { type Locale, routing } from "@/i18n/routing";

import {
  Box,
  type BoxProps,
  Divider,
  Link as MuiLink,
  Paper,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledBox = styled(Box)<BoxProps>(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

const BoldTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const StyledPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(2),
}));

const HeadingTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
  scrollMarginTop: 24,
});

const BulletList = styled("ul")(({ theme }) => ({
  listStyle: "disc",
  margin: 0,
  paddingLeft: theme.spacing(2.5),
  ...theme.typography.body2,
  color: theme.vars.palette.text.secondary,

  "& li": {
    marginTop: theme.spacing(0.75),
  },
}));

interface PrivacySection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface PrivacyContent {
  title: string;
  lastUpdated: string;
  intro: string;
  tocTitle: string;
  sections: PrivacySection[];
  contact: string;
}

const privacyByLocale: Record<Locale, PrivacyContent> = {
  [LocaleEnum.ZhTW]: {
    title: "Biru Coffee 隱私權政策",
    lastUpdated: "最近更新：2026/12/25",
    intro:
      "我們依個人資料保護法第 8 條第 1 項，告知您我們如何蒐集、處理及利用您的個人資料。本政策適用於 Biru Coffee 的網站、線上點餐、訂位、候位、會員與相關服務。",
    tocTitle: "本頁目錄",
    sections: [
      {
        id: "s1",
        heading: "1. 蒐集者",
        paragraphs: [
          "蒐集、處理及利用您個人資料的是碧露咖啡有限公司（Biru Coffee）。",
        ],
      },
      {
        id: "s2",
        heading: "2. 蒐集目的",
        paragraphs: ["我們基於以下目的蒐集、處理及利用您的個人資料："],
        bullets: [
          "處理點餐、付款、取餐、取消與退款，開立電子發票，以及交易對帳。",
          "會員註冊、登入與身分驗證（含 Email 驗證與雙重驗證），以及帳號安全。",
          "會員權益：累積與兌換點數（貓罐頭）、發放優惠券（含生日當月的生日券），以及評定會員等級。",
          "新客優惠：會員連結 LINE 帳號時，確認該 LINE 帳號 12 個月內是否已領過新客優惠，避免重複領取。",
          "推薦好友：記錄您使用了誰的推薦碼，確認是否符合資格，以及發放或收回獎勵。",
          "候位叫號，以及訂單、候位與帳號相關通知（例如貓罐頭到期提醒），以推播或 Email 送出。",
          "線上訂位：保留桌位，寄送成立、異動與提醒通知，以及計算未到次數，決定是否暫停線上訂位。",
          "行銷：會員訂閱 Email 時，寄送會員活動與優惠相關信件（例如會員等級的保級提醒）；您可以隨時在個人檔案設定或信中的連結取消訂閱。",
          "共享點餐：讓同一張共享點餐單的參與者看到彼此的暱稱、頭像與所點品項；會員未設定暱稱時，以通過審核的會員姓名作為暱稱。",
          "訂單回饋：讓門市閱讀並回覆您的意見，據以改善餐點與服務。",
          "排行榜：依會員在各門市與全品牌的消費金額（扣除已退款的金額）與來店天數（全額退款與線上購買預購券的訂單不計），以及登入後玩小遊戲的最高分，按月與歷來排出名次；門市的小遊戲分數榜只列出在該門市消費過的會員。",
          "顧客序號與里程碑：依會員第一次到店消費的先後，編上您是各門市與全品牌的第幾位顧客；達到第 1、10、100、1,000…位時記錄下來，並通知門市員工。",
          "得獎獎勵：依每月排行榜的名次與里程碑發放貓罐頭或優惠券，並以推播或 Email 通知得獎的會員。",
          "名稱審核：審核會員姓名與排行榜暱稱是否含不當用語，通過審核的會員姓名才會在排行榜與共享點餐顯示給他人，通過審核的排行榜暱稱才會在排行榜顯示，未通過或尚在審核時，排行榜以匿名顯示；註冊或修改姓名時未通過審核，會請您改用其他姓名；已儲存的姓名未通過審核時，以 Email 請您更改。",
          "客服、錯誤排查、防止濫用與資訊安全，以及遵循法令義務（例如發票與帳簿的保存）。",
        ],
      },
      {
        id: "s3",
        heading: "3. 個人資料類別",
        paragraphs: ["依您使用的功能，我們可能蒐集以下資料："],
        bullets: [
          "會員帳號：姓名、Email、密碼（只保存雜湊值）、電話、生日、頭像、自我介紹、偏好語系、是否訂閱 Email、姓名的審核結果，以及啟用雙重驗證時的驗證密鑰與備用碼；以 Google 帳號登入或連結時，另取得 Google 提供的姓名、Email 與頭像，並保存 Google 核發的登入憑證（OAuth token）。",
          "LINE 驗證：連結 LINE 帳號時，取得 LINE 提供的使用者代碼，並保存 LINE 核發的登入憑證（OAuth token）；不取得您在 LINE 的姓名、Email、頭像與好友名單。領取新客優惠時，另保存由使用者代碼換算、無法還原的代碼。",
          "推薦好友：您的推薦碼、您使用了誰的推薦碼與輸入時間、使用您推薦碼的會員，以及得到的獎勵。",
          "會員權益：貓罐頭、優惠券、會員等級及其變動紀錄，以及預購券的購買紀錄、序號與使用狀態。",
          "排行榜：您選擇的顯示方式（匿名、遮罩後的姓名或暱稱）、自訂的暱稱及其審核結果、是否使用會員頭像、同意公開的時間，登入後每一局小遊戲的時間與分數，以及每月結算的名次、消費金額、來店天數與小遊戲分數。",
          "顧客序號與里程碑：您是各門市與全品牌的第幾位顧客、取得時間、達到的里程碑，以及得到的獎勵。",
          "訂單：訂購內容、點餐方式、桌號與人數、取餐時間、聯絡資料（姓名、電話、Email、備註），以及付款方式與結果（信用卡號由綠界處理，我們只保存末四碼）。",
          "發票：載具、統一編號、公司名稱與地址、愛心碼，以及收取發票的 Email。",
          "候位：姓名、電話、Email（選填）與人數。",
          "訂位：姓名、電話、備註（選填）、日期、時段、人數與桌號，以及是否到店或取消。",
          "共享點餐：您設定的暱稱與所選的頭像圖示；會員未設定暱稱且姓名已通過審核時，為您的會員姓名。",
          "訂單回饋：評分、留言、對各品項的喜好，以及門市的回覆。",
          "推播通知：瀏覽器提供的推播訂閱資訊（推播端點與加密金鑰）與語系。",
          "連線與系統紀錄：登入工作階段的 IP 位址與瀏覽器資訊、異動紀錄、錯誤紀錄，以及防止濫用時在記憶體中短暫處理的 IP 位址（不寫入資料庫）。",
        ],
      },
      {
        id: "s4",
        heading: "4. 利用期間",
        paragraphs: [
          "我們在達成上述目的所需期間內利用您的個人資料，期滿後刪除或去識別化。但訂單與發票（含發票上的買受人資料、收取發票的 Email，以及遮罩後保留的姓名首字）至少依法定期間保存，帳號刪除後亦同，目前不主動刪除。具體期間如下：",
        ],
        bullets: [
          "會員帳號資料：保存至帳號刪除為止。",
          "LINE 驗證：LINE 的使用者代碼與登入憑證保存到您解除連結或刪除帳號為止；由使用者代碼換算、無法還原的代碼自領取新客優惠起保存 12 個月，解除連結或刪除帳號後亦同，期滿後刪除。",
          "推薦好友：推薦碼、推薦紀錄與獎勵紀錄保存到您刪除帳號為止；您使用過他人的推薦碼時，刪除帳號後，推薦人的紀錄不再連結到您。",
          "自行刪除帳號：帳號立即刪除、無法再登入，貓罐頭、優惠券、會員等級與推播訂閱一併刪除。",
          "已刪除的資料：帳號或其他資料刪除後（不論由您或我們刪除），會留存 30 天以便誤刪時復原，期滿後永久刪除。",
          "會員訂單：訂單上的姓名、電話、Email、備註、訂單回饋的留言與門市回覆，保存到帳號刪除為止。您自行刪除帳號時，已結束、且發票不會再開立或作廢的訂單會立即比照下方訪客訂單的方式遮罩；仍在進行中，或發票尚待開立、開立中或仍可作廢的訂單，之後依下方訪客訂單的規則處理。",
          "候位資料：候位結束 30 天後刪除姓名、電話與 Email，僅保留不含個人資料的統計。",
          "訂位資料：訂位結束 30 天後刪除姓名、電話與備註；日期、時段、人數與桌號，以及是否到店或取消，保存到帳號刪除為止，用於計算未到次數與統計。",
          "訪客訂單（未登入會員時下的訂單，以及已刪除帳號的訂單）：訂單結束，且自最後一次異動起滿 30 天後，姓名只保留第一個字，並刪除電話、Email、備註，以及訂單回饋的留言與門市回覆；已付款訂單的發票尚待開立，或發票開立中、仍可作廢時，延到發票開立完成且可作廢期間結束後處理。",
          "共享點餐：共享點餐單在最後一次操作 2 小時後失效，並於每日清理時刪除；下單後，品項上的點餐人暱稱隨訂單保存。",
          "推播訂閱：未登入時開啟的通知，在對應的訂單或候位結束 1 天後刪除；會員的訂閱保存到您關閉通知、刪除帳號，或推播服務回報訂閱已失效為止。",
          "排行榜：當月與歷來的名次由訂單與小遊戲成績即時計算，小遊戲成績保存到帳號刪除為止，帳號刪除後不再列入。每月 1 日結算上個月的名次與數值並保存；帳號刪除後，已結算的月份只留下名次與數值，以匿名顯示，不再連到您。",
          "顧客序號與里程碑：保存到帳號刪除為止；刪除後只留下號碼與達到時間，不再連到您，您的顧客序號會改給下一位新顧客。",
          "登入工作階段：到期後刪除。",
          "異動紀錄保存 12 個月；綠界的付款回傳紀錄保存 6 個月，其中的卡號末四碼等欄位已遮蔽。",
          "備份：系統備份最長保存 7 天，期滿後自動清除；已刪除或遮罩的資料，最遲在刪除留存期滿（或遮罩）後 7 天內從備份中消失。",
        ],
      },
      {
        id: "s5",
        heading: "5. 利用地區",
        paragraphs: [
          "我們在中華民國（台灣）提供服務。您的資料會存放於或傳送到第 6 點所列服務供應商的系統：綠界科技位於台灣，其他供應商的系統可能位於美國等中華民國境外地區。",
        ],
      },
      {
        id: "s6",
        heading: "6. 利用對象及方式",
        paragraphs: [
          "我們以電子方式蒐集、處理及利用您的資料，只在提供服務所需範圍內提供給下列對象，並要求受託者採取合理的保護措施：",
        ],
        bullets: [
          "您下單、訂位或候位的門市（含加盟門市）：製作餐點、安排桌位、叫號、處理退款與客服；您達到里程碑時，門市員工會看到您是第幾位顧客。門市負責人可以查看在該門市消費的會員姓名、Email、消費金額、來店天數、顧客序號與里程碑。",
          "綠界科技（ECPay）：線上付款、退款、電子發票，以及預購券的發行、兌換與價金保管；傳送訂單編號、金額、品項與備註，以及開立發票所需的買受人資料、載具、統一編號、愛心碼、Email 與電話。",
          "Google：以 Google 帳號登入或連結時驗證您的身分；審核會員姓名與排行榜暱稱是否含不當用語，只傳送該姓名或暱稱的文字。",
          "LINE：連結 LINE 帳號時驗證您的身分；不會將您的會員或訂單資料傳送給 LINE。",
          "打開您的推薦連結或輸入您推薦碼的人：看到您遮罩後的姓名（例如「王*安」）；姓名未通過審核時不顯示。推薦人只看得到加入與得到獎勵的人數，看不到是哪些人。",
          "Supabase：資料庫與圖片儲存。",
          "Render：後端伺服器主機。",
          "Vercel：網站主機。",
          "Sentry：錯誤回報；傳送錯誤內容與發生時的技術資訊（瀏覽器、作業系統、頁面路徑），最多附上會員 ID，不含 Cookie、請求內容、IP 位址與網址查詢參數。",
          "電子郵件寄送服務（SMTP）：寄送驗證信、通知信與行銷信。",
          "瀏覽器廠商的推播服務：傳送推播通知；只取得推播端點與加密後的通知內容。",
          "不特定人（公開排行榜）：任何人都可以看到各名次的消費金額、來店天數或小遊戲分數，以及已達到的里程碑（第幾位顧客與達到日期）。預設以匿名顯示，不會顯示姓名、頭像、Email 等直接識別您的資料；您可以在帳號設定選擇公開遮罩後的姓名（例如「許*碩」）或自訂暱稱，以及您的頭像，選擇後也會顯示您的顧客序號；公開前我們會另外告知公開的內容與範圍並取得您的同意，您也可以隨時改回匿名，立即生效。即使匿名，門市規模小或彼此熟識時，他人仍可能從名次、數字或達到里程碑的日期推測出是您。",
          "依法令、司法機關或主管機關要求而揭露。",
        ],
      },
      {
        id: "s7",
        heading: "7. 您的權利及行使方式",
        paragraphs: [
          "依個人資料保護法第 3 條，您可以就您的個人資料查詢或請求閱覽、請求製給複製本、請求補充或更正、請求停止蒐集、處理或利用，以及請求刪除。行使方式如下：",
        ],
        bullets: [
          "查看與更正：會員可在「設定 → 個人檔案」查看並修改資料，以及變更是否訂閱 Email。",
          "複製本：會員可在「設定 → 隱私與資料 → 下載您的資料」下載自己的個人資料。",
          "刪除帳號：會員可在「設定 → 危險區 → 刪除使用者」申請，點擊寄到 Email 的確認連結後完成刪除。",
          "其他請求，或您以訪客身分提供的資料：請寄信至 contact@birucoffee.com 或透過門市與我們聯繫，我們會在確認您的身分後處理。法令規定須保存的資料（例如發票），在保存期間內無法刪除。",
        ],
      },
      {
        id: "s8",
        heading: "8. 不提供個人資料的影響",
        paragraphs: [
          "您可以自由選擇是否提供個人資料，但不提供時可能無法使用部分服務：",
        ],
        bullets: [
          "註冊會員需要姓名、Email 與密碼（或使用 Google 帳號）；不註冊仍可以訪客身分點餐，但無法累積貓罐頭、領取優惠券或使用其他會員功能。",
          "不連結 LINE 帳號不影響註冊與點餐，但無法領取需要 LINE 驗證的新客優惠。",
          "下單需要姓名，且每張訂單都要選擇發票類型，並提供 Email 或電話至少一項；線上外帶另須提供電話。未提供時無法完成下單。",
          "候位需要姓名與電話；未提供 Email 且未開啟推播時，無法收到叫號通知。",
          "線上訂位需要登入會員，並提供姓名與電話；未提供時無法訂位，仍可在現場候位。",
          "未提供生日，無法收到生日券；開立統一編號發票需要統一編號。",
          "不開啟推播不影響點餐，只是不會收到推播通知。",
        ],
      },
      {
        id: "s9",
        heading: "9. Cookie 與瀏覽器儲存",
        paragraphs: [
          "我們只使用維持服務運作所需的 Cookie 與瀏覽器儲存空間，不使用分析或廣告追蹤工具。用途如下：",
        ],
        bullets: [
          "登入與安全：維持登入狀態、記住登入選擇，以及雙重驗證的信任裝置。",
          "點餐與候位：掃碼點餐、掃碼候位與共享點餐的參與身分。",
          "購物車與偏好：購物車內容、語系、深淺色外觀、驗證碼重寄倒數、是否已關閉安裝 App 的提示，以及本次瀏覽是否已顯示過取餐付款提醒。",
          "後台：模擬登入後的返回位置，以及量化交易的圖表指標與所選帳戶。",
          "門市地點頁嵌入的 Google 地圖由 Google 提供，Google 可能依其隱私權政策設定 Cookie。",
          "您可以透過瀏覽器設定刪除或封鎖 Cookie，但登入、點餐等功能可能因此無法使用。",
        ],
      },
      {
        id: "s10",
        heading: "10. 員工的個人資料",
        paragraphs: [
          "本點適用於以本系統管理出勤與薪資的門市員工。蒐集者是您任職門市的雇主：直營門市為碧露咖啡有限公司；加盟門市為該門市的經營者（名稱以您的勞動契約所載為準），碧露咖啡有限公司受其委託提供並營運本系統，依個人資料保護法第 4 條視同委託者，只在其指示範圍內處理您的資料。本點未說明的事項，適用本政策其他各點。",
        ],
        bullets: [
          "目的：人事管理、排班與出勤紀錄、請假與加班、計算與發放薪資，辦理勞工保險、就業保險、職業災害保險、全民健康保險、勞工退休金提繳與所得稅扣繳，以及遵循勞動基準法、食品良好衛生規範準則等法令。",
          "基本資料：姓名、Email、職稱、生日、到職與離職日期及離職原因；在台身分、居留起算日與工作許可期間；學生寒暑假、懷孕、哺乳與育兒減少工時期間，以及原住民族歲時祭儀（用於法定工時與假別保障）；申請育嬰留職停薪等假別時登記的子女稱呼、識別依據編號與出生日期。",
          "出勤：班表；每次上下班與休息開始、結束打卡的時間、位置（經緯度與精確度）與 IP 位址；請假、加班與補打卡申請及其事由。",
          "請假的假別：病假、住院、生理假、產檢、產假、流產、職業災害等假別，以及核假時是否查驗醫療證明。這些與健康有關的資料依勞工請假規則、性別平等工作法與勞動基準法處理，只用於核假與計算薪資。",
          "健康檢查與衛生訓練：健康檢查合格的日期（不記錄檢查項目、結果與報告），以及每次衛生訓練的日期、時數、類別、課程與主辦單位或講師。這些資料依食品良好衛生規範準則第 5 條蒐集，只用於確認是否符合食品從業人員的健康檢查與訓練規定，以及提醒門市管理者即將到期或尚未符合。",
          "薪資與扣繳：薪資條件、投保薪資、眷屬人數、薪資單與扣繳資料；身分證統一編號（外籍人士為居留證統一證號，或依護照編配的號碼）、地址，以及外籍人士的居住地國與該國的稅務識別碼。",
          "保護措施：身分證統一編號、居留證統一證號、外國稅務識別碼與地址加密保存；出勤、薪資、健康檢查與衛生訓練資料只有您任職門市中具相應權限的人員，以及碧露咖啡有限公司為維運與客服所需的平台管理人員可以查看。",
          "利用期間：員工基本資料依勞動基準法第 7 條至少保存至離職後五年；出勤、請假與薪資紀錄依同法第 23 條、第 30 條至少保存五年，扣繳資料依稅捐法令的期間保存，衛生訓練紀錄依食品良好衛生規範準則第 11 條至少保存五年；目前都不主動刪除。健康檢查紀錄依同準則保存五年後刪除。出勤、薪資、健康檢查與衛生訓練的異動紀錄保存 60 個月後刪除。",
          "利用對象：依勞工保險、就業保險、全民健康保險、勞工退休金與所得稅法令，提供給勞動部勞工保險局、衛生福利部中央健康保險署與稅捐稽徵機關。",
          "您的權利：您可以在後台「人事 → 我的」查看自己的出勤、申請、薪資單與扣繳憑單；需要更正或有其他請求時，請聯繫您任職門市的管理者，或寄信至 contact@birucoffee.com。",
          "不提供的影響：打卡需要提供當下位置，並從門市允許的網路連線，無法打卡時可以申請補打卡；未提供身分證統一編號（或居留證統一證號）與地址時，無法辦理所得稅扣繳申報與核發扣繳憑單。",
        ],
      },
      {
        id: "s11",
        heading: "11. 政策更新",
        paragraphs: [
          "我們可能不時更新本政策並於此頁公告；重大變更將另行通知（若法律要求）。持續使用服務即視為接受更新後的內容。",
        ],
      },
    ],
    contact:
      "如需行使權利或有任何隱私相關疑問，請寄信至 contact@birucoffee.com，或透過門市與我們聯繫。",
  },
  [LocaleEnum.ZhCN]: {
    title: "Biru Coffee 隐私政策",
    lastUpdated: "最近更新：2026/12/25",
    intro:
      "我们依台湾个人资料保护法第 8 条第 1 项，告知您我们如何收集、处理及利用您的个人资料。本政策适用于 Biru Coffee 的网站、在线点餐、订位、排队、会员与相关服务。",
    tocTitle: "本页目录",
    sections: [
      {
        id: "s1",
        heading: "1. 收集者",
        paragraphs: [
          "收集、处理及利用您个人资料的是碧露咖啡有限公司（Biru Coffee）。",
        ],
      },
      {
        id: "s2",
        heading: "2. 收集目的",
        paragraphs: ["我们基于以下目的收集、处理及利用您的个人资料："],
        bullets: [
          "处理点餐、付款、取餐、取消与退款，开具电子发票，以及交易对账。",
          "会员注册、登录与身份验证（含邮箱验证与双重验证），以及账号安全。",
          "会员权益：累积与兑换积分（猫罐头）、发放优惠券（含生日当月的生日券），以及评定会员等级。",
          "新客优惠：会员关联 LINE 账号时，确认该 LINE 账号 12 个月内是否已领过新客优惠，避免重复领取。",
          "推荐好友：记录您使用了谁的推荐码，确认是否符合资格，以及发放或收回奖励。",
          "排队叫号，以及订单、排队与账号相关通知（例如猫罐头到期提醒），以推送或邮件发送。",
          "在线订位：保留桌位，发送成立、变更与提醒通知，以及计算未到次数，决定是否暂停在线订位。",
          "营销：会员订阅邮件时，发送会员活动与优惠相关邮件（例如会员等级的保级提醒）；您可以随时在个人资料设置或邮件中的链接取消订阅。",
          "共享点餐：让同一张共享点餐单的参与者看到彼此的昵称、头像与所点品项；会员未设置昵称时，以通过审核的会员姓名作为昵称。",
          "订单反馈：让门店阅读并回复您的意见，据以改进餐点与服务。",
          "排行榜：依会员在各门店与全品牌的消费金额（扣除已退款的金额）与来店天数（全额退款与在线购买预购券的订单不计），以及登录后玩小游戏的最高分，按月与历来排出名次；门店的小游戏分数榜只列出在该门店消费过的会员。",
          "顾客序号与里程碑：依会员第一次到店消费的先后，编上您是各门店与全品牌的第几位顾客；达到第 1、10、100、1,000…位时记录下来，并通知门店员工。",
          "得奖奖励：依每月排行榜的名次与里程碑发放猫罐头或优惠券，并以推送或邮件通知得奖的会员。",
          "名称审核：审核会员姓名与排行榜昵称是否含不当用语，通过审核的会员姓名才会在排行榜与共享点餐显示给他人，通过审核的排行榜昵称才会在排行榜显示，未通过或尚在审核时，排行榜以匿名显示；注册或修改姓名时未通过审核，会请您改用其他姓名；已保存的姓名未通过审核时，以邮件请您更改。",
          "客服、错误排查、防止滥用与信息安全，以及遵守法律义务（例如发票与账簿的保存）。",
        ],
      },
      {
        id: "s3",
        heading: "3. 个人资料类别",
        paragraphs: ["根据您使用的功能，我们可能收集以下资料："],
        bullets: [
          "会员账号：姓名、邮箱、密码（只保存哈希值）、电话、生日、头像、个人简介、偏好语言、是否订阅邮件、姓名的审核结果，以及启用双重验证时的验证密钥与备用码；使用 Google 账号登录或关联时，另取得 Google 提供的姓名、邮箱与头像，并保存 Google 签发的登录凭证（OAuth token）。",
          "LINE 验证：关联 LINE 账号时，取得 LINE 提供的用户代码，并保存 LINE 签发的登录凭证（OAuth token）；不取得您在 LINE 的姓名、邮箱、头像与好友列表。领取新客优惠时，另保存由用户代码换算、无法还原的代码。",
          "推荐好友：您的推荐码、您使用了谁的推荐码与输入时间、使用您推荐码的会员，以及得到的奖励。",
          "会员权益：猫罐头、优惠券、会员等级及其变动记录，以及预购券的购买记录、序号与使用状态。",
          "排行榜：您选择的显示方式（匿名、遮罩后的姓名或昵称）、自定义的昵称及其审核结果、是否使用会员头像、同意公开的时间，登录后每一局小游戏的时间与分数，以及每月结算的名次、消费金额、来店天数与小游戏分数。",
          "顾客序号与里程碑：您是各门店与全品牌的第几位顾客、取得时间、达到的里程碑，以及得到的奖励。",
          "订单：订购内容、点餐方式、桌号与人数、取餐时间、联系信息（姓名、电话、邮箱、备注），以及付款方式与结果（信用卡号由绿界处理，我们只保存末四位）。",
          "发票：载具、统一编号、公司名称与地址、爱心码，以及接收发票的邮箱。",
          "排队：姓名、电话、邮箱（选填）与人数。",
          "订位：姓名、电话、备注（选填）、日期、时段、人数与桌号，以及是否到店或取消。",
          "共享点餐：您设置的昵称与所选的头像图标；会员未设置昵称且姓名已通过审核时，为您的会员姓名。",
          "订单反馈：评分、留言、对各品项的喜好，以及门店的回复。",
          "推送通知：浏览器提供的推送订阅信息（推送端点与加密密钥）与语言。",
          "连接与系统记录：登录会话的 IP 地址与浏览器信息、变动记录、错误记录，以及防止滥用时在内存中短暂处理的 IP 地址（不写入数据库）。",
        ],
      },
      {
        id: "s4",
        heading: "4. 利用期间",
        paragraphs: [
          "我们在实现上述目的所需期间内利用您的个人资料，期满后删除或去标识化。但订单与发票（含发票上的买受人信息、接收发票的邮箱，以及遮蔽后保留的姓名首字）至少按法定期限保存，账号删除后亦同，目前不主动删除。具体期间如下：",
        ],
        bullets: [
          "会员账号资料：保存至账号删除为止。",
          "LINE 验证：LINE 的用户代码与登录凭证保存到您取消关联或删除账号为止；由用户代码换算、无法还原的代码自领取新客优惠起保存 12 个月，取消关联或删除账号后亦同，期满后删除。",
          "推荐好友：推荐码、推荐记录与奖励记录保存到您删除账号为止；您使用过他人的推荐码时，删除账号后，推荐人的记录不再关联到您。",
          "自行删除账号：账号立即删除、无法再登录，猫罐头、优惠券、会员等级与推送订阅一并删除。",
          "已删除的数据：账号或其他数据删除后（不论由您或我们删除），会留存 30 天以便误删时恢复，期满后永久删除。",
          "会员订单：订单上的姓名、电话、邮箱、备注、订单反馈的留言与门店回复，保存到账号删除为止。您自行删除账号时，已结束、且发票不会再开具或作废的订单会立即按下方访客订单的方式遮蔽；仍在进行中，或发票尚待开具、开具中或仍可作废的订单，之后按下方访客订单的规则处理。",
          "排队数据：排队结束 30 天后删除姓名、电话与邮箱，仅保留不含个人信息的统计。",
          "订位数据：订位结束 30 天后删除姓名、电话与备注；日期、时段、人数与桌号，以及是否到店或取消，保存到账号删除为止，用于计算未到次数与统计。",
          "访客订单（未登录会员时下的订单，以及已删除账号的订单）：订单结束，且自最后一次变动起满 30 天后，姓名仅保留第一个字，并删除电话、邮箱、备注，以及订单反馈的留言与门店回复；已付款订单的发票尚待开立，或发票开立中、仍可作废时，延到发票开立完成且可作废期间结束后处理。",
          "共享点餐：共享点餐单在最后一次操作 2 小时后失效，并于每日清理时删除；下单后，品项上的点餐人昵称随订单保存。",
          "推送订阅：未登录时开启的通知，在对应的订单或排队结束 1 天后删除；会员的订阅保存到您关闭通知、删除账号，或推送服务回报订阅已失效为止。",
          "排行榜：当月与历来的名次由订单与小游戏成绩实时计算，小游戏成绩保存到账号删除为止，账号删除后不再列入。每月 1 日结算上个月的名次与数值并保存；账号删除后，已结算的月份只留下名次与数值，以匿名显示，不再关联到您。",
          "顾客序号与里程碑：保存到账号删除为止；删除后只留下号码与达到时间，不再关联到您，您的顾客序号会改给下一位新顾客。",
          "登录会话：到期后删除。",
          "变动记录保存 12 个月；绿界的付款回传记录保存 6 个月，其中的卡号末四位等字段已遮蔽。",
          "备份：系统备份最长保存 7 天，期满后自动清除；已删除或遮蔽的数据，最迟在删除留存期满（或遮蔽）后 7 天内从备份中消失。",
        ],
      },
      {
        id: "s5",
        heading: "5. 利用地区",
        paragraphs: [
          "我们在台湾提供服务。您的资料会存放于或传送到第 6 点所列服务供应商的系统：绿界科技位于台湾，其他供应商的系统可能位于美国等台湾以外的地区。",
        ],
      },
      {
        id: "s6",
        heading: "6. 利用对象及方式",
        paragraphs: [
          "我们以电子方式收集、处理及利用您的资料，只在提供服务所需范围内提供给下列对象，并要求受托者采取合理的保护措施：",
        ],
        bullets: [
          "您下单、订位或排队的门店（含加盟门店）：制作餐点、安排桌位、叫号、处理退款与客服；您达到里程碑时，门店员工会看到您是第几位顾客。门店负责人可以查看在该门店消费的会员姓名、邮箱、消费金额、来店天数、顾客序号与里程碑。",
          "绿界科技（ECPay）：在线付款、退款、电子发票，以及预购券的发行、兑换与价款保管；传送订单编号、金额、品项与备注，以及开具发票所需的买受人信息、载具、统一编号、爱心码、邮箱与电话。",
          "Google：使用 Google 账号登录或关联时验证您的身份；审核会员姓名与排行榜昵称是否含不当用语，只传送该姓名或昵称的文字。",
          "LINE：关联 LINE 账号时验证您的身份；不会将您的会员或订单资料发送给 LINE。",
          "打开您的推荐链接或输入您推荐码的人：看到您遮罩后的姓名（例如“王*安”）；姓名未通过审核时不显示。推荐人只看得到加入与得到奖励的人数，看不到是哪些人。",
          "Supabase：数据库与图片存储。",
          "Render：后端服务器主机。",
          "Vercel：网站主机。",
          "Sentry：错误报告；传送错误内容与发生时的技术信息（浏览器、操作系统、页面路径），最多附上会员 ID，不含 Cookie、请求内容、IP 地址与网址查询参数。",
          "电子邮件发送服务（SMTP）：发送验证邮件、通知邮件与营销邮件。",
          "浏览器厂商的推送服务：传送推送通知；只取得推送端点与加密后的通知内容。",
          "不特定人（公开排行榜）：任何人都可以看到各名次的消费金额、来店天数或小游戏分数，以及已达到的里程碑（第几位顾客与达到日期）。默认以匿名显示，不会显示姓名、头像、邮箱等直接识别您的资料；您可以在账号设置选择公开遮罩后的姓名（例如“许*硕”）或自定义昵称，以及您的头像，选择后也会显示您的顾客序号；公开前我们会另外告知公开的内容与范围并取得您的同意，您也可以随时改回匿名，立即生效。即使匿名，门店规模小或彼此熟识时，他人仍可能从名次、数字或达到里程碑的日期推测出是您。",
          "依法律、司法机关或主管机关要求而披露。",
        ],
      },
      {
        id: "s7",
        heading: "7. 您的权利及行使方式",
        paragraphs: [
          "依个人资料保护法第 3 条，您可以就您的个人资料查询或请求阅览、请求制给复制本、请求补充或更正、请求停止收集、处理或利用，以及请求删除。行使方式如下：",
        ],
        bullets: [
          "查看与更正：会员可在「设置 → 个人资料」查看并修改资料，以及变更是否订阅邮件。",
          "复制本：会员可在「设置 → 隐私与数据 → 下载您的数据」下载自己的个人资料。",
          "删除账号：会员可在「设置 → 危险区域 → 删除用户」申请，点击发送到邮箱的确认链接后完成删除。",
          "其他请求，或您以访客身份提供的资料：请发送邮件至 contact@birucoffee.com 或通过门店与我们联系，我们会在确认您的身份后处理。法律规定须保存的资料（例如发票），在保存期间内无法删除。",
        ],
      },
      {
        id: "s8",
        heading: "8. 不提供个人资料的影响",
        paragraphs: [
          "您可以自由选择是否提供个人资料，但不提供时可能无法使用部分服务：",
        ],
        bullets: [
          "注册会员需要姓名、邮箱与密码（或使用 Google 账号）；不注册仍可以访客身份点餐，但无法累积猫罐头、领取优惠券或使用其他会员功能。",
          "不关联 LINE 账号不影响注册与点餐，但无法领取需要 LINE 验证的新客优惠。",
          "下单需要姓名，且每张订单都要选择发票类型，并提供邮箱或电话至少一项；在线外带另须提供电话。未提供时无法完成下单。",
          "排队需要姓名与电话；未提供邮箱且未开启推送时，无法收到叫号通知。",
          "在线订位需要登录会员，并提供姓名与电话；未提供时无法订位，仍可在现场排队。",
          "未提供生日，无法收到生日券；开具统一编号发票需要统一编号。",
          "不开启推送不影响点餐，只是不会收到推送通知。",
        ],
      },
      {
        id: "s9",
        heading: "9. Cookie 与浏览器存储",
        paragraphs: [
          "我们只使用维持服务运作所需的 Cookie 与浏览器存储空间，不使用分析或广告追踪工具。用途如下：",
        ],
        bullets: [
          "登录与安全：维持登录状态、记住登录选择，以及双重验证的信任设备。",
          "点餐与排队：扫码点餐、扫码排队与共享点餐的参与身份。",
          "购物车与偏好：购物车内容、语言、深浅色外观、验证码重发倒计时、是否已关闭安装 App 的提示，以及本次浏览是否已显示过取餐付款提醒。",
          "后台：模拟登录后的返回位置，以及量化交易的图表指标与所选账户。",
          "门店地点页嵌入的 Google 地图由 Google 提供，Google 可能依其隐私政策设置 Cookie。",
          "您可以通过浏览器设置删除或屏蔽 Cookie，但登录、点餐等功能可能因此无法使用。",
        ],
      },
      {
        id: "s10",
        heading: "10. 员工的个人资料",
        paragraphs: [
          "本点适用于以本系统管理出勤与薪资的门店员工。收集者是您任职门店的雇主：直营门店为碧露咖啡有限公司；加盟门店为该门店的经营者（名称以您的劳动合同所载为准），碧露咖啡有限公司受其委托提供并运营本系统，依个人资料保护法第 4 条视同委托者，只在其指示范围内处理您的资料。本点未说明的事项，适用本政策其他各点。",
        ],
        bullets: [
          "目的：人事管理、排班与出勤记录、请假与加班、计算与发放薪资，办理劳工保险、就业保险、职业灾害保险、全民健康保险、劳工退休金提缴与所得税扣缴，以及遵循劳动基准法、食品良好卫生规范准则等法令。",
          "基本资料：姓名、Email、职称、生日、入职与离职日期及离职原因；在台身份、居留起算日与工作许可期间；学生寒暑假、怀孕、哺乳与育儿减少工时期间，以及原住民族岁时祭仪（用于法定工时与假别保障）；申请育婴留职停薪等假别时登记的子女称呼、识别依据编号与出生日期。",
          "出勤：班表；每次上下班与休息开始、结束打卡的时间、位置（经纬度与精确度）与 IP 地址；请假、加班与补打卡申请及其事由。",
          "请假的假别：病假、住院、生理假、产检、产假、流产、职业灾害等假别，以及核假时是否查验医疗证明。这些与健康有关的资料依劳工请假规则、性别平等工作法与劳动基准法处理，只用于核假与计算薪资。",
          "健康检查与卫生培训：健康检查合格的日期（不记录检查项目、结果与报告），以及每次卫生培训的日期、时数、类别、课程与主办单位或讲师。这些资料依食品良好卫生规范准则第 5 条收集，只用于确认是否符合食品从业人员的健康检查与培训规定，以及提醒门店管理者即将到期或尚未符合。",
          "薪资与扣缴：薪资条件、投保薪资、眷属人数、工资单与扣缴资料；身份证统一编号（外籍人士为居留证统一证号，或依护照编配的号码）、地址，以及外籍人士的居住地国与该国的税务识别码。",
          "保护措施：身份证统一编号、居留证统一证号、外国税务识别码与地址加密保存；出勤、薪资、健康检查与卫生培训资料只有您任职门店中具相应权限的人员，以及碧露咖啡有限公司为运维与客服所需的平台管理人员可以查看。",
          "利用期间：员工基本资料依劳动基准法第 7 条至少保存至离职后五年；出勤、请假与薪资记录依同法第 23 条、第 30 条至少保存五年，扣缴资料依税捐法令的期间保存，卫生培训记录依食品良好卫生规范准则第 11 条至少保存五年；目前都不主动删除。健康检查记录依同准则保存五年后删除。出勤、薪资、健康检查与卫生培训的变更记录保存 60 个月后删除。",
          "利用对象：依劳工保险、就业保险、全民健康保险、劳工退休金与所得税法令，提供给劳动部劳工保险局、卫生福利部中央健康保险署与税捐稽征机关。",
          "您的权利：您可以在后台「人事 → 我的」查看自己的出勤、申请、工资单与扣缴凭单；需要更正或有其他请求时，请联系您任职门店的管理者，或发送邮件至 contact@birucoffee.com。",
          "不提供的影响：打卡需要提供当下位置，并从门店允许的网络连接，无法打卡时可以申请补打卡；未提供身份证统一编号（或居留证统一证号）与地址时，无法办理所得税扣缴申报与核发扣缴凭单。",
        ],
      },
      {
        id: "s11",
        heading: "11. 政策更新",
        paragraphs: [
          "我们可能不时更新本政策并在本页面公布；重大变更将另行通知（如法律要求）。继续使用服务即视为接受更新后的内容。",
        ],
      },
    ],
    contact:
      "如需行使权利或对本政策有任何疑问，请发送邮件至 contact@birucoffee.com，或通过门店与我们联系。",
  },
  [LocaleEnum.En]: {
    title: "Biru Coffee Privacy Policy",
    lastUpdated: "Last updated: 2026/12/25",
    intro:
      "This notice is provided under Article 8, Paragraph 1 of Taiwan's Personal Data Protection Act and explains how we collect, process, and use your personal data. It applies to Biru Coffee's website, online ordering, reservations, waitlist, membership, and related services.",
    tocTitle: "On this page",
    sections: [
      {
        id: "s1",
        heading: "1. Who collects your data",
        paragraphs: [
          "Your personal data is collected, processed, and used by 碧露咖啡有限公司 (Biru Coffee).",
        ],
      },
      {
        id: "s2",
        heading: "2. Purposes",
        paragraphs: [
          "We collect, process, and use your personal data for the following purposes:",
        ],
        bullets: [
          "Handling orders, payments, pickup, cancellations, and refunds, issuing e-invoices, and reconciling transactions.",
          "Member sign-up, sign-in, and authentication (including email verification and two-factor authentication), and account security.",
          "Member benefits: earning and redeeming points (Cat Treats), issuing coupons (including a birthday coupon in your birthday month), and assigning member tiers.",
          "New customer offers: when you link a LINE account, checking whether that LINE account has already claimed a new customer offer in the past 12 months, to prevent repeat claims.",
          "Refer a friend: recording whose referral code you used, checking eligibility, and giving or taking back rewards.",
          "Calling waitlist numbers and sending order, waitlist, and account notifications (such as Cat Treats expiry reminders) by push notification or email.",
          "Online reservations: holding your table, sending confirmations, changes, and reminders, and counting no-shows to decide whether to pause online reservations.",
          "Marketing: if you subscribe to emails as a member, sending you emails about member activities and offers (such as reminders to keep your member tier). You can unsubscribe at any time in your profile settings or from the link in the email.",
          "Shared orders: letting participants in the same shared order see each other's nicknames, avatars, and items. If a member sets no nickname, their name is used if it has passed review.",
          "Order feedback: letting stores read and reply to your comments so they can improve their food and service.",
          "Leaderboards: ranking members by spending (minus refunded amounts), the number of days they visited (fully refunded orders and online purchases of prepaid vouchers do not count), and their best mini game score while signed in, at each store and across the brand, for each month and all time. A store's mini game board only lists members who have purchased at that store.",
          "Customer numbers and milestones: numbering members in the order of their first purchase at a store, at each store and across the brand; when someone becomes customer No. 1, 10, 100, 1,000 and so on, we record it and notify the store's staff.",
          "Rewards: giving Cat Treats or coupons for monthly leaderboard ranks and milestones, and notifying winners by push notification or email.",
          "Name review: reviewing member names and leaderboard nicknames for inappropriate language. Only member names that pass review are shown to others on the leaderboards and in shared orders, and only leaderboard nicknames that pass review are shown on the leaderboards; until then, or if they do not pass, the leaderboards show you as anonymous. If a name you enter when signing up or editing your profile does not pass, we ask you to choose another; if a saved name does not pass, we email you to ask you to change it.",
          "Customer support, troubleshooting, abuse prevention, and information security, and complying with legal obligations (such as keeping invoices and accounting records).",
        ],
      },
      {
        id: "s3",
        heading: "3. Categories of personal data",
        paragraphs: [
          "Depending on the features you use, we may collect the following:",
        ],
        bullets: [
          "Member account: name, email, password (stored only as a hash), phone number, birthday, profile picture, bio, preferred language, whether you subscribe to emails, the review result of your name, and, if you turn on two-factor authentication, its secret key and backup codes. If you sign in with or link a Google account, we also receive the name, email, and profile picture Google provides, and store the sign-in tokens (OAuth tokens) Google issues.",
          "LINE verification: if you link a LINE account, we receive the user ID LINE provides and store the sign-in tokens (OAuth tokens) LINE issues. We don't receive your LINE name, email, profile picture, or friends list. When you claim a new customer offer, we also store an irreversible code derived from that user ID.",
          "Refer a friend: your referral code, whose code you used and when, the members who used your code, and the rewards you received.",
          "Member benefits: Cat Treats, coupons, member tier, and its history, plus your prepaid voucher purchases, voucher numbers, and their status.",
          "Leaderboards: the display you choose (anonymous, masked name, or nickname), the nickname you set and its review result, whether your member avatar is used, when you consented to being shown, the time and score of each mini game you play while signed in, and your rank, spending, visit days, and mini game score from each monthly result.",
          "Customer numbers and milestones: your customer number at each store and across the brand, when you received it, the milestones you reached, and the rewards you received.",
          "Orders: items ordered, ordering method, table number and party size, pickup time, contact details (name, phone number, email, notes), and payment method and result (card numbers are handled by ECPay; we only store the last four digits).",
          "Invoices: carrier, business ID number, company name and address, love code, and the email the invoice is sent to.",
          "Waitlist: name, phone number, email (optional), and party size.",
          "Reservations: name, phone number, note (optional), date, time, party size, and table number, and whether you came or cancelled.",
          "Shared orders: the nickname you set and the avatar icon you choose; if you are a member, set no nickname, and your name has passed review, your member name.",
          "Order feedback: rating, comment, which items you liked or disliked, and the store's reply.",
          "Push notifications: the push subscription your browser provides (push endpoint and encryption keys) and language.",
          "Connection and system records: the IP address and browser information of your sign-in sessions, change logs, error logs, and IP addresses briefly processed in memory to prevent abuse (not written to the database).",
        ],
      },
      {
        id: "s4",
        heading: "4. Retention period",
        paragraphs: [
          "We use your personal data for as long as needed for the purposes above, and then delete or de-identify it. However, orders and invoices (including the buyer details on the invoice, the email the invoice was sent to, and the first character of a masked name) are kept for at least the statutory period, even after an account is deleted, and are not currently deleted. Specifically:",
        ],
        bullets: [
          "Member account data: kept until the account is deleted.",
          "LINE verification: the LINE user ID and sign-in tokens are kept until you unlink LINE or delete your account. The irreversible code derived from the user ID is kept for 12 months after you claim a new customer offer, even if you unlink LINE or delete your account, and is then deleted.",
          "Refer a friend: your referral code, referral records, and reward records are kept until you delete your account. If you used someone else's code, their records are no longer linked to you once you delete your account.",
          "Deleting your own account: your account is deleted immediately and you can no longer sign in; your Cat Treats, coupons, member tier, and push subscriptions are deleted with it.",
          "Deleted data: after an account or other data is deleted (by you or by us), it is kept for 30 days so mistakes can be undone, then permanently deleted.",
          "Member orders: the name, phone number, email, notes, feedback comments, and store replies on your orders are kept until your account is deleted. When you delete your own account, orders that have ended and whose invoice will no longer be issued or voided are masked immediately, in the same way as guest orders below; orders still in progress, or whose invoice is pending, being issued, or can still be voided, are later handled under the guest order rule below.",
          "Waitlist data: names, phone numbers, and emails are deleted 30 days after the waitlist ends; only statistics without personal data are kept.",
          "Reservation data: names, phone numbers, and notes are deleted 30 days after the reservation ends; the date, time, party size, table number, and whether you came or cancelled are kept until your account is deleted, to count no-shows and for statistics.",
          "Guest orders (placed without signing in, and orders of deleted accounts): once 30 days have passed since the order ended and was last updated, only the first character of the name is kept, and the phone number, email, notes, and any feedback comment and store reply are deleted. If a paid order's invoice is still pending, or the invoice is being issued or can still be voided, this happens after the invoice is issued and the voiding period ends.",
          "Shared orders: a shared order expires 2 hours after its last activity and is deleted in the daily cleanup; once an order is placed, participants' nicknames on its items are kept with the order.",
          "Push subscriptions: notifications turned on without signing in are deleted 1 day after the related order or waitlist entry ends; a member's subscriptions are kept until you turn notifications off, delete your account, or the push service reports the subscription is no longer valid.",
          "Leaderboards: the current month and all-time leaderboards are calculated from orders and mini game scores each time they are viewed. Mini game scores are kept until the account is deleted, and deleted accounts are no longer listed. On the first of each month we save the previous month's ranks and figures; after an account is deleted, those months keep only the rank and figure, shown as anonymous and no longer linked to you.",
          "Customer numbers and milestones: kept until your account is deleted. After that only the number and the time it was reached remain, no longer linked to you, and your customer number goes to the next new customer.",
          "Sign-in sessions: deleted after they expire.",
          "Change logs are kept for 12 months; ECPay payment callback logs are kept for 6 months, with fields such as the last four card digits masked.",
          "Backups: system backups are kept for at most 7 days and then removed automatically, so deleted or masked data disappears from backups within 7 days after its deletion retention period ends (or after it is masked).",
        ],
      },
      {
        id: "s5",
        heading: "5. Where data is used",
        paragraphs: [
          "We provide our services in Taiwan. Your data is stored on or sent to the systems of the service providers listed in section 6: ECPay is located in Taiwan, and the other providers' systems may be located outside Taiwan, such as in the United States.",
        ],
      },
      {
        id: "s6",
        heading: "6. Recipients and how data is used",
        paragraphs: [
          "We collect, process, and use your data electronically and share it only as needed to provide the services, with the following recipients. We require our service providers to take reasonable safeguards.",
        ],
        bullets: [
          "The store where you order, reserve a table, or join the waitlist (including franchise stores): preparing your order, arranging your table, calling your number, handling refunds, and customer support. When you reach a milestone, the store's staff see your customer number. A store's owner can view the names, emails, spending, visit days, customer numbers, and milestones of members who bought from that store.",
          "ECPay: online payments, refunds, e-invoices, and issuing, redeeming, and holding payment for prepaid vouchers. We send the order number, amount, items, and notes, plus the buyer details, carrier, business ID number, love code, email, and phone number needed to issue the invoice.",
          "Google: verifying your identity when you sign in with or link a Google account, and reviewing member names and leaderboard nicknames for inappropriate language (only the text of the name or nickname is sent).",
          "LINE: verifying your identity when you link a LINE account. We don't send your member or order information to LINE.",
          "People who open your referral link or enter your referral code: they see your masked name (for example, “J*n”), or no name if yours hasn't passed review. Referrers only see how many people joined and how many rewards they earned, not who joined.",
          "Supabase: database and image storage.",
          "Render: backend server hosting.",
          "Vercel: website hosting.",
          "Sentry: error reporting. We send error details and technical information from when the error occurred (browser, operating system, page path), at most with your member ID; no cookies, request bodies, IP addresses, or URL query parameters.",
          "Email delivery service (SMTP): sending verification, notification and marketing emails.",
          "Your browser vendor's push service: delivering push notifications. It only receives the push endpoint and the encrypted notification content.",
          "The public (leaderboards): anyone can see the spending, visit days, or mini game score at each rank, and the milestones reached (the customer number and the date). You are shown anonymously by default, without your name, avatar, email, or other details that directly identify you. In your account settings you can choose to show your masked name (such as “J*n”) or a nickname you set, along with your avatar, and your customer number is then shown too; before anything is shown, we tell you separately what will be shown and to whom and ask for your consent, and you can switch back to anonymous at any time, taking effect immediately. Even when you are anonymous, at a small store or among people who know each other, others may still work out from the rank, the figures, or the date of a milestone that it is you.",
          "Disclosures required by law or by courts or competent authorities.",
        ],
      },
      {
        id: "s7",
        heading: "7. Your rights and how to exercise them",
        paragraphs: [
          "Under Article 3 of the Personal Data Protection Act, you may inquire about or review your personal data, request a copy, request supplements or corrections, request that we stop collecting, processing, or using it, and request its deletion. You can exercise these rights as follows:",
        ],
        bullets: [
          "Review and correct: members can view and edit their data, and change whether they subscribe to emails, under Settings → Profile.",
          "Copy: members can download their personal data under Settings → Privacy & data → Download your data.",
          "Delete your account: members can request deletion under Settings → Danger zone → Delete user; the deletion completes when you click the confirmation link sent to your email.",
          "Other requests, or data you provided as a guest: email contact@birucoffee.com or contact us in-store, and we'll handle your request after verifying your identity. Data we're required by law to keep (such as invoices) can't be deleted during the retention period.",
        ],
      },
      {
        id: "s8",
        heading: "8. If you choose not to provide data",
        paragraphs: [
          "Providing personal data is up to you, but without it some services may not be available:",
        ],
        bullets: [
          "Signing up requires a name, email, and password (or a Google account). You can still order as a guest, but you can't earn Cat Treats, receive coupons, or use other member features.",
          "You can sign up and order without linking a LINE account, but you can't claim new customer offers that require LINE verification.",
          "Ordering requires a name, and every order requires choosing an invoice type and providing an email or phone number; online pickup orders also require a phone number. Without these, you can't place the order.",
          "Joining the waitlist requires a name and phone number. Without an email or push notifications, you won't be notified when your number is called.",
          "Online reservations require signing in and providing a name and phone number. Without them you can't reserve a table, but you can still join the waitlist at the store.",
          "Without a birthday, you won't receive a birthday coupon. A company invoice requires a business ID number.",
          "Not turning on push notifications doesn't affect ordering; you just won't receive push notifications.",
        ],
      },
      {
        id: "s9",
        heading: "9. Cookies and browser storage",
        paragraphs: [
          "We only use cookies and browser storage needed to run the services, and we don't use analytics or advertising trackers. They are used for:",
        ],
        bullets: [
          "Sign-in and security: keeping you signed in, remembering your sign-in choice, and trusted devices for two-factor authentication.",
          "Ordering and waitlist: your session when ordering or joining the waitlist by QR code, and your identity in a shared order.",
          "Cart and preferences: cart contents, language, light or dark appearance, the countdown for resending codes, whether you've dismissed the install-app prompt, and whether the pickup payment reminder has already been shown in this visit.",
          "Admin site: where to return after impersonating a user, and quant trading chart indicators and the selected account.",
          "The Google Maps embedded on store location pages is provided by Google, which may set cookies under its own privacy policy.",
          "You can delete or block cookies in your browser settings, but features such as signing in and ordering may stop working.",
        ],
      },
      {
        id: "s10",
        heading: "10. Personal data of staff",
        paragraphs: [
          "This section applies to store staff whose attendance and pay are managed in this system. Your data is collected by the employer of the store you work at: 碧露咖啡有限公司 (Biru Coffee) for company-owned stores, or the store's operator for franchised stores (as named in your employment contract), in which case 碧露咖啡有限公司 provides and operates the system on the operator's behalf, is treated as the operator under Article 4 of the Personal Data Protection Act, and handles your data only within the operator's instructions. Anything this section does not cover follows the rest of this policy.",
        ],
        bullets: [
          "Purposes: HR management, scheduling and attendance records, leave and overtime, calculating and paying wages, labor insurance, employment insurance, occupational accident insurance, National Health Insurance, labor pension contributions and income tax withholding, and compliance with the Labor Standards Act, the Regulations on Good Hygiene Practice for Food and other laws.",
          "Basic data: name, email, job title, date of birth, hire and termination dates and the reason for leaving; residency status in Taiwan, the date your stay began and work permit periods; school vacations, pregnancy, nursing and reduced childcare hours, and indigenous ceremonial holidays (used for statutory working hours and leave protections); the name, identifying reference number and date of birth of a child you register when applying for parental leave and similar leave.",
          "Attendance: shifts; the time, location (latitude, longitude and accuracy) and IP address of each clock-in, clock-out and break start or end; leave, overtime and punch correction requests and their reasons.",
          "Leave types: sick leave, hospitalization, menstrual leave, prenatal checkups, maternity leave, miscarriage, occupational injury and similar leave types, and whether a medical certificate was checked when the leave was approved. This health-related data is handled under the Rules of Leave-Taking of Workers, the Gender Equality in Employment Act and the Labor Standards Act, and is used only to approve leave and calculate pay.",
          "Health checks and hygiene training: the dates you passed a health check (not the items checked, the results or the report), and the date, hours, category, course and organizer or instructor of each hygiene training. This data is collected under Article 5 of the Regulations on Good Hygiene Practice for Food and is used only to confirm that the health check and training rules for food handlers are met and to remind store managers when they are due soon or not met.",
          "Pay and withholding: pay terms, insured salary, number of dependents, payslips and withholding data; your national ID number (for foreign nationals, the resident certificate number or a number assigned based on your passport), address, and for foreign nationals your country of residence and its tax identification number.",
          "Safeguards: national ID numbers, resident certificate numbers, foreign tax identification numbers and addresses are stored encrypted; attendance, pay, health check and hygiene training data can be viewed only by staff of your store with the matching permission and by 碧露咖啡有限公司's platform administrators as needed for operations and support.",
          "Retention: basic data is kept at least until five years after you leave, as required by Article 7 of the Labor Standards Act; attendance, leave and pay records are kept for at least five years under Articles 23 and 30 of the same Act, withholding data for the periods required by the tax laws, and hygiene training records for at least five years under Article 11 of the Regulations on Good Hygiene Practice for Food; none of it is currently deleted. Health check records are deleted after the five years required by the same regulations. The change history of attendance, pay, health check and hygiene training data is deleted after 60 months.",
          "Recipients: as required by the labor insurance, employment insurance, National Health Insurance, labor pension and income tax laws, data is provided to the Bureau of Labor Insurance, the National Health Insurance Administration and the tax authorities.",
          "Your rights: you can view your own attendance, requests, payslips and withholding statements under HR → Mine in the admin site. For corrections or other requests, contact your store's manager or email contact@birucoffee.com.",
          "If you choose not to provide data: clocking in or out requires your current location and a connection from a network your store allows, and you can request a punch correction when you cannot clock in; without your national ID number (or resident certificate number) and address, income tax withholding cannot be filed and withholding statements cannot be issued.",
        ],
      },
      {
        id: "s11",
        heading: "11. Updates to this policy",
        paragraphs: [
          "We may update this policy and post changes here. Material changes may be notified separately where required by law. Continued use indicates acceptance of the updated policy.",
        ],
      },
    ],
    contact:
      "To exercise your rights or ask about privacy, email contact@birucoffee.com or contact us in-store.",
  },
  [LocaleEnum.Ja]: {
    title: "Biru Coffee プライバシーポリシー",
    lastUpdated: "最終更新日：2026/12/25",
    intro:
      "本ポリシーは、台湾の個人資料保護法第 8 条第 1 項に基づき、当社がお客様の個人データをどのように収集、処理、利用するかをお知らせするものです。Biru Coffee のウェブサイト、オンライン注文、予約、順番待ち、会員および関連サービスに適用されます。",
    tocTitle: "目次",
    sections: [
      {
        id: "s1",
        heading: "1. 収集者",
        paragraphs: [
          "お客様の個人データを収集、処理、利用するのは碧露咖啡有限公司（Biru Coffee）です。",
        ],
      },
      {
        id: "s2",
        heading: "2. 利用目的",
        paragraphs: [
          "当社は以下の目的でお客様の個人データを収集、処理、利用します。",
        ],
        bullets: [
          "注文、決済、受け取り、キャンセル、返金の処理、電子インボイスの発行、取引の照合。",
          "会員登録、ログイン、本人確認（メール認証と二要素認証を含む）、アカウントの安全確保。",
          "会員特典：ポイント（ねこ缶）の付与と利用、クーポンの発行（誕生月のバースデークーポンを含む）、会員ランクの判定。",
          "新規のお客様向け特典：LINE アカウントの連携時に、その LINE アカウントで過去12か月以内に特典を受け取っていないかを確認し、重複した受け取りを防ぐため。",
          "お友だち紹介：どなたの紹介コードを使ったかの記録、対象条件の確認、特典の付与と取り消し。",
          "順番待ちの呼び出し、および注文・順番待ち・アカウントに関するお知らせ（ねこ缶の有効期限のお知らせなど）のプッシュ通知またはメールでの送信。",
          "オンライン予約：お席の確保、予約の成立・変更・リマインドのお知らせ、およびオンライン予約の停止を判断するための無断キャンセル回数の計算。",
          "マーケティング：メール配信を登録している会員への、会員向けの活動や特典に関するメール（会員ランク維持のお知らせなど）の送信。プロフィール設定またはメール内のリンクからいつでも配信を停止できます。",
          "シェア注文：同じシェア注文の参加者がお互いのニックネーム、アバター、注文した商品を確認できるようにするため。会員がニックネームを設定しない場合は、審査を通過した会員の氏名をニックネームとして使います。",
          "注文へのコメント：店舗がご意見を確認・返信し、商品とサービスの改善に役立てるため。",
          "ランキング：店舗ごとおよびブランド全体で、会員のご利用金額（返金済みの金額を差し引いたもの）と来店日数（全額返金された注文と、オンラインでの前売り券の購入は数えません）、およびログイン中に遊んだミニゲームの最高スコアをもとに、月別と累計の順位を算出するため。店舗のミニゲームスコアランキングには、その店舗でご購入いただいた会員のみを掲載します。",
          "お客様番号と節目：初めて店舗でご購入いただいた順に、各店舗とブランド全体で何人目のお客様かを番号で記録し、1、10、100、1,000人目…になったときは記録して店舗のスタッフに知らせるため。",
          "特典：月間ランキングの順位と節目に応じてねこ缶またはクーポンを配布し、対象の会員にプッシュ通知またはメールでお知らせするため。",
          "名前の審査：会員の氏名とランキングのニックネームに不適切な表現が含まれていないかを審査し、審査を通過した会員の氏名のみをランキングとシェア注文で、審査を通過したランキングのニックネームのみをランキングで他の方に表示するため。審査中または通過しない場合、ランキングでは匿名で表示します。登録時または変更時の氏名が審査を通過しない場合は別の氏名をお願いし、保存済みの氏名が通過しない場合はメールで変更をお願いします。",
          "サポート対応、障害調査、不正利用の防止と情報セキュリティ、法令上の義務の履行（インボイスや帳簿の保存など）。",
        ],
      },
      {
        id: "s3",
        heading: "3. 個人データの種類",
        paragraphs: [
          "ご利用の機能に応じて、以下の情報を収集する場合があります。",
        ],
        bullets: [
          "会員アカウント：氏名、メールアドレス、パスワード（ハッシュ値のみ保存）、電話番号、生年月日、プロフィール画像、自己紹介、使用言語、メール配信の希望、氏名の審査結果、二要素認証を有効にした場合の認証用シークレットとバックアップコード。Google アカウントでログインまたは連携した場合は、Google から提供される氏名、メールアドレス、プロフィール画像と、Google が発行するログイン用トークン（OAuth トークン）。",
          "LINE 認証：LINE アカウントを連携した場合は、LINE が提供するユーザー ID と、LINE が発行するログイン用トークン（OAuth トークン）。LINE 上の氏名、メールアドレス、プロフィール画像、友だちリストは取得しません。新規のお客様向け特典を受け取った場合は、ユーザー ID から算出した復元できないコードも保存します。",
          "お友だち紹介：お客様の紹介コード、どなたの紹介コードをいつ使ったか、お客様の紹介コードを使った会員、および受け取った特典。",
          "会員特典：ねこ缶、クーポン、会員ランクとその変更履歴、および前売り券の購入履歴、番号、利用状況。",
          "ランキング：お客様が選んだ表示方法（匿名、一部を伏せた氏名またはニックネーム）、設定したニックネームとその審査結果、会員アバターを使うかどうか、公開に同意した日時、ログイン中に遊んだミニゲームの日時とスコア、および毎月の集計で確定した順位、ご利用金額、来店日数、ミニゲームのスコア。",
          "お客様番号と節目：各店舗とブランド全体で何人目のお客様か、番号を取得した日時、達成した節目、および受け取った特典。",
          "注文：注文内容、注文方法、テーブル番号と人数、受け取り時間、連絡先（氏名、電話番号、メールアドレス、備考）、支払方法と結果（カード番号は ECPay が処理し、当社は下 4 桁のみを保存します）。",
          "インボイス：キャリア、統一番号、会社名と会社住所、ラブコード、インボイスの送付先メールアドレス。",
          "順番待ち：氏名、電話番号、メールアドレス（任意）、人数。",
          "予約：氏名、電話番号、備考（任意）、日付、時間、人数、テーブル番号、および来店またはキャンセルの有無。",
          "シェア注文：設定したニックネームと選択したアバターアイコン。会員がニックネームを設定せず、氏名が審査を通過している場合は会員の氏名。",
          "注文へのコメント：評価、コメント、各商品の好み、店舗からの返信。",
          "プッシュ通知：ブラウザが提供するプッシュ通知の購読情報（エンドポイントと暗号鍵）と言語。",
          "接続・システム記録：ログインセッションの IP アドレスとブラウザ情報、変更履歴、エラーログ、不正利用防止のためにメモリ上で一時的に処理する IP アドレス（データベースには保存しません）。",
        ],
      },
      {
        id: "s4",
        heading: "4. 利用期間",
        paragraphs: [
          "当社は上記の目的の達成に必要な期間、個人データを利用し、期間経過後は削除または匿名化します。ただし、注文とインボイス（インボイス上の購入者情報、送付先メールアドレス、マスキング後に残る氏名の最初の 1 文字を含む）は、アカウント削除後も少なくとも法定期間保管し、現在は積極的な削除を行っていません。具体的な期間は以下のとおりです。",
        ],
        bullets: [
          "会員アカウントの情報：アカウントが削除されるまで保管します。",
          "LINE 認証：LINE のユーザー ID とログイン用トークンは、連携を解除するかアカウントを削除するまで保存します。ユーザー ID から算出した復元できないコードは、特典の受け取りから12か月間保存し（連携の解除後やアカウントの削除後も同様）、その後削除します。",
          "お友だち紹介：紹介コード、紹介の記録、特典の記録は、アカウントを削除するまで保存します。ほかの方の紹介コードを使った場合、アカウントを削除すると、紹介した方の記録はお客様と結び付かなくなります。",
          "ご自身でアカウントを削除した場合：アカウントは直ちに削除されてログインできなくなり、ねこ缶、クーポン、会員ランク、プッシュ通知の購読も削除されます。",
          "削除されたデータ：アカウントやその他のデータは、お客様または当社が削除した後、誤削除に備えて 30 日間保管し、その後完全に削除します。",
          "会員の注文：注文上の氏名、電話番号、メールアドレス、備考、注文へのコメントと店舗からの返信は、アカウントが削除されるまで保管します。ご自身でアカウントを削除した場合、終了済みで、インボイスの発行や取消がもう行われない注文は、下記のゲスト注文と同じ方法で直ちにマスキングします。進行中の注文や、インボイスが発行待ち・発行中・取消可能な注文は、その後、下記のゲスト注文の規定に従って処理します。",
          "順番待ちデータ：順番待ち終了から 30 日後に氏名、電話番号、メールアドレスを削除し、個人データを含まない統計のみを保持します。",
          "予約データ：予約の終了から 30 日後に氏名、電話番号、備考を削除します。日付、時間、人数、テーブル番号、来店またはキャンセルの有無は、無断キャンセル回数の計算と統計のため、アカウントの削除まで保持します。",
          "ゲスト注文（会員ログインせずに行った注文、および削除されたアカウントの注文）：注文終了後、最後の更新から 30 日が経過すると、氏名は最初の 1 文字のみを残し、電話番号、メールアドレス、備考、注文へのコメントと店舗からの返信を削除します。支払済み注文のインボイスが発行待ちの場合、またはインボイスが発行中もしくは取消可能な期間中は、インボイスの発行が完了し取消可能な期間が終了した後に処理します。",
          "シェア注文：シェア注文は最後の操作から 2 時間で無効になり、毎日の整理時に削除されます。注文後は、商品に記録された注文者のニックネームが注文とともに保管されます。",
          "プッシュ通知の購読：ログインせずに有効にした通知は、対象の注文または順番待ちの終了から 1 日後に削除します。会員の購読は、通知をオフにする、アカウントを削除する、またはプッシュサービスから購読が無効になったと通知されるまで保管します。",
          "ランキング：当月と累計の順位は表示のたびに注文とミニゲームのスコアから集計します。ミニゲームのスコアはアカウント削除まで保存し、アカウント削除後は掲載されません。毎月1日に前月の順位と数値を確定して保存します。アカウント削除後、確定済みの月には順位と数値だけが残り、匿名で表示され、お客様とは結び付きません。",
          "お客様番号と節目：アカウントを削除するまで保存します。削除後は番号と達成日時だけが残り、お客様とは結び付きません。お客様番号は次の新しいお客様に割り当てます。",
          "ログインセッション：有効期限が切れた後に削除します。",
          "変更履歴は 12 か月、ECPay からの決済結果の記録は 6 か月保管します（カード番号の下 4 桁などの項目はマスキング済みです）。",
          "バックアップ：システムバックアップの保管期間は最長 7 日で、期限後に自動で削除されます。削除またはマスキングしたデータは、遅くとも削除データの保管期間の満了（またはマスキング）から 7 日以内にバックアップからも消去されます。",
        ],
      },
      {
        id: "s5",
        heading: "5. 利用地域",
        paragraphs: [
          "当社は台湾でサービスを提供しています。お客様のデータは、第 6 項に記載するサービス提供事業者のシステムに保存または送信されます。ECPay は台湾に所在し、その他の事業者のシステムは米国など台湾以外の地域に所在する場合があります。",
        ],
      },
      {
        id: "s6",
        heading: "6. 提供先と利用方法",
        paragraphs: [
          "当社はお客様のデータを電子的な方法で収集、処理、利用し、サービスの提供に必要な範囲でのみ以下の提供先に提供します。委託先には適切な保護措置を求めます。",
        ],
        bullets: [
          "ご注文、ご予約または順番待ちをされた店舗（加盟店を含む）：商品の調理、お席の手配、呼び出し、返金処理、サポート対応。節目を達成されたときは、店舗のスタッフに何人目のお客様かが表示されます。店舗の責任者は、その店舗で購入した会員の氏名、メールアドレス、ご利用金額、来店日数、お客様番号、節目を確認できます。",
          "ECPay（綠界科技）：オンライン決済、返金、電子インボイス、前売り券の発行・交換・代金の保管。注文番号、金額、商品、備考と、インボイスの発行に必要な購入者情報、キャリア、統一番号、ラブコード、メールアドレス、電話番号を送信します。",
          "Google：Google アカウントでのログインまたは連携時の本人確認、および会員の氏名とランキングのニックネームに不適切な表現が含まれていないかの審査（送信するのは氏名またはニックネームの文字列のみ）。",
          "LINE：LINE アカウントの連携時の本人確認。会員情報や注文情報を LINE に送信することはありません。",
          "お客様の紹介リンクを開いた方、または紹介コードを入力した方：一部を伏せたお名前（例：「王*安」）が表示されます。お名前が審査を通過していない場合は表示されません。紹介した方に表示されるのは登録した人数と特典の回数のみで、どなたかは表示されません。",
          "Supabase：データベースと画像の保存。",
          "Render：バックエンドサーバーのホスティング。",
          "Vercel：ウェブサイトのホスティング。",
          "Sentry：エラー報告。エラーの内容と発生時の技術情報（ブラウザ、OS、ページのパス）を送信し、付加するのは最大でも会員 ID のみです。Cookie、リクエスト内容、IP アドレス、URL のクエリパラメータは含みません。",
          "メール配信サービス（SMTP）：認証メール、通知メールとマーケティングメールの送信。",
          "ブラウザ提供元のプッシュサービス：プッシュ通知の配信。取得するのはプッシュのエンドポイントと暗号化された通知内容のみです。",
          "不特定の方（公開ランキング）：各順位のご利用金額、来店日数またはミニゲームのスコアと、達成された節目（何人目のお客様かと達成日）はどなたでもご覧いただけます。初期設定では匿名で表示し、氏名、アバター、メールアドレスなどお客様を直接特定できる情報は表示しません。アカウント設定で、一部を伏せた氏名（例：「山*郎」）またはご自身で設定したニックネームと、お客様のアバターの公開を選ぶことができ、その場合はお客様番号も表示されます。公開の前に、公開される内容と範囲を別途お知らせしたうえで同意をいただきます。いつでも匿名に戻すことができ、直ちに反映されます。匿名の場合でも、小規模な店舗やお知り合い同士の場合、順位、数値、または節目の達成日からお客様であると推測される可能性があります。",
          "法令、裁判所または所管官庁の要請に基づく開示。",
        ],
      },
      {
        id: "s7",
        heading: "7. お客様の権利と行使方法",
        paragraphs: [
          "個人資料保護法第 3 条に基づき、お客様はご自身の個人データについて、照会または閲覧、複製物の交付、補充または訂正、収集・処理・利用の停止、削除を請求できます。行使方法は以下のとおりです。",
        ],
        bullets: [
          "確認と訂正：会員は「設定 → プロフィール」で情報を確認・変更でき、メール配信の希望も変更できます。",
          "複製物：会員は「設定 → プライバシーとデータ → データをダウンロード」でご自身の個人データをダウンロードできます。",
          "アカウントの削除：会員は「設定 → 危険な操作 → ユーザーを削除」から申請し、メールで届く確認リンクをクリックすると削除が完了します。",
          "その他のご請求、またはゲストとしてご提供いただいた情報について：contact@birucoffee.com までメールでお送りいただくか、店舗までご連絡ください。ご本人確認の後に対応します。法令で保存が義務付けられた情報（インボイスなど）は、保存期間中は削除できません。",
        ],
      },
      {
        id: "s8",
        heading: "8. 個人データを提供しない場合の影響",
        paragraphs: [
          "個人データの提供は任意ですが、提供されない場合は一部のサービスをご利用いただけないことがあります。",
        ],
        bullets: [
          "会員登録には氏名、メールアドレス、パスワード（または Google アカウント）が必要です。登録しなくてもゲストとして注文できますが、ねこ缶の獲得、クーポンの受け取り、その他の会員機能はご利用いただけません。",
          "LINE アカウントを連携しなくても会員登録と注文はできますが、LINE 認証が必要な新規のお客様向け特典は受け取れません。",
          "注文には氏名が必要です。また、すべての注文でインボイスの種類を選び、メールアドレスか電話番号の少なくとも一方を入力する必要があります。オンラインのテイクアウトでは電話番号も必須です。入力がない場合は注文できません。",
          "順番待ちには氏名と電話番号が必要です。メールアドレスがなく、プッシュ通知も有効にしていない場合、呼び出しの通知を受け取れません。",
          "オンライン予約にはログインと氏名、電話番号が必要です。ご提供がない場合は予約できませんが、店頭の順番待ちはご利用いただけます。",
          "生年月日がない場合はバースデークーポンを受け取れません。法人インボイスには統一番号が必要です。",
          "プッシュ通知を有効にしなくても注文には影響せず、プッシュ通知が届かないだけです。",
        ],
      },
      {
        id: "s9",
        heading: "9. Cookie とブラウザストレージ",
        paragraphs: [
          "当社はサービスの運営に必要な Cookie とブラウザストレージのみを使用し、分析や広告のためのトラッキングツールは使用しません。用途は以下のとおりです。",
        ],
        bullets: [
          "ログインとセキュリティ：ログイン状態の維持、ログイン時の選択の記憶、二要素認証の信頼済みデバイス。",
          "注文と順番待ち：QR コードによる注文・順番待ちのセッション、シェア注文の参加者情報。",
          "カートと設定：カートの内容、言語、ライト／ダークの外観、確認コード再送までのカウントダウン、アプリのインストール案内を閉じたかどうか、今回の閲覧中に受け取り時の支払い案内を表示済みかどうか。",
          "管理画面：代理ログイン後の戻り先、量的取引のチャート指標と選択中のアカウント。",
          "店舗所在地ページに埋め込まれた Google マップは Google が提供しており、Google が自社のプライバシーポリシーに基づき Cookie を設定する場合があります。",
          "ブラウザの設定で Cookie を削除またはブロックできますが、ログインや注文などの機能が利用できなくなる場合があります。",
        ],
      },
      {
        id: "s10",
        heading: "10. 従業員の個人データ",
        paragraphs: [
          "本項は、本システムで勤怠と給与を管理している店舗の従業員に適用されます。収集者はお勤めの店舗の雇用主です。直営店舗は碧露咖啡有限公司、加盟店舗は当該店舗の経営者（名称は雇用契約の記載によります）であり、加盟店舗の場合は碧露咖啡有限公司が委託を受けて本システムを提供・運営し、個人資料保護法第 4 条により委託者とみなされ、その指示の範囲内でのみご本人のデータを取り扱います。本項に記載のない事項は、本ポリシーの他の項目に従います。",
        ],
        bullets: [
          "利用目的：人事管理、シフトと勤怠の記録、休暇と残業、給与の計算と支払い、労工保険・就業保険・職業災害保険・全民健康保険・労工退職金の拠出と所得税の源泉徴収の手続き、ならびに労働基準法、食品良好衛生規範準則その他の法令の遵守。",
          "基本データ：氏名、メールアドレス、職名、生年月日、入社日・退職日と退職理由；台湾での在留資格、在留開始日と就労許可の期間；学生の長期休暇、妊娠・授乳・育児短時間勤務の期間、原住民族の祭儀日（法定労働時間と休暇の保護に使用）；育児休業などの申請時に登録するお子様の呼び名、識別の根拠となる番号と生年月日。",
          "勤怠：シフト；出勤・退勤・休憩開始・休憩終了の各打刻の時刻、位置（緯度・経度と精度）と IP アドレス；休暇・残業・打刻修正の申請とその理由。",
          "休暇の種類：病気休暇、入院、生理休暇、妊婦健診、出産休暇、流産、労働災害などの休暇の種類と、承認時に診断書を確認したかどうか。これらの健康に関するデータは、労工請假規則、性別平等工作法と労働基準法に基づいて取り扱い、休暇の承認と給与の計算にのみ使用します。",
          "健康診断と衛生教育：健康診断に合格した日付（検査項目、結果、報告書は記録しません）、および各衛生教育の日付、時間数、区分、講座名、主催者または講師。これらのデータは食品良好衛生規範準則第 5 条に基づいて収集し、食品従事者の健康診断と教育の規定を満たしているかの確認と、期限が近い、または満たしていないことを店舗の管理者に知らせるためにのみ使用します。",
          "給与と源泉徴収：給与条件、保険の投保給与、扶養人数、給与明細と源泉徴収データ；身分証統一番号（外国籍の方は居留証統一番号、またはパスポートに基づき付番した番号）、住所、外国籍の方の居住国とその国の納税者番号。",
          "保護措置：身分証統一番号、居留証統一番号、外国の納税者番号と住所は暗号化して保存します。勤怠、給与、健康診断と衛生教育のデータは、お勤めの店舗で該当する権限を持つスタッフと、運用・サポートのために必要な碧露咖啡有限公司のプラットフォーム管理者のみが閲覧できます。",
          "利用期間：基本データは労働基準法第 7 条により少なくとも退職後 5 年まで、勤怠・休暇・給与の記録は同法第 23 条・第 30 条により少なくとも 5 年間、源泉徴収データは税法の定める期間、衛生教育の記録は食品良好衛生規範準則第 11 条により少なくとも 5 年間保存し、いずれも現在は自動では削除していません。健康診断の記録は同準則に基づき 5 年間保存した後に削除します。勤怠、給与、健康診断と衛生教育の変更履歴は 60 か月後に削除します。",
          "提供先：労工保険、就業保険、全民健康保険、労工退職金および所得税の法令に基づき、労働部労工保険局、衛生福利部中央健康保険署および税務機関に提供します。",
          "ご本人の権利：管理画面の「人事 → 自分」で、ご自身の勤怠、申請、給与明細と源泉徴収票を確認できます。訂正その他のご請求は、お勤めの店舗の管理者にご連絡いただくか、contact@birucoffee.com までメールでお問い合わせください。",
          "提供しない場合の影響：打刻にはその時点の位置情報と、店舗が許可したネットワークからの接続が必要です。打刻できなかった場合は打刻修正を申請できます。身分証統一番号（または居留証統一番号）と住所をご提供いただけない場合、所得税の源泉徴収の申告と源泉徴収票の発行ができません。",
        ],
      },
      {
        id: "s11",
        heading: "11. ポリシーの改定",
        paragraphs: [
          "本ポリシーは随時更新され、本ページで告知します。法令で求められる場合、重要な変更は別途通知します。継続利用により改定に同意したものとみなされます。",
        ],
      },
    ],
    contact:
      "権利の行使やプライバシーに関するお問い合わせは、contact@birucoffee.com までメールでお送りいただくか、店舗までご連絡ください。",
  },
  [LocaleEnum.Ko]: {
    title: "Biru Coffee 개인정보 처리방침",
    lastUpdated: "최종 업데이트: 2026/12/25",
    intro:
      "본 방침은 대만 개인정보보호법(個人資料保護法) 제8조 제1항에 따라 당사가 고객의 개인정보를 어떻게 수집, 처리, 이용하는지 안내합니다. Biru Coffee의 웹사이트, 온라인 주문, 예약, 대기, 회원 및 관련 서비스에 적용됩니다.",
    tocTitle: "목차",
    sections: [
      {
        id: "s1",
        heading: "1. 수집자",
        paragraphs: [
          "고객의 개인정보를 수집, 처리, 이용하는 주체는 碧露咖啡有限公司(Biru Coffee)입니다.",
        ],
      },
      {
        id: "s2",
        heading: "2. 수집 목적",
        paragraphs: [
          "당사는 다음 목적을 위해 개인정보를 수집, 처리, 이용합니다.",
        ],
        bullets: [
          "주문, 결제, 픽업, 취소 및 환불 처리, 전자 영수증 발행, 거래 대조.",
          "회원 가입, 로그인 및 본인 인증(이메일 인증과 2단계 인증 포함), 계정 보안.",
          "회원 혜택: 포인트(고양이 캔) 적립 및 사용, 쿠폰 발급(생일이 있는 달의 생일 쿠폰 포함), 회원 등급 산정.",
          "신규 고객 혜택: LINE 계정을 연결하면 해당 LINE 계정으로 최근 12개월 안에 신규 고객 혜택을 받았는지 확인하여 중복 수령을 방지.",
          "친구 추천: 누구의 추천 코드를 사용했는지 기록하고, 자격을 확인하며, 보상을 지급하거나 회수.",
          "대기 호출, 그리고 주문·대기·계정 관련 알림(예: 고양이 캔 소멸 안내)을 푸시 알림 또는 이메일로 발송.",
          "온라인 예약: 테이블 확보, 예약 확정·변경·사전 알림 발송, 온라인 예약 중지 여부를 정하기 위한 노쇼 횟수 계산.",
          "마케팅: 이메일 수신에 동의한 회원에게 회원 활동과 혜택 관련 이메일(예: 회원 등급 유지 안내)을 발송. 프로필 설정 또는 이메일의 링크에서 언제든지 수신을 거부할 수 있습니다.",
          "공유 주문: 같은 공유 주문의 참여자가 서로의 닉네임, 아바타, 주문 품목을 볼 수 있도록 하기 위함. 회원이 닉네임을 정하지 않으면 심사를 통과한 회원 이름을 닉네임으로 사용합니다.",
          "주문 의견: 매장이 의견을 확인하고 답변하여 메뉴와 서비스를 개선하기 위함.",
          "순위표: 매장별 및 브랜드 전체에서 회원의 이용 금액(환불액 차감)과 방문 일수(전액 환불된 주문과 온라인 선불권 구매는 제외), 그리고 로그인 상태로 플레이한 미니 게임의 최고 점수를 기준으로 월별·누적 순위를 매기기 위함. 매장의 미니 게임 점수 순위표에는 해당 매장에서 구매한 회원만 표시합니다.",
          "고객 번호와 기념 고객: 매장에서 처음 구매한 순서대로 각 매장과 브랜드 전체에서 몇 번째 고객인지 번호를 매기고, 1, 10, 100, 1,000번째…가 되면 기록하여 매장 직원에게 알리기 위함.",
          "보상: 월간 순위와 기념 고객 달성에 따라 고양이 캔 또는 쿠폰을 지급하고, 당첨 회원에게 푸시 알림 또는 이메일로 알리기 위함.",
          "이름 심사: 회원 이름과 순위표 닉네임에 부적절한 표현이 있는지 심사하고, 심사를 통과한 회원 이름만 순위표와 공유 주문에서, 심사를 통과한 순위표 닉네임만 순위표에서 다른 사람에게 표시하기 위함. 심사 중이거나 통과하지 못하면 순위표에 익명으로 표시합니다. 가입하거나 수정할 때 입력한 이름이 심사를 통과하지 못하면 다른 이름을 요청하고, 저장된 이름이 통과하지 못하면 이메일로 변경을 요청합니다.",
          "고객 지원, 오류 조사, 남용 방지 및 정보 보안, 법적 의무 이행(영수증과 장부 보관 등).",
        ],
      },
      {
        id: "s3",
        heading: "3. 개인정보 항목",
        paragraphs: ["이용하시는 기능에 따라 다음 정보를 수집할 수 있습니다."],
        bullets: [
          "회원 계정: 이름, 이메일, 비밀번호(해시값만 저장), 전화번호, 생일, 프로필 사진, 자기소개, 선호 언어, 이메일 수신 여부, 이름 심사 결과, 2단계 인증을 켠 경우 인증용 비밀 키와 백업 코드. Google 계정으로 로그인하거나 연결하면 Google이 제공하는 이름, 이메일, 프로필 사진을 받고, Google이 발급한 로그인 토큰(OAuth 토큰)을 저장합니다.",
          "LINE 인증: LINE 계정을 연결하면 LINE이 제공하는 사용자 ID를 받고, LINE이 발급한 로그인 토큰(OAuth 토큰)을 저장합니다. LINE의 이름, 이메일, 프로필 사진, 친구 목록은 받지 않습니다. 신규 고객 혜택을 받으면 사용자 ID에서 계산한 복원할 수 없는 코드도 저장합니다.",
          "친구 추천: 회원의 추천 코드, 누구의 추천 코드를 언제 사용했는지, 회원의 추천 코드를 사용한 회원, 받은 보상.",
          "회원 혜택: 고양이 캔, 쿠폰, 회원 등급과 그 변경 이력, 그리고 선불권의 구매 내역, 번호, 사용 상태.",
          "순위표: 회원이 선택한 표시 방식(익명, 일부를 가린 이름 또는 닉네임), 직접 정한 닉네임과 그 심사 결과, 회원 아바타 사용 여부, 공개에 동의한 시각, 로그인 상태로 플레이한 미니 게임의 시각과 점수, 그리고 매월 집계로 확정된 순위, 이용 금액, 방문 일수, 미니 게임 점수.",
          "고객 번호와 기념 고객: 각 매장과 브랜드 전체에서 몇 번째 고객인지, 번호를 받은 시각, 달성한 기념 번호, 받은 보상.",
          "주문: 주문 내용, 주문 방식, 테이블 번호와 인원수, 픽업 시간, 연락처(이름, 전화번호, 이메일, 메모), 결제 수단과 결과(카드 번호는 ECPay가 처리하며 당사는 끝 4자리만 저장합니다).",
          "영수증: 캐리어, 사업자 번호, 회사명과 회사 주소, 러브코드, 영수증을 받을 이메일.",
          "대기: 이름, 전화번호, 이메일(선택), 인원수.",
          "예약: 이름, 전화번호, 메모(선택), 날짜, 시간, 인원수, 테이블 번호, 그리고 방문 또는 취소 여부.",
          "공유 주문: 설정한 닉네임과 선택한 아바타 아이콘. 회원이 닉네임을 정하지 않고 이름이 심사를 통과했으면 회원 이름.",
          "주문 의견: 평점, 댓글, 품목별 선호, 매장의 답글.",
          "푸시 알림: 브라우저가 제공하는 푸시 구독 정보(푸시 엔드포인트와 암호화 키)와 언어.",
          "접속 및 시스템 기록: 로그인 세션의 IP 주소와 브라우저 정보, 변경 기록, 오류 기록, 남용 방지를 위해 메모리에서 잠시 처리하는 IP 주소(데이터베이스에 저장하지 않음).",
        ],
      },
      {
        id: "s4",
        heading: "4. 이용 기간",
        paragraphs: [
          "당사는 위 목적 달성에 필요한 기간 동안 개인정보를 이용하고, 기간이 지나면 삭제하거나 비식별화합니다. 다만 주문과 영수증(영수증의 구매자 정보, 영수증을 받은 이메일, 마스킹 후 남는 이름 첫 글자 포함)은 계정 삭제 후에도 최소한 법정 기간 동안 보관하며, 현재는 별도로 삭제하지 않습니다. 구체적인 기간은 다음과 같습니다.",
        ],
        bullets: [
          "회원 계정 정보: 계정을 삭제할 때까지 보관합니다.",
          "LINE 인증: LINE 사용자 ID와 로그인 토큰은 연결을 해제하거나 계정을 삭제할 때까지 보관합니다. 사용자 ID에서 계산한 복원할 수 없는 코드는 신규 고객 혜택을 받은 날부터 12개월 동안 보관하며(연결 해제나 계정 삭제 후에도 동일), 기간이 지나면 삭제합니다.",
          "친구 추천: 추천 코드, 추천 기록, 보상 기록은 계정을 삭제할 때까지 보관합니다. 다른 사람의 추천 코드를 사용한 경우, 계정을 삭제하면 추천한 사람의 기록이 더 이상 회원과 연결되지 않습니다.",
          "직접 계정을 삭제한 경우: 계정이 즉시 삭제되어 더 이상 로그인할 수 없으며, 고양이 캔, 쿠폰, 회원 등급, 푸시 구독도 함께 삭제됩니다.",
          "삭제된 데이터: 계정이나 기타 데이터는 고객 또는 당사가 삭제한 후 실수로 삭제된 경우를 대비해 30일간 보관한 후 영구 삭제합니다.",
          "회원 주문: 주문에 남은 이름, 전화번호, 이메일, 메모, 주문 의견 댓글과 매장 답글은 계정을 삭제할 때까지 보관합니다. 직접 계정을 삭제하면 종료되었고 영수증이 더 이상 발행되거나 취소되지 않는 주문은 아래 비회원 주문과 같은 방식으로 즉시 마스킹합니다. 진행 중인 주문이나 영수증이 발행 대기 중, 발행 중 또는 아직 취소할 수 있는 주문은 그 후 아래 비회원 주문 기준에 따라 처리합니다.",
          "대기 데이터: 대기 종료 30일 후 이름, 전화번호, 이메일을 삭제하고 개인 데이터가 없는 통계만 보관합니다.",
          "예약 데이터: 예약 종료 30일 후 이름, 전화번호, 메모를 삭제합니다. 날짜, 시간, 인원수, 테이블 번호, 방문 또는 취소 여부는 노쇼 횟수 계산과 통계를 위해 계정을 삭제할 때까지 보관합니다.",
          "비회원 주문(로그인하지 않고 한 주문 및 삭제된 계정의 주문): 주문이 종료되고 마지막 변경 후 30일이 지나면 이름은 첫 글자만 남기고 전화번호, 이메일, 메모, 주문 의견에 남긴 댓글과 매장 답글을 삭제합니다. 결제된 주문의 영수증이 발행 대기 중이거나, 영수증이 발행 중 또는 아직 취소할 수 있는 기간이면 영수증 발행이 완료되고 취소 가능 기간이 끝난 후 처리합니다.",
          "공유 주문: 공유 주문은 마지막 활동 후 2시간이 지나면 만료되어 매일 정리할 때 삭제됩니다. 주문 후에는 품목에 기록된 주문자 닉네임이 주문과 함께 보관됩니다.",
          "푸시 구독: 로그인하지 않고 켠 알림은 해당 주문 또는 대기가 종료되고 1일 후 삭제합니다. 회원의 구독은 알림을 끄거나, 계정을 삭제하거나, 푸시 서비스가 구독이 더 이상 유효하지 않다고 알릴 때까지 보관합니다.",
          "순위표: 이번 달과 누적 순위는 조회할 때마다 주문과 미니 게임 점수에서 바로 계산합니다. 미니 게임 점수는 계정을 삭제할 때까지 보관하며, 계정 삭제 후에는 표시되지 않습니다. 매월 1일에 지난달 순위와 수치를 확정하여 보관합니다. 계정 삭제 후 확정된 달에는 순위와 수치만 남아 익명으로 표시되며 더 이상 회원과 연결되지 않습니다.",
          "고객 번호와 기념 고객: 계정을 삭제할 때까지 보관합니다. 삭제 후에는 번호와 달성 시각만 남아 더 이상 회원과 연결되지 않으며, 고객 번호는 다음 새 고객에게 부여됩니다.",
          "로그인 세션: 만료 후 삭제합니다.",
          "변경 기록은 12개월, ECPay 결제 결과 기록은 6개월 보관하며, 카드 번호 끝 4자리 등의 항목은 마스킹되어 있습니다.",
          "백업: 시스템 백업은 최대 7일간 보관된 후 자동으로 삭제되며, 삭제되거나 마스킹된 데이터는 늦어도 삭제 데이터 보관 기간이 끝난(또는 마스킹된) 후 7일 이내에 백업에서도 사라집니다.",
        ],
      },
      {
        id: "s5",
        heading: "5. 이용 지역",
        paragraphs: [
          "당사는 대만에서 서비스를 제공합니다. 고객의 데이터는 제6항에 적힌 서비스 제공업체의 시스템에 저장되거나 전송됩니다. ECPay는 대만에 있으며, 그 밖의 업체의 시스템은 미국 등 대만 이외의 지역에 있을 수 있습니다.",
        ],
      },
      {
        id: "s6",
        heading: "6. 제공 대상 및 이용 방법",
        paragraphs: [
          "당사는 고객의 데이터를 전자적 방법으로 수집, 처리, 이용하며, 서비스 제공에 필요한 범위에서만 다음 대상에게 제공합니다. 수탁자에게는 합리적인 보호 조치를 요구합니다.",
        ],
        bullets: [
          "주문, 예약하거나 대기를 등록한 매장(가맹점 포함): 메뉴 제조, 테이블 배정, 호출, 환불 처리, 고객 지원. 기념 고객이 되면 매장 직원에게 몇 번째 고객인지 표시됩니다. 매장 책임자는 해당 매장에서 구매한 회원의 이름, 이메일, 이용 금액, 방문 일수, 고객 번호와 기념 고객 기록을 볼 수 있습니다.",
          "ECPay(綠界科技): 온라인 결제, 환불, 전자 영수증, 선불권의 발행·교환·대금 보관. 주문 번호, 금액, 품목, 메모와 함께 영수증 발행에 필요한 구매자 정보, 캐리어, 사업자 번호, 러브코드, 이메일, 전화번호를 전송합니다.",
          "Google: Google 계정으로 로그인하거나 연결할 때 본인 확인 및 회원 이름과 순위표 닉네임에 부적절한 표현이 있는지 심사(이름 또는 닉네임 텍스트만 전송).",
          "LINE: LINE 계정을 연결할 때 본인 확인. 회원 정보나 주문 정보를 LINE에 전송하지 않습니다.",
          "추천 링크를 열거나 추천 코드를 입력한 사람: 일부를 가린 이름(예: “王*安”)이 표시되며, 이름이 심사를 통과하지 않았으면 표시되지 않습니다. 추천한 사람은 가입한 인원과 받은 보상 횟수만 볼 수 있고 누구인지는 볼 수 없습니다.",
          "Supabase: 데이터베이스와 이미지 저장.",
          "Render: 백엔드 서버 호스팅.",
          "Vercel: 웹사이트 호스팅.",
          "Sentry: 오류 보고. 오류 내용과 발생 당시의 기술 정보(브라우저, 운영체제, 페이지 경로)를 전송하며, 함께 보내는 개인 식별 정보는 많아야 회원 ID입니다. 쿠키, 요청 내용, IP 주소, URL 쿼리 매개변수는 포함하지 않습니다.",
          "이메일 발송 서비스(SMTP): 인증 메일, 알림 메일과 마케팅 메일 발송.",
          "브라우저 제공업체의 푸시 서비스: 푸시 알림 전달. 푸시 엔드포인트와 암호화된 알림 내용만 받습니다.",
          "불특정 다수(공개 순위표): 누구나 각 순위의 이용 금액, 방문 일수 또는 미니 게임 점수와 달성된 기념 번호(몇 번째 고객인지와 달성일)를 볼 수 있습니다. 기본적으로 익명으로 표시하며 이름, 아바타, 이메일 등 회원을 직접 식별하는 정보는 표시하지 않습니다. 계정 설정에서 일부를 가린 이름(예: 「김*수」) 또는 직접 정한 닉네임과 회원의 아바타를 공개하도록 선택할 수 있고, 이 경우 고객 번호도 표시됩니다. 공개하기 전에 공개되는 내용과 범위를 따로 안내하고 동의를 받습니다. 언제든지 익명으로 되돌릴 수 있으며 즉시 적용됩니다. 익명이더라도 매장 규모가 작거나 서로 아는 사이라면 순위, 수치 또는 기념 번호 달성일로 회원임을 추측할 수 있습니다.",
          "법령, 법원 또는 관계 기관의 요청에 따른 공개.",
        ],
      },
      {
        id: "s7",
        heading: "7. 이용자의 권리와 행사 방법",
        paragraphs: [
          "개인정보보호법 제3조에 따라 고객은 본인의 개인정보에 대해 조회 또는 열람, 사본 제공, 보완 또는 정정, 수집·처리·이용의 중지, 삭제를 요청할 수 있습니다. 행사 방법은 다음과 같습니다.",
        ],
        bullets: [
          "확인과 정정: 회원은 「설정 → 프로필」에서 정보를 확인하고 수정할 수 있으며, 이메일 수신 여부도 변경할 수 있습니다.",
          "사본: 회원은 「설정 → 개인정보 및 데이터 → 내 데이터 다운로드」에서 본인의 개인정보를 다운로드할 수 있습니다.",
          "계정 삭제: 회원은 「설정 → 위험 구역 → 사용자 삭제」에서 신청할 수 있으며, 이메일로 받은 확인 링크를 클릭하면 삭제가 완료됩니다.",
          "기타 요청 또는 비회원으로 제공한 정보: contact@birucoffee.com으로 이메일을 보내 주시거나 매장으로 연락해 주시면 본인 확인 후 처리합니다. 법령에 따라 보관해야 하는 정보(영수증 등)는 보관 기간 동안 삭제할 수 없습니다.",
        ],
      },
      {
        id: "s8",
        heading: "8. 개인정보를 제공하지 않을 경우의 영향",
        paragraphs: [
          "개인정보 제공 여부는 자유롭게 선택할 수 있으나, 제공하지 않으면 일부 서비스를 이용하지 못할 수 있습니다.",
        ],
        bullets: [
          "회원 가입에는 이름, 이메일, 비밀번호(또는 Google 계정)가 필요합니다. 가입하지 않아도 비회원으로 주문할 수 있지만 고양이 캔 적립, 쿠폰 수령 및 기타 회원 기능은 이용할 수 없습니다.",
          "LINE 계정을 연결하지 않아도 가입과 주문은 가능하지만, LINE 인증이 필요한 신규 고객 혜택은 받을 수 없습니다.",
          "주문에는 이름이 필요하며, 모든 주문에서 영수증 유형을 선택하고 이메일 또는 전화번호 중 하나 이상을 입력해야 합니다. 온라인 포장 주문은 전화번호도 필수입니다. 입력하지 않으면 주문할 수 없습니다.",
          "대기 등록에는 이름과 전화번호가 필요합니다. 이메일이 없고 푸시 알림도 켜지 않으면 호출 알림을 받을 수 없습니다.",
          "온라인 예약에는 로그인과 이름, 전화번호가 필요합니다. 제공하지 않으면 예약할 수 없지만 매장에서 대기 등록은 할 수 있습니다.",
          "생일을 입력하지 않으면 생일 쿠폰을 받을 수 없습니다. 사업자 영수증에는 사업자 번호가 필요합니다.",
          "푸시 알림을 켜지 않아도 주문에는 영향이 없으며, 푸시 알림만 받지 못합니다.",
        ],
      },
      {
        id: "s9",
        heading: "9. 쿠키 및 브라우저 저장소",
        paragraphs: [
          "당사는 서비스 운영에 필요한 쿠키와 브라우저 저장소만 사용하며, 분석이나 광고 추적 도구는 사용하지 않습니다. 용도는 다음과 같습니다.",
        ],
        bullets: [
          "로그인과 보안: 로그인 상태 유지, 로그인 선택 기억, 2단계 인증의 신뢰할 수 있는 기기.",
          "주문과 대기: QR 코드 주문·대기 세션, 공유 주문의 참여자 정보.",
          "장바구니와 환경설정: 장바구니 내용, 언어, 라이트/다크 화면, 인증 코드 재전송 카운트다운, 앱 설치 안내를 닫았는지 여부, 이번 방문 중 픽업 결제 안내를 이미 표시했는지 여부.",
          "관리자 사이트: 대리 로그인 후 돌아갈 위치, 퀀트 트레이딩 차트 지표와 선택한 계정.",
          "매장 위치 페이지에 삽입된 Google 지도는 Google이 제공하며, Google이 자체 개인정보 처리방침에 따라 쿠키를 설정할 수 있습니다.",
          "브라우저 설정에서 쿠키를 삭제하거나 차단할 수 있으나, 로그인과 주문 등의 기능을 이용하지 못할 수 있습니다.",
        ],
      },
      {
        id: "s10",
        heading: "10. 직원의 개인정보",
        paragraphs: [
          "본 항은 본 시스템으로 근태와 급여를 관리하는 매장 직원에게 적용됩니다. 수집자는 근무하는 매장의 고용주로, 직영 매장은 碧露咖啡有限公司(Biru Coffee), 가맹 매장은 해당 매장의 운영자(명칭은 근로계약서에 기재된 바에 따름)이며, 가맹 매장의 경우 碧露咖啡有限公司가 위탁을 받아 본 시스템을 제공·운영하고, 개인자료보호법 제4조에 따라 위탁자로 간주되어 그 지시 범위 내에서만 개인정보를 처리합니다. 본 항에 없는 사항은 본 방침의 다른 항을 따릅니다.",
        ],
        bullets: [
          "목적: 인사 관리, 근무표와 근태 기록, 휴가와 초과근무, 급여 계산과 지급, 노동보험·고용보험·산업재해보험·전민건강보험·노동자 퇴직연금 적립과 소득세 원천징수 처리, 그리고 노동기준법, 식품우량위생규범준칙(食品良好衛生規範準則) 등 법령 준수.",
          "기본 정보: 이름, 이메일, 직함, 생년월일, 입사일·퇴사일과 퇴사 사유; 대만 체류 자격, 체류 시작일과 취업 허가 기간; 학생 방학, 임신·수유·육아 근로시간 단축 기간, 원주민족 세시 제의일(법정 근로시간과 휴가 보호에 사용); 육아휴직 등을 신청할 때 등록하는 자녀의 호칭, 식별 근거 번호와 생년월일.",
          "근태: 근무표; 출근·퇴근·휴게 시작·휴게 종료를 기록할 때마다의 시각, 위치(위도·경도와 정확도)와 IP 주소; 휴가·초과근무·출퇴근 정정 신청과 그 사유.",
          "휴가 종류: 병가, 입원, 생리휴가, 산전 검진, 출산휴가, 유산, 산업재해 등의 휴가 종류와 휴가 승인 시 진단서 확인 여부. 이러한 건강 관련 정보는 노동자 휴가 규칙, 성별평등근로법과 노동기준법에 따라 처리하며, 휴가 승인과 급여 계산에만 사용합니다.",
          "건강검진과 위생 교육: 건강검진에 합격한 날짜(검사 항목, 결과, 보고서는 기록하지 않음), 그리고 각 위생 교육의 날짜, 시간, 구분, 과정, 주최 기관 또는 강사. 이러한 정보는 식품우량위생규범준칙 제5조에 따라 수집하며, 식품 종사자의 건강검진과 교육 규정 충족 여부를 확인하고 매장 관리자에게 기한 임박 또는 미충족을 알리는 데에만 사용합니다.",
          "급여와 원천징수: 급여 조건, 보험 가입 급여, 부양가족 수, 급여 명세서와 원천징수 정보; 신분증 통일번호(외국인은 거류증 통일번호 또는 여권을 근거로 부여한 번호), 주소, 외국인의 거주국과 해당 국가의 납세자 번호.",
          "보호 조치: 신분증 통일번호, 거류증 통일번호, 외국 납세자 번호와 주소는 암호화하여 저장하며, 근태, 급여, 건강검진과 위생 교육 정보는 근무하는 매장에서 해당 권한이 있는 직원과, 운영·고객 지원에 필요한 碧露咖啡有限公司의 플랫폼 관리자만 볼 수 있습니다.",
          "이용 기간: 기본 정보는 노동기준법 제7조에 따라 최소 퇴사 후 5년까지, 근태·휴가·급여 기록은 같은 법 제23조·제30조에 따라 최소 5년간, 원천징수 정보는 세법이 정한 기간 동안, 위생 교육 기록은 식품우량위생규범준칙 제11조에 따라 최소 5년간 보관하며, 모두 현재 별도로 삭제하지 않습니다. 건강검진 기록은 같은 준칙에 따라 5년간 보관한 후 삭제합니다. 근태, 급여, 건강검진과 위생 교육의 변경 기록은 60개월 후 삭제합니다.",
          "제공 대상: 노동보험, 고용보험, 전민건강보험, 노동자 퇴직연금과 소득세 법령에 따라 노동부 노동보험국, 위생복리부 중앙건강보험서와 세무 기관에 제공합니다.",
          "본인의 권리: 관리자 사이트의 「인사 → 내 정보」에서 본인의 근태, 신청, 급여 명세서와 원천징수영수증을 확인할 수 있습니다. 정정 또는 기타 요청은 근무하는 매장의 관리자에게 연락하거나 contact@birucoffee.com으로 이메일을 보내 주세요.",
          "제공하지 않을 경우의 영향: 출퇴근 기록에는 현재 위치와 매장이 허용한 네트워크에서의 접속이 필요하며, 기록하지 못한 경우 출퇴근 정정을 신청할 수 있습니다. 신분증 통일번호(또는 거류증 통일번호)와 주소를 제공하지 않으면 소득세 원천징수 신고와 원천징수영수증 발급을 할 수 없습니다.",
        ],
      },
      {
        id: "s11",
        heading: "11. 정책 변경",
        paragraphs: [
          "본 방침은 수시로 업데이트되며 본 페이지에 게시됩니다. 법령상 요구되는 경우 중요한 변경은 별도로 안내합니다. 서비스 지속 이용 시 변경에 동의한 것으로 봅니다.",
        ],
      },
    ],
    contact:
      "권리 행사나 개인정보 관련 문의는 contact@birucoffee.com으로 이메일을 보내 주시거나 매장을 통해 연락해 주세요.",
  },
};

interface CompanyLegalPrivacyProps {
  locale: Locale;
}

const CompanyLegalPrivacy = ({ locale }: CompanyLegalPrivacyProps) => {
  const content =
    privacyByLocale[locale] || privacyByLocale[routing.defaultLocale];

  return (
    <StyledBox component="section">
      <BoldTypography component="h1" variant="h4">
        {content.title}
      </BoldTypography>
      <Typography color="textSecondary" variant="body2">
        {content.lastUpdated}
      </Typography>
      <Typography color="textSecondary" variant="body2">
        {content.intro}
      </Typography>
      <StyledPaper variant="outlined">
        <Stack spacing={1}>
          <BoldTypography variant="subtitle2">
            {content.tocTitle}
          </BoldTypography>
          <Stack spacing={0.5}>
            {content.sections.map((section) => (
              <MuiLink
                color="textSecondary"
                href={`#${section.id}`}
                key={section.id}
                underline="hover"
                variant="body2"
              >
                {section.heading}
              </MuiLink>
            ))}
          </Stack>
        </Stack>
      </StyledPaper>
      <Stack divider={<Divider />} spacing={3}>
        {content.sections.map((section) => (
          <Stack key={section.id} spacing={1}>
            <HeadingTypography
              color="primary"
              component="h2"
              id={section.id}
              variant="h6"
            >
              {section.heading}
            </HeadingTypography>
            {section.paragraphs.map((p) => (
              <Typography color="textSecondary" key={p} variant="body2">
                {p}
              </Typography>
            ))}
            {section.bullets?.length ? (
              <BulletList>
                {section.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </BulletList>
            ) : null}
          </Stack>
        ))}
      </Stack>
      <Typography color="textSecondary" variant="body2">
        {content.contact}
      </Typography>
    </StyledBox>
  );
};

export default CompanyLegalPrivacy;
