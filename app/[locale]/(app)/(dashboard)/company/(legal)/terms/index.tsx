// https://mui.com/store/terms/
// https://vercel.com/legal/terms
// https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=J0170012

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

interface TermsSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface TermsContent {
  title: string;
  lastUpdated: string;
  intro: string;
  tocTitle: string;
  sections: TermsSection[];
  contact: string;
}

const termsByLocale: Record<Locale, TermsContent> = {
  [LocaleEnum.ZhTW]: {
    title: "Biru Coffee 會員服務條款",
    lastUpdated: "最近更新：2027/01/01",
    intro:
      "本條款（「本條款」）適用於您使用 Biru Coffee 的網站、行動裝置介面與相關服務（合稱「本服務」）。當您建立帳號、登入、下單或以其他方式使用本服務，即表示您已閱讀、理解並同意受本條款拘束。",
    tocTitle: "本頁目錄",
    sections: [
      {
        id: "definitions",
        heading: "1. 名詞定義",
        paragraphs: ["為便於理解，本條款中使用下列名詞時，具有以下含義："],
        bullets: [
          "「我們」：指碧露咖啡有限公司（Biru Coffee）及其關係企業、受託服務供應商（在提供本服務所需範圍內）。",
          "「您」：指使用本服務的任何自然人或其合法代理人。",
          "「會員帳號」：指您註冊並用於登入、下單、管理資料之帳戶。",
          "「內容」：指本服務上的文字、圖片、標誌、介面、程式、資料及其他素材。",
        ],
      },
      {
        id: "eligibility-account",
        heading: "2. 資格與帳號",
        paragraphs: [
          "您應具備依適用法律使用本服務之完全行為能力，或已取得法定代理人同意。",
          "您同意提供真實、正確、完整且最新的資訊，並妥善保管登入憑證。若您的帳號發生未經授權使用，請盡速通知我們。",
          "我們得基於安全、違規、技術或法律原因，限制、暫停或終止您的帳號或本服務的全部或部分功能。",
        ],
      },
      {
        id: "orders-payments",
        heading: "3. 訂單、付款與退款",
        paragraphs: [
          "本服務可能提供現場外帶、線上自取、內用或其他訂購方式，實際可用功能依門市與系統顯示為準。",
          "您下單後我們可能透過系統或門市確認；如遇商品售罄、設備異常、疑似不實或風險交易等情形，我們得取消或拒絕接受訂單。",
          "價格、品項、加價選項、稅費與服務費（若適用）以結帳頁面顯示為準；我們可能不定期調整。",
          "付款可能由第三方金流處理。您同意遵守該第三方之條款與規範；我們不保存或處理您的完整卡號等敏感支付資訊。",
          "預約取餐時間並以信用卡或 Apple Pay 付款的線上自取訂單，您可以在店家開始製作前自行取消，款項會全額退回，可以取消的截止時間以訂單頁顯示為準。其他訂單請聯繫門市。",
          "退款、取消與改單規則可能因訂購型態與製作狀態而不同。若法律或門市政策允許退款，我們將依原付款方式或合理方式處理。",
          "餐點屬於易於腐敗、保存期限較短的商品，依《通訊交易解除權合理例外情事適用準則》第 2 條，不適用《消費者保護法》第 19 條的七日解除權；店家開始製作後就無法自行取消；餐點有瑕疵或其他問題，請聯繫門市處理。",
        ],
      },
      {
        id: "pickup-dinein",
        heading: "4. 取餐、到店與異常狀況",
        paragraphs: [
          "取餐時間為預估，可能因尖峰時段、交通、天候或門市狀況而變動。",
          "為確保食品品質，請於門市通知或系統顯示之合理時間內取餐；逾時可能影響口感或造成無法供應。",
          "如您提供之取餐資訊不完整或無法聯繫，可能導致延誤或無法交付；因此產生的損失，除法律另有規定外，將由您承擔。",
        ],
      },
      {
        id: "reservations",
        heading: "5. 線上訂位",
        paragraphs: [
          "登入會員後可以線上訂位，用餐日最遠 30 天內、最晚用餐前 2 小時；每位會員同一間門市一天限 1 筆，最多同時保留 2 筆還沒開始的訂位。",
        ],
        bullets: [
          "桌位：訂位成立時會排好桌號並以 Email 通知。因現場狀況需要換桌時，我們會再通知您。",
          "用餐時間：1 位用餐不限時，座位有預約時可能會請您換到其他空位；2 位以上桌位保留 2 小時。",
          "遲到：桌位保留到訂位時間後 10 分鐘，逾時由店員確認後可能釋出桌位。",
          "修改與取消：用餐前 2 小時可以自行修改；開始後 10 分鐘內都可以自行取消。",
          "未到紀錄：沒有到店也沒有取消記 1 次，用餐前 1 小時內才取消記 0.5 次。12 個月內累計滿 2 次，暫停線上訂位 1 個月；滿 3 次以上，每次暫停 3 個月。現場候位與點餐不受影響。紀錄有誤時，請聯繫門市更正。",
          "臨時公休：門市因臨時公休取消訂位時，會以 Email 通知，不計入未到紀錄。",
        ],
      },
      {
        id: "promotions",
        heading: "6. 優惠與活動",
        paragraphs: [
          "我們可能提供折扣碼、優惠券、贈品或其他促銷活動。各活動之適用範圍、期限、數量限制與使用條件，以活動頁面或結帳頁面說明為準。",
          "除非另有明示，優惠不得兌換現金、不得轉讓或合併使用；若發現濫用或違規情形，我們得取消優惠資格或追回不當得利。",
          "部分新客優惠（例如註冊禮）需先連結您的 LINE 帳號驗證；每個 LINE 帳號 12 個月內限用於一個會員帳號。",
          "推薦好友：會員在首次消費前可以輸入一次他人的推薦碼，並取得首單券；不能使用自己的推薦碼。被推薦人的首筆訂單使用首單券並取餐後，推薦人得到活動頁面標示的獎勵；該筆訂單取消或全額退款時，我們會收回獎勵，已使用的貓罐頭從現有或之後取得的貓罐頭中扣回。推薦人每月得獎次數有上限，超過的不補發。",
          "因單筆消費達到門檻而獲得的優惠券，在該筆訂單取消、退款，或部分退款後實付金額低於門檻時，未使用者會收回；已使用者不追回。",
        ],
      },
      {
        id: "prepaid-vouchers",
        heading: "7. 寄杯與餐券",
        paragraphs: [
          "寄杯與餐券由碧露咖啡有限公司發行，以每張的售價為面額，每張可兌換一份方案指定的品項。購買日期與每張付費券的序號，可在會員帳號的「我的券」查詢。",
        ],
        bullets: [
          "使用方式：登入會員，在結帳頁選擇要使用的張數，可在方案與「我的券」列出的可兌換門市使用。每張券抵一份品項原本的價格，加價的客製與配料另外付費；寄杯與餐券不能改換其他品項。",
          "使用期限：寄杯與餐券沒有使用期限。",
          "贈送券：隨方案贈送的券，使用方式與付費券相同，但不能退款，兌換飲料時也不適用自備杯優惠。",
          "自備杯：以付費券兌換飲料並自備環保杯時，自備杯優惠先折抵同一筆訂單；訂單沒有金額可折時，改發等值的優惠券到您的會員帳號。",
          "履約保證：您支付的價金，由綠界科技股份有限公司的票券服務交付永豐商業銀行價金保管，專款專用，保管期間自售出日起至少一年，到期日可在「我的券」查詢。保管期間屆滿後，我們對沒用的寄杯與餐券仍負兌換與退款的責任。",
          "退款：您可以隨時申請退款，不需要理由。您一次購買多組時，可以只退其中幾組。我們會退還您申請的那幾組中所有沒用的付費券，依售價全額計算，不收手續費，退回原付款的信用卡；無法退回原信用卡時，以其他合理方式退還。用過的券依每張售價計算，同一組中沒用的贈送券於退款後一併失效，其他組的券不受影響。例如您以每張 120 元、共 600 元購買一組「買 5 送 1」：用了 1 張後退款，退還 480 元；用了 3 張後退款，退還 240 元；5 張付費券都用完後，沒有可以退的金額，還沒用的贈送券仍可使用。",
          "申請方式：寄信到 contact@birucoffee.com 並附上訂單編號，或請門市人員代為轉達。使用上有任何問題，也可以透過相同方式聯繫我們。",
          "刪除帳號：寄杯與餐券存放在您的會員帳號，刪除帳號前請先用完或申請退款。",
        ],
      },
      {
        id: "cat-treats",
        heading: "8. 貓罐頭",
        paragraphs: [
          "貓罐頭是 Biru Coffee 的會員點數。登入會員下單並完成付款後，可取得結帳頁面顯示數量的貓罐頭：每筆訂單依折扣後的金額分開計算，每滿 50 元得 1 個，不足 50 元的部分不累積，也不與其他訂單合併。未登入時下的訂單不累積貓罐頭。購買寄杯與餐券時不給貓罐頭，等您用券時，才依用掉的付費券售價計入該筆訂單；贈送券不計入。",
          "貓罐頭可用於兌換優惠券，兌換時先扣除最早到期的貓罐頭；兌換後扣除的貓罐頭無法退還。換到的優惠券自兌換日起 90 天內有效，優惠券另有更早的期限時以較早者為準。預約訂單還可以自行取消時，該訂單給予的貓罐頭要等開始製作後才能兌換。貓罐頭不得兌換現金，也不得轉讓給他人。",
          "每批貓罐頭自取得之日起一年內有效，於取得日（以台灣時間計）次年同月同日的當天結束時到期；取得日為 2 月 29 日者，於次年 2 月 28 日結束時到期。到期未使用的貓罐頭自動失效。我們會在到期前 30 天內寄 email 提醒，未收到提醒不影響到期。",
          "訂單取消或退款時，我們會收回該訂單給予的貓罐頭（部分退款依退款比例收回）；若這些貓罐頭已經使用，將從您現有或之後取得的貓罐頭中扣回。刪除帳號時，未使用的貓罐頭一併刪除。",
        ],
      },
      {
        id: "member-tiers",
        heading: "9. 會員等級",
        paragraphs: [
          "會員等級依您最近 12 個月下單取得的貓罐頭（扣除因取消或退款收回的部分）評定；門市手動調整的貓罐頭不計入，兌換優惠券用掉的貓罐頭也不影響等級。各等級的門檻如下：",
        ],
        bullets: [
          "奶貓：新會員的起始等級。",
          "幼貓：升級 40 個貓罐頭，續期 40 個。",
          "成貓：升級 100 個貓罐頭，續期 60 個。",
          "貓星人：升級 200 個貓罐頭，續期 100 個。",
          "累積達到更高等級的升級門檻時立即升級，新等級自升級當日起有效一年（到期日的算法與貓罐頭相同）。",
          "等級到期時，以取得等級或上次續期的隔天起到到期日為止取得的貓罐頭評定：達到目前等級的續期門檻則自動續期一年，達到更高等級的升級門檻則升級，未達續期門檻則降一級。降級不會扣除貓罐頭。",
          "因取消或退款收回貓罐頭，使累積低於取得或續期目前等級所需的門檻時，等級依收回後的累積重新評定。",
          "等級禮：第一次升到幼貓、成貓、貓星人時，各送一張 12oz 飲品券。之後續期或降級後回到同一等級時，貓星人送一張 12oz 飲品券，成貓送一張 50 元折價券，幼貓不另外送。同一等級 12 個月內最多送一次。",
          "等級禮自發放日起 90 天內有效。預約訂單還可以自行取消時，因該訂單取得的等級禮要等開始製作後才能使用；因取消或退款而降級時，尚未使用的等級禮會收回。",
          "等級的其他權益（如有）以本服務當時公告的內容為準；會員等級不得轉讓。",
        ],
      },
      {
        id: "order-feedback",
        heading: "10. 訂單回饋",
        paragraphs: [
          "訂單完成後，下單的人可以對該筆訂單留下評分（1 至 5 分）、留言（最多 1,000 字）與對各品項的喜好，並可在首次送出後 7 天內修改。",
          "訂單回饋只提供給該訂單的門市與我們閱讀，不會公開顯示。門市可以回覆您的回饋，並可修改或刪除回覆；門市回覆時，我們會寄 email 到訂單上的信箱通知您。",
          "您保有回饋內容的著作權，並同意無償授權我們與該門市在提供、維護與改善本服務及餐點的範圍內利用該內容，例如閱讀與回覆、彙整為品項喜好等內部營運報表；未經您同意，我們不會公開您的回饋。",
          "請勿在回饋中張貼違法、侵害他人權利（包括著作權、名譽與隱私）、騷擾或與訂單無關的廣告內容；違反時，我們得依第 2 節限制您的帳號或本服務的使用。",
        ],
      },
      {
        id: "acceptable-use",
        heading: "11. 合理使用與禁止行為",
        paragraphs: ["您同意不進行以下行為："],
        bullets: [
          "以任何方式干擾、破壞或過度負載本服務（例如：爬蟲、暴力嘗試登入、散佈惡意程式）。",
          "冒用他人身份、提供不實資訊、或協助他人違反本條款。",
          "進行非法、侵權、詐欺、騷擾、仇恨或其他不當行為。",
          "未經授權存取、蒐集或使用本服務或其他使用者資料。",
        ],
      },
      {
        id: "ip",
        heading: "12. 智慧財產權",
        paragraphs: [
          "本服務與其內容之智慧財產權（包括但不限於著作權、商標、營業秘密）屬我們或授權人所有。",
          "我們授予您一個可撤回、不可轉讓、非專屬且僅供個人使用之有限授權，以使用本服務。除本條款明示允許外，您不得重製、改作、散布、公開傳輸或以其他方式利用本服務內容。",
        ],
      },
      {
        id: "third-party",
        heading: "13. 第三方服務與連結",
        paragraphs: [
          "本服務可能包含第三方服務（如金流、分析、地圖）或外部連結。第三方服務之內容與作法由其自行負責，並受其條款與政策約束。",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "14. 免責聲明與責任限制",
        paragraphs: [
          "本服務依「現況」提供。我們不保證本服務不間斷、完全無誤或符合您特定需求。",
          "在法律允許的最大範圍內，對於任何間接、附帶、特殊、衍生或懲罰性損害（包括但不限於營業損失、資料遺失）我們不負責；對於直接損害之賠償責任，以相關交易中您已實際支付之金額為上限（除非法律另有強制規定）。",
        ],
      },
      {
        id: "changes-termination",
        heading: "15. 變更、終止與其他",
        paragraphs: [
          "我們可能基於營運、法規或安全需要更新本條款並於本頁公告。若您於條款更新後持續使用本服務，即視為同意更新內容。",
          "若本條款任何部分被認定無效，不影響其餘部分之效力。",
          "本條款之準據法為中華民國（台灣）法律。因本服務所生爭議，雙方同意以台灣台北地方法院為第一審管轄法院（法律另有強制規定者除外）。",
        ],
      },
    ],
    contact:
      "如對本條款有任何疑問，請寄信至 contact@birucoffee.com，或透過門市與我們聯繫。",
  },
  [LocaleEnum.ZhCN]: {
    title: "Biru Coffee 会员服务条款",
    lastUpdated: "最近更新：2027/01/01",
    intro:
      "本条款（“本条款”）适用于您使用 Biru Coffee 的网站、移动端界面与相关服务（合称“本服务”）。当您注册账号、登录、下单或以其他方式使用本服务，即表示您已阅读、理解并同意受本条款约束。",
    tocTitle: "本页目录",
    sections: [
      {
        id: "definitions",
        heading: "1. 名词定义",
        paragraphs: ["为便于理解，本条款中下列名词具有如下含义："],
        bullets: [
          "“我们”：指碧露咖啡有限公司（Biru Coffee）及其关联方、受托服务供应商（在提供本服务所需范围内）。",
          "“您”：指使用本服务的任何自然人或其合法代理人。",
          "“会员账号”：指您注册并用于登录、下单、管理信息的账户。",
          "“内容”：指本服务上的文字、图片、标识、界面、程序、数据及其他素材。",
        ],
      },
      {
        id: "eligibility-account",
        heading: "2. 资格与账号",
        paragraphs: [
          "您应具备依适用法律使用本服务的完全民事行为能力，或已取得监护人/法定代理人同意。",
          "您同意提供真实、准确、完整且最新的信息，并妥善保管登录凭证。如发现账号被未授权使用，请尽快通知我们。",
          "我们可基于安全、违规、技术或法律原因，限制、暂停或终止您的账号或本服务的全部或部分功能。",
        ],
      },
      {
        id: "orders-payments",
        heading: "3. 订单、支付与退款",
        paragraphs: [
          "本服务可能提供现场外带、线上自取、堂食或其他订购方式，实际可用功能以门店与系统展示为准。",
          "您下单后我们可能通过系统或门店确认；如遇售罄、设备异常、疑似风险交易等情况，我们可取消或拒绝接受订单。",
          "价格、品项、加价选项、税费与服务费（如适用）以结算页显示为准；我们可能不定期调整。",
          "支付可能由第三方支付机构处理。您同意遵守该第三方的条款与规范；我们不保存或处理您的完整卡号等敏感支付信息。",
          "预约取餐时间并以信用卡或 Apple Pay 付款的在线自取订单，您可以在店家开始制作前自行取消，款项会全额退回，可以取消的截止时间以订单页显示为准。其他订单请联系门店。",
          "退款、取消与改单规则可能因订购类型与制作状态而不同。若法律或门店政策允许退款，我们将按原支付方式或合理方式处理。",
          "餐点属于易于腐败、保存期限较短的商品，依台湾《通讯交易解除权合理例外情事适用准则》第 2 条，不适用《消费者保护法》第 19 条的七日解除权；店家开始制作后就无法自行取消；餐点有瑕疵或其他问题，请联系门店处理。",
        ],
      },
      {
        id: "pickup-dinein",
        heading: "4. 取餐、到店与异常情况",
        paragraphs: [
          "取餐时间为预估，可能因高峰期、交通、天气或门店状况而变化。",
          "为确保食品品质，请在门店通知或系统显示的合理时间内取餐；逾时可能影响口感或导致无法供应。",
          "如您提供的取餐信息不完整或无法联系，可能导致延误或无法交付；除法律另有规定外，由此产生的损失由您承担。",
        ],
      },
      {
        id: "reservations",
        heading: "5. 在线订位",
        paragraphs: [
          "登录会员后可以在线订位，用餐日最远 30 天内、最晚用餐前 2 小时；每位会员同一家门店一天限 1 笔，最多同时保留 2 笔还没开始的订位。",
        ],
        bullets: [
          "桌位：订位成立时会排好桌号并以邮件通知。因现场情况需要换桌时，我们会再通知您。",
          "用餐时间：1 位用餐不限时，座位有预约时可能会请您换到其他空位；2 位以上桌位保留 2 小时。",
          "迟到：桌位保留到订位时间后 10 分钟，逾时由店员确认后可能释出桌位。",
          "修改与取消：用餐前 2 小时可以自行修改；开始后 10 分钟内都可以自行取消。",
          "未到记录：没有到店也没有取消记 1 次，用餐前 1 小时内才取消记 0.5 次。12 个月内累计满 2 次，暂停在线订位 1 个月；满 3 次以上，每次暂停 3 个月。现场排队与点餐不受影响。记录有误时，请联系门店更正。",
          "临时公休：门店因临时公休取消订位时，会以邮件通知，不计入未到记录。",
        ],
      },
      {
        id: "promotions",
        heading: "6. 优惠与活动",
        paragraphs: [
          "我们可能提供优惠码、优惠券、赠品或其他促销活动。适用范围、期限、数量限制与使用条件以活动页或结算页说明为准。",
          "除非另有明示，优惠不可兑换现金、不可转让或合并使用；如发现滥用或违规，我们可取消资格或追回不当得利。",
          "部分新客优惠（例如注册礼）需先关联您的 LINE 账号验证；每个 LINE 账号 12 个月内限用于一个会员账号。",
          "推荐好友：会员在首次消费前可以输入一次他人的推荐码，并取得首单券；不能使用自己的推荐码。被推荐人的首笔订单使用首单券并取餐后，推荐人得到活动页面标示的奖励；该笔订单取消或全额退款时，我们会收回奖励，已使用的猫罐头从现有或之后取得的猫罐头中扣回。推荐人每月得奖次数有上限，超过的不补发。",
          "因单笔消费达到门槛而获得的优惠券，在该笔订单取消、退款，或部分退款后实付金额低于门槛时，未使用的会收回；已使用的不追回。",
        ],
      },
      {
        id: "prepaid-vouchers",
        heading: "7. 寄杯与餐券",
        paragraphs: [
          "寄杯与餐券由碧露咖啡有限公司发行，以每张的售价为面额，每张可兑换一份方案指定的商品。购买日期与每张付费券的序号，可在会员账号的“我的券”查询。",
        ],
        bullets: [
          "使用方式：登录会员，在结账页选择要使用的张数，可在方案与“我的券”列出的可兑换门店使用。每张券抵一份商品原本的价格，加价的定制与配料另外付费；寄杯与餐券不能改换其他商品。",
          "使用期限：寄杯与餐券没有使用期限。",
          "赠送券：随方案赠送的券，使用方式与付费券相同，但不能退款，兑换饮料时也不适用自带杯优惠。",
          "自带杯：以付费券兑换饮料并自带环保杯时，自带杯优惠先折抵同一笔订单；订单没有金额可折时，改发等值的优惠券到您的会员账号。",
          "履约保证：您支付的价款，由绿界科技股份有限公司的票券服务交付永丰商业银行保管，专款专用，保管期间自售出日起至少一年，到期日可在“我的券”查询。保管期间届满后，我们对没用的寄杯与餐券仍负兑换与退款的责任。",
          "退款：您可以随时申请退款，不需要理由。您一次购买多组时，可以只退其中几组。我们会退还您申请的那几组中所有没用的付费券，按售价全额计算，不收手续费，退回原付款的信用卡；无法退回原信用卡时，以其他合理方式退还。用过的券按每张售价计算，同一组中没用的赠送券于退款后一并失效，其他组的券不受影响。例如您以每张新台币 120 元、共 600 元购买一组“买 5 送 1”：用了 1 张后退款，退还 480 元；用了 3 张后退款，退还 240 元；5 张付费券都用完后，没有可以退的金额，还没用的赠送券仍可使用。",
          "申请方式：发邮件到 contact@birucoffee.com 并附上订单编号，或请门店人员代为转达。使用上有任何问题，也可以通过相同方式联系我们。",
          "删除账号：寄杯与餐券存放在您的会员账号，删除账号前请先用完或申请退款。",
        ],
      },
      {
        id: "cat-treats",
        heading: "8. 猫罐头",
        paragraphs: [
          "猫罐头是 Biru Coffee 的会员积分。登录会员下单并完成支付后，可获得结算页显示数量的猫罐头：每笔订单按折扣后的金额分开计算，每满新台币 50 元得 1 个，不足 50 元的部分不累积，也不与其他订单合并。未登录时下的订单不累积猫罐头。购买寄杯与餐券时不给猫罐头，等您用券时，才按用掉的付费券售价计入该笔订单；赠送券不计入。",
          "猫罐头可用于兑换优惠券，兑换时先扣除最早到期的猫罐头；兑换后扣除的猫罐头无法退还。换到的优惠券自兑换日起 90 天内有效，优惠券另有更早的期限时以较早者为准。预约订单还可以自行取消时，该订单给予的猫罐头要等开始制作后才能兑换。猫罐头不可兑换现金，也不可转让给他人。",
          "每批猫罐头自获得之日起一年内有效，于获得日（以台湾时间计）次年同月同日当天结束时到期；获得日为 2 月 29 日的，于次年 2 月 28 日结束时到期。到期未使用的猫罐头自动失效。我们会在到期前 30 天内发送邮件提醒，未收到提醒不影响到期。",
          "订单取消或退款时，我们会收回该订单给予的猫罐头（部分退款按退款比例收回）；如这些猫罐头已经使用，将从您现有或之后获得的猫罐头中扣回。删除账号时，未使用的猫罐头一并删除。",
        ],
      },
      {
        id: "member-tiers",
        heading: "9. 会员等级",
        paragraphs: [
          "会员等级根据您最近 12 个月下单获得的猫罐头（扣除因取消或退款收回的部分）评定；门店手动调整的猫罐头不计入，兑换优惠券用掉的猫罐头也不影响等级。各等级的门槛如下：",
        ],
        bullets: [
          "奶猫：新会员的起始等级。",
          "幼猫：升级 40 个猫罐头，续期 40 个。",
          "成猫：升级 100 个猫罐头，续期 60 个。",
          "猫星人：升级 200 个猫罐头，续期 100 个。",
          "累积达到更高等级的升级门槛时立即升级，新等级自升级当日起有效一年（到期日的算法与猫罐头相同）。",
          "等级到期时，按取得等级或上次续期的隔天起到到期日为止获得的猫罐头评定：达到当前等级的续期门槛则自动续期一年，达到更高等级的升级门槛则升级，未达续期门槛则降一级。降级不会扣除猫罐头。",
          "因取消或退款收回猫罐头，使累积低于取得或续期当前等级所需的门槛时，等级按收回后的累积重新评定。",
          "等级礼：第一次升到幼猫、成猫、猫星人时，各送一张 12oz 饮品券。之后续期或降级后回到同一等级时，猫星人送一张 12oz 饮品券，成猫送一张新台币 50 元折扣券，幼猫不另外送。同一等级 12 个月内最多送一次。",
          "等级礼自发放日起 90 天内有效。预约订单还可以自行取消时，因该订单获得的等级礼要等开始制作后才能使用；因取消或退款而降级时，尚未使用的等级礼会收回。",
          "等级的其他权益（如有）以本服务当时公告的内容为准；会员等级不可转让。",
        ],
      },
      {
        id: "order-feedback",
        heading: "10. 订单反馈",
        paragraphs: [
          "订单完成后，下单的人可以对该笔订单留下评分（1 至 5 分）、留言（最多 1,000 字）与对各品项的喜好，并可在首次提交后 7 天内修改。",
          "订单反馈仅提供给该订单的门店与我们阅读，不会公开显示。门店可以回复您的反馈，并可修改或删除回复；门店回复时，我们会发送邮件到订单上的邮箱通知您。",
          "您保留反馈内容的著作权，并同意无偿授权我们与该门店在提供、维护与改进本服务及餐点的范围内使用该内容，例如阅读与回复、汇总为品项喜好等内部运营报表；未经您同意，我们不会公开您的反馈。",
          "请勿在反馈中发布违法、侵害他人权利（包括著作权、名誉与隐私）、骚扰或与订单无关的广告内容；如有违反，我们可依第 2 节限制您的账号或本服务的使用。",
        ],
      },
      {
        id: "acceptable-use",
        heading: "11. 合理使用与禁止行为",
        paragraphs: ["您同意不进行以下行为："],
        bullets: [
          "以任何方式干扰、破坏或过度负载本服务（例如爬虫、暴力尝试登录、传播恶意程序）。",
          "冒用他人身份、提供虚假信息，或协助他人违反本条款。",
          "进行违法、侵权、欺诈、骚扰、仇恨或其他不当行为。",
          "未经授权访问、收集或使用本服务或其他用户信息。",
        ],
      },
      {
        id: "ip",
        heading: "12. 知识产权",
        paragraphs: [
          "本服务及其内容的知识产权（包括但不限于著作权、商标、商业秘密）归我们或授权方所有。",
          "我们授予您可撤回、不可转让、非独占且仅供个人使用的有限许可。除本条款明示允许外，您不得复制、改编、传播、公开传输或以其他方式利用本服务内容。",
        ],
      },
      {
        id: "third-party",
        heading: "13. 第三方服务与链接",
        paragraphs: [
          "本服务可能包含第三方服务（如支付、分析、地图）或外部链接。第三方的内容与做法由其自行负责，并受其条款与政策约束。",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "14. 免责声明与责任限制",
        paragraphs: [
          "本服务按“现状”提供。我们不保证服务不间断、完全无误或满足您的特定需求。",
          "在法律允许的最大范围内，我们不对任何间接、附带、特殊、衍生或惩罚性损失负责（包括但不限于营业损失、数据丢失）；对直接损失的赔偿责任以相关交易中您实际支付的金额为上限（法律另有强制规定的除外）。",
        ],
      },
      {
        id: "changes-termination",
        heading: "15. 变更、终止与其他",
        paragraphs: [
          "我们可能因运营、法规或安全需要更新本条款并在本页公告。若您在更新后继续使用本服务，即视为同意更新内容。",
          "如本条款任何部分被认定无效，不影响其余部分效力。",
          "本条款适用中华民国（台湾）法律。因本服务产生的争议，双方同意以台湾台北地方法院为第一审管辖法院（法律另有强制规定的除外）。",
        ],
      },
    ],
    contact:
      "如对本条款有任何疑问，请发送邮件至 contact@birucoffee.com，或通过门店与我们联系。",
  },
  [LocaleEnum.En]: {
    title: "Biru Coffee Terms of Service",
    lastUpdated: "Last updated: 2027/01/01",
    intro:
      "These Terms of Service (“Terms”) govern your use of Biru Coffee’s website, mobile interfaces, and related services (collectively, the “Service”). By creating an account, signing in, placing an order, or otherwise using the Service, you agree to be bound by these Terms.",
    tocTitle: "On this page",
    sections: [
      {
        id: "definitions",
        heading: "1. Definitions",
        paragraphs: ["For clarity, the following terms have these meanings:"],
        bullets: [
          "“Biru Coffee”, “we”, “us”, or “our” means 碧露咖啡有限公司 (Biru Coffee) and its affiliates and service providers to the extent necessary to operate the Service.",
          "“you” means any user of the Service.",
          "“Account” means your registered membership account used to access and manage the Service.",
          "“Content” means text, images, logos, interfaces, software, data, and other materials on the Service.",
        ],
      },
      {
        id: "eligibility-account",
        heading: "2. Eligibility and account",
        paragraphs: [
          "You must have the legal capacity to use the Service under applicable law, or have consent from a parent/guardian if required.",
          "You agree to provide accurate, complete, and up-to-date information and to keep your credentials secure. Please notify us promptly if you suspect unauthorized use.",
          "We may restrict, suspend, or terminate your Account or access to the Service for security, policy, technical, or legal reasons.",
        ],
      },
      {
        id: "orders-payments",
        heading: "3. Orders, payments, and refunds",
        paragraphs: [
          "The Service may support in-store takeout, online pickup, dine-in, or other ordering modes depending on store availability and what is displayed in the checkout flow.",
          "We may confirm orders through the Service or at the store. We may cancel or decline an order due to out-of-stock items, technical issues, or suspected risk/fraud.",
          "Prices, items, options, taxes, and service fees (if any) are shown at checkout and may change from time to time.",
          "Payments may be processed by third-party payment providers. You agree to their terms, and we do not store or process full card numbers or similar sensitive payment data.",
          "If you scheduled a pickup time and paid by credit card or Apple Pay, you can cancel the order yourself for a full refund before the store starts making it; the order page shows the exact deadline. For any other order, please contact the store.",
          "Cancellation, changes, and refunds depend on order type and preparation status. Where refunds are permitted by law or store policy, we will process them to the original payment method or another reasonable method.",
          "Food and drinks are perishable, so under Article 2 of Taiwan’s Regulations Governing Reasonable Exceptions to the Right of Rescission in Distance Sales, the seven-day right of rescission in Article 19 of the Consumer Protection Act does not apply. Once the store has started making your order you can no longer cancel it yourself. If there is a problem with your food, please contact the store.",
        ],
      },
      {
        id: "pickup-dinein",
        heading: "4. Pickup and store experience",
        paragraphs: [
          "Pickup times are estimates and may vary due to peak hours, traffic, weather, or store operations.",
          "To help maintain product quality, please pick up within a reasonable time after notification; delays may affect quality or availability.",
          "If the pickup details you provide are incomplete or we cannot reach you, this may cause delays or failed delivery/pickup. Unless required by law, you are responsible for resulting losses.",
        ],
      },
      {
        id: "reservations",
        heading: "5. Online reservations",
        paragraphs: [
          "Members can reserve a table online up to 30 days ahead and until 2 hours before the start time. Each member can hold 1 reservation per store per day and up to 2 upcoming reservations at a time.",
        ],
        bullets: [
          "Tables: we assign a table when you book and email you the table number. If we need to change it, we will let you know.",
          "Dining time: solo guests have no time limit, though we may ask you to move to another free seat if yours is reserved. Tables for 2 or more are reserved for 2 hours.",
          "Late arrivals: we hold the table for 10 minutes after the reservation time. After that, staff may release it.",
          "Changes and cancellations: you can change a reservation yourself until 2 hours before, and cancel it yourself until 10 minutes after the start time.",
          "No-shows: not showing up without cancelling counts as 1, and cancelling within 1 hour of the start time counts as 0.5. Reaching 2 within 12 months pauses online reservations for 1 month, and reaching 3 or more pauses them for 3 months each time. The waitlist and ordering are not affected. If a record is wrong, please contact the store to correct it.",
          "Unexpected closures: if the store closes and cancels your reservation, we email you and it does not count as a no-show.",
        ],
      },
      {
        id: "promotions",
        heading: "6. Promotions",
        paragraphs: [
          "We may offer promo codes, coupons, freebies, or campaigns. Eligibility, limits, and conditions are described in the campaign details or at checkout.",
          "Unless explicitly stated, promotions are not cash, not transferable, and may not be combined. We may revoke benefits in cases of abuse or violation.",
          "Some new customer offers, such as the signup gift, require you to link your LINE account for verification first. Each LINE account can be used with one member account every 12 months.",
          "Refer a friend: before their first purchase, members can enter another member's referral code once and receive a first-order coupon. You can't use your own code. Once the referred member uses that coupon on their first order and picks it up, the referrer receives the reward shown on the program page. If that order is canceled or fully refunded, we take the reward back; Cat Treats already used are deducted from your current or future Cat Treats. The number of rewards per month is limited, and anything beyond the limit isn't made up later.",
          "If you received a coupon because a single order reached a spending threshold, and that order is cancelled, refunded, or partially refunded so that the amount paid falls below the threshold, we take the coupon back if it is unused. Coupons already used are not taken back.",
        ],
      },
      {
        id: "prepaid-vouchers",
        heading: "7. Prepaid vouchers",
        paragraphs: [
          "Prepaid vouchers are issued by 碧露咖啡有限公司 (Biru Coffee). The face value of each voucher is the price you paid for it, and each voucher is good for one serving of the item named in the plan. You can see the purchase date and the number of each paid voucher under “My vouchers” in your Account.",
        ],
        bullets: [
          "How to use: sign in and choose how many vouchers to use at checkout. They are valid at the stores listed on the plan and under “My vouchers”. Each voucher covers the regular price of one serving; options that cost extra are paid separately. Vouchers cannot be exchanged for a different item.",
          "Expiry: prepaid vouchers do not expire.",
          "Free vouchers: vouchers included free with a plan work the same way as paid vouchers, but they cannot be refunded and do not qualify for the own-cup discount.",
          "Own cup: when you use a paid voucher for a drink and bring your own cup, the own-cup discount is first taken off the same order. If there is nothing left to discount, we add a coupon of the same value to your Account.",
          "Performance guarantee: the money you pay is placed in custody at Bank SinoPac through the voucher service of ECPay (綠界科技股份有限公司) and used only for these vouchers, for at least one year from the date of sale. The end date is shown under “My vouchers”. After that date we remain responsible for honoring or refunding unused vouchers.",
          "Refunds: you can ask for a refund at any time without giving a reason. If you bought several sets at once, you can refund only some of them. We refund all unused paid vouchers in the sets you choose in full at the price you paid, with no fee, to the credit card you used, or by another reasonable method if that is not possible. Vouchers you have used count at the price paid for each. Unused free vouchers from the same sets become invalid after the refund; vouchers from your other sets are not affected. For example, you buy one “buy 5, get 1 free” set at NT$120 per voucher, NT$600 in total. If you use 1 voucher and then ask for a refund, we refund NT$480; after 3 vouchers, NT$240. Once all 5 paid vouchers are used there is nothing left to refund, and the free voucher can still be used.",
          "How to ask: email contact@birucoffee.com with your order number, or ask our store staff to pass on your request. You can reach us the same way with any question about your vouchers.",
          "Deleting your Account: vouchers are kept in your Account, so please use them or ask for a refund before you delete it.",
        ],
      },
      {
        id: "cat-treats",
        heading: "8. Cat Treats",
        paragraphs: [
          "Cat Treats are Biru Coffee’s member points. When you place an order while signed in as a member and complete payment, you earn the number of Cat Treats shown at checkout: 1 for every full NT$50 of the order after discounts. Each order is counted separately; any remainder under NT$50 earns nothing and is not combined with other orders. Orders placed without signing in do not earn Cat Treats. Buying prepaid vouchers earns nothing at the time of purchase; when you use them, the price you paid for each paid voucher counts toward that order. Free vouchers do not count.",
          "You can redeem Cat Treats for coupons; the Cat Treats that expire soonest are used first, and Cat Treats spent on a redemption cannot be returned. A redeemed coupon is valid for 90 days from the day you redeem it, or until the coupon's own end date if that is earlier. While you can still cancel a scheduled order yourself, the Cat Treats it earned can only be redeemed once we start making it. Cat Treats cannot be exchanged for cash or transferred to anyone else.",
          "Each batch of Cat Treats is valid for one year: it expires at the end of the same month and day of the following year as the day it was earned (Taiwan time), or at the end of February 28 if it was earned on February 29. Cat Treats not used by then expire automatically. We email you a reminder within 30 days before they expire; not receiving a reminder does not change the expiry date.",
          "If an order is cancelled or refunded, we take back the Cat Treats it earned (in proportion to the amount for a partial refund). If you have already used them, the same number is deducted from your current or future Cat Treats. When you delete your Account, any unused Cat Treats are deleted with it.",
        ],
      },
      {
        id: "member-tiers",
        heading: "9. Member tiers",
        paragraphs: [
          "Your member tier is based on the Cat Treats you earned from orders in the last 12 months (minus any taken back after a cancellation or refund). Manual adjustments by a store do not count, and Cat Treats spent on coupons do not affect your tier. The thresholds are:",
        ],
        bullets: [
          "Kitten: the starting tier for new members.",
          "Young Cat: 40 Cat Treats to reach it, 40 to renew it.",
          "Grown Cat: 100 Cat Treats to reach it, 60 to renew it.",
          "Cat Alien: 200 Cat Treats to reach it, 100 to renew it.",
          "You move up as soon as you reach a higher tier’s threshold, and the new tier lasts one year from that day (its expiry date is calculated the same way as for Cat Treats).",
          "When your tier expires, we count the Cat Treats you earned from the day after you got or last renewed the tier through the expiry date. The tier renews for another year if they meet its renewal threshold, moves up if they meet the threshold to reach a higher tier, and otherwise moves down one tier. Moving down does not take away any Cat Treats.",
          "If Cat Treats taken back after a cancellation or refund bring you below the threshold by which you reached or renewed your tier, your tier is reassessed based on the remaining total.",
          "Tier gifts: the first time you reach Young Cat, Grown Cat or Cat Alien, you get one 12oz drink coupon for each. When you later renew the same tier or return to it after moving down, Cat Alien gets one 12oz drink coupon, Grown Cat gets one NT$50 coupon, and Young Cat gets no further gift. Each tier’s gift is given at most once every 12 months.",
          "Tier gifts are valid for 90 days from the day they are issued. While you can still cancel a scheduled order yourself, tier gifts it earned can only be used once we start making it. If a cancellation or refund lowers your tier, unused tier gifts are taken back.",
          "Any other tier benefits are as announced in the Service at the time. Member tiers cannot be transferred.",
        ],
      },
      {
        id: "order-feedback",
        heading: "10. Order feedback",
        paragraphs: [
          "After an order is completed, the person who placed it can leave a rating (1 to 5), a comment (up to 1,000 characters), and whether they liked each item, and can edit it within 7 days of first submitting it.",
          "Order feedback is only available to the store that handled the order and to us; it is not shown publicly. The store can reply to your feedback and edit or delete its reply. When the store replies, we email you at the address on the order.",
          "You keep the copyright in your feedback and grant us and the store a free license to use it to provide, maintain, and improve the Service and our food and drinks, such as reading and replying to it and including it in internal reports like item preferences. We will not make your feedback public without your consent.",
          "Do not post feedback that is unlawful, infringes the rights of others (including copyright, reputation, and privacy), harasses anyone, or advertises anything unrelated to the order. If you do, we may restrict your Account or your use of the Service as described in section 2.",
        ],
      },
      {
        id: "acceptable-use",
        heading: "11. Acceptable use",
        paragraphs: ["You agree not to:"],
        bullets: [
          "Interfere with or disrupt the Service (e.g., scraping, brute-force login attempts, or malware).",
          "Impersonate others, provide false information, or help others violate these Terms.",
          "Engage in unlawful, infringing, fraudulent, harassing, hateful, or otherwise harmful conduct.",
          "Access, collect, or use data from the Service without authorization.",
        ],
      },
      {
        id: "ip",
        heading: "12. Intellectual property",
        paragraphs: [
          "The Service and Content are owned by us or our licensors and are protected by intellectual property laws.",
          "We grant you a limited, revocable, non-exclusive, non-transferable license to use the Service for personal use only. Except as expressly permitted, you may not copy, modify, distribute, or otherwise exploit the Content.",
        ],
      },
      {
        id: "third-party",
        heading: "13. Third-party services",
        paragraphs: [
          "The Service may rely on third-party services (such as payments, analytics, or maps) or include external links. Those third parties are responsible for their own services and policies.",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "14. Disclaimers and limitation of liability",
        paragraphs: [
          "The Service is provided “as is”. We do not guarantee uninterrupted or error-free operation or fitness for a particular purpose.",
          "To the maximum extent permitted by law, we are not liable for indirect, incidental, special, consequential, or punitive damages (including loss of profits or data). Our liability for direct damages is limited to the amount you actually paid for the relevant transaction, unless mandatory law provides otherwise.",
        ],
      },
      {
        id: "changes-termination",
        heading: "15. Changes, termination, and misc.",
        paragraphs: [
          "We may update these Terms for operational, legal, or security reasons and post updates on this page. Continued use after updates means you accept the updated Terms.",
          "If any part of these Terms is held invalid, the remainder remains in effect.",
          "These Terms are governed by the laws of Taiwan (R.O.C.). Disputes will be submitted to the Taipei District Court as the court of first instance, unless mandatory law provides otherwise.",
        ],
      },
    ],
    contact:
      "If you have questions about these Terms, please email contact@birucoffee.com or contact us at our stores.",
  },
  [LocaleEnum.Ja]: {
    title: "Biru Coffee 利用規約",
    lastUpdated: "最終更新日：2027/01/01",
    intro:
      "本利用規約（「本規約」）は、Biru Coffee のウェブサイト、モバイル画面および関連サービス（総称して「本サービス」）の利用に適用されます。アカウント作成、ログイン、注文、その他本サービスを利用することで、本規約に同意したものとみなされます。",
    tocTitle: "目次",
    sections: [
      {
        id: "definitions",
        heading: "1. 用語の定義",
        paragraphs: ["本規約における主な用語は次のとおりです。"],
        bullets: [
          "「当社」：碧露咖啡有限公司（Biru Coffee）および本サービス運営に必要な範囲での関係会社・委託先を指します。",
          "「お客様」：本サービスを利用する方を指します。",
          "「アカウント」：ログインや注文、情報管理に使用する会員アカウントを指します。",
          "「コンテンツ」：本サービス上の文章、画像、ロゴ、UI、ソフトウェア、データ等を指します。",
        ],
      },
      {
        id: "eligibility-account",
        heading: "2. 利用資格とアカウント",
        paragraphs: [
          "適用法令により本サービスを利用できる能力を有すること、または必要に応じて保護者等の同意を得ていることが必要です。",
          "正確かつ最新の情報を提供し、認証情報を適切に管理してください。不正利用の疑いがある場合は速やかにご連絡ください。",
          "当社は安全確保、規約違反、技術上または法的理由により、アカウントや本サービスの利用を制限・停止・終了することがあります。",
        ],
      },
      {
        id: "orders-payments",
        heading: "3. 注文・決済・返金",
        paragraphs: [
          "本サービスは、店舗状況や画面表示に応じて、店頭お持ち帰り、オンライン受取、店内利用等の注文形態を提供する場合があります。",
          "在庫切れ、システム不具合、リスク取引の疑い等がある場合、当社は注文を取消し、または受領を拒否することがあります。",
          "価格、商品、オプション、税金および手数料（該当する場合）は決済画面の表示が優先され、予告なく変更されることがあります。",
          "決済は第三者決済事業者により処理される場合があります。お客様は当該事業者の規約に同意し、当社はカード番号等の機微情報を保存・処理しません。",
          "受け取り時間を予約し、クレジットカードまたは Apple Pay でお支払いのオンライン注文は、店舗が調理を始める前であればお客様ご自身でキャンセルでき、全額返金されます。キャンセルの期限は注文ページの表示に従います。その他の注文は店舗にお問い合わせください。",
          "キャンセル、変更、返金の可否は注文形態や調理状況により異なります。法令または店舗方針に基づき返金可能な場合、原決済手段等の合理的な方法で処理します。",
          "飲食物は腐敗しやすく保存期間が短い商品のため、台湾の「通訊交易解除權合理例外情事適用準則」第 2 条により、「消費者保護法」第 19 条の 7 日間の解除権は適用されません。店舗が調理を始めた後は、ご自身でキャンセルできません。商品に不備などがある場合は、店舗にお問い合わせください。",
        ],
      },
      {
        id: "pickup-dinein",
        heading: "4. 受け取り・来店・不測の事態",
        paragraphs: [
          "受け取り時刻は目安であり、混雑、天候、店舗状況等により変動する場合があります。",
          "品質維持のため、通知後は合理的な時間内にお受け取りください。遅延により品質が低下する場合があります。",
          "受け取り情報が不十分、または連絡不能の場合、遅延・提供不可となることがあります。法令で認められる範囲で、その結果はお客様の負担となります。",
        ],
      },
      {
        id: "reservations",
        heading: "5. オンライン予約",
        paragraphs: [
          "会員はログインのうえ、30 日先まで、開始の 2 時間前までオンラインで予約できます。同じ店舗での予約は 1 日 1 件、まだ始まっていない予約は同時に 2 件までです。",
        ],
        bullets: [
          "お席：予約の成立時にテーブル番号を決め、メールでお知らせします。店舗の都合でテーブルを変更する場合は、改めてお知らせします。",
          "ご利用時間：お一人の場合は時間制限なしですが、席に予約が入っているときは別の空席への移動をお願いすることがあります。2 名以上のお席は 2 時間のご利用です。",
          "遅刻：お席は予約時間の 10 分後まで確保します。それ以降は、スタッフが確認のうえお席を開放することがあります。",
          "変更とキャンセル：変更は開始の 2 時間前まで、キャンセルは開始の 10 分後までご自身で行えます。",
          "無断キャンセルの記録：連絡なしの不来店は 1 回、開始の 1 時間前を過ぎてからのキャンセルは 0.5 回として記録します。12 か月以内に 2 回に達するとオンライン予約を 1 か月、3 回以上に達するとそのつど 3 か月停止します。順番待ちと注文には影響しません。記録に誤りがある場合は、店舗にお問い合わせください。",
          "臨時休業：臨時休業で店舗が予約をキャンセルする場合はメールでお知らせし、無断キャンセルには数えません。",
        ],
      },
      {
        id: "promotions",
        heading: "6. クーポン・特典・キャンペーン",
        paragraphs: [
          "クーポン、景品等のキャンペーンを実施する場合があります。条件、期限、上限等は各案内または決済画面に従います。",
          "特段の記載がない限り、特典は現金化・譲渡不可で、併用できない場合があります。不正利用が疑われる場合、当社は特典の取消し等を行えます。",
          "新規登録特典など一部の新規のお客様向け特典は、先に LINE アカウントを連携して認証する必要があります。1つの LINE アカウントは、12か月間に1つの会員アカウントでのみご利用いただけます。",
          "お友だち紹介：会員は初回のご購入前に1回だけ、ほかの会員の紹介コードを入力して初回クーポンを受け取れます。ご自身の紹介コードは使えません。紹介された方が初回の注文でそのクーポンを使い、商品を受け取ると、紹介した方に案内ページに記載の特典を付与します。その注文がキャンセルまたは全額返金された場合、特典は取り消し、使用済みのねこ缶は現在または今後のねこ缶から差し引きます。特典は毎月の回数に上限があり、上限を超えた分は後から付与しません。",
          "1回の注文が条件金額に達して獲得したクーポンは、その注文がキャンセルまたは返金された場合や、一部返金によりお支払い額が条件金額を下回った場合、未使用であれば回収します。使用済みのクーポンは回収しません。",
        ],
      },
      {
        id: "prepaid-vouchers",
        heading: "7. 前売り券",
        paragraphs: [
          "前売り券は碧露咖啡有限公司（Biru Coffee）が発行します。1枚あたりの販売価格を額面とし、1枚につきプランで指定された商品1点と交換できます。購入日と有料券の番号は、会員アカウントの「マイ券」で確認できます。",
        ],
        bullets: [
          "使い方：ログインのうえ、お会計画面で使用枚数を選んでください。プランと「マイ券」に記載の店舗で利用できます。1枚で商品1点の基本価格を支払えます。有料のカスタマイズやトッピングは別途お支払いください。ほかの商品への変更はできません。",
          "有効期限：前売り券に有効期限はありません。",
          "特典券：プランに付く特典券の使い方は有料券と同じですが、返金の対象外で、ドリンクと交換する際のマイカップ割引も適用されません。",
          "マイカップ：有料券でドリンクと交換し、マイカップを持参された場合、マイカップ割引はまず同じ注文から差し引きます。値引きできる金額がない場合は、同額のクーポンを会員アカウントに追加します。",
          "履行保証：お支払い代金は、緑界科技股份有限公司（ECPay）のチケットサービスを通じて永豊商業銀行が保管し、前売り券の目的にのみ使用されます。保管期間は販売日から1年以上で、期限は「マイ券」で確認できます。保管期間の終了後も、未使用の前売り券について当社は交換と返金の責任を負います。",
          "返金：理由を問わず、いつでも返金を申請できます。複数セットをまとめて購入した場合は、一部のセットだけの返金もできます。申請いただいたセットに含まれる未使用の有料券すべてを、購入価格の全額で、手数料なしでお支払いのクレジットカードに返金します。カードへの返金ができない場合は、ほかの合理的な方法で返金します。使用済みの券は1枚あたりの購入価格で計算します。返金後、同じセットの未使用の特典券は無効になります。ほかのセットの券に影響はありません。例えば、1枚 120 台湾ドル、合計 600 台湾ドルで「5枚購入で1枚プレゼント」を1セット購入した場合、1枚使用後の返金額は 480 台湾ドル、3枚使用後は 240 台湾ドルです。有料券を5枚とも使用した後は返金できる金額はありませんが、未使用の特典券は引き続き使えます。",
          "申請方法：注文番号を添えて contact@birucoffee.com までご連絡いただくか、店舗スタッフに取り次ぎをお申し付けください。ご利用に関するお問い合わせも同じ方法で承ります。",
          "アカウントの削除：前売り券は会員アカウントに保存されています。アカウントを削除する前に、使い切るか返金を申請してください。",
        ],
      },
      {
        id: "cat-treats",
        heading: "8. ねこ缶",
        paragraphs: [
          "ねこ缶は Biru Coffee の会員ポイントです。会員としてログインして注文し、お支払いが完了すると、決済画面に表示された数のねこ缶を獲得できます。注文ごとに割引後の金額で計算し、50 台湾ドルにつき 1 個です。50 台湾ドルに満たない分は加算されず、他の注文とも合算しません。ログインせずに行った注文ではねこ缶は貯まりません。前売り券は購入時にはねこ缶が付かず、券を使ったときに、使用した有料券の購入価格がその注文の金額に加算されます。特典券は加算されません。",
          "ねこ缶はクーポンと交換でき、交換時は有効期限の早いものから使われます。交換に使ったねこ缶は返還できません。交換したクーポンは交換日から 90 日間有効で、クーポンにより早い期限がある場合はその期限が優先されます。予約注文をご自身でキャンセルできる間は、その注文で獲得したねこ缶は調理が始まるまで交換に使えません。ねこ缶は現金と交換できず、他の方に譲渡することもできません。",
          "ねこ缶は獲得ごとに有効期間 1 年で、獲得日（台湾時間）の翌年の同じ月日の終わりに失効します。2 月 29 日に獲得したものは翌年 2 月 28 日の終わりに失効します。期限までに使わなかったねこ缶は自動的に失効します。失効の 30 日前以内にメールでお知らせしますが、お知らせが届かなくても有効期限は変わりません。",
          "注文がキャンセルまたは返金された場合、その注文で付与したねこ缶を回収します（一部返金の場合は返金の割合に応じて回収します）。すでに使用済みの場合は、お持ちのねこ缶または今後獲得するねこ缶から差し引きます。アカウントを削除すると、未使用のねこ缶も削除されます。",
        ],
      },
      {
        id: "member-tiers",
        heading: "9. 会員ランク",
        paragraphs: [
          "会員ランクは、直近 12 か月に注文で獲得したねこ缶（キャンセルまたは返金で回収された分を除く）で決まります。店舗による手動調整分は含まれず、クーポンとの交換に使ったねこ缶もランクに影響しません。各ランクの基準は次のとおりです。",
        ],
        bullets: [
          "子猫：新規会員の最初のランク。",
          "若猫：ランクアップはねこ缶 40 個、更新は 40 個。",
          "成猫：ランクアップはねこ缶 100 個、更新は 60 個。",
          "ネコ星人：ランクアップはねこ缶 200 個、更新は 100 個。",
          "上位ランクのランクアップ基準に達した時点でランクアップし、新しいランクはその日から 1 年間有効です（有効期限の計算方法はねこ缶と同じです）。",
          "ランクの有効期限が来たとき、ランクの獲得または前回の更新の翌日から有効期限の日までに獲得したねこ缶で判定します。現在のランクの更新基準を満たしていれば 1 年間更新され、上位ランクのランクアップ基準を満たしていればランクアップし、更新基準を満たしていなければ 1 ランク下がります。ランクが下がってもねこ缶は減りません。",
          "キャンセルまたは返金によるねこ缶の回収で、現在のランクの獲得または更新に必要な基準を下回った場合は、回収後の獲得数でランクを判定し直します。",
          "ランク特典：若猫・成猫・ネコ星人に初めて達したとき、それぞれ 12oz ドリンククーポンを 1 枚進呈します。その後、同じランクを更新したとき、または下がったあとに同じランクへ戻ったときは、ネコ星人に 12oz ドリンククーポンを 1 枚、成猫に 50 台湾ドルの割引クーポンを 1 枚進呈し、若猫には進呈しません。同じランクの特典は 12 か月に 1 回までです。",
          "ランク特典は発行日から 90 日間有効です。予約注文をご自身でキャンセルできる間は、その注文で獲得したランク特典は調理が始まるまで使えません。キャンセルまたは返金でランクが下がった場合、未使用のランク特典は回収します。",
          "ランクのその他の特典（ある場合）は、その時点で本サービスにて案内する内容に従います。会員ランクは譲渡できません。",
        ],
      },
      {
        id: "order-feedback",
        heading: "10. 注文へのコメント",
        paragraphs: [
          "注文が完了すると、注文した方はその注文に評価（1〜5）、コメント（1,000 文字まで）、各商品の好みを残すことができ、最初の送信から 7 日以内であれば修正できます。",
          "注文へのコメントは、その注文を受けた店舗と当社だけが閲覧でき、公開されません。店舗はコメントに返信し、返信を修正・削除できます。店舗が返信すると、注文に登録されたメールアドレスにお知らせを送ります。",
          "コメントの著作権はお客様に留保されます。お客様は、当社および当該店舗が、本サービスおよび商品の提供・維持・改善の範囲内（閲覧と返信、商品の好みなどの社内向け運営レポートへの集計等）で、無償でこれを利用することを許諾するものとします。お客様の同意なくコメントを公開することはありません。",
          "違法な内容、他者の権利（著作権、名誉、プライバシーを含みます）を侵害する内容、嫌がらせ、注文と無関係な広告をコメントに投稿しないでください。違反があった場合、当社は第 2 条に基づきアカウントまたは本サービスの利用を制限することがあります。",
        ],
      },
      {
        id: "acceptable-use",
        heading: "11. 禁止事項",
        paragraphs: ["お客様は以下の行為をしないものとします。"],
        bullets: [
          "スクレイピングや不正アクセス等により本サービスを妨害・過負荷にする行為。",
          "なりすまし、虚偽情報の提供、または第三者による違反の助長。",
          "違法、侵害、詐欺、嫌がらせ、その他不適切な行為。",
          "権限なく本サービスまたは他の利用者の情報へアクセス・収集・利用する行為。",
        ],
      },
      {
        id: "ip",
        heading: "12. 知的財産権",
        paragraphs: [
          "本サービスおよびコンテンツに関する知的財産権は当社またはライセンサーに帰属します。",
          "当社は、個人利用に限り、撤回可能・非独占・譲渡不可の限定的利用許諾を付与します。明示的に許可されない限り、複製、改変、配布等はできません。",
        ],
      },
      {
        id: "third-party",
        heading: "13. 第三者サービス",
        paragraphs: [
          "本サービスは第三者サービス（決済、分析、地図等）を利用する場合があります。第三者のサービス内容は各社の規約・方針に従います。",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "14. 免責および責任制限",
        paragraphs: [
          "本サービスは現状有姿で提供されます。当社は中断や不具合がないこと等を保証しません。",
          "法令で許される最大限の範囲で、間接損害・特別損害等について当社は責任を負いません。当社の直接損害に対する責任は、当該取引でお客様が実際に支払った金額を上限とします（強行法規がある場合を除きます）。",
        ],
      },
      {
        id: "changes-termination",
        heading: "15. 改定・終了・その他",
        paragraphs: [
          "当社は運営上・法令上・安全上の必要に応じて本規約を変更し、本ページに掲載します。変更後の利用継続により、変更に同意したものとみなされます。",
          "本規約の一部が無効となっても、残りは有効に存続します。",
          "本規約は台湾（中華民国）法に準拠し、紛争は台北地方法院を第一審の合意管轄裁判所とします（強行法規がある場合を除きます）。",
        ],
      },
    ],
    contact:
      "本規約に関するお問い合わせは、contact@birucoffee.com までメールでお送りいただくか、店舗までご連絡ください。",
  },
  [LocaleEnum.Ko]: {
    title: "Biru Coffee 서비스 이용약관",
    lastUpdated: "최종 업데이트: 2027/01/01",
    intro:
      "본 이용약관(“본 약관”)은 Biru Coffee 웹사이트, 모바일 인터페이스 및 관련 서비스(총칭 “본 서비스”) 이용에 적용됩니다. 계정 생성, 로그인, 주문 또는 기타 방식으로 본 서비스를 이용하는 경우 본 약관에 동의한 것으로 간주됩니다.",
    tocTitle: "목차",
    sections: [
      {
        id: "definitions",
        heading: "1. 용어 정의",
        paragraphs: ["본 약관에서 사용되는 주요 용어는 다음과 같습니다."],
        bullets: [
          "“당사” 또는 “Biru Coffee”: 본 서비스를 운영하는 碧露咖啡有限公司(Biru Coffee) 및 필요한 범위의 관계사/위탁사를 의미합니다.",
          "“이용자”: 본 서비스를 이용하는 자를 의미합니다.",
          "“계정”: 로그인, 주문, 정보 관리를 위해 등록한 회원 계정을 의미합니다.",
          "“콘텐츠”: 본 서비스의 텍스트, 이미지, 로고, UI, 소프트웨어, 데이터 등을 의미합니다.",
        ],
      },
      {
        id: "eligibility-account",
        heading: "2. 이용 자격 및 계정",
        paragraphs: [
          "관련 법령상 본 서비스를 이용할 수 있는 능력이 있어야 하며, 필요한 경우 보호자/법정대리인의 동의를 받아야 합니다.",
          "정확하고 최신의 정보를 제공하고, 로그인 정보를 안전하게 관리해 주세요. 무단 사용이 의심되면 즉시 당사에 알려 주세요.",
          "당사는 보안, 약관 위반, 기술 또는 법적 사유로 계정 또는 본 서비스 접근을 제한·중단·종료할 수 있습니다.",
        ],
      },
      {
        id: "orders-payments",
        heading: "3. 주문·결제·환불",
        paragraphs: [
          "본 서비스는 매장 및 결제 화면 표시 기준으로 매장 포장, 온라인 픽업, 매장 식사 등 다양한 주문 방식을 제공할 수 있습니다.",
          "품절, 시스템 문제, 위험 거래 의심 등 사유가 있는 경우 당사는 주문을 취소하거나 수락을 거부할 수 있습니다.",
          "가격, 상품, 옵션, 세금 및 수수료(해당 시)는 결제 화면 표시를 기준으로 하며, 수시로 변경될 수 있습니다.",
          "결제는 제3자 결제사가 처리할 수 있습니다. 이용자는 해당 결제사의 약관을 준수하며, 당사는 카드번호 등 민감 결제정보를 저장·처리하지 않습니다.",
          "픽업 시간을 예약하고 신용카드 또는 Apple Pay로 결제한 온라인 픽업 주문은 매장에서 조리를 시작하기 전이라면 직접 취소할 수 있으며 전액 환불됩니다. 취소 가능한 시각은 주문 페이지에 표시된 시각을 따릅니다. 그 외의 주문은 매장에 문의해 주세요.",
          "취소, 변경, 환불 가능 여부는 주문 유형 및 제조 진행 상태에 따라 달라질 수 있습니다. 법령 또는 매장 정책상 허용되는 경우 원 결제수단 또는 합리적인 방식으로 처리됩니다.",
          "음식과 음료는 부패하기 쉽고 보존 기간이 짧은 상품이므로 대만 「통신거래 해제권 합리적 예외 상황 적용 준칙」(通訊交易解除權合理例外情事適用準則) 제2조에 따라 「소비자보호법」 제19조의 7일 해제권이 적용되지 않습니다. 매장에서 조리를 시작한 후에는 직접 취소할 수 없습니다. 음식에 문제가 있으면 매장에 문의해 주세요.",
        ],
      },
      {
        id: "pickup-dinein",
        heading: "4. 픽업 및 매장 이용",
        paragraphs: [
          "픽업 시간은 예상치이며, 혼잡 시간대, 교통, 날씨, 매장 운영 상황에 따라 달라질 수 있습니다.",
          "품질 유지를 위해 안내 후 합리적인 시간 내에 픽업해 주세요. 지연 시 품질 저하 또는 제공 불가가 발생할 수 있습니다.",
          "제공하신 픽업 정보가 불완전하거나 연락이 불가한 경우 지연 또는 제공 실패가 발생할 수 있으며, 법령상 달리 요구되지 않는 한 그로 인한 손해는 이용자 부담입니다.",
        ],
      },
      {
        id: "reservations",
        heading: "5. 온라인 예약",
        paragraphs: [
          "회원은 로그인 후 30일 이내, 시작 2시간 전까지 온라인으로 예약할 수 있습니다. 같은 매장은 하루 1건, 아직 시작하지 않은 예약은 동시에 2건까지 가능합니다.",
        ],
        bullets: [
          "테이블: 예약이 완료되면 테이블 번호를 정해 이메일로 알려 드립니다. 매장 사정으로 테이블을 변경해야 하면 다시 안내해 드립니다.",
          "이용 시간: 1명은 시간 제한이 없지만, 좌석에 예약이 있으면 다른 빈자리로 옮겨 달라고 부탁드릴 수 있습니다. 2명 이상은 테이블을 2시간 동안 이용할 수 있습니다.",
          "지각: 테이블은 예약 시간 10분 후까지 맡아 둡니다. 이후에는 직원이 확인한 뒤 테이블을 비울 수 있습니다.",
          "변경 및 취소: 시작 2시간 전까지 직접 변경할 수 있으며, 시작 10분 후까지 직접 취소할 수 있습니다.",
          "노쇼 기록: 연락 없이 오지 않으면 1회, 시작 1시간 전 이후에 취소하면 0.5회로 기록합니다. 12개월 안에 2회가 되면 온라인 예약이 1개월, 3회 이상이면 매번 3개월 중지됩니다. 현장 대기와 주문에는 영향이 없습니다. 기록에 오류가 있으면 매장에 문의해 주세요.",
          "임시 휴무: 임시 휴무로 매장이 예약을 취소하면 이메일로 알려 드리며, 노쇼에 포함하지 않습니다.",
        ],
      },
      {
        id: "promotions",
        heading: "6. 프로모션 및 혜택",
        paragraphs: [
          "당사는 쿠폰, 증정품 등 프로모션을 제공할 수 있습니다. 적용 조건, 기간, 한도 등은 안내 또는 결제 화면을 따릅니다.",
          "별도 명시가 없는 한 현금화·양도 불가이며, 중복 사용이 제한될 수 있습니다. 오남용 또는 위반이 확인되면 혜택을 취소할 수 있습니다.",
          "가입 축하 쿠폰 등 일부 신규 고객 혜택은 먼저 LINE 계정을 연결하여 인증해야 합니다. LINE 계정 하나는 12개월 동안 회원 계정 하나에만 사용할 수 있습니다.",
          "친구 추천: 회원은 첫 구매 전에 다른 회원의 추천 코드를 한 번 입력하고 첫 주문 쿠폰을 받을 수 있으며, 자신의 추천 코드는 사용할 수 없습니다. 추천받은 회원이 첫 주문에 그 쿠폰을 쓰고 상품을 받으면 추천한 회원에게 안내 페이지에 표시된 보상을 지급합니다. 그 주문이 취소되거나 전액 환불되면 보상을 회수하며, 이미 사용한 고양이 캔은 현재 또는 이후에 받는 고양이 캔에서 차감합니다. 보상은 매월 횟수 제한이 있으며, 넘은 만큼은 나중에 지급하지 않습니다.",
          "1회 주문이 기준 금액에 도달하여 받은 쿠폰은 해당 주문이 취소 또는 환불되거나 부분 환불로 결제 금액이 기준 금액보다 낮아진 경우, 사용하지 않았다면 회수합니다. 이미 사용한 쿠폰은 회수하지 않습니다.",
        ],
      },
      {
        id: "prepaid-vouchers",
        heading: "7. 선불권",
        paragraphs: [
          "선불권은 碧露咖啡有限公司(Biru Coffee)가 발행합니다. 1장당 판매 가격이 액면가이며, 1장으로 상품에 지정된 메뉴 1개를 교환할 수 있습니다. 구매일과 유료 선불권의 번호는 회원 계정의 '내 쿠폰·선불권'에서 확인할 수 있습니다.",
        ],
        bullets: [
          "사용 방법: 로그인한 뒤 결제 화면에서 사용할 수량을 선택하세요. 상품과 '내 쿠폰·선불권'에 표시된 매장에서 사용할 수 있습니다. 1장으로 메뉴 1개의 기본 가격을 결제하며, 추가 요금이 있는 옵션은 따로 결제합니다. 다른 메뉴로 바꿀 수 없습니다.",
          "사용 기한: 선불권에는 사용 기한이 없습니다.",
          "증정권: 상품에 포함된 증정권은 유료 선불권과 같은 방법으로 사용하지만, 환불되지 않으며 음료 교환 시 개인 컵 할인도 적용되지 않습니다.",
          "개인 컵: 유료 선불권으로 음료를 교환하면서 개인 컵을 가져오시면 개인 컵 할인을 먼저 같은 주문에서 할인합니다. 할인할 금액이 없으면 같은 금액의 쿠폰을 회원 계정에 넣어 드립니다.",
          "이행 보증: 결제하신 금액은 ECPay(綠界科技股份有限公司)의 선불권 서비스를 통해 융펑상업은행(Bank SinoPac)이 보관하며 선불권 용도로만 사용됩니다. 보관 기간은 판매일부터 1년 이상이고, 종료일은 '내 쿠폰·선불권'에서 확인할 수 있습니다. 보관 기간이 끝난 뒤에도 사용하지 않은 선불권의 교환과 환불은 당사가 책임집니다.",
          "환불: 이유와 관계없이 언제든지 환불을 신청할 수 있습니다. 여러 세트를 한 번에 구매한 경우 일부 세트만 환불할 수 있습니다. 신청하신 세트에서 사용하지 않은 유료 선불권 전부를 구매 금액 전액으로, 수수료 없이 결제한 신용카드로 환불합니다. 신용카드로 환불할 수 없으면 다른 합리적인 방법으로 돌려드립니다. 사용한 선불권은 장당 구매 가격으로 계산합니다. 환불 후 같은 세트의 사용하지 않은 증정권은 무효가 되며, 다른 세트의 선불권에는 영향이 없습니다. 예를 들어 장당 120대만달러, 총 600대만달러에 ‘5장 구매 시 1장 증정’ 한 세트를 구매한 경우, 1장을 사용한 뒤 환불하면 480대만달러, 3장을 사용한 뒤 환불하면 240대만달러를 돌려드립니다. 유료 선불권 5장을 모두 사용한 뒤에는 환불할 금액이 없으며, 사용하지 않은 증정권은 계속 사용할 수 있습니다.",
          "신청 방법: 주문 번호를 적어 contact@birucoffee.com으로 보내 주시거나 매장 직원에게 전달을 요청해 주세요. 이용 중 궁금한 점도 같은 방법으로 문의하실 수 있습니다.",
          "계정 삭제: 선불권은 회원 계정에 보관되므로, 계정을 삭제하기 전에 모두 사용하거나 환불을 신청해 주세요.",
        ],
      },
      {
        id: "cat-treats",
        heading: "8. 고양이 캔",
        paragraphs: [
          "고양이 캔은 Biru Coffee의 회원 포인트입니다. 회원으로 로그인하여 주문하고 결제를 완료하면 결제 화면에 표시된 수만큼 고양이 캔이 적립됩니다. 주문별로 할인 후 금액을 따로 계산해 50대만달러당 1개가 적립되며, 50대만달러 미만의 나머지는 적립되지 않고 다른 주문과 합산하지 않습니다. 로그인하지 않고 한 주문에는 고양이 캔이 적립되지 않습니다. 선불권은 구매할 때는 고양이 캔이 적립되지 않으며, 선불권을 사용할 때 사용한 유료 선불권의 구매 가격이 해당 주문 금액에 포함됩니다. 증정권은 포함되지 않습니다.",
          "고양이 캔은 쿠폰으로 교환할 수 있으며, 교환 시 소멸일이 가장 빠른 고양이 캔부터 차감됩니다. 교환에 사용한 고양이 캔은 돌려받을 수 없습니다. 교환한 쿠폰은 교환일로부터 90일간 유효하며, 쿠폰에 더 이른 기한이 있으면 그 기한을 따릅니다. 예약 주문을 직접 취소할 수 있는 동안에는 그 주문으로 받은 고양이 캔을 조리가 시작된 후에만 교환할 수 있습니다. 고양이 캔은 현금으로 바꾸거나 다른 사람에게 양도할 수 없습니다.",
          "고양이 캔은 적립분마다 1년간 유효하며, 적립일(대만 시간) 다음 해의 같은 월·일이 끝날 때 소멸합니다. 2월 29일에 적립한 경우 다음 해 2월 28일이 끝날 때 소멸합니다. 기한까지 사용하지 않은 고양이 캔은 자동으로 소멸합니다. 소멸 전 30일 이내에 이메일로 안내해 드리며, 안내를 받지 못해도 소멸일은 바뀌지 않습니다.",
          "주문이 취소되거나 환불되면 해당 주문으로 적립된 고양이 캔을 회수합니다(부분 환불은 환불 비율에 따라 회수). 이미 사용한 경우에는 보유 중이거나 이후 적립되는 고양이 캔에서 차감합니다. 계정을 삭제하면 사용하지 않은 고양이 캔도 함께 삭제됩니다.",
        ],
      },
      {
        id: "member-tiers",
        heading: "9. 회원 등급",
        paragraphs: [
          "회원 등급은 최근 12개월간 주문으로 적립한 고양이 캔(취소나 환불로 회수된 부분 제외)으로 정해집니다. 매장의 수동 조정분은 포함되지 않으며, 쿠폰 교환에 사용한 고양이 캔도 등급에 영향을 주지 않습니다. 등급별 기준은 다음과 같습니다.",
        ],
        bullets: [
          "아기 고양이: 신규 회원의 시작 등급.",
          "어린 고양이: 등급 상승 시 고양이 캔 40개, 연장 시 40개.",
          "어른 고양이: 등급 상승 시 고양이 캔 100개, 연장 시 60개.",
          "냥별인: 등급 상승 시 고양이 캔 200개, 연장 시 100개.",
          "상위 등급의 상승 기준에 도달하면 즉시 등급이 올라가며, 새 등급은 그날부터 1년간 유효합니다(만료일 계산 방식은 고양이 캔과 같습니다).",
          "등급이 만료될 때 등급을 받거나 마지막으로 연장한 다음 날부터 만료일까지 적립한 고양이 캔으로 판정합니다. 현재 등급의 연장 기준을 충족하면 1년 연장되고, 상위 등급의 상승 기준을 충족하면 등급이 올라가며, 연장 기준을 충족하지 못하면 한 등급 내려갑니다. 등급이 내려가도 고양이 캔은 줄지 않습니다.",
          "취소나 환불로 고양이 캔이 회수되어 현재 등급을 받거나 연장하는 데 필요한 기준에 미달하게 되면 회수 후 적립량으로 등급을 다시 정합니다.",
          "등급 선물: 어린 고양이, 어른 고양이, 냥별인에 처음 오를 때 각각 12oz 음료 쿠폰을 1장 드립니다. 이후 같은 등급을 연장하거나 내려갔다가 다시 오르면 냥별인은 12oz 음료 쿠폰 1장, 어른 고양이는 50대만달러 할인 쿠폰 1장을 드리며, 어린 고양이는 추가 선물이 없습니다. 같은 등급의 선물은 12개월에 한 번만 드립니다.",
          "등급 선물은 발급일로부터 90일간 유효합니다. 예약 주문을 직접 취소할 수 있는 동안에는 그 주문으로 받은 등급 선물을 조리가 시작된 후에만 사용할 수 있습니다. 취소나 환불로 등급이 내려가면 사용하지 않은 등급 선물은 회수합니다.",
          "등급의 다른 혜택(있는 경우)은 당시 본 서비스에서 안내하는 내용을 따릅니다. 회원 등급은 양도할 수 없습니다.",
        ],
      },
      {
        id: "order-feedback",
        heading: "10. 주문 의견",
        paragraphs: [
          "주문이 완료되면 주문한 사람은 해당 주문에 평점(1~5), 댓글(최대 1,000자), 품목별 선호를 남길 수 있으며, 처음 제출한 후 7일 이내에 수정할 수 있습니다.",
          "주문 의견은 해당 주문을 처리한 매장과 당사만 볼 수 있으며 공개되지 않습니다. 매장은 의견에 답글을 달고 답글을 수정하거나 삭제할 수 있으며, 매장이 답글을 달면 주문에 기재된 이메일로 알려 드립니다.",
          "의견 내용의 저작권은 이용자에게 있으며, 이용자는 당사와 해당 매장이 본 서비스와 메뉴의 제공·유지·개선 범위에서(예: 확인 및 답글, 품목 선호 등 내부 운영 보고서로의 집계) 이를 무상으로 이용하도록 허락합니다. 이용자의 동의 없이 의견을 공개하지 않습니다.",
          "불법적인 내용, 타인의 권리(저작권, 명예, 사생활 포함)를 침해하는 내용, 괴롭힘, 주문과 무관한 광고를 의견에 게시하지 마세요. 위반 시 당사는 제2조에 따라 계정 또는 본 서비스 이용을 제한할 수 있습니다.",
        ],
      },
      {
        id: "acceptable-use",
        heading: "11. 금지행위",
        paragraphs: ["이용자는 다음 행위를 하지 않습니다."],
        bullets: [
          "스크래핑, 무차별 로그인 시도, 악성코드 배포 등으로 본 서비스를 방해하거나 과부하를 유발하는 행위.",
          "타인 사칭, 허위 정보 제공, 또는 제3자의 위반을 돕는 행위.",
          "불법, 권리침해, 사기, 괴롭힘, 혐오 등 부적절한 행위.",
          "권한 없이 데이터에 접근·수집·이용하는 행위.",
        ],
      },
      {
        id: "ip",
        heading: "12. 지식재산권",
        paragraphs: [
          "본 서비스와 콘텐츠에 대한 지식재산권은 당사 또는 라이선서에게 귀속됩니다.",
          "당사는 개인 이용 목적에 한해 철회 가능, 비독점, 양도 불가한 제한적 이용권을 부여합니다. 명시적으로 허용되지 않는 한 복제·수정·배포 등은 금지됩니다.",
        ],
      },
      {
        id: "third-party",
        heading: "13. 제3자 서비스",
        paragraphs: [
          "본 서비스는 결제, 분석, 지도 등 제3자 서비스를 사용할 수 있습니다. 제3자 서비스는 각 사의 약관과 정책이 적용됩니다.",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "14. 면책 및 책임 제한",
        paragraphs: [
          "본 서비스는 “있는 그대로” 제공되며, 중단 없음 또는 무오류를 보장하지 않습니다.",
          "법령이 허용하는 최대 범위에서 당사는 간접·부수·특별·결과적·징벌적 손해에 대해 책임을 지지 않습니다. 직접 손해에 대한 책임은 관련 거래에서 이용자가 실제로 지불한 금액을 한도로 합니다(강행규정이 있는 경우 제외).",
        ],
      },
      {
        id: "changes-termination",
        heading: "15. 변경·종료 및 기타",
        paragraphs: [
          "당사는 운영, 법령, 보안상 필요에 따라 본 약관을 변경하고 본 페이지에 게시할 수 있습니다. 변경 후 계속 이용 시 변경에 동의한 것으로 봅니다.",
          "약관의 일부가 무효가 되더라도 나머지 조항은 유효합니다.",
          "본 약관은 대만(중화민국) 법률을 준거법으로 하며, 분쟁은 타이베이 지방법원을 제1심 관할 법원으로 합니다(강행규정이 있는 경우 제외).",
        ],
      },
    ],
    contact:
      "본 약관에 관한 문의는 contact@birucoffee.com으로 이메일을 보내 주시거나 매장을 통해 연락해 주세요.",
  },
};

interface CompanyLegalTermsProps {
  locale: Locale;
}

const CompanyLegalTerms = ({ locale }: CompanyLegalTermsProps) => {
  const content = termsByLocale[locale] || termsByLocale[routing.defaultLocale];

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
          <Stack spacing={1}>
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

export default CompanyLegalTerms;
