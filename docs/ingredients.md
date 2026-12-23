# 食材清單

## 轉成匯入檔

```bash
pnpm docs:supply-csv <輸出資料夾>
```

用[進貨商清單](suppliers.md)、本文件、[食譜](recipes.md)與[菜單](menu.md)產生六個 CSV，照檔名的編號依序在後台「庫存」匯入，供應商、食材、食譜各用自己分頁的匯入：

1. 供應商
2. 採購食材（食材分頁）
3. 半成品食譜（食譜分頁）
4. 自製食材（食材分頁）：綁第 3 步的來源食譜，成本由食譜推算
5. 食譜（食譜分頁）
6. 選項食譜（食譜分頁）：要先照[菜單](menu.md#轉成匯入檔)匯入品牌目錄，且門市已有菜單，才對得到選項

匯入以繁體中文名稱比對，同名更新、沒有就新增；重新匯入會用文件的價格、內容量與用量蓋掉後台改過的值，先把後台的改動更新回文件。

- 價格是「待定」或「待詢價」的食材先不匯入，用到它們的半成品、食譜與選項食譜也先不匯入；[菜單](menu.md)狀態為「先不匯入」的品項也不匯入食譜。腳本最後會逐項列出。補上價格、內容量與單位成本後重跑，六個檔再依序匯入一次。
- 來源食譜的材料不能再是自製食材，所以希臘優格冰淇淋換算成牛奶、優格菌、鮮奶油與糖，優格與希臘優格的步驟併在前面；這兩項只用來做冰淇淋，不匯入，做好也不用另外入庫。
- 狀態為「先不匯入」的品項，同名的食材也不匯入。
- 食材的過敏原、產地與葷素標示、保存天數、低庫存門檻與期初庫存不在匯入檔，核對包裝後在後台填。
- 水與氣泡水是現接現打，匯入成不限量：只算成本，不扣庫存。

## 食材

| 食材名稱       | 品牌                                                                                                                                                                              | 供應商                                                              | 價格                                                                                  | 內容量  | 單位成本     |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------- | ------------ |
| 牛奶           | 光泉全脂鮮乳                                                                                                                                                                      | [光泉牧場](https://www.kuangchuan.com.tw/Business/B2B)              | 70元                                                                                  | 964g    | 0.073元/g    |
| 燕麥奶         | [OATLY 咖啡師燕麥奶 6瓶/箱（1000ml/瓶）](https://tw.buy.yahoo.com/brands/41169908)                                                                                                | [Yahoo購物中心](https://tw.buy.yahoo.com)                           | 799元                                                                                 | 6198g   | 0.129元/g    |
| 鮮奶油         | [安佳鮮奶油](https://www.wlscook.com.tw/SalePage/Index/9491524?lang=zh-TW)                                                                                                        | [萬家福](https://online.uni-prosperity.com.tw)                      | 98元                                                                                  | 252.5g  | 0.388元/g    |
| 優格菌         | [家酪優 MESO 常溫優格菌（1g×8包）](https://www.jarou.com.tw/products/meso-yogurt-starter-culture)                                                                                 | [家酪優](https://www.jarou.com.tw)                                  | 360元                                                                                 | 8g      | 45元/g       |
| 糖             | [台糖精製細砂 1kg](https://www.momoshop.com.tw/TP/TP0005322/goodsDetail/TP00053220000068)                                                                                         | [momo購物網](https://www.momoshop.com.tw)                           | 36元                                                                                  | 1kg     | 0.036元/g    |
| 甘蔗液糖       | [台糖甘蔗液糖 5kg](https://www.ego888.com.tw/product/P230210004984?category_sn=617)                                                                                               | [台糖健康易購網](https://www.ego888.com.tw)                         | 235元                                                                                 | 5kg     | 0.047元/g    |
| 鹽             | [台鹽高級碘鹽](https://online.uni-prosperity.com.tw/zh/台鹽/1460000500101.html)                                                                                                   | [萬家福](https://online.uni-prosperity.com.tw)                      | 17元                                                                                  | 1kg     | 0.017元/g    |
| 岩鹽           | [科克蘭 研磨粉紅鹽及補充瓶 737公克](https://www.costco.com.tw/p/1605916)                                                                                                          | [Costco](https://www.costco.com.tw)                                 | 239元                                                                                 | 737g    | 0.324元/g    |
| 吉利丁         | [愛唯金級吉利丁片](https://www.cross-country.com.tw/SalePage/Index/4656811)                                                                                                       | [全國食材廣場](https://www.cross-country.com.tw)                    | 1100元                                                                                | 1kg     | 1.1元/g      |
| 果凍粉         | [惠昇12倍蒟蒻高纖果凍粉1kg](https://www.cross-country.com.tw/SalePage/Index/4656671)                                                                                              | [全國食材廣場](https://www.cross-country.com.tw)                    | 210元                                                                                 | 1kg     | 0.21元/g     |
| 香草精         | [美廚香草精 4oz](https://www.cross-country.com.tw/SalePage/Index/6867479?lang=zh-TW)                                                                                              | [全國食材廣場](https://www.cross-country.com.tw)                    | 118元                                                                                 | 98.3g   | 1.200元/g    |
| 巧克力筆       | [仙妮貝兒 DIY 巧克力筆 巧克力味 20g](https://shopee.tw/product/1511655/19984869350)                                                                                               | [蝦皮（微捲烘焙）](https://shopee.tw/shop/1511655)                  | 69元                                                                                  | 20g     | 3.45元/g     |
| 奧利奧碎屑     | [Oreo Crush 奧利奧巧克力碎屑 454g](https://www.cross-country.com.tw/SalePage/Index/6136762)                                                                                       | [全國食材廣場](https://www.cross-country.com.tw)                    | 150元                                                                                 | 454g    | 0.330元/g    |
| 抹茶粉         | [森半宇治抹茶粉 PCT-2 茗（無糖）](https://shopee.tw/product/6517228/42546630)                                                                                                     | [蝦皮（碩田）](https://shopee.tw/shop/6517228)                      | 3800元                                                                                | 500g    | 7.6元/g      |
| 焙茶粉         | [森半宇治莖烘焙茶粉（無糖）](https://shopee.tw/product/6517228/42545721)                                                                                                          | [蝦皮（碩田）](https://shopee.tw/shop/6517228)                      | 3000元                                                                                | 500g    | 6元/g        |
| 麥茶           | [伊藤園 黑豆麥茶茶包 8公克 X 30包 X 4袋](https://www.costco.com.tw/p/214743)                                                                                                      | [Costco](https://www.costco.com.tw)                                 | 420元                                                                                 | 960g    | 0.438元/g    |
| 紅茶           | [T世家 經典錫蘭紅茶包 2g×100](https://www.momoshop.com.tw/product/4273330)                                                                                                        | [桔揚股份有限公司（T世家）](suppliers.md#茶葉)                      | 125元                                                                                 | 200g    | 0.625元/g    |
| 茉香綠茶       | [T世家 經典茉香綠茶包 2g×100](https://www.momoshop.com.tw/product/4273332)                                                                                                        | [桔揚股份有限公司（T世家）](suppliers.md#茶葉)                      | 125元                                                                                 | 200g    | 0.625元/g    |
| 四季春         | 桔揚 四季春                                                                                                                                                                       | [桔揚股份有限公司（T世家）](suppliers.md#茶葉)                      | 待詢價                                                                                | 待詢價  | 待定         |
| 烏龍茶         | [T世家 經典凍頂烏龍茶包 2g×100](https://www.momoshop.com.tw/goods/GoodsDetail.jsp?i_code=4279166)                                                                                 | [桔揚股份有限公司（T世家）](suppliers.md#茶葉)                      | 125元                                                                                 | 200g    | 0.625元/g    |
| 金萱烏龍       | [T世家 金萱烏龍（得獎茶系列三角茶包）3g×24](https://www.momoshop.com.tw/product/8538560)                                                                                          | [桔揚股份有限公司（T世家）](suppliers.md#茶葉)                      | 199元                                                                                 | 72g     | 2.764元/g    |
| 芙香蘋果果茶   | [曼寧 芙香蘋果果茶 6g×40](https://shop.magnet.com.tw/products/fc-fruit-tea-mangosteen-mate-1)                                                                                     | [品皇咖啡（后政企業有限公司）](suppliers.md#茶葉)                   | 500元                                                                                 | 240g    | 2.083元/g    |
| 蘋果蜜香紅茶   | [曼寧 蘋果蜜香紅茶 3g×15](https://shop.magnet.com.tw/products/apple-honey-scented-black-tea)                                                                                      | [品皇咖啡（后政企業有限公司）](suppliers.md#茶葉)                   | 199元                                                                                 | 45g     | 4.422元/g    |
| 洋甘菊茶       | [曼寧 洋甘菊 1.5g×40](https://shop.magnet.com.tw/products/dreamy-chamomile40-tea-bags)                                                                                            | [品皇咖啡（后政企業有限公司）](suppliers.md#茶葉)                   | 250元                                                                                 | 60g     | 4.167元/g    |
| 薰衣草茶       | [曼寧 薰衣草 1.5g×40](https://shop.magnet.com.tw/products/%E3%80%90ima-herbal-tea-begs%E3%80%91serene-lavender40-tea-bags)                                                        | [品皇咖啡（后政企業有限公司）](suppliers.md#茶葉)                   | 250元                                                                                 | 60g     | 4.167元/g    |
| 玫瑰蜜桃果茶   | [曼寧 玫瑰蜜桃果茶 6g×40](https://shop.magnet.com.tw/products/fc-fruit-tea-rose-peach)                                                                                            | [品皇咖啡（后政企業有限公司）](suppliers.md#茶葉)                   | 500元                                                                                 | 240g    | 2.083元/g    |
| 有機伯爵茶     | [曼寧 有機經典伯爵紅茶 2g×20](https://shop.magnet.com.tw/products/organic-tea-selection-organic-classic-earl-grey)                                                                | [品皇咖啡（后政企業有限公司）](suppliers.md#茶葉)                   | 199元                                                                                 | 40g     | 4.975元/g    |
| 有機錫蘭紅茶   | [曼寧 有機錫蘭紅茶 3g×20](https://shop.magnet.com.tw/products/organic-tea-begs-ceylon-tea)                                                                                        | [品皇咖啡（后政企業有限公司）](suppliers.md#茶葉)                   | 250元                                                                                 | 60g     | 4.167元/g    |
| 碧螺春         | [T世家 碧螺春茶包 2g×48](https://www.momoshop.com.tw/product/8766229)                                                                                                             | [桔揚股份有限公司（T世家）](suppliers.md#茶葉)                      | 159元                                                                                 | 96g     | 1.656元/g    |
| 高山烏龍茶     | [T世家 阿里山高山茶包 2g×48](https://www.momoshop.com.tw/product/8766229)                                                                                                         | [桔揚股份有限公司（T世家）](suppliers.md#茶葉)                      | 159元                                                                                 | 96g     | 1.656元/g    |
| 蜜香紅茶       | [T世家 台灣蜜香紅茶包 2g×75×2 盒](https://www.momoshop.com.tw/product/8182133)                                                                                                    | [桔揚股份有限公司（T世家）](suppliers.md#茶葉)                      | 532元                                                                                 | 300g    | 1.773元/g    |
| 東方美人茶     | [峨眉鄉農會 東方美人茶三角茶包 2.5g×15](https://24h.pchome.com.tw/prod/DBALDH-A900G4RGB)                                                                                          | [峨眉鄉農會](suppliers.md#茶葉)                                     | 203元                                                                                 | 37.5g   | 5.413元/g    |
| 文山包種茶     | 坪林區農會 文山包種茶                                                                                                                                                             | [坪林區農會](suppliers.md#茶葉)                                     | 待詢價                                                                                | 待詢價  | 待定         |
| 凍頂烏龍茶     | [鹿谷鄉農會 甘鹿凍頂烏龍茶包 熟香 3g×20](https://www.momoshop.com.tw/product/10106024)                                                                                            | [鹿谷鄉農會](suppliers.md#茶葉)                                     | 459元                                                                                 | 60g     | 7.650元/g    |
| 木柵鐵觀音     | 臺北市木柵區農會 木柵鐵觀音                                                                                                                                                       | [臺北市木柵區農會](suppliers.md#茶葉)                               | 待詢價                                                                                | 待詢價  | 待定         |
| 日月潭紅茶     | [魚池鄉農會 初見-紅玉茶包 2g×20](https://24h.pchome.com.tw/prod/DBALAV-A900EQNAY)                                                                                                 | [魚池鄉農會](suppliers.md#茶葉)                                     | 260元                                                                                 | 40g     | 6.500元/g    |
| 紅烏龍         | [鹿野地區農會 紅烏龍茶包 2.5g×30](https://www.csfa.com.tw/product/detail/47/%E9%B9%BF%E9%87%8E%E5%9C%B0%E5%8D%80%E8%BE%B2%E6%9C%83-%E7%B4%85%E7%83%8F%E9%BE%8D%E8%8C%B6%E5%8C%85) | [鹿野地區農會](suppliers.md#茶葉)                                   | 500元                                                                                 | 75g     | 6.667元/g    |
| 咖啡豆         | [百里特 義式特調配方 大袋 10kg](https://www.brettcoffee.com.tw/product/italian-special-blend-wholesale/)                                                                          | [百里特有限公司](https://www.brettcoffee.com.tw/)                   | 5415元（暫估）                                                                        | 10kg    | 0.542元/g    |
| 氣泡水         | Marco FRIIA LITE HCS PLUS 現打（見[氣泡水機選型](equipment.md#氣泡水機選型)）                                                                                                     | 自製                                                                | 1200元（暫估）                                                                        | 450kg   | 0.003元/g    |
| 柚子茶         | [韓味不二柚子茶飲組](https://www.costco.com.tw/p/94941)                                                                                                                           | [Costco](https://www.costco.com.tw)                                 | 499元                                                                                 | 2kg     | 0.250元/g    |
| 蘋果果醬       | [Aohata 蘋果果醬（無蔗糖）](https://www.ambrosia.tw/product/【aohata】蘋果果醬無蔗糖-125g)                                                                                        | [駿伸企業](https://www.ambrosia.tw)                                 | 145元                                                                                 | 125g    | 1.16元/g     |
| 草莓果醬       | [Bonne Maman 草莓果醬](https://www.costco.com.tw/p/109857)                                                                                                                        | [Costco](https://www.costco.com.tw)                                 | 299元                                                                                 | 750g    | 0.399元/g    |
| 花生醬         | [Skippy 香脆花生醬 1.36公斤 X 2入](https://www.costco.com.tw/p/959991)                                                                                                            | [Costco](https://www.costco.com.tw)                                 | 659元                                                                                 | 2.72kg  | 0.242元/g    |
| 榛果可可醬     | [Nutella 能多益榛果可可醬](https://www.costco.com.tw/p/168704)                                                                                                                    | [Costco](https://www.costco.com.tw)                                 | 279元                                                                                 | 750g    | 0.372元/g    |
| 椰子水         | [IF 純椰子汁](https://www.costco.com.tw/p/145957)                                                                                                                                 | [Costco](https://www.costco.com.tw)                                 | 369元                                                                                 | 6060g   | 0.061元/g    |
| 蘋果汁         | [希望之雫蘋果汁](https://pxbox.es.pxmart.com.tw/product/151600)                                                                                                                   | [全聯全電商](https://pxbox.es.pxmart.com.tw)                        | 1199元                                                                                | 6300g   | 0.190元/g    |
| 檸檬汁         | [佳興《無糖》檸檬汁 1250ml](https://www.lemonjuice.com.tw/products/無糖佳興檸檬汁)                                                                                                | [佳興檸檬汁（順心食品有限公司）](https://www.lemonjuice.com.tw)     | 110元                                                                                 | 1262.5g | 0.087元/g    |
| 柳橙原汁       | [冠南 冷凍柳橙原汁 850g（25 罐/箱）](https://guan-nan.com.tw/index.php?belongid=5&id=35&index=6&lang=cht&option=product&task=pageinfo)                                            | [冠南生物科技有限公司](https://guan-nan.com.tw)                     | 166元（暫估）                                                                         | 850g    | 0.195元/g    |
| 彈珠汽水糖漿   | [三田飲料 彈珠汽水糖漿 1000ml](https://www.mlf.com.tw/index.php?route=product/product&product_id=415)                                                                             | [三商食品](https://www.mlf.com.tw)                                  | 450元                                                                                 | 1220g   | 0.369元/g    |
| 哈密瓜濃縮汁   | [三田飲料 哈密瓜濃縮汁 1000ml](https://www.mlf.com.tw/index.php?route=product/product&product_id=687)                                                                             | [三商食品](https://www.mlf.com.tw)                                  | 555元                                                                                 | 1220g   | 0.455元/g    |
| 阿華田         | [阿華田 營養巧克力麥芽飲品經典組 1350公克 X 2入](https://www.costco.com.tw/p/358908)                                                                                              | [Costco](https://www.costco.com.tw)                                 | 679元                                                                                 | 2.7kg   | 0.251元/g    |
| 蜂蜜脆片       | [雀巢蜂蜜脆片 370g](https://pxbox.es.pxmart.com.tw/product/4456)                                                                                                                  | [全聯全電商](https://pxbox.es.pxmart.com.tw)                        | 132元                                                                                 | 370g    | 0.357元/g    |
| 橄欖油         | [奧利塔純橄欖油 1L](https://shop.hseiyi.com/SalePage/Index/5815098)                                                                                                               | [義大利廚房](https://shop.hseiyi.com)                               | 499元                                                                                 | 910g    | 0.548元/g    |
| 牛番茄         | [履歷牛番茄 500g/盒](https://online.uni-prosperity.com.tw/zh/2202103200101.html)                                                                                                  | [萬家福](https://online.uni-prosperity.com.tw)                      | 69元                                                                                  | 500g    | 0.138元/g    |
| 西芹           | [美國西芹 600g](https://online.uni-prosperity.com.tw/zh/2201039800101.html)                                                                                                       | [萬家福](https://online.uni-prosperity.com.tw)                      | 79元                                                                                  | 600g    | 0.132元/g    |
| 蒜頭           | [履歷蒜頭 300g/袋](https://online.uni-prosperity.com.tw/zh/2203014600101.html)                                                                                                    | [萬家福](https://online.uni-prosperity.com.tw)                      | 89元                                                                                  | 300g    | 0.297元/g    |
| 洋蔥           | [進口洋蔥 10公斤](https://www.costco.com.tw/Business-Delivery/Food-Beverages-Pet-Supplies/Chilled-Food/Import-Onion-10-kg/p/85744)                                                | [Costco](https://www.costco.com.tw)                                 | 559元                                                                                 | 10kg    | 0.056元/g    |
| 紅蘿蔔         | [產銷履歷 VDS 活力胡蘿蔔 5公斤](https://www.costco.com.tw/Food-Dining/Frozen-Fresh-Food/Chilled-Fresh-Food/TAP-VDS-Fresh-Carrots-5-kg/p/997672)                                   | [Costco](https://www.costco.com.tw)                                 | 385元                                                                                 | 5kg     | 0.077元/g    |
| 綠花椰菜       | [GREENS 青花菜 1000g](https://www.momoshop.com.tw/product/8037892)                                                                                                                | [momo購物網](https://www.momoshop.com.tw)                           | 172元                                                                                 | 1kg     | 0.172元/g    |
| 玉米筍         | [履歷去殼玉米筍 約120g/盒](https://online.uni-prosperity.com.tw/zh/2202109000101.html)                                                                                            | [萬家福](https://online.uni-prosperity.com.tw)                      | 39元                                                                                  | 120g    | 0.325元/g    |
| 生菜           | [履歷福山萵苣 約250g/包](https://online.uni-prosperity.com.tw/zh/%E5%B1%A5%E6%AD%B7%E7%94%A2%E9%8A%B7%E8%BE%B2%E7%94%A2%E5%93%81/2200005800101.html)                              | [萬家福](https://online.uni-prosperity.com.tw)                      | 29元                                                                                  | 250g    | 0.116元/g    |
| 番茄糊         | [漢斯蕃茄配司 340g](https://pxbox.es.pxmart.com.tw/product/270022)                                                                                                                | [全聯全電商](https://pxbox.es.pxmart.com.tw)                        | 131元                                                                                 | 340g    | 0.385元/g    |
| 番茄醬         | [亨氏 蕃茄醬 3.23公斤](https://www.costco.com.tw/p/51290)                                                                                                                         | [Costco](https://www.costco.com.tw)                                 | 215元                                                                                 | 3.23kg  | 0.067元/g    |
| 水             | 飲用水                                                                                                                                                                            | [台水](https://www.water.gov.tw/ch/Subject/Detail/1288?nodeId=813)  | 12.08元                                                                               | 1000kg  | 0.000012元/g |
| 義大利麵       | [Garofalo 義大利麵 500公克 X 8入](https://www.costco.com.tw/p/880456)                                                                                                             | [Costco](https://www.costco.com.tw)                                 | 429元                                                                                 | 4kg     | 0.107元/g    |
| 帕瑪森起司粉   | [卡夫 100%帕馬森起司粉 227公克](https://www.costco.com.tw/p/244895)                                                                                                               | [Costco](https://www.costco.com.tw)                                 | 167元                                                                                 | 227g    | 0.736元/g    |
| 黑胡椒         | [味好美 粗粒黑胡椒 400公克](https://www.costco.com.tw/p/12003)                                                                                                                    | [Costco](https://www.costco.com.tw)                                 | 289元                                                                                 | 400g    | 0.723元/g    |
| 義大利香料     | [味好美 義大利式香料 160公克](https://www.costco.com.tw/p/143017)                                                                                                                 | [Costco](https://www.costco.com.tw)                                 | 239元                                                                                 | 160g    | 1.494元/g    |
| 巴西里         | [小磨坊 洋香菜葉 250g](https://www.cross-country.com.tw/SalePage/Index/7205136?lang=zh-TW)                                                                                        | [全國食材廣場](https://www.cross-country.com.tw)                    | 297元                                                                                 | 250g    | 1.188元/g    |
| 松露醬         | [Tartuferia 黑松露菌菇醬 500公克](https://www.costco.com.tw/p/125936)                                                                                                             | [Costco](https://www.costco.com.tw)                                 | 559元                                                                                 | 500g    | 1.118元/g    |
| 美乃滋         | [Kewpie 美奶滋 1公斤](https://www.costco.com.tw/p/217493)                                                                                                                         | [Costco](https://www.costco.com.tw)                                 | 259元                                                                                 | 1kg     | 0.259元/g    |
| 鴻喜菇雪白菇   | [菇菇好 有機鴻喜菇雪白菇組合 150公克 X 20入](https://www.costco.com.tw/p/156840)                                                                                                  | [Costco](https://www.costco.com.tw)                                 | 749元                                                                                 | 3kg     | 0.250元/g    |
| 奶油           | [安佳無鹽奶油 454g](https://tw.bid.yahoo.com/item/100065441419)                                                                                                                   | [Yahoo拍賣（烘焙百貨）](https://tw.bid.yahoo.com/item/100065441419) | 200元                                                                                 | 454g    | 0.441元/g    |
| 低筋麵粉       | [嘉禾牌 低筋粉心麵粉 1KG](https://tw.buy.yahoo.com/brands/41237002)                                                                                                               | [Yahoo購物中心](https://tw.buy.yahoo.com)                           | 72元                                                                                  | 1kg     | 0.072元/g    |
| 泡打粉         | [Everstyle 柏泰無鋁泡打粉 100g](https://www.cross-country.com.tw/SalePage/Index/3873569)                                                                                          | [全國食材廣場](https://www.cross-country.com.tw)                    | 55元                                                                                  | 100g    | 0.55元/g     |
| 白巧克力       | [嘉麗寶 28% 純白巧克力鈕扣 400g](https://www.yh-food.com/shopdetail_tw.php?id=3793)                                                                                               | [裕軒食品](https://www.yh-food.com)                                 | 465元                                                                                 | 400g    | 1.163元/g    |
| 檸檬           | [履歷檸檬 5–6入/盒](https://online.uni-prosperity.com.tw/zh/2210028200101.html)                                                                                                   | [萬家福](https://online.uni-prosperity.com.tw)                      | 109元                                                                                 | 5個     | 21.8元/個    |
| 奶油乳酪       | [菲力鮮奶油乳酪 250G](https://online.uni-prosperity.com.tw/zh/%E8%8F%B2%E5%8A%9B/1504205400101.html)                                                                              | [萬家福](https://online.uni-prosperity.com.tw)                      | 139元                                                                                 | 250g    | 0.556元/g    |
| 雞蛋           | [御品園土雞蛋（放牧冷藏）400g](https://online.uni-prosperity.com.tw/zh/%E5%BE%A1%E5%93%81%E5%9C%92/1507007400101.html)                                                            | [萬家福](https://online.uni-prosperity.com.tw)                      | 130元                                                                                 | 400g    | 0.325元/g    |
| 厚片吐司       | [義珍香 鮮奶吐司（厚片）5片](https://smiletoast.com/index.php/shop-main/shop-grid-w-left-sidebar-2/%E9%AE%AE%E5%A5%B6%E5%90%90%E5%8F%B8-%E5%8E%9A%E7%89%87-detail)                | [義珍香烘焙坊](https://smiletoast.com)                              | 95元                                                                                  | 450g    | 0.211元/g    |
| 蛤蠣           | [黑金文蛤 600g](https://www.hucc-coop.tw/product/content/03030110004)                                                                                                             | [主婦聯盟](https://www.hucc-coop.tw)                                | 199元                                                                                 | 600g    | 0.332元/g    |
| 白酒           | [班洛克 夏多內白葡萄酒 750ml](https://www.costco.com.tw/Warehouse-Only/Wine-Liquor/White-wine/BANROCK-STATION-CHARD-750-ml/p/33194)                                               | [Costco](https://www.costco.com.tw)                                 | 219元                                                                                 | 742.5g  | 0.295元/g    |
| 乾辣椒碎       | [乾燥辣椒片 Red chilli flakes 300g](https://www.theeupantry.com/products/red-chilli-flakes-20g)                                                                                   | [The EU Pantry](https://www.theeupantry.com)                        | 250元                                                                                 | 300g    | 0.833元/g    |
| 脫皮辣椒       | [福松脫皮辣椒 450g（12 瓶/箱）](https://www.furesong.com.tw/tw/product-detail/83)                                                                                                 | [福松食品](https://www.furesong.com.tw)                             | 1200元                                                                                | 5.4kg   | 0.222元/g    |
| 薯條           | [Lamb Weston C2800 3/8" 調味脆薯 XL（6 包/箱）](https://drive.google.com/file/d/1y6pZm8q3y7iSSCQGsiCcRlC5ctEs-h3v/view)                                                           | [欣伯國際](https://keeper.com.tw/prokeeper/potato/)                 | 450元（零售價）                                                                       | 2.26kg  | 0.199元/g    |
| 洋蔥圈         | [Lamb Weston OR2 洋蔥圈（約 60 個/包，6 包/箱）](https://drive.google.com/file/d/1y6pZm8q3y7iSSCQGsiCcRlC5ctEs-h3v/view)                                                          | [欣伯國際](https://keeper.com.tw/prokeeper/potato/)                 | 280元（零售價）                                                                       | 1kg     | 0.28元/g     |
| 薯餅           | [Lamb Weston X7982 四角薯餅 640g（10 片）](https://www.shop.keeper.com.tw/collections/lamb-weston/products/lw-x7982s)                                                             | [欣伯國際](https://keeper.com.tw/prokeeper/potato/)                 | 160元（零售價）                                                                       | 640g    | 0.25元/g     |
| 雞腿肉         | [卜蜂 台灣冷凍去骨雞腿肉 2.5公斤 X 6入](https://www.costco.com.tw/p/146146)                                                                                                       | [Costco](https://www.costco.com.tw)                                 | 3429元                                                                                | 15kg    | 0.229元/g    |
| 起司條         | [紅龍 起司棒 1公斤（約 46–50 條）](https://www.3377.com.tw/zh_TW/products-details/no/1591523636001)                                                                               | [小可生鮮](https://www.3377.com.tw)                                 | 345元                                                                                 | 1kg     | 0.345元/g    |
| 鱈魚條         | [海皇 MSC 鱈魚條 600g（20 條）](https://www.twone888.com/buy/main_products.php?pid=2456)                                                                                          | [泉洋](https://www.twone888.com)                                    | 200元                                                                                 | 600g    | 0.333元/g    |
| 鹽酥雞         | [卜蜂 無骨鹹酥雞 原味 1公斤](https://www.3377.com.tw/zh_TW/products-details/no/1595063350001)                                                                                     | [小可生鮮](https://www.3377.com.tw)                                 | 225元                                                                                 | 1kg     | 0.225元/g    |
| 魷魚圈         | [川佑 酥炸小品 酥炸魷魚圈 500g](https://www.twone888.com/buy/main_products.php?pid=2845)                                                                                          | [泉洋](https://www.twone888.com)                                    | 195元                                                                                 | 500g    | 0.39元/g     |
| 原味雞塊       | [欣伯 K15 原形雞塊（15 包/箱）](https://drive.google.com/file/d/1y6pZm8q3y7iSSCQGsiCcRlC5ctEs-h3v/view)                                                                           | [欣伯國際](https://keeper.com.tw/prokeeper/potato/)                 | [260元（零售價）](https://www.shop.keeper.com.tw/collections/potato/products/fri-k15) | 1kg     | 0.26元/g     |
| 培根           | [富統 冷藏切片培根 2公斤](https://www.costco.com.tw/p/34179)                                                                                                                      | [Costco](https://www.costco.com.tw)                                 | 475元                                                                                 | 2kg     | 0.238元/g    |
| 蝦仁           | [科克蘭 冷凍養殖去殼去尾大生蝦仁 907公克](https://www.costco.com.tw/p/7777001)                                                                                                    | [Costco](https://www.costco.com.tw)                                 | 515元                                                                                 | 907g    | 0.568元/g    |
| 濃縮鮮雞汁     | [康寶濃縮鮮雞汁 1kg](https://hocom.tw/h/ProductDetail?key=8599765828&productId=12135)                                                                                             | [明光行](https://hocom.tw)                                          | 405元                                                                                 | 1kg     | 0.405元/g    |
| 紅醬           | 自製，見 [食譜](recipes.md#紅醬)                                                                                                                                                  | 自製                                                                | 284元                                                                                 | 2300g   | 0.123元/g    |
| 白醬           | 自製，見 [食譜](recipes.md#白醬)                                                                                                                                                  | 自製                                                                | 173元                                                                                 | 900g    | 0.192元/g    |
| 雞高湯         | 自製，見 [食譜](recipes.md#雞高湯)                                                                                                                                                | 自製                                                                | 16元                                                                                  | 1040g   | 0.015元/g    |
| 優格           | 自製，見 [食譜](recipes.md#優格)                                                                                                                                                  | 自製                                                                | 163元                                                                                 | 1000g   | 0.163元/g    |
| 希臘優格       | 自製，見 [食譜](recipes.md#希臘優格)                                                                                                                                              | 自製                                                                | 81.5元                                                                                | 200g    | 0.408元/g    |
| 奶蓋           | 自製，見 [食譜](recipes.md#奶蓋-1)                                                                                                                                                | 自製                                                                | 69元                                                                                  | 249g    | 0.277元/g    |
| 岩鹽奶蓋       | 自製，見 [食譜](recipes.md#岩鹽奶蓋)                                                                                                                                              | 自製                                                                | 70元                                                                                  | 250g    | 0.28元/g     |
| 抹茶奶蓋       | 自製，見 [食譜](recipes.md#抹茶奶蓋)                                                                                                                                              | 自製                                                                | 130元                                                                                 | 257g    | 0.506元/g    |
| 焙茶奶蓋       | 自製，見 [食譜](recipes.md#焙茶奶蓋)                                                                                                                                              | 自製                                                                | 117元                                                                                 | 257g    | 0.455元/g    |
| 咖啡奶蓋       | 自製，見 [食譜](recipes.md#咖啡奶蓋)                                                                                                                                              | 自製                                                                | 69元                                                                                  | 285g    | 0.242元/g    |
| 紅茶茶湯       | 自製，見 [食譜](recipes.md#紅茶茶湯)                                                                                                                                              | 自製                                                                | 19元                                                                                  | 1450g   | 0.013元/g    |
| 綠茶茶湯       | 自製，見 [食譜](recipes.md#綠茶茶湯)                                                                                                                                              | 自製                                                                | 19元                                                                                  | 1450g   | 0.013元/g    |
| 希臘優格冰淇淋 | 自製，見 [食譜](recipes.md#希臘優格冰淇淋)                                                                                                                                        | 自製                                                                | 227元                                                                                 | 880g    | 0.258元/g    |

## 名稱翻譯

匯入時每項食材都要有五種語言的名稱。

| zh-TW          | zh-CN          | en                                | ja                                 | ko                        |
| -------------- | -------------- | --------------------------------- | ---------------------------------- | ------------------------- |
| 牛奶           | 牛奶           | Milk                              | 牛乳                               | 우유                      |
| 燕麥奶         | 燕麦奶         | Oat Milk                          | オーツミルク                       | 오트 음료                 |
| 鮮奶油         | 淡奶油         | Whipping Cream                    | 生クリーム                         | 생크림                    |
| 優格菌         | 酸奶菌         | Yogurt Starter                    | ヨーグルト種菌                     | 요거트 종균               |
| 糖             | 糖             | Sugar                             | 砂糖                               | 설탕                      |
| 甘蔗液糖       | 甘蔗液糖       | Liquid Cane Sugar                 | サトウキビ液糖                     | 사탕수수 액당             |
| 鹽             | 盐             | Salt                              | 塩                                 | 소금                      |
| 岩鹽           | 岩盐           | Rock Salt                         | 岩塩                               | 암염                      |
| 吉利丁         | 吉利丁         | Gelatin                           | ゼラチン                           | 젤라틴                    |
| 果凍粉         | 果冻粉         | Jelly Powder                      | ゼリーの素                         | 젤리 가루                 |
| 香草精         | 香草精         | Vanilla Extract                   | バニラエクストラクト               | 바닐라 익스트랙트         |
| 巧克力筆       | 巧克力笔       | Chocolate Pen                     | チョコペン                         | 초코펜                    |
| 奧利奧碎屑     | 奥利奥碎屑     | Oreo Crumbs                       | オレオクランブル                   | 오레오 크럼블             |
| 抹茶粉         | 抹茶粉         | Matcha Powder                     | 抹茶パウダー                       | 말차 가루                 |
| 焙茶粉         | 焙茶粉         | Hojicha Powder                    | ほうじ茶パウダー                   | 호지차 가루               |
| 麥茶           | 麦茶           | Barley Tea                        | 麦茶                               | 보리차                    |
| 紅茶           | 红茶           | Black Tea                         | 紅茶                               | 홍차                      |
| 茉香綠茶       | 茉香绿茶       | Jasmine Green Tea                 | ジャスミン緑茶                     | 재스민 녹차               |
| 四季春         | 四季春         | Four Seasons Oolong Tea           | 四季春茶                           | 사계춘차                  |
| 烏龍茶         | 乌龙茶         | Oolong Tea                        | 烏龍茶                             | 우롱차                    |
| 金萱烏龍       | 金萱乌龙       | Jin Xuan Oolong Tea               | 金萱烏龍茶                         | 금훤 우롱차               |
| 芙香蘋果果茶   | 芙香苹果果茶   | Hibiscus Apple Fruit Tea          | ハイビスカスアップルフルーツティー | 히비스커스 사과 과일차    |
| 蘋果蜜香紅茶   | 苹果蜜香红茶   | Apple Honey-Scented Black Tea     | アップル蜜香紅茶                   | 사과 밀향 홍차            |
| 洋甘菊茶       | 洋甘菊茶       | Chamomile Tea                     | カモミールティー                   | 캐모마일차                |
| 薰衣草茶       | 薰衣草茶       | Lavender Tea                      | ラベンダーティー                   | 라벤더차                  |
| 玫瑰蜜桃果茶   | 玫瑰蜜桃果茶   | Rose Peach Fruit Tea              | ローズピーチフルーツティー         | 장미 복숭아 과일차        |
| 有機伯爵茶     | 有机伯爵茶     | Organic Earl Grey Tea             | オーガニックアールグレイ           | 유기농 얼그레이           |
| 有機錫蘭紅茶   | 有机锡兰红茶   | Organic Ceylon Black Tea          | オーガニックセイロン紅茶           | 유기농 실론 홍차          |
| 碧螺春         | 碧螺春         | Biluochun Green Tea               | 碧螺春                             | 벽라춘                    |
| 高山烏龍茶     | 高山乌龙茶     | High Mountain Oolong Tea          | 高山烏龍茶                         | 고산 우롱차               |
| 蜜香紅茶       | 蜜香红茶       | Honey-Scented Black Tea           | 蜜香紅茶                           | 밀향 홍차                 |
| 東方美人茶     | 东方美人茶     | Oriental Beauty Tea               | 東方美人茶                         | 동방미인차                |
| 文山包種茶     | 文山包种茶     | Wenshan Baozhong Tea              | 文山包種茶                         | 문산 포종차               |
| 凍頂烏龍茶     | 冻顶乌龙茶     | Dong Ding Oolong Tea              | 凍頂烏龍茶                         | 동정 우롱차               |
| 木柵鐵觀音     | 木栅铁观音     | Muzha Tieguanyin Tea              | 木柵鉄観音                         | 목책 철관음               |
| 日月潭紅茶     | 日月潭红茶     | Sun Moon Lake Black Tea           | 日月潭紅茶                         | 일월담 홍차               |
| 紅烏龍         | 红乌龙         | Red Oolong Tea                    | 紅烏龍茶                           | 홍우롱차                  |
| 咖啡豆         | 咖啡豆         | Coffee Beans                      | コーヒー豆                         | 커피 원두                 |
| 氣泡水         | 气泡水         | Sparkling Water                   | 炭酸水                             | 탄산수                    |
| 柚子茶         | 柚子茶         | Yuzu Tea                          | ゆず茶                             | 유자차                    |
| 蘋果果醬       | 苹果果酱       | Apple Jam                         | りんごジャム                       | 사과잼                    |
| 草莓果醬       | 草莓果酱       | Strawberry Jam                    | いちごジャム                       | 딸기잼                    |
| 花生醬         | 花生酱         | Peanut Butter                     | ピーナッツバター                   | 땅콩버터                  |
| 榛果可可醬     | 榛果可可酱     | Hazelnut Cocoa Spread             | ヘーゼルナッツココアスプレッド     | 헤이즐넛 코코아 스프레드  |
| 椰子水         | 椰子水         | Coconut Water                     | ココナッツウォーター               | 코코넛워터                |
| 蘋果汁         | 苹果汁         | Apple Juice                       | りんごジュース                     | 사과 주스                 |
| 檸檬汁         | 柠檬汁         | Lemon Juice                       | レモン果汁                         | 레몬즙                    |
| 柳橙原汁       | 橙汁           | Pure Orange Juice                 | オレンジ果汁                       | 오렌지 주스               |
| 彈珠汽水糖漿   | 弹珠汽水糖浆   | Ramune Syrup                      | ラムネシロップ                     | 라무네 시럽               |
| 哈密瓜濃縮汁   | 哈密瓜糖浆     | Melon Syrup                       | メロンシロップ                     | 멜론 시럽                 |
| 阿華田         | 阿华田         | Ovaltine                          | オバルチン                         | 오발틴                    |
| 蜂蜜脆片       | 蜂蜜脆片       | Honey Cereal Flakes               | ハニーフレーク                     | 허니 시리얼               |
| 橄欖油         | 橄榄油         | Olive Oil                         | オリーブオイル                     | 올리브오일                |
| 牛番茄         | 牛番茄         | Beefsteak Tomato                  | ビーフステーキトマト               | 비프스테이크 토마토       |
| 西芹           | 西芹           | Celery                            | セロリ                             | 셀러리                    |
| 蒜頭           | 蒜头           | Garlic                            | にんにく                           | 마늘                      |
| 洋蔥           | 洋葱           | Onion                             | 玉ねぎ                             | 양파                      |
| 紅蘿蔔         | 胡萝卜         | Carrot                            | にんじん                           | 당근                      |
| 綠花椰菜       | 西兰花         | Broccoli                          | ブロッコリー                       | 브로콜리                  |
| 玉米筍         | 玉米笋         | Baby Corn                         | ヤングコーン                       | 베이비콘                  |
| 生菜           | 生菜           | Lettuce                           | レタス                             | 상추                      |
| 番茄糊         | 番茄膏         | Tomato Paste                      | トマトペースト                     | 토마토 페이스트           |
| 番茄醬         | 番茄酱         | Ketchup                           | ケチャップ                         | 케첩                      |
| 水             | 水             | Water                             | 水                                 | 물                        |
| 義大利麵       | 意大利面       | Pasta                             | パスタ                             | 파스타                    |
| 帕瑪森起司粉   | 帕玛森芝士粉   | Grated Parmesan                   | パルメザン粉チーズ                 | 파르메산 치즈 가루        |
| 黑胡椒         | 黑胡椒         | Black Pepper                      | 黒こしょう                         | 흑후추                    |
| 義大利香料     | 意大利香料     | Italian Seasoning                 | イタリアンシーズニング             | 이탈리안 시즈닝           |
| 巴西里         | 干欧芹         | Dried Parsley                     | 乾燥パセリ                         | 건조 파슬리               |
| 松露醬         | 黑松露菌菇酱   | Black Truffle and Mushroom Paste  | 黒トリュフときのこのペースト       | 블랙 트러플 버섯 페이스트 |
| 美乃滋         | 蛋黄酱         | Mayonnaise                        | マヨネーズ                         | 마요네즈                  |
| 鴻喜菇雪白菇   | 蟹味菇白玉菇   | Brown and White Shimeji Mushrooms | ぶなしめじとホワイトぶなしめじ     | 갈색·흰색 만가닥버섯      |
| 奶油           | 黄油           | Butter                            | バター                             | 버터                      |
| 低筋麵粉       | 低筋面粉       | Cake Flour                        | 薄力粉                             | 박력분                    |
| 泡打粉         | 泡打粉         | Baking Powder                     | ベーキングパウダー                 | 베이킹파우더              |
| 白巧克力       | 白巧克力       | White Chocolate                   | ホワイトチョコレート               | 화이트초콜릿              |
| 檸檬           | 柠檬           | Lemon                             | レモン                             | 레몬                      |
| 奶油乳酪       | 奶油奶酪       | Cream Cheese                      | クリームチーズ                     | 크림치즈                  |
| 雞蛋           | 鸡蛋           | Egg                               | 卵                                 | 달걀                      |
| 厚片吐司       | 厚片吐司       | Thick-Sliced Toast Bread          | 厚切り食パン                       | 두꺼운 식빵               |
| 蛤蠣           | 蛤蜊           | Clams                             | はまぐり                           | 조개                      |
| 白酒           | 白葡萄酒       | White Wine                        | 白ワイン                           | 화이트와인                |
| 乾辣椒碎       | 干辣椒碎       | Dried Chili Flakes                | 乾燥唐辛子フレーク                 | 건고추 플레이크           |
| 脫皮辣椒       | 剥皮辣椒       | Taiwanese Pickled Green Chilies   | 台湾の青唐辛子漬け                 | 대만식 고추절임           |
| 薯條           | 薯条           | French Fries                      | フライドポテト                     | 감자튀김                  |
| 洋蔥圈         | 洋葱圈         | Onion Rings                       | オニオンリング                     | 어니언링                  |
| 薯餅           | 薯饼           | Hash Brown                        | ハッシュポテト                     | 해시브라운                |
| 雞腿肉         | 鸡腿肉         | Chicken Thigh                     | 鶏もも肉                           | 닭다리살                  |
| 起司條         | 芝士条         | Mozzarella Sticks                 | モッツァレラスティック             | 모차렐라 스틱             |
| 鱈魚條         | 鳕鱼条         | Fish Fingers                      | フィッシュフライ                   | 피시 핑거                 |
| 鹽酥雞         | 盐酥鸡         | Popcorn Chicken                   | 台湾風からあげ                     | 대만식 팝콘치킨           |
| 魷魚圈         | 鱿鱼圈         | Calamari Rings                    | イカリングフライ                   | 오징어링                  |
| 原味雞塊       | 原味鸡块       | Chicken Nuggets                   | チキンナゲット                     | 치킨너겟                  |
| 培根           | 培根           | Bacon                             | ベーコン                           | 베이컨                    |
| 蝦仁           | 虾仁           | Peeled Shrimp                     | むきえび                           | 새우살                    |
| 濃縮鮮雞汁     | 浓缩鲜鸡汁     | Concentrated Chicken Stock        | 濃縮チキンブイヨン                 | 농축 치킨 스톡            |
| 紅醬           | 红酱           | Tomato Sauce                      | トマトソース                       | 토마토 소스               |
| 白醬           | 白酱           | Cream Sauce                       | クリームソース                     | 크림 소스                 |
| 雞高湯         | 鸡高汤         | Chicken Stock                     | 鶏だし                             | 닭 육수                   |
| 優格           | 酸奶           | Yogurt                            | ヨーグルト                         | 요거트                    |
| 希臘優格       | 希腊酸奶       | Greek Yogurt                      | ギリシャヨーグルト                 | 그릭요거트                |
| 奶蓋           | 奶盖           | Cream Cap                         | クリームキャップ                   | 크림 캡                   |
| 岩鹽奶蓋       | 岩盐奶盖       | Rock Salt Cream Cap               | 岩塩クリームキャップ               | 암염 크림 캡              |
| 抹茶奶蓋       | 抹茶奶盖       | Matcha Cream Cap                  | 抹茶クリームキャップ               | 말차 크림 캡              |
| 焙茶奶蓋       | 焙茶奶盖       | Hojicha Cream Cap                 | ほうじ茶クリームキャップ           | 호지차 크림 캡            |
| 咖啡奶蓋       | 咖啡奶盖       | Coffee Cream Cap                  | コーヒークリームキャップ           | 커피 크림 캡              |
| 紅茶茶湯       | 红茶茶汤       | Brewed Black Tea                  | 紅茶抽出液                         | 우린 홍차                 |
| 綠茶茶湯       | 绿茶茶汤       | Brewed Green Tea                  | 緑茶抽出液                         | 우린 녹차                 |
| 希臘優格冰淇淋 | 希腊酸奶冰淇淋 | Greek Yogurt Ice Cream            | ギリシャヨーグルトアイス           | 그릭요거트 아이스크림     |

## 炸物候選

只列裹好粉、不需解凍直接下鍋的款式。鹽酥雞與魷魚圈已選定（見上表），以下留作備選。

### 鹽酥雞候選

| 商品                                                                           | 通路                                             | 價格  | 內容量 | 特點                                                        |
| ------------------------------------------------------------------------------ | ------------------------------------------------ | ----- | ------ | ----------------------------------------------------------- |
| [超秦肉品 台灣鹹酥雞](https://www.cross-country.com.tw/SalePage/Index/8916258) | [全國食材廣場](https://www.cross-country.com.tw) | 340元 | 1kg    | 國產雞胸肉丁沾地瓜粉預炸，台式口味、微辣；工廠在桃園區      |
| [大成 經典鹹酥雞](https://www.ihergo.com/store/chinabest1/product/no2348773)   | 待定                                             | 待定  | 500g   | 預炸，胡椒調味                                              |
| [卜蜂 冷凍無骨香酥雞（800公克 X 3入）](https://www.costco.com.tw/p/125506)     | [Costco](https://www.costco.com.tw)              | 589元 | 2.4kg  | 調味偏淡（胡椒、洋蔥、大蒜），較像美式雞米花；最低訂購 2 組 |

### 魷魚圈候選

| 商品                                                                                                         | 通路         | 價格  | 內容量          | 特點                                                             |
| ------------------------------------------------------------------------------------------------------------ | ------------ | ----- | --------------- | ---------------------------------------------------------------- |
| [晉宗 裹粉魷魚圈](https://www.jinzong.com.tw/jinzong/index.php?action=product_detail&prod_no=P0059200180698) | 晉宗冷凍食品 | 770元 | 2kg（約 80 個） | 2026-12-22 查價時缺貨；阿根廷魷魚原肉生鮮裹粉，180°C 炸 5–6 分鐘 |
| [中二廚 酥炸魷魚圈](https://c2k.com.tw/index.php?product_id=549&route=product%2Fproduct)                     | 中二廚       | 待定  | 750g            | 台灣製；含魚漿，為重組魷魚圈                                     |

## 麵包候選

要上架鹽可頌、肉桂捲、厚片吐司；厚片吐司以鮮奶吐司優先。進貨以價格與方便為準，能同一家進最好。

### 鹽可頌候選

尚未找到業務用的冷凍鹽可頌；Bridor 沒有鹽可頌。

| 商品   | 通路                                                            | 價格   | 內容量 | 特點                                                                    |
| ------ | --------------------------------------------------------------- | ------ | ------ | ----------------------------------------------------------------------- |
| 鹽可頌 | [親民食品](https://www.cmabakery.com)（02-2999-9381，新北三重） | 待詢價 | 待詢價 | 麵包工廠，可頌與吐司都有，接 OEM 與少量批發；官網沒列鹽可頌，要問能否做 |

### 肉桂捲候選

| 商品                                                                                               | 通路                                                                   | 價格   | 內容量 | 特點                                     |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------ | ------ | ---------------------------------------- |
| [Bridor 肉桂捲](https://www.treasurefoods.com.tw/portfolio-2/pinterest-list/111-ultra-kanel-swirl) | [元寶食品](https://www.treasurefoods.com.tw)（02-2792-3837，台北內湖） | 待詢價 | 100g   | 法國製冷凍麵糰；元寶也有 Bridor 迷你可頌 |

### 厚片吐司候選

已選定義珍香的鮮奶吐司（見上表），以下留作備選；用量穩定後，巴特里的鮮奶吐司可冷凍 90 天、較適合營業用，有報價再比較。

| 商品                                                                                                  | 通路                                  | 價格   | 內容量                     | 特點                                                                                               |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------- | ------ | -------------------------- | -------------------------------------------------------------------------------------------------- |
| 吐司                                                                                                  | [親民食品](https://www.cmabakery.com) | 待詢價 | 待詢價                     | 要問有沒有鮮奶吐司、能否切 2.5 公分厚片                                                            |
| [巴特里 鮮奶吐司](https://www.butter-a-lee.com.tw/goods/2894)                                         | 巴特里食品（0800-398666，高雄）       | 待詢價 | 每條 12×12×37 公分         | 可選 2.5 公分厚片（每條約 14 片）；4 條一箱；冷凍 90 天；含麩質之穀物、牛奶、雞蛋；滿 6,000 元免運 |
| [巴特里 全麥吐司](https://www.butter-a-lee.com.tw/goods/2898)                                         | 巴特里食品（0800-398666，高雄）       | 待詢價 | 每條 12×12×37 公分         | 可選不切、1.5 公分或 2.5 公分厚片（每條約 14 片）；4 條一箱；冷凍 90 天；滿 6,000 元免運           |
| [倍銘 金牌獎厚片吐司](https://beimingbakery.com/portfolio-item/%E5%8E%9A%E7%89%87%E5%90%90%E5%8F%B8/) | 倍銘食品（台中）                      | 待詢價 | 12 片，每片 2.5 公分，960g | 冷凍批發；另有鮮奶吐司，但只列 20、24 片的薄片規格                                                 |

## 備註

- 牛奶：70 元是先前向光泉牧場打探到的價格，不是正式報價。包裝標示 936ml，以密度 1.03g/ml 換算為 964g（[澳紐食品標準局比重表](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities)的全脂牛乳）。
- 鮮奶油：包裝標示 250ml，以原廠淨重換算為 252.5g（[安佳動物性鮮奶油產品資料](https://superiorfs.com.au/Documents/PB.1683%20Anchor%20Food%20Professionals%20Whipping%20Cream%20UHT.pdf)每箱淨重 6.06kg，[每箱 24 瓶](https://www.anchorfoodprofessionals.com/hk/en/our-products/cream/anchor-whipping-cream.html)），密度約 1.01g/ml。
- 香草精：台灣紅鑽石（Red Diamond）優奇香草精，成分為水、酒精、天然香料，[規格 113ml](https://www.heybaker.com/products/red-diamond-vanilla-extract)，以密度 0.87g/ml 換算為 98.3g（[澳紐食品標準局比重表](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities)的 Vanilla extract）。
- 椰子水：包裝標示每瓶 1L，以密度 1.01g/ml 換算為每箱 6060g（[澳紐食品標準局比重表](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities)的椰子水）。
- 蘋果汁：包裝標示每瓶 1L，以密度 1.05g/ml 換算為每箱 6300g（[USDA FoodData Central](https://fdc.nal.usda.gov/portal-data/external/173933) 無糖蘋果汁，1 杯 248g）。
- 橄欖油：包裝標示 1L，以密度 0.91g/ml 換算為 910g（[澳紐食品標準局比重表](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities)的橄欖油）。
- 優格菌：做優格與希臘優格用，1 包（1g）約可做 500ml 優格，室溫發酵，不適用優格機；360 元是單盒售價，3 盒以上有量購價。收到後冷凍保存。
- 水：以 `costs.md` 台水最高級距 12.075 元/度（1 度 = 1000L）計，四捨五入到 2 位小數，不含基本費。1L 以 1kg 計。
- 紅醬：價格與內容量是一鍋的總成本與估算成品量，只供本文件計算；建進後台後成本由來源食譜推算。
- 白醬、雞高湯、優格、希臘優格、奶蓋、岩鹽奶蓋、抹茶奶蓋、焙茶奶蓋、咖啡奶蓋、紅茶茶湯、綠茶茶湯、希臘優格冰淇淋：同紅醬，價格與內容量是一鍋的總成本與估算成品量。優格與希臘優格只用來做冰淇淋，不匯入（見[轉成匯入檔](#轉成匯入檔)）。茶湯的密度與水相同（[澳紐食品標準局比重表](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities)的 Tea），1ml 以 1g 計。
- 咖啡奶蓋：價格未含咖啡豆，咖啡豆定價後更新。
- 麥茶：420 元是 Costco 每包 3.5 元 × 120 包；成分為大麥與黑豆，冷熱泡皆可。過敏原含大豆（[Costco 頁](https://www.costco.com.tw/Food-Dining/Drinks/Tea/p/214743)標示大麥與大豆）。
- 紅茶、茉香綠茶、烏龍茶、金萱烏龍、芙香蘋果果茶、蘋果蜜香紅茶、洋甘菊茶、薰衣草茶、玫瑰蜜桃果茶、有機伯爵茶、有機錫蘭紅茶、碧螺春、高山烏龍茶、蜜香紅茶、東方美人茶、凍頂烏龍茶、日月潭紅茶、紅烏龍：以上茶葉是 2026-12-23 查到的一般零售價（平常售價，不採限時折扣），先用來估成本；拿到營業用報價（包裝、統一發票、最低訂購量、運費）後更新，貨源見[進貨商清單](suppliers.md#茶葉)。
- 茶的用法：基底茶（紅茶、茉香綠茶、四季春、烏龍茶）用泡茶機泡成茶桶；碧螺春、高山烏龍茶、蜜香紅茶、東方美人茶、文山包種茶、凍頂烏龍茶、木柵鐵觀音、日月潭紅茶、紅烏龍 9 款特色茶用茶包，冷熱都有。
- 紅茶、茉香綠茶、烏龍茶：目前用零售茶包價代替，營業用是 600g 散茶（[桔揚官網](https://www.goodyoung.info/en/2025-product-list/)只寫規格、不標價）。代替用的紅茶是錫蘭紅茶，所以[青檸紅茶](recipes.md#青檸紅茶)的說明不寫產地；進貨確認是台灣茶後再加回。
- 四季春：桔揚營業用 600g × 30 包，不標價（[桔揚官網](https://www.goodyoung.info/en/2025-product-list/)），電話 03-471-0008 分機 600。
- 文山包種茶：坪林區農會官網只查到水級散茶 300g 400 元（[商品頁](https://pinglin.tpcgo.org.tw/ch60/CH2/2549/MD/MD0000002549000061.html)），要用的茶包現價待詢，電話 02-2665-7229。
- 木柵鐵觀音：查不到一般茶葉或茶包的售價，向木柵區農會詢價，電話 02-2939-8021。
- 東方美人茶：2026-12-23 查價時頁面顯示「有貨通知我」，可能缺貨。
- 日月潭紅茶：原本選的「精選台茶 18 號紅玉茶包」沒有標價，改用同農會、同為台茶 18 號的初見-紅玉茶包。
- 氣泡水：用水與 CO₂ 現打，不是預先做好的半成品；6L 鋼瓶（約 3.5kg CO₂）約可打 410–490 公升，1200 元是暫估：查不到食品級 6L 鋼瓶的充填價，以小瓶充填 145 元／425g（2026-12-22 比價網）換算 3.5kg 再加水費，內容量以 450 公升計，取得充填費後更新。詢價時索取食品添加物許可證與檢驗報告（[聯合報](https://udn.com/news/story/7321/9833149)）。
- 咖啡豆：供應商為百里特（見 [進貨商清單](suppliers.md#咖啡豆)），品項待樣品豆試做後決定；選義式配方豆，萃成濃縮後不加奶（美式、碧露咖啡）與加奶（拿鐵、奶蓋）都要好喝，同時帶果香。[百里特批發頁](https://www.brettcoffee.com.tw/product-category/roasted-coffee-beans/coffee-bean-wholesale/)的候選（2026-12-23 查價，10–15kg，頁面標含稅）：義式特調配方 5,415–7,940 元、NO.73 早餐綜合 4,530–6,530 元、曼巴 5,350–7,840 元、美式風味 4,700–6,700 元；[企業採購頁](https://www.brettcoffee.com.tw/corporate-coffee-solutions/)寫批發報價未稅、另加 5%，詢價時確認含稅與否。表中 5415 元是暫估：頁面沒寫各重量的價格，以義式特調配方的最低價當 10kg 計，選定品項後更新。
- 彈珠汽水糖漿、哈密瓜濃縮汁：價格是 2026-12-23 查到的零售價，向三商食品取得營業用報價後更新；哈密瓜濃縮汁的主成分是高果糖糖漿，成分另有哈密瓜濃縮果汁；之後用於加希臘優格冰淇淋的氣泡水。兩者都含人工色素（彈珠汽水糖漿：食用藍色一號；哈密瓜濃縮汁：食用黃色四號、食用藍色一號），菜單說明要標示。包裝標示 1000ml、沒有淨重，暫以稀釋用糖漿的密度 1.22g/ml 換算為 1220g（[澳紐食品標準局比重表](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities)的 Cordial base），到貨後秤重校正。
- 阿華田：679 元是 Costco 每罐 339.5 元 × 2 罐；成分含麥芽精（含麩質）、奶粉、低脂可可、乳清粉，之後用於巧克力系列飲品，菜單說明要標示含麩質、乳製品。
- 薯條、洋蔥圈、原味雞塊：2026-12-22 欣伯鮮食購的零售標價（[薯條](https://www.shop.keeper.com.tw/collections/lamb-weston/products/lw-c2800l)、[洋蔥圈](https://www.shop.keeper.com.tw/collections/lamb-weston/products/lw-or2)、[原味雞塊](https://www.shop.keeper.com.tw/collections/potato/products/fri-k15)），取得營業用箱裝報價後更新。
- 薯餅：2026-12-22 欣伯鮮食購的零售標價。原選的 G5300（1.28kg，20 片）只有營業用、待詢價，兩款都是每片 64g，取得箱裝報價後再比較。
- 鹽酥雞、起司條：2026-12-22 小可生鮮的網路優惠價（原價 250 元、400 元），取得營業用報價後更新。起司條原選的 Lamb Weston 56240 查不到公開售價，改用紅龍。
- 鱈魚條、魷魚圈：2026-12-22 泉洋的建議售價，會員價都是 175 元。鱈魚條原選的欣伯 F01 查不到公開售價，改用海皇，屬重組魚肉（見[鱈魚條](recipes.md#鱈魚條)）。魷魚圈的過敏原與油炸條件要看到包裝才能補（見[魷魚圈](recipes.md#魷魚圈)）。
- 蛤蠣：海鮮價格隨季節浮動，199 元是主婦聯盟的牌價，進貨時以實際價格更新。
- 白酒：澳洲班洛克（Banrock Station）夏多內，Costco 賣場獨家商品，官網不標價；219 元取自[第三方整理頁](https://cplus.today/itempage.php?id=26874526)（2026-11-04 更新），到賣場核對後更新。用於[白酒蛤蠣義大利麵](recipes.md#白酒蛤蠣義大利麵)，每份 30g，一瓶約 25 份；開瓶後蓋緊冷藏，約一週內用完。包裝標示 750ml，以密度 0.99g/ml 換算為 742.5g（[澳紐食品標準局比重表](https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities)的不甜白酒）。
- 雞腿肉：3429 元是原價，網站常有特價（查價時 3019 元）；約 13–15 片一袋，每片約 180g。冷凍保存，前一天移到冷藏解凍。
- 培根：賣場獨家商品，網站不標價，475 元是代購賣場的售價，實際以賣場標價為準；開封後冷藏要盡快用完。
- 蝦仁：每磅 50–70 隻，每隻約 7.5g。不要用熱水或微波解凍，解凍後不能再冷凍。
- 泡打粉：用於[乳酪造型檸檬蛋糕](recipes.md#乳酪造型檸檬蛋糕)，每盤 2g。選 100g 小包（2026-12-22 查價），同牌 1.5kg 205 元（0.137 元/g）每克較便宜，但用量少、放不完。頁面沒寫成分、過敏原與產地，到貨後依包裝補上。
- 白巧克力：[乳酪造型檸檬蛋糕](recipes.md#乳酪造型檸檬蛋糕)的外殼與小老鼠，[乳酪造型冰淇淋](recipes.md#乳酪造型冰淇淋)也用小老鼠。商品頁的成分是糖、可可脂、全脂奶粉、大豆卵磷脂、天然香草香料，過敏原為大豆、牛奶；頁面沒寫產地。2026-12-22 查價。是調溫巧克力，融化後要調溫。不用代可可脂的「白巧克力風味」產品：依[巧克力之品名及標示規定](https://mohw.gov.tw/dl-67004-eccc69eb-44f1-4ff8-a0c5-f85750a56be6.html)，白巧克力的可可脂至少 20%、牛乳固形物至少 14%。
- 檸檬：新鮮檸檬，刨皮用，見[乳酪造型檸檬蛋糕](recipes.md#乳酪造型檸檬蛋糕)。基準單位是個，每盒約 5–6 個，以 5 個計。2026-12-22 查價，生鮮價格會浮動。頁面沒寫有沒有打蠟，刨皮前用溫水刷洗。
- 玉米筍、生菜：義大利麵的配菜與盛盤裝飾，每份各 10g；台灣產，有產銷履歷。價格是 2026-12-22 萬家福的原價（玉米筍當天促銷 35 元），生鮮價格會浮動。生菜用福山萵苣，直接生食，要洗淨、瀝乾再用。玉米筍的備援是 [greensday 冷凍玉米筍 500g](https://online.uni-prosperity.com.tw/zh/greensday/F201033519801.html) 170 元（0.34 元/g，越南產，冷凍 730 天）。
- 巴西里：乾燥洋香菜葉，每份 0.2g，撒在義大利麵與[薯條口味](recipes.md#薯條口味)的松露帕瑪森。250g 約可用 1,250 份，分裝密封，避光防潮。2026-12-22 查價；頁面沒寫過敏原與產地，到貨後依包裝補上。
- 松露醬：商品頁標示的成分是洋菇、葵花籽油、美味牛肝菌、夏季黑松露 8%、鹽、胡椒、香料、大蒜、巴西里，沒有起司或乳製品；頁面沒有過敏原標示，進貨時以包裝核對。用於[松露野菇義大利麵](recipes.md#松露野菇義大利麵)與[薯條口味](recipes.md#薯條口味)的松露帕瑪森。
- 美乃滋：調[薯條口味](recipes.md#薯條口味)的松露帕瑪森沾醬用，每份 20g。日本製、鹹味型（成分沒有糖）。商品頁標示含蛋、大豆及芥末製品，2026-12-22 查價。開封後冷藏，同牌 450g 的標籤寫 1 個月內用完。
- 厚片吐司：做[法式吐司](recipes.md#法式吐司)用，5 片 450g，每片約 90g。成分是高筋麵粉、鮮奶、蛋、糖、奶油、奶粉、酵母、香料，頁面標示含麩質之穀物、鮮奶、蛋及其製品。冷凍保存 7 天，依一週用量下單。2026-12-22 查價；冷凍運費 1–10 包 240 元、11–20 包 290 元（[購物須知](https://smiletoast.com/index.php/2021-11-01-08-17-44)），單位成本不含運費，一次買 10 包時每片約多 5 元。厚度與能否開統一發票頁面沒寫，到貨時量厚度。
- 乾辣椒碎：由辣度選項的食譜扣庫存，不列進品項食譜（見 [辣度](recipes.md#辣度)）。商品名為「辣椒片」，實際是四川朝天椒烘乾研磨的粗碎片帶籽（crushed red pepper），不是辣椒粉。店家標示香氣足、辣度溫和，帶一點麻味，辣度選項的克數要試做確認。採購 300g 大包裝；其他規格為 30g 50 元（1.667元/g）、90g 120 元（1.333元/g）。2026-12-04 查看時 300g 只剩 1 包。
- 脫皮辣椒：即剝皮辣椒（青辣椒油炸剝皮去籽，以黑豆蔭油醃漬），常溫保存二年，開瓶後密蓋冷藏。1200 元是官網一箱 12 瓶的售價（每瓶 100 元），滿 1200 元免運，可開三聯式發票。每瓶內容量 450g 含醃汁（固形量 180g），食譜連醃汁一起用、以內容量扣庫存，見[剝皮辣椒雞義大利麵](recipes.md#剝皮辣椒雞義大利麵)。過敏原：黑豆（大豆）。另有營業用 3kg 袋裝（5 袋/箱，固形量 1100g、須冷藏），用量穩定後再詢價比較。
- 甘蔗液糖：用於飲品甜度（見[甜度](recipes.md#甜度)）。開店初期用 5kg 瓶裝；每日用量穩定後可改 25kg 桶裝（網路約 890–970 元，每 kg 約 37 元）。
- 燕麥奶：做[燕麥拿鐵](recipes.md#燕麥拿鐵)用。用咖啡師版（Barista Edition），熱飲打奶泡不易分離。燕麥屬麩質穀物，菜單說明要標示；常溫保存，開封後冷藏並盡快用完。799 元是 Yahoo 購物中心常態價（查價時特價 719 元），開店前再找經銷商報價。包裝標示每瓶 1000ml，以密度 1.033kg/L 換算為每瓶 1033g、每箱 6198g（[OATLY 咖啡師燕麥奶規格書](https://cdn-s1.lyreco.com/staticswebshop/sds/NLNL/21094447.pdf)）。
- 岩鹽：做[岩鹽奶蓋](recipes.md#岩鹽奶蓋)用，喜馬拉雅山粉紅岩鹽（巴基斯坦產、100% 粉紅鹽、未加碘）。研磨瓶與補充瓶各一罐，研磨瓶轉盤可調粗細：做奶蓋時調細，磨出 1.2g 秤重溶進牛奶；出餐時調粗，在奶蓋表面轉兩圈。239 元是依 Costco 每 100g 32.43 元換算。
- 檸檬汁：做[西西里咖啡](recipes.md#西西里咖啡)與[青檸紅茶](recipes.md#青檸紅茶)用。選無糖款（成分只有水和檸檬、原汁含量 35%），甜度由甘蔗液糖控制；原味款含煉乳（乳製品）、黃金款含糖，都不適合。冷凍宅配，-18°C 以下冷凍保存 3 個月；退冰後冷藏 3 天內用完，不能再回冰冷凍，所以依每日用量前一天只移出需要的瓶數到冷藏退冰。110 元是官網單價，每箱另收運費 180 元，下單前確認是否有營業用量價與可否開統編發票。包裝標示 1250ml，以密度 1.01g/ml 換算為 1262.5g：原汁 35% 以檸檬汁 1.03g/ml（[USDA 資料庫 NDB 9153](https://www.recipal.com/ingredients/2349-nutrition-facts-calories-protein-carbs-fat-lemon-juice-canned-or-bottled)，1 杯 244g）、其餘以水 1g/ml 加權估算，到貨後秤重校正。
- 柳橙原汁：做[柳橙](recipes.md#柳橙)用。冠南 100% 柳橙原汁（雲林古坑柳橙，非濃縮、無添加），連鎖手搖飲常用。冷凍 -18°C 以下未開封可放兩年；冷藏退冰後 3 天內用完、不可再冷凍，與檸檬汁一起依每日用量前一天移到冷藏退冰。166 元是暫估：用[永大冷凍柳丁原汁](https://shop.mjs.com.tw/products/%E6%B0%B8%E5%A4%A7%E5%86%B7%E5%87%8D%E6%9F%B3%E4%B8%81%E5%8E%9F%E6%B1%81950g) 950g 185 元（2026-12-22 查價）依重量換算。價格向冠南或經銷商（如美食家食材通路）詢價後更新；冠南只接受詢價，一箱 25 罐起訂、滿一箱免運、附發票（[商品頁](https://guan-nan.com/products/frozen-orange-juice-100)），電話 06-5700615。
- 綠花椰菜：IQF 冷凍青花菜，172 元是 3 包組（516 元）的每包均價，單包促銷價較高；冷凍保存，用前取需要的量。目前只用於[寵物餐](recipes.md#寵物餐)。
- 蜂蜜脆片：用作優格配料。132 元是原價，網站常有特價（查價時 119 元，約 0.322 元/g）；另有 220g 袋裝 79 元（0.359 元/g），盒裝較划算。過敏原：含麩質的穀物；製造廠房有處理堅果、牛奶、大豆，菜單說明要標示。
- 巧克力筆：畫[貓咪奶酪](recipes.md#貓咪奶酪)的貓臉，用巧克力味（咖啡色）。中國製，有蓋子，沒用完蓋回放陰涼乾燥處，下次泡溫水軟化再用。商品頁的成分只寫白砂糖、乳清粉、食鹽、食品添加劑等，到貨後依包裝背面標示補齊成分與過敏原（至少含乳），菜單說明照實際標示寫。
- 奧利奧碎屑：四款貓咪奶酪（[貓咪奶酪](recipes.md#貓咪奶酪)、抹茶、焙茶、咖啡）的杯底，每杯 16g，淋牛奶 8g 讓碎屑濕潤。巴林製，保存期限 9 個月；成分有砂糖、麵粉、植物油、減脂可可粉、大豆卵磷脂等。過敏原：含小麥（麩質）、大豆，產線也生產含牛奶的餅乾，菜單說明要標示。放陰涼乾燥處，開封後裝進密封罐，保持鬆脆。
- 奶油、低筋麵粉：目前是網路零售價，開店前改找烘焙材料行報價。
- 奶油乳酪、雞蛋：目前是網路零售價，開店前改找烘焙材料行或蛋商報價。雞蛋以去殼後的全蛋重量計，包裝重量含殼，實際成本略高。

## 對應資料庫

| 文件欄位 | 資料庫欄位                                     | 說明                                                                               |
| -------- | ---------------------------------------------- | ---------------------------------------------------------------------------------- |
| 食材名稱 | `name`                                         | 食譜用這個名稱對應食材，必須一字不差；五種語言寫在[名稱翻譯](#名稱翻譯)            |
| 品牌     | `brand`、`url`                                 | 連結存到 `url`                                                                     |
| 供應商   | `supplierId`                                   | 自製不填，改以 `recipeId` 綁同名的來源食譜                                         |
| 價格     | `price`                                        | 一個包裝的價錢，一項食材只有一組                                                   |
| 內容量   | `eligibleQuantity`、`eligibleQuantityUnitCode` | `g` GRM、`kg` KGM；液體也填重量，包裝只標容量時以密度換算，依據寫在備註            |
| 單位成本 | `unitCode`                                     | 只取單位當基準單位，只能是 `g` GRM 或 `個` H87，液體一律用 `g`；金額由後端依價格算 |
