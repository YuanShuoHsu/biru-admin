// https://mui.com/store/terms/
// https://vercel.com/legal/terms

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
    lastUpdated: "最近更新：2026/12/11",
    intro:
      "本條款（「本條款」）適用於您使用 Biru Coffee 的網站、行動裝置介面與相關服務（合稱「本服務」）。當您建立帳號、登入、下單或以其他方式使用本服務，即表示您已閱讀、理解並同意受本條款拘束。",
    tocTitle: "本頁目錄",
    sections: [
      {
        id: "definitions",
        heading: "1. 名詞定義",
        paragraphs: ["為便於理解，本條款中使用下列名詞時，具有以下含義："],
        bullets: [
          "「我們」：指 Biru Coffee 及其關係企業、受託服務供應商（在提供本服務所需範圍內）。",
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
          "退款、取消與改單規則可能因訂購型態與製作狀態而不同。若法律或門市政策允許退款，我們將依原付款方式或合理方式處理。",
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
        id: "promotions",
        heading: "5. 優惠與活動",
        paragraphs: [
          "我們可能提供折扣碼、優惠券、贈品或其他促銷活動。各活動之適用範圍、期限、數量限制與使用條件，以活動頁面或結帳頁面說明為準。",
          "除非另有明示，優惠不得兌換現金、不得轉讓或合併使用；若發現濫用或違規情形，我們得取消優惠資格或追回不當得利。",
        ],
      },
      {
        id: "cat-treats",
        heading: "6. 貓罐頭",
        paragraphs: [
          "貓罐頭是 Biru Coffee 的會員點數。登入會員下單並完成付款後，可取得結帳頁面顯示數量的貓罐頭；未登入時下的訂單不累積貓罐頭。",
          "貓罐頭可用於兌換優惠券，兌換時先扣除最早到期的貓罐頭；兌換後扣除的貓罐頭無法退還。貓罐頭不得兌換現金，也不得轉讓給他人。",
          "每批貓罐頭自取得之日起一年內有效，於取得日（以台灣時間計）次年同月同日的當天結束時到期；取得日為 2 月 29 日者，於次年 2 月 28 日結束時到期。到期未使用的貓罐頭自動失效。我們會在到期前 30 天內寄 email 提醒，未收到提醒不影響到期。",
          "訂單取消或退款時，我們會收回該訂單給予的貓罐頭（部分退款依退款比例收回）；若這些貓罐頭已經使用，將從您現有或之後取得的貓罐頭中扣回。刪除帳號時，未使用的貓罐頭一併刪除。",
        ],
      },
      {
        id: "member-tiers",
        heading: "7. 會員等級",
        paragraphs: [
          "會員等級依您最近 12 個月取得的貓罐頭（扣除因取消或退款收回的部分）評定；兌換優惠券用掉的貓罐頭不影響等級。各等級的門檻如下：",
        ],
        bullets: [
          "奶貓：新會員的起始等級。",
          "幼貓：40 個貓罐頭。",
          "成貓：100 個貓罐頭。",
          "貓星人：200 個貓罐頭。",
          "累積達到更高等級的門檻時立即升級，新等級自升級當日起有效一年（到期日的算法與貓罐頭相同）。",
          "等級到期時，若最近 12 個月的累積仍達目前等級的門檻，自動續期一年；達到更高等級的門檻則升級；未達門檻則降一級。",
          "因取消或退款收回貓罐頭，使累積低於目前等級的門檻時，等級依收回後的累積重新評定。",
          "等級專屬的權益（如有）以本服務當時公告的內容為準；會員等級不得轉讓。",
        ],
      },
      {
        id: "shared-orders",
        heading: "8. 共享點餐",
        paragraphs: [
          "共享點餐讓同行的人一起點同一筆訂單：任何人都可以發起共享點餐單，並把單號告訴同行者；其他人以單號送出加入請求，經單內任一參與者允許後加入。每張共享點餐單最多 20 位參與者，並在最後一次操作 2 小時後失效。",
          "單內每位參與者都可以新增、修改或移除單內的任何品項，也可以允許或拒絕加入請求，或將其他參與者移出（其所點的品項一併刪除，單號也會更換）。請只把單號告訴您信任的人。",
          "您設定的暱稱與頭像會顯示給同一張共享點餐單的其他參與者；會員可選擇使用會員名字與會員頭像，未填寫暱稱的非會員顯示為「匿名＋動物」。下單後，各品項的點餐人暱稱會隨訂單保存，供門市製作與出餐。",
          "共享點餐單由其中一位參與者結帳並支付整筆訂單；該筆訂單、付款、發票與貓罐頭都歸屬於結帳的人，參與者之間如何分攤由各自處理。結帳進行中，其他參與者暫時無法修改品項。",
        ],
      },
      {
        id: "order-feedback",
        heading: "9. 訂單回饋",
        paragraphs: [
          "訂單完成後，下單的人可以對該筆訂單留下評分（1 至 5 分）、留言（最多 1,000 字）與對各品項的喜好，並可在首次送出後 7 天內修改。",
          "訂單回饋只提供給該訂單的門市與我們閱讀，不會公開顯示。門市可以回覆您的回饋，並可修改或刪除回覆；門市回覆時，我們會寄 email 到訂單上的信箱通知您。",
          "您保有回饋內容的著作權，並同意無償授權我們與該門市在提供、維護與改善本服務及餐點的範圍內利用該內容，例如閱讀與回覆、彙整為品項喜好等內部營運報表；未經您同意，我們不會公開您的回饋。",
          "請勿在回饋中張貼違法、侵害他人權利（包括著作權、名譽與隱私）、騷擾或與訂單無關的廣告內容；違反時，我們得依第 2 節限制您的帳號或本服務的使用。",
        ],
      },
      {
        id: "acceptable-use",
        heading: "10. 合理使用與禁止行為",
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
        heading: "11. 智慧財產權",
        paragraphs: [
          "本服務與其內容之智慧財產權（包括但不限於著作權、商標、營業秘密）屬我們或授權人所有。",
          "我們授予您一個可撤回、不可轉讓、非專屬且僅供個人使用之有限授權，以使用本服務。除本條款明示允許外，您不得重製、改作、散布、公開傳輸或以其他方式利用本服務內容。",
        ],
      },
      {
        id: "third-party",
        heading: "12. 第三方服務與連結",
        paragraphs: [
          "本服務可能包含第三方服務（如金流、分析、地圖）或外部連結。第三方服務之內容與作法由其自行負責，並受其條款與政策約束。",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "13. 免責聲明與責任限制",
        paragraphs: [
          "本服務依「現況」提供。我們不保證本服務不間斷、完全無誤或符合您特定需求。",
          "在法律允許的最大範圍內，對於任何間接、附帶、特殊、衍生或懲罰性損害（包括但不限於營業損失、資料遺失）我們不負責；對於直接損害之賠償責任，以相關交易中您已實際支付之金額為上限（除非法律另有強制規定）。",
        ],
      },
      {
        id: "changes-termination",
        heading: "14. 變更、終止與其他",
        paragraphs: [
          "我們可能基於營運、法規或安全需要更新本條款並於本頁公告。若您於條款更新後持續使用本服務，即視為同意更新內容。",
          "若本條款任何部分被認定無效，不影響其餘部分之效力。",
          "本條款之準據法為中華民國（台灣）法律。因本服務所生爭議，雙方同意以台灣台北地方法院為第一審管轄法院（法律另有強制規定者除外）。",
        ],
      },
    ],
    contact: "如對本條款有任何疑問，請透過客服信箱或門市與我們聯繫。",
  },
  [LocaleEnum.ZhCN]: {
    title: "Biru Coffee 会员服务条款",
    lastUpdated: "最近更新：2026/12/11",
    intro:
      "本条款（“本条款”）适用于您使用 Biru Coffee 的网站、移动端界面与相关服务（合称“本服务”）。当您注册账号、登录、下单或以其他方式使用本服务，即表示您已阅读、理解并同意受本条款约束。",
    tocTitle: "本页目录",
    sections: [
      {
        id: "definitions",
        heading: "1. 名词定义",
        paragraphs: ["为便于理解，本条款中下列名词具有如下含义："],
        bullets: [
          "“我们”：指 Biru Coffee 及其关联方、受托服务供应商（在提供本服务所需范围内）。",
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
          "退款、取消与改单规则可能因订购类型与制作状态而不同。若法律或门店政策允许退款，我们将按原支付方式或合理方式处理。",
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
        id: "promotions",
        heading: "5. 优惠与活动",
        paragraphs: [
          "我们可能提供优惠码、优惠券、赠品或其他促销活动。适用范围、期限、数量限制与使用条件以活动页或结算页说明为准。",
          "除非另有明示，优惠不可兑换现金、不可转让或合并使用；如发现滥用或违规，我们可取消资格或追回不当得利。",
        ],
      },
      {
        id: "cat-treats",
        heading: "6. 猫罐头",
        paragraphs: [
          "猫罐头是 Biru Coffee 的会员积分。登录会员下单并完成支付后，可获得结算页显示数量的猫罐头；未登录时下的订单不累积猫罐头。",
          "猫罐头可用于兑换优惠券，兑换时先扣除最早到期的猫罐头；兑换后扣除的猫罐头无法退还。猫罐头不可兑换现金，也不可转让给他人。",
          "每批猫罐头自获得之日起一年内有效，于获得日（以台湾时间计）次年同月同日当天结束时到期；获得日为 2 月 29 日的，于次年 2 月 28 日结束时到期。到期未使用的猫罐头自动失效。我们会在到期前 30 天内发送邮件提醒，未收到提醒不影响到期。",
          "订单取消或退款时，我们会收回该订单给予的猫罐头（部分退款按退款比例收回）；如这些猫罐头已经使用，将从您现有或之后获得的猫罐头中扣回。删除账号时，未使用的猫罐头一并删除。",
        ],
      },
      {
        id: "member-tiers",
        heading: "7. 会员等级",
        paragraphs: [
          "会员等级根据您最近 12 个月获得的猫罐头（扣除因取消或退款收回的部分）评定；兑换优惠券用掉的猫罐头不影响等级。各等级的门槛如下：",
        ],
        bullets: [
          "奶猫：新会员的起始等级。",
          "幼猫：40 个猫罐头。",
          "成猫：100 个猫罐头。",
          "猫星人：200 个猫罐头。",
          "累积达到更高等级的门槛时立即升级，新等级自升级当日起有效一年（到期日的算法与猫罐头相同）。",
          "等级到期时，如最近 12 个月的累积仍达到当前等级的门槛，自动续期一年；达到更高等级的门槛则升级；未达门槛则降一级。",
          "因取消或退款收回猫罐头，使累积低于当前等级的门槛时，等级按收回后的累积重新评定。",
          "等级专属权益（如有）以本服务当时公告的内容为准；会员等级不可转让。",
        ],
      },
      {
        id: "shared-orders",
        heading: "8. 共享点餐",
        paragraphs: [
          "共享点餐让同行的人一起点同一笔订单：任何人都可以发起共享点餐单，并把单号告诉同行者；其他人凭单号发送加入请求，经单内任一参与者允许后加入。每张共享点餐单最多 20 位参与者，并在最后一次操作 2 小时后失效。",
          "单内每位参与者都可以添加、修改或移除单内的任何品项，也可以允许或拒绝加入请求，或将其他参与者移出（其所点的品项一并删除，单号也会更换）。请只把单号告诉您信任的人。",
          "您设置的昵称与头像会显示给同一张共享点餐单的其他参与者；会员可选择使用会员名字与会员头像，未填写昵称的非会员显示为“匿名＋动物”。下单后，各品项的点餐人昵称会随订单保存，供门店制作与出餐。",
          "共享点餐单由其中一位参与者结算并支付整笔订单；该笔订单、支付、发票与猫罐头都归属于结算的人，参与者之间如何分摊由各自处理。结算进行中，其他参与者暂时无法修改品项。",
        ],
      },
      {
        id: "order-feedback",
        heading: "9. 订单反馈",
        paragraphs: [
          "订单完成后，下单的人可以对该笔订单留下评分（1 至 5 分）、留言（最多 1,000 字）与对各品项的喜好，并可在首次提交后 7 天内修改。",
          "订单反馈仅提供给该订单的门店与我们阅读，不会公开显示。门店可以回复您的反馈，并可修改或删除回复；门店回复时，我们会发送邮件到订单上的邮箱通知您。",
          "您保留反馈内容的著作权，并同意无偿授权我们与该门店在提供、维护与改进本服务及餐点的范围内使用该内容，例如阅读与回复、汇总为品项喜好等内部运营报表；未经您同意，我们不会公开您的反馈。",
          "请勿在反馈中发布违法、侵害他人权利（包括著作权、名誉与隐私）、骚扰或与订单无关的广告内容；如有违反，我们可依第 2 节限制您的账号或本服务的使用。",
        ],
      },
      {
        id: "acceptable-use",
        heading: "10. 合理使用与禁止行为",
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
        heading: "11. 知识产权",
        paragraphs: [
          "本服务及其内容的知识产权（包括但不限于著作权、商标、商业秘密）归我们或授权方所有。",
          "我们授予您可撤回、不可转让、非独占且仅供个人使用的有限许可。除本条款明示允许外，您不得复制、改编、传播、公开传输或以其他方式利用本服务内容。",
        ],
      },
      {
        id: "third-party",
        heading: "12. 第三方服务与链接",
        paragraphs: [
          "本服务可能包含第三方服务（如支付、分析、地图）或外部链接。第三方的内容与做法由其自行负责，并受其条款与政策约束。",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "13. 免责声明与责任限制",
        paragraphs: [
          "本服务按“现状”提供。我们不保证服务不间断、完全无误或满足您的特定需求。",
          "在法律允许的最大范围内，我们不对任何间接、附带、特殊、衍生或惩罚性损失负责（包括但不限于营业损失、数据丢失）；对直接损失的赔偿责任以相关交易中您实际支付的金额为上限（法律另有强制规定的除外）。",
        ],
      },
      {
        id: "changes-termination",
        heading: "14. 变更、终止与其他",
        paragraphs: [
          "我们可能因运营、法规或安全需要更新本条款并在本页公告。若您在更新后继续使用本服务，即视为同意更新内容。",
          "如本条款任何部分被认定无效，不影响其余部分效力。",
          "本条款适用中华民国（台湾）法律。因本服务产生的争议，双方同意以台湾台北地方法院为第一审管辖法院（法律另有强制规定的除外）。",
        ],
      },
    ],
    contact: "如对本条款有任何疑问，请通过客服邮箱或门店与我们联系。",
  },
  [LocaleEnum.En]: {
    title: "Biru Coffee Terms of Service",
    lastUpdated: "Last updated: 2026/12/11",
    intro:
      "These Terms of Service (“Terms”) govern your use of Biru Coffee’s website, mobile interfaces, and related services (collectively, the “Service”). By creating an account, signing in, placing an order, or otherwise using the Service, you agree to be bound by these Terms.",
    tocTitle: "On this page",
    sections: [
      {
        id: "definitions",
        heading: "1. Definitions",
        paragraphs: ["For clarity, the following terms have these meanings:"],
        bullets: [
          "“Biru Coffee”, “we”, “us”, or “our” means Biru Coffee and its affiliates and service providers to the extent necessary to operate the Service.",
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
          "Cancellation, changes, and refunds depend on order type and preparation status. Where refunds are permitted by law or store policy, we will process them to the original payment method or another reasonable method.",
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
        id: "promotions",
        heading: "5. Promotions",
        paragraphs: [
          "We may offer promo codes, coupons, freebies, or campaigns. Eligibility, limits, and conditions are described in the campaign details or at checkout.",
          "Unless explicitly stated, promotions are not cash, not transferable, and may not be combined. We may revoke benefits in cases of abuse or violation.",
        ],
      },
      {
        id: "cat-treats",
        heading: "6. Cat Treats",
        paragraphs: [
          "Cat Treats are Biru Coffee’s member points. When you place an order while signed in as a member and complete payment, you earn the number of Cat Treats shown at checkout. Orders placed without signing in do not earn Cat Treats.",
          "You can redeem Cat Treats for coupons; the Cat Treats that expire soonest are used first, and Cat Treats spent on a redemption cannot be returned. Cat Treats cannot be exchanged for cash or transferred to anyone else.",
          "Each batch of Cat Treats is valid for one year: it expires at the end of the same month and day of the following year as the day it was earned (Taiwan time), or at the end of February 28 if it was earned on February 29. Cat Treats not used by then expire automatically. We email you a reminder within 30 days before they expire; not receiving a reminder does not change the expiry date.",
          "If an order is cancelled or refunded, we take back the Cat Treats it earned (in proportion to the amount for a partial refund). If you have already used them, the same number is deducted from your current or future Cat Treats. When you delete your Account, any unused Cat Treats are deleted with it.",
        ],
      },
      {
        id: "member-tiers",
        heading: "7. Member tiers",
        paragraphs: [
          "Your member tier is based on the Cat Treats you earned in the last 12 months (minus any taken back after a cancellation or refund). Cat Treats spent on coupons do not affect your tier. The thresholds are:",
        ],
        bullets: [
          "Kitten: the starting tier for new members.",
          "Young Cat: 40 Cat Treats.",
          "Grown Cat: 100 Cat Treats.",
          "Cat Alien: 200 Cat Treats.",
          "You move up as soon as you reach a higher tier’s threshold, and the new tier lasts one year from that day (its expiry date is calculated the same way as for Cat Treats).",
          "When your tier expires, it renews for another year if your last 12 months still meet its threshold, moves up if they meet a higher threshold, and otherwise moves down one tier.",
          "If Cat Treats taken back after a cancellation or refund bring you below your tier’s threshold, your tier is reassessed based on the remaining total.",
          "Tier-specific benefits, if any, are as announced in the Service at the time. Member tiers cannot be transferred.",
        ],
      },
      {
        id: "shared-orders",
        heading: "8. Shared orders",
        paragraphs: [
          "Shared orders (shown in the app as group orders) let people order together in a single order. Anyone can start one and share its code with the people they are with; others send a request to join with the code and join once any participant already in the order accepts. A shared order holds up to 20 participants and expires 2 hours after its last activity.",
          "Every participant can add, change, or remove any item in the shared order, accept or decline requests to join, and remove other participants (their items are deleted with them and the code changes). Only share the code with people you trust.",
          "The nickname and avatar you set are shown to the other participants in the same shared order. Members can choose to use their member name and photo; non-members who leave the nickname blank appear as “Anonymous + animal”. Once the order is placed, the nickname of whoever ordered each item is kept with the order so the store can prepare and serve it.",
          "One participant checks out and pays for the whole order. The order, payment, invoice, and Cat Treats belong to that participant; participants settle any split among themselves. While checkout is in progress, other participants cannot change the items.",
        ],
      },
      {
        id: "order-feedback",
        heading: "9. Order feedback",
        paragraphs: [
          "After an order is completed, the person who placed it can leave a rating (1 to 5), a comment (up to 1,000 characters), and whether they liked each item, and can edit it within 7 days of first submitting it.",
          "Order feedback is only available to the store that handled the order and to us; it is not shown publicly. The store can reply to your feedback and edit or delete its reply. When the store replies, we email you at the address on the order.",
          "You keep the copyright in your feedback and grant us and the store a free license to use it to provide, maintain, and improve the Service and our food and drinks, such as reading and replying to it and including it in internal reports like item preferences. We will not make your feedback public without your consent.",
          "Do not post feedback that is unlawful, infringes the rights of others (including copyright, reputation, and privacy), harasses anyone, or advertises anything unrelated to the order. If you do, we may restrict your Account or your use of the Service as described in section 2.",
        ],
      },
      {
        id: "acceptable-use",
        heading: "10. Acceptable use",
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
        heading: "11. Intellectual property",
        paragraphs: [
          "The Service and Content are owned by us or our licensors and are protected by intellectual property laws.",
          "We grant you a limited, revocable, non-exclusive, non-transferable license to use the Service for personal use only. Except as expressly permitted, you may not copy, modify, distribute, or otherwise exploit the Content.",
        ],
      },
      {
        id: "third-party",
        heading: "12. Third-party services",
        paragraphs: [
          "The Service may rely on third-party services (such as payments, analytics, or maps) or include external links. Those third parties are responsible for their own services and policies.",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "13. Disclaimers and limitation of liability",
        paragraphs: [
          "The Service is provided “as is”. We do not guarantee uninterrupted or error-free operation or fitness for a particular purpose.",
          "To the maximum extent permitted by law, we are not liable for indirect, incidental, special, consequential, or punitive damages (including loss of profits or data). Our liability for direct damages is limited to the amount you actually paid for the relevant transaction, unless mandatory law provides otherwise.",
        ],
      },
      {
        id: "changes-termination",
        heading: "14. Changes, termination, and misc.",
        paragraphs: [
          "We may update these Terms for operational, legal, or security reasons and post updates on this page. Continued use after updates means you accept the updated Terms.",
          "If any part of these Terms is held invalid, the remainder remains in effect.",
          "These Terms are governed by the laws of Taiwan (R.O.C.). Disputes will be submitted to the Taipei District Court as the court of first instance, unless mandatory law provides otherwise.",
        ],
      },
    ],
    contact:
      "If you have questions about these Terms, please contact us via our customer support email or at our stores.",
  },
  [LocaleEnum.Ja]: {
    title: "Biru Coffee 利用規約",
    lastUpdated: "最終更新日：2026/12/11",
    intro:
      "本利用規約（「本規約」）は、Biru Coffee のウェブサイト、モバイル画面および関連サービス（総称して「本サービス」）の利用に適用されます。アカウント作成、ログイン、注文、その他本サービスを利用することで、本規約に同意したものとみなされます。",
    tocTitle: "目次",
    sections: [
      {
        id: "definitions",
        heading: "1. 用語の定義",
        paragraphs: ["本規約における主な用語は次のとおりです。"],
        bullets: [
          "「当社」：Biru Coffee および本サービス運営に必要な範囲での関係会社・委託先を指します。",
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
          "キャンセル、変更、返金の可否は注文形態や調理状況により異なります。法令または店舗方針に基づき返金可能な場合、原決済手段等の合理的な方法で処理します。",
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
        id: "promotions",
        heading: "5. クーポン・特典・キャンペーン",
        paragraphs: [
          "クーポン、景品等のキャンペーンを実施する場合があります。条件、期限、上限等は各案内または決済画面に従います。",
          "特段の記載がない限り、特典は現金化・譲渡不可で、併用できない場合があります。不正利用が疑われる場合、当社は特典の取消し等を行えます。",
        ],
      },
      {
        id: "cat-treats",
        heading: "6. ねこ缶",
        paragraphs: [
          "ねこ缶は Biru Coffee の会員ポイントです。会員としてログインして注文し、お支払いが完了すると、決済画面に表示された数のねこ缶を獲得できます。ログインせずに行った注文ではねこ缶は貯まりません。",
          "ねこ缶はクーポンと交換でき、交換時は有効期限の早いものから使われます。交換に使ったねこ缶は返還できません。ねこ缶は現金と交換できず、他の方に譲渡することもできません。",
          "ねこ缶は獲得ごとに有効期間 1 年で、獲得日（台湾時間）の翌年の同じ月日の終わりに失効します。2 月 29 日に獲得したものは翌年 2 月 28 日の終わりに失効します。期限までに使わなかったねこ缶は自動的に失効します。失効の 30 日前以内にメールでお知らせしますが、お知らせが届かなくても有効期限は変わりません。",
          "注文がキャンセルまたは返金された場合、その注文で付与したねこ缶を回収します（一部返金の場合は返金の割合に応じて回収します）。すでに使用済みの場合は、お持ちのねこ缶または今後獲得するねこ缶から差し引きます。アカウントを削除すると、未使用のねこ缶も削除されます。",
        ],
      },
      {
        id: "member-tiers",
        heading: "7. 会員ランク",
        paragraphs: [
          "会員ランクは、直近 12 か月に獲得したねこ缶（キャンセルまたは返金で回収された分を除く）で決まります。クーポンとの交換に使ったねこ缶はランクに影響しません。各ランクの基準は次のとおりです。",
        ],
        bullets: [
          "子猫：新規会員の最初のランク。",
          "若猫：ねこ缶 40 個。",
          "成猫：ねこ缶 100 個。",
          "ネコ星人：ねこ缶 200 個。",
          "上位ランクの基準に達した時点でランクアップし、新しいランクはその日から 1 年間有効です（有効期限の計算方法はねこ缶と同じです）。",
          "ランクの有効期限が来たとき、直近 12 か月の獲得数が現在のランクの基準を満たしていれば 1 年間更新され、上位ランクの基準を満たしていればランクアップし、満たしていなければ 1 ランク下がります。",
          "キャンセルまたは返金によるねこ缶の回収で現在のランクの基準を下回った場合は、回収後の獲得数でランクを判定し直します。",
          "ランクごとの特典（ある場合）は、その時点で本サービスにて案内する内容に従います。会員ランクは譲渡できません。",
        ],
      },
      {
        id: "shared-orders",
        heading: "8. シェア注文",
        paragraphs: [
          "シェア注文（アプリ上の「みんなで注文」）では、一緒にいる方と 1 つの注文をまとめて行えます。どなたでもシェア注文を始めて、注文番号を同行者に伝えられます。他の方は注文番号で参加をリクエストし、注文内のいずれかの参加者が許可すると参加できます。1 つのシェア注文の参加者は最大 20 人で、最後の操作から 2 時間で無効になります。",
          "参加者は全員、シェア注文内のどの商品も追加・変更・削除でき、参加リクエストの許可・拒否や、他の参加者の退出もできます（退出させた参加者の商品は削除され、注文番号も変わります）。注文番号は信頼できる方にだけ伝えてください。",
          "設定したニックネームとアバターは、同じシェア注文の他の参加者に表示されます。会員は会員名と会員アイコンを使うこともでき、ニックネームを入力しなかった非会員は「匿名＋動物」と表示されます。注文後、各商品を注文した方のニックネームは、店舗での調理と提供のために注文とともに保存されます。",
          "シェア注文は参加者のうち 1 人が決済し、注文全体の代金を支払います。その注文、支払い、インボイス、ねこ缶は決済した方に帰属し、参加者間の精算は各自で行ってください。決済中は、他の参加者は商品を変更できません。",
        ],
      },
      {
        id: "order-feedback",
        heading: "9. 注文へのコメント",
        paragraphs: [
          "注文が完了すると、注文した方はその注文に評価（1〜5）、コメント（1,000 文字まで）、各商品の好みを残すことができ、最初の送信から 7 日以内であれば修正できます。",
          "注文へのコメントは、その注文を受けた店舗と当社だけが閲覧でき、公開されません。店舗はコメントに返信し、返信を修正・削除できます。店舗が返信すると、注文に登録されたメールアドレスにお知らせを送ります。",
          "コメントの著作権はお客様に留保されます。お客様は、当社および当該店舗が、本サービスおよび商品の提供・維持・改善の範囲内（閲覧と返信、商品の好みなどの社内向け運営レポートへの集計等）で、無償でこれを利用することを許諾するものとします。お客様の同意なくコメントを公開することはありません。",
          "違法な内容、他者の権利（著作権、名誉、プライバシーを含みます）を侵害する内容、嫌がらせ、注文と無関係な広告をコメントに投稿しないでください。違反があった場合、当社は第 2 条に基づきアカウントまたは本サービスの利用を制限することがあります。",
        ],
      },
      {
        id: "acceptable-use",
        heading: "10. 禁止事項",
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
        heading: "11. 知的財産権",
        paragraphs: [
          "本サービスおよびコンテンツに関する知的財産権は当社またはライセンサーに帰属します。",
          "当社は、個人利用に限り、撤回可能・非独占・譲渡不可の限定的利用許諾を付与します。明示的に許可されない限り、複製、改変、配布等はできません。",
        ],
      },
      {
        id: "third-party",
        heading: "12. 第三者サービス",
        paragraphs: [
          "本サービスは第三者サービス（決済、分析、地図等）を利用する場合があります。第三者のサービス内容は各社の規約・方針に従います。",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "13. 免責および責任制限",
        paragraphs: [
          "本サービスは現状有姿で提供されます。当社は中断や不具合がないこと等を保証しません。",
          "法令で許される最大限の範囲で、間接損害・特別損害等について当社は責任を負いません。当社の直接損害に対する責任は、当該取引でお客様が実際に支払った金額を上限とします（強行法規がある場合を除きます）。",
        ],
      },
      {
        id: "changes-termination",
        heading: "14. 改定・終了・その他",
        paragraphs: [
          "当社は運営上・法令上・安全上の必要に応じて本規約を変更し、本ページに掲載します。変更後の利用継続により、変更に同意したものとみなされます。",
          "本規約の一部が無効となっても、残りは有効に存続します。",
          "本規約は台湾（中華民国）法に準拠し、紛争は台北地方法院を第一審の合意管轄裁判所とします（強行法規がある場合を除きます）。",
        ],
      },
    ],
    contact:
      "本規約に関するお問い合わせは、サポート窓口または店舗までご連絡ください。",
  },
  [LocaleEnum.Ko]: {
    title: "Biru Coffee 서비스 이용약관",
    lastUpdated: "최종 업데이트: 2026/12/11",
    intro:
      "본 이용약관(“본 약관”)은 Biru Coffee 웹사이트, 모바일 인터페이스 및 관련 서비스(총칭 “본 서비스”) 이용에 적용됩니다. 계정 생성, 로그인, 주문 또는 기타 방식으로 본 서비스를 이용하는 경우 본 약관에 동의한 것으로 간주됩니다.",
    tocTitle: "목차",
    sections: [
      {
        id: "definitions",
        heading: "1. 용어 정의",
        paragraphs: ["본 약관에서 사용되는 주요 용어는 다음과 같습니다."],
        bullets: [
          "“당사” 또는 “Biru Coffee”: 본 서비스를 운영하는 Biru Coffee 및 필요한 범위의 관계사/위탁사를 의미합니다.",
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
          "취소, 변경, 환불 가능 여부는 주문 유형 및 제조 진행 상태에 따라 달라질 수 있습니다. 법령 또는 매장 정책상 허용되는 경우 원 결제수단 또는 합리적인 방식으로 처리됩니다.",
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
        id: "promotions",
        heading: "5. 프로모션 및 혜택",
        paragraphs: [
          "당사는 쿠폰, 증정품 등 프로모션을 제공할 수 있습니다. 적용 조건, 기간, 한도 등은 안내 또는 결제 화면을 따릅니다.",
          "별도 명시가 없는 한 현금화·양도 불가이며, 중복 사용이 제한될 수 있습니다. 오남용 또는 위반이 확인되면 혜택을 취소할 수 있습니다.",
        ],
      },
      {
        id: "cat-treats",
        heading: "6. 고양이 캔",
        paragraphs: [
          "고양이 캔은 Biru Coffee의 회원 포인트입니다. 회원으로 로그인하여 주문하고 결제를 완료하면 결제 화면에 표시된 수만큼 고양이 캔이 적립됩니다. 로그인하지 않고 한 주문에는 고양이 캔이 적립되지 않습니다.",
          "고양이 캔은 쿠폰으로 교환할 수 있으며, 교환 시 소멸일이 가장 빠른 고양이 캔부터 차감됩니다. 교환에 사용한 고양이 캔은 돌려받을 수 없습니다. 고양이 캔은 현금으로 바꾸거나 다른 사람에게 양도할 수 없습니다.",
          "고양이 캔은 적립분마다 1년간 유효하며, 적립일(대만 시간) 다음 해의 같은 월·일이 끝날 때 소멸합니다. 2월 29일에 적립한 경우 다음 해 2월 28일이 끝날 때 소멸합니다. 기한까지 사용하지 않은 고양이 캔은 자동으로 소멸합니다. 소멸 전 30일 이내에 이메일로 안내해 드리며, 안내를 받지 못해도 소멸일은 바뀌지 않습니다.",
          "주문이 취소되거나 환불되면 해당 주문으로 적립된 고양이 캔을 회수합니다(부분 환불은 환불 비율에 따라 회수). 이미 사용한 경우에는 보유 중이거나 이후 적립되는 고양이 캔에서 차감합니다. 계정을 삭제하면 사용하지 않은 고양이 캔도 함께 삭제됩니다.",
        ],
      },
      {
        id: "member-tiers",
        heading: "7. 회원 등급",
        paragraphs: [
          "회원 등급은 최근 12개월간 적립한 고양이 캔(취소나 환불로 회수된 부분 제외)으로 정해집니다. 쿠폰 교환에 사용한 고양이 캔은 등급에 영향을 주지 않습니다. 등급별 기준은 다음과 같습니다.",
        ],
        bullets: [
          "아기 고양이: 신규 회원의 시작 등급.",
          "어린 고양이: 고양이 캔 40개.",
          "어른 고양이: 고양이 캔 100개.",
          "냥별인: 고양이 캔 200개.",
          "상위 등급 기준에 도달하면 즉시 등급이 올라가며, 새 등급은 그날부터 1년간 유효합니다(만료일 계산 방식은 고양이 캔과 같습니다).",
          "등급이 만료될 때 최근 12개월 적립이 현재 등급 기준을 충족하면 1년 연장되고, 상위 등급 기준을 충족하면 등급이 올라가며, 충족하지 못하면 한 등급 내려갑니다.",
          "취소나 환불로 고양이 캔이 회수되어 현재 등급 기준에 미달하게 되면 회수 후 적립량으로 등급을 다시 정합니다.",
          "등급별 혜택(있는 경우)은 당시 본 서비스에서 안내하는 내용을 따릅니다. 회원 등급은 양도할 수 없습니다.",
        ],
      },
      {
        id: "shared-orders",
        heading: "8. 공유 주문",
        paragraphs: [
          "공유 주문(앱의 '함께 주문')은 함께 있는 사람들이 하나의 주문으로 같이 주문할 수 있는 기능입니다. 누구나 공유 주문을 시작하고 주문 번호를 일행에게 알려 줄 수 있으며, 다른 사람은 주문 번호로 참여를 요청하고 주문 내 참여자 중 한 명이 허락하면 참여합니다. 공유 주문 하나의 참여자는 최대 20명이며, 마지막 활동 후 2시간이 지나면 만료됩니다.",
          "모든 참여자는 공유 주문 내 어떤 품목이든 추가·변경·삭제할 수 있고, 참여 요청을 허락하거나 거절하며, 다른 참여자를 내보낼 수 있습니다(내보낸 참여자의 품목은 함께 삭제되고 주문 번호도 바뀝니다). 주문 번호는 신뢰하는 사람에게만 알려 주세요.",
          "설정한 닉네임과 아바타는 같은 공유 주문의 다른 참여자에게 표시됩니다. 회원은 회원 이름과 회원 프로필 사진을 사용할 수 있으며, 닉네임을 입력하지 않은 비회원은 '익명 + 동물'로 표시됩니다. 주문 후에는 매장이 제조하고 제공할 수 있도록 각 품목을 주문한 사람의 닉네임이 주문과 함께 보관됩니다.",
          "공유 주문은 참여자 중 한 명이 결제하여 주문 전체 금액을 지불합니다. 해당 주문, 결제, 영수증, 고양이 캔은 결제한 사람에게 귀속되며, 참여자 간 정산은 각자 처리합니다. 결제가 진행 중일 때는 다른 참여자가 품목을 변경할 수 없습니다.",
        ],
      },
      {
        id: "order-feedback",
        heading: "9. 주문 의견",
        paragraphs: [
          "주문이 완료되면 주문한 사람은 해당 주문에 평점(1~5), 댓글(최대 1,000자), 품목별 선호를 남길 수 있으며, 처음 제출한 후 7일 이내에 수정할 수 있습니다.",
          "주문 의견은 해당 주문을 처리한 매장과 당사만 볼 수 있으며 공개되지 않습니다. 매장은 의견에 답글을 달고 답글을 수정하거나 삭제할 수 있으며, 매장이 답글을 달면 주문에 기재된 이메일로 알려 드립니다.",
          "의견 내용의 저작권은 이용자에게 있으며, 이용자는 당사와 해당 매장이 본 서비스와 메뉴의 제공·유지·개선 범위에서(예: 확인 및 답글, 품목 선호 등 내부 운영 보고서로의 집계) 이를 무상으로 이용하도록 허락합니다. 이용자의 동의 없이 의견을 공개하지 않습니다.",
          "불법적인 내용, 타인의 권리(저작권, 명예, 사생활 포함)를 침해하는 내용, 괴롭힘, 주문과 무관한 광고를 의견에 게시하지 마세요. 위반 시 당사는 제2조에 따라 계정 또는 본 서비스 이용을 제한할 수 있습니다.",
        ],
      },
      {
        id: "acceptable-use",
        heading: "10. 금지행위",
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
        heading: "11. 지식재산권",
        paragraphs: [
          "본 서비스와 콘텐츠에 대한 지식재산권은 당사 또는 라이선서에게 귀속됩니다.",
          "당사는 개인 이용 목적에 한해 철회 가능, 비독점, 양도 불가한 제한적 이용권을 부여합니다. 명시적으로 허용되지 않는 한 복제·수정·배포 등은 금지됩니다.",
        ],
      },
      {
        id: "third-party",
        heading: "12. 제3자 서비스",
        paragraphs: [
          "본 서비스는 결제, 분석, 지도 등 제3자 서비스를 사용할 수 있습니다. 제3자 서비스는 각 사의 약관과 정책이 적용됩니다.",
        ],
      },
      {
        id: "disclaimer-liability",
        heading: "13. 면책 및 책임 제한",
        paragraphs: [
          "본 서비스는 “있는 그대로” 제공되며, 중단 없음 또는 무오류를 보장하지 않습니다.",
          "법령이 허용하는 최대 범위에서 당사는 간접·부수·특별·결과적·징벌적 손해에 대해 책임을 지지 않습니다. 직접 손해에 대한 책임은 관련 거래에서 이용자가 실제로 지불한 금액을 한도로 합니다(강행규정이 있는 경우 제외).",
        ],
      },
      {
        id: "changes-termination",
        heading: "14. 변경·종료 및 기타",
        paragraphs: [
          "당사는 운영, 법령, 보안상 필요에 따라 본 약관을 변경하고 본 페이지에 게시할 수 있습니다. 변경 후 계속 이용 시 변경에 동의한 것으로 봅니다.",
          "약관의 일부가 무효가 되더라도 나머지 조항은 유효합니다.",
          "본 약관은 대만(중화민국) 법률을 준거법으로 하며, 분쟁은 타이베이 지방법원을 제1심 관할 법원으로 합니다(강행규정이 있는 경우 제외).",
        ],
      },
    ],
    contact:
      "본 약관에 관한 문의는 고객지원 이메일 또는 매장을 통해 연락해 주세요.",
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
