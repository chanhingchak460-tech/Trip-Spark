import hkVictoriaHarbour from '../assets/hero-gallery/hk/01-victoria-harbour.webp'
import hkTianTanBuddha from '../assets/hero-gallery/hk/02-tian-tan-buddha.webp'
import hkDimSum from '../assets/hero-gallery/hk/03-dim-sum.webp'
import hkMilkTea from '../assets/hero-gallery/hk/04-milk-tea.webp'
import hkTram from '../assets/hero-gallery/hk/05-tram.webp'
import hkTaiO from '../assets/hero-gallery/hk/06-tai-o.webp'

import twTaipei101 from '../assets/hero-gallery/tw/01-taipei-101.webp'
import twJiufen from '../assets/hero-gallery/tw/02-jiufen.webp'
import twNightMarket from '../assets/hero-gallery/tw/03-night-market.webp'
import twBubbleTea from '../assets/hero-gallery/tw/04-bubble-tea.webp'
import twLongshanTemple from '../assets/hero-gallery/tw/05-longshan-temple.webp'
import twTamsuiOldStreet from '../assets/hero-gallery/tw/06-tamsui-old-street.webp'

import jpMountFuji from '../assets/hero-gallery/jp/01-mount-fuji.webp'
import jpFushimiInari from '../assets/hero-gallery/jp/02-fushimi-inari.webp'
import jpSushi from '../assets/hero-gallery/jp/03-sushi.webp'
import jpMatchaWagashi from '../assets/hero-gallery/jp/04-matcha-wagashi.webp'
import jpShibuya from '../assets/hero-gallery/jp/05-shibuya.webp'
import jpRyokan from '../assets/hero-gallery/jp/06-ryokan.webp'

import krGyeongbokgung from '../assets/hero-gallery/kr/01-gyeongbokgung.webp'
import krSeoulNight from '../assets/hero-gallery/kr/02-seoul-night.webp'
import krKoreanBbq from '../assets/hero-gallery/kr/03-korean-bbq.webp'
import krKimchi from '../assets/hero-gallery/kr/04-kimchi.webp'
import krBukchon from '../assets/hero-gallery/kr/05-bukchon.webp'
import krJeju from '../assets/hero-gallery/kr/06-jeju.webp'

/**
 * Hero 右側圖片輪播的靜態資料。
 *
 * - 四地各 6 幅：2 景點、2 美食、2 在地特色。
 * - 圖片為本地 WebP，經 Vite 產生 hashed URL；runtime 不呼叫任何圖片 API。
 * - 僅作首頁視覺素材，不代表開放其他國家目的地；表單／推薦資料仍只做香港。
 * - 授權與原始出處見 repo 根目錄 CREDITS.md。
 */

export type GalleryCategory = '景點' | '美食' | '在地特色'

export interface GalleryImage {
  src: string
  alt: string
  category: GalleryCategory
}

export interface DestinationGallery {
  id: 'hk' | 'tw' | 'jp' | 'kr'
  name: string
  englishName: string
  images: GalleryImage[]
}

export const HERO_GALLERY: DestinationGallery[] = [
  {
    id: 'hk',
    name: '香港',
    englishName: 'HONG KONG',
    images: [
      {
        src: hkVictoriaHarbour,
        alt: '香港維多利亞港與天星小輪',
        category: '景點',
      },
      {
        src: hkDimSum,
        alt: '香港點心',
        category: '美食',
      },
      {
        src: hkTram,
        alt: '香港電車',
        category: '在地特色',
      },
      {
        src: hkTianTanBuddha,
        alt: '香港天壇大佛',
        category: '景點',
      },
      {
        src: hkMilkTea,
        alt: '港式奶茶',
        category: '美食',
      },
      {
        src: hkTaiO,
        alt: '香港大澳棚屋',
        category: '在地特色',
      },
    ],
  },
  {
    id: 'tw',
    name: '台灣',
    englishName: 'TAIWAN',
    images: [
      {
        src: twTaipei101,
        alt: '台北 101 夜景',
        category: '景點',
      },
      {
        src: twNightMarket,
        alt: '台灣夜市小吃',
        category: '美食',
      },
      {
        src: twLongshanTemple,
        alt: '台北艋舺龍山寺',
        category: '在地特色',
      },
      {
        src: twJiufen,
        alt: '九份山城夜景',
        category: '景點',
      },
      {
        src: twBubbleTea,
        alt: '台灣珍珠奶茶',
        category: '美食',
      },
      {
        src: twTamsuiOldStreet,
        alt: '淡水老街',
        category: '在地特色',
      },
    ],
  },
  {
    id: 'jp',
    name: '日本',
    englishName: 'JAPAN',
    images: [
      {
        src: jpMountFuji,
        alt: '富士山與蘆之湖',
        category: '景點',
      },
      {
        src: jpSushi,
        alt: '日本壽司',
        category: '美食',
      },
      {
        src: jpShibuya,
        alt: '東京澀谷十字路口',
        category: '在地特色',
      },
      {
        src: jpFushimiInari,
        alt: '京都伏見稻荷大社千本鳥居',
        category: '景點',
      },
      {
        src: jpMatchaWagashi,
        alt: '抹茶與和菓子',
        category: '美食',
      },
      {
        src: jpRyokan,
        alt: '日式旅館榻榻米客房',
        category: '在地特色',
      },
    ],
  },
  {
    id: 'kr',
    name: '韓國',
    englishName: 'KOREA',
    images: [
      {
        src: krGyeongbokgung,
        alt: '首爾景福宮勤政殿',
        category: '景點',
      },
      {
        src: krKoreanBbq,
        alt: '韓式烤肉',
        category: '美食',
      },
      {
        src: krBukchon,
        alt: '首爾北村韓屋村',
        category: '在地特色',
      },
      {
        src: krSeoulNight,
        alt: '首爾漢江夜景',
        category: '景點',
      },
      {
        src: krKimchi,
        alt: '韓國泡菜',
        category: '美食',
      },
      {
        src: krJeju,
        alt: '濟州島城山日出峰一帶',
        category: '在地特色',
      },
    ],
  },
]

export const HERO_GALLERY_SLIDES = HERO_GALLERY.flatMap((destination) =>
  destination.images.map((image) => ({
    ...image,
    destinationName: destination.name,
    destinationEnglishName: destination.englishName,
  })),
)
