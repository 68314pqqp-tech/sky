// 遊戲內容資料。地圖點位、光之翼位置與季節/先祖物品為示意資料，可依實際遊戲內容修改。
window.SKY_DATA = {
  realms: [
    { id: "isle", name: "晨島", en: "ISLE OF DAWN" },
    { id: "prairie", name: "雲野", en: "DAYLIGHT PRAIRIE" },
    { id: "forest", name: "雨林", en: "HIDDEN FOREST" },
    { id: "valley", name: "霞谷", en: "VALLEY OF TRIUMPH" },
    { id: "wasteland", name: "暮土", en: "GOLDEN WASTELAND" },
    { id: "vault", name: "禁閣", en: "VAULT OF KNOWLEDGE" },
    { id: "eden", name: "伊甸", en: "EYE OF EDEN" }
  ],

  // 跑圖收燭：每張地圖的點位（x、y 為地圖上的百分比座標，依建議路線排序）
  candleRuns: {
    isle: { minutes: 4, candles: 2, points: [
      { name: "出生點・沙丘", x: 10, y: 75, piles: 2 },
      { name: "小船殘骸", x: 28, y: 55, piles: 3 },
      { name: "沙丘頂・石碑", x: 48, y: 40, piles: 3 },
      { name: "神廟前階梯", x: 70, y: 50, piles: 2 },
      { name: "神廟內・預言之地入口", x: 88, y: 25, piles: 3 }
    ]},
    prairie: { minutes: 6, candles: 3.5, points: [
      { name: "雲野大廳・社交區", x: 10, y: 75, piles: 3 },
      { name: "蝴蝶平原・球形山洞", x: 28, y: 52, piles: 3 },
      { name: "幽光山洞・左側隱藏圖", x: 30, y: 25, piles: 3 },
      { name: "三塔圖・中央主島", x: 52, y: 38, piles: 3 },
      { name: "浮島群・右側隱藏圖", x: 76, y: 58, piles: 3 },
      { name: "雲野神殿・終點大廳", x: 82, y: 20, piles: 3 }
    ]},
    forest: { minutes: 8, candles: 4, points: [
      { name: "雨林入口・小溪", x: 8, y: 70, piles: 3 },
      { name: "林間空地", x: 25, y: 45, piles: 4 },
      { name: "秘密花園", x: 40, y: 22, piles: 3 },
      { name: "樹屋", x: 58, y: 50, piles: 4 },
      { name: "地下溶洞", x: 76, y: 72, piles: 3 },
      { name: "雨林神殿", x: 90, y: 30, piles: 3 }
    ]},
    valley: { minutes: 6, candles: 3, points: [
      { name: "溜冰場", x: 12, y: 65, piles: 4 },
      { name: "賽跑場起點", x: 35, y: 35, piles: 3 },
      { name: "飛行賽道終點", x: 60, y: 60, piles: 3 },
      { name: "霞谷聖殿", x: 85, y: 30, piles: 3 }
    ]},
    wasteland: { minutes: 9, candles: 4.5, points: [
      { name: "墓土入口", x: 8, y: 60, piles: 3 },
      { name: "破碎神廟", x: 25, y: 35, piles: 4 },
      { name: "戰場", x: 45, y: 65, piles: 4 },
      { name: "遠古戰場・沉船", x: 65, y: 30, piles: 3 },
      { name: "冥龍巢穴邊緣", x: 80, y: 70, piles: 3 },
      { name: "暮土神殿", x: 92, y: 25, piles: 3 }
    ]},
    vault: { minutes: 5, candles: 2.5, points: [
      { name: "禁閣一樓", x: 15, y: 75, piles: 3 },
      { name: "二樓書架", x: 35, y: 55, piles: 3 },
      { name: "星光沙漠入口", x: 60, y: 40, piles: 3 },
      { name: "禁閣頂層", x: 82, y: 18, piles: 3 }
    ]},
    eden: { minutes: 10, candles: 0, points: [
      { name: "暴風眼入口", x: 10, y: 75, piles: 1 },
      { name: "第一座雕像", x: 35, y: 50, piles: 1 },
      { name: "冥龍區", x: 60, y: 35, piles: 1 },
      { name: "獻祭之地", x: 85, y: 20, piles: 1 }
    ]}
  },

  // 光之翼：每張地圖的位置清單
  wings: {
    "晨島": ["初始山丘頂端", "小船殘骸後方", "山洞雙人門內", "預言山谷入口崖邊", "神廟屋頂最高處"],
    "雲野": ["蝴蝶平原山丘頂", "三塔圖左側島嶼", "八人電梯隱藏門", "聖島瀑布後方洞穴", "雲野大廳上方雲層", "浮島群最高處"],
    "雨林": ["入口小溪旁", "林間空地大樹上", "秘密花園深處", "樹屋頂端", "地下溶洞", "雨林神殿後方", "風之路高處", "四人門後", "鐘塔頂端", "雨林小溪盡頭", "被遺忘的方舟入口", "雨中石階", "樹冠層", "溫室屋頂", "雨林瀑布下方", "雨林終點大廳"],
    "霞谷": ["溜冰場中央", "冰湖邊緣", "賽跑場起點", "飛行賽道中段", "霞谷聖殿前", "村莊屋頂", "滑雪道終點", "競技場上方", "冰雪城堡", "霞谷山頂", "音樂廳後方", "雪地洞穴", "鳥巢頂端", "夢之村莊"],
    "暮土": ["暮土入口", "破碎神廟內", "戰場中央", "沉船甲板", "冥龍巢穴邊緣", "螃蟹區後方", "遠古戰場高台", "暮土神殿前", "四龍圖", "遺忘方舟", "黑水港", "墓土墓園", "廢墟塔頂", "暮土通道", "沉船船艙", "暮土終點"],
    "禁閣": ["禁閣一樓", "二樓書架", "三樓星盤", "星光沙漠入口", "禁閣頂層", "地下室", "隱藏書房", "冥想台"],
    "伊甸": ["暴風眼入口", "第一座雕像", "冥龍區", "巨石陣", "天光之地", "獻祭之地 1", "獻祭之地 2", "獻祭之地 3", "獻祭之地 4", "原罪之地"],
    "季節地圖": Array.from({ length: 20 }, (_, i) => "季節地圖光之翼 #" + (i + 1))
  },

  // 季節：可在季節頁修改
  season: {
    name: "二重奏季",
    subtitle: "音樂廳大演奏・共鳴心弦",
    endDate: "2027-01-12",
    items: [
      { name: "季節大斗篷", cost: 72 },
      { name: "季節髮型", cost: 36 },
      { name: "季節樂器", cost: 85 },
      { name: "季節面具", cost: 46 }
    ]
  },

  // 復刻先祖：可在先祖頁修改
  spirit: {
    name: "虛榮自戀者",
    place: "禁閣・星光沙漠",
    items: [
      { name: "星光斗篷", cost: 65, unit: "蠟燭" },
      { name: "璀璨面具", cost: 45, unit: "蠟燭" },
      { name: "鏡面髮飾", cost: 13, unit: "愛心" },
      { name: "永久翼", cost: 2, unit: "升華蠟燭" }
    ]
  }
};
