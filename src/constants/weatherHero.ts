/**
 * 天气页背景（backdrop）—— 背景天色与量表。
 *
 * 这一层只放「与数据无关」的东西：组件里拿到的都是算好的值，
 * 模板不再做判断，改动也只落在这一个文件里。
 *
 * 背景是渐变，不是图：没有网络请求，没有满幅图解码，换天色时也不闪。
 *
 * 这一版天色取自一套天气渐变长图 —— 十张 720×3600 的竖图：正午晴空、
 * 午后金、晨雾、蓝调、午夜、天文曙光、黄金时刻、晚霞、暮紫、晨光。
 * 逐像素取色后转成 CSS 渐变，图里那颗太阳/月亮光盘不保留：
 * 天上有什么由 WeatherSky 画（太阳、月亮、云、星、雨、雪、尘），
 * 背景只管颜色。两边各管一件事，不叠两套太阳。
 *
 * 取色之后动过几处，都在这份的注释里逐档标着：多云那一档冷蓝直撞暖沙，
 * 铺满一屏时中间发浑（中间色标换成中性灰白，底去黄）；阴与多云撞脸，
 * 阴改铅灰；雨底那截紫去掉；高温与扬沙两档饱和度太高，满幅铺开时晃眼
 * （一档提了饱和与明度，一档压成土黄）。色相没换，只改了过渡与浓淡。
 *
 * 原来的十一张天空照片（CDN 上的与 scripts/assets/weather/ 里的源图）
 * 与那批 job 一并撤下了 —— 照片层要回来时从这一份重新配。
 */

import type { WeatherGroup } from '@/types/view';

/**
 * 鱼口概率环的边长与线宽（rpx）。
 *
 * 头图里那一圈是整圈的进度环（components/ProgressRing），
 * 不是弧形表 —— 弧形表留给了潮位那一块（components/TideGauge）。
 */
export const HERO_RING_SIZE = 156;
export const HERO_RING_STROKE = 16;

/**
 * 背景档位 = 天气外观组（十一种，见 utils/weather 的 weatherGroup）。
 *
 * 十一档各一段天色，一一对应，不做二次归并：阴、雨、雪、雾霾、高温、
 * 严寒各有各的天空，归到「多云」那段就是拿一段天说十一种天。
 *
 * 深色模式是另一条路径：那时不看当前天气，一律走 night（见 useWeatherBackdrop）。
 */
export type HeroBackdrop = WeatherGroup;

/**
 * 一档背景要用的两层。
 *
 * · gradient —— 那一段天色
 * · scrim —— 顶部压深。空串表示不用压
 */
export interface HeroBackdropStyle {
  /** 那一段天色 */
  gradient: string;
  /**
   * 顶部压深：白字读数要立得住。空串 = 不用压。
   *
   * 为什么不是一律不压：新配的十张渐变里有几张是**亮顶**（正午晴空、午后金、
   * 晨雾 —— 白天那片天本来就是亮的），而头图压在上面的是白字：
   * 地点、现象、体感与最高最低都是小字，白字压在亮蓝上读不出来。
   *
   * 压深按档算，不是一刀切：天色本身已经够深的那几档（夜、雨、高温、严寒）
   * 一层都不压 —— 再压等于压两次，顶部糊成死黑（见 docs/mp-weixin-darkmode.md）。
   * 每一档的强度是按 WCAG 对比度算出来的：小字 ≥ 5.5:1、大字 ≥ 3:1 ——
   * 小字那档留了余量：4.5:1 是及格线，薄白字压在渐变上按及格线走会发飘。
   *
   * 压深带用**像素**不用百分比：背景跟着页面内容一起长（见
   * components/WeatherBackdrop），百分比会跟着页面变长一起拉长 ——
   * 页面越长，头顶那块压深就铺得越远。220px 盖住头图那几行读数，
   * 340px 收干净：再往下就该是这片天本来的颜色了 ——
   * 压太多，白天那一档看着像夜里。
   */
  scrim: string;
}

/**
 * 十一档天色。
 *
 * 十张渐变长图配十一档：一张图配一档，多出来的那一档是**折中**出来的 ——
 * 雨夹雪本来就是雨和雪混着下，两段天色各取一半，比硬挑一张更像那种天。
 *
 * 每一档都是**一段天空**：深色在上、亮色在下 —— 头图的读数压在上面，
 * 顶要够深才立得住（压深不足的档由上面的 scrim 补）。
 *
 * 这一段天空铺的是**整页**：背景跟着内容一起长，滚到哪一段是哪个颜色，
 * 不是钉在视口上的那一屏。
 * 背景不带具体景色（没有山、没有水、没有地平线）—— 天气页走的是
 * 「此刻这片天」，不是「某个地方的那张风景照」。
 *
 * 十一档共用一套骨架：178deg、六个色标、色标位置都一样
 * （0 / 20 / 42 / 62 / 78 / 100%）。同一套骨架是「同一种天」的前提 ——
 * 换档换的是颜色，不是结构。色标是按**整页高度**分的，不是按一屏：
 * 页面多长，天色就铺多长。
 *
 * 配图对照：
 *   晴    正午晴空   午后金   晨雾     蓝调
 *   夜    午夜       天文曙光 黄金时刻 晚霞
 *   雨    天文曙光   暮紫     晨光     雨雪折中
 *   雪    蓝调       雨雪折中
 *   其余档位在下面逐条注着出处。
 */
export const HERO_BACKDROPS: Readonly<Record<HeroBackdrop, HeroBackdropStyle>> = {
  // 晴：正午晴空（正午那片天，蓝到白）
  sunny: {
    gradient:
      'linear-gradient(178deg, #3081d2 0%, #549ae0 20%, #6fa9e8 42%, #a3caf2 62%, #b8d8f6 78%, #dcedfd 100%)',
    scrim: 'linear-gradient(180deg, rgba(10, 14, 24, 0.54) 0px, rgba(10, 14, 24, 0.54) 220px, rgba(10, 14, 24, 0) 340px)',
  },
  // 多云：午后金改过的冷灰蓝 —— 中间色标换成中性灰白，底去黄
  cloudy: {
    gradient:
      'linear-gradient(178deg, #6b93c2 0%, #94aec9 20%, #c0c6c9 42%, #d9d8d2 62%, #e6e3db 78%, #f0eee8 100%)',
    scrim: 'linear-gradient(180deg, rgba(10, 14, 24, 0.61) 0px, rgba(10, 14, 24, 0.61) 220px, rgba(10, 14, 24, 0) 340px)',
  },
  // 阴：铅灰（晨雾那一段去掉蓝与奶油，压成重灰 —— 阴天要压得住，天顶要深，别与多云撞脸）
  overcast: {
    gradient:
      'linear-gradient(178deg, #5d6a78 0%, #74818f 20%, #8d99a4 42%, #a6b1b9 62%, #bcc5ca 78%, #d2d9dc 100%)',
    scrim: 'linear-gradient(180deg, rgba(10, 14, 24, 0.46) 0px, rgba(10, 14, 24, 0.46) 220px, rgba(10, 14, 24, 0) 340px)',
  },
  // 夜：午夜
  night: {
    gradient:
      'linear-gradient(178deg, #03060f 0%, #0e1424 20%, #0c142b 42%, #12203d 62%, #182748 78%, #23345f 100%)',
    scrim: '',
  },
  // 雨：天文曙光（冷，深）—— 底那截紫去掉，雨天是铅青不是晚霞；偏青灰，跟夜那档的黑蓝拉开
  rain: {
    gradient:
      'linear-gradient(178deg, #0e1a28 0%, #16283a 20%, #22384c 42%, #2f4a62 62%, #3d5c76 78%, #4a6e88 100%)',
    scrim: '',
  },
  // 雪：蓝调（雪天是冷调，霜白往前提一档，首屏就认得出是雪）
  snow: {
    gradient:
      'linear-gradient(178deg, #3d4f7d 0%, #56709e 20%, #7590bb 42%, #9aadc9 62%, #b9c2d4 78%, #d8dde3 100%)',
    scrim: 'linear-gradient(180deg, rgba(10, 14, 24, 0.39) 0px, rgba(10, 14, 24, 0.39) 220px, rgba(10, 14, 24, 0) 340px)',
  },
  // 雨夹雪：雨与雪之间的一段紫灰 —— 整体比雨亮一档、首屏就认得出是雨夹雪不是雨
  sleet: {
    gradient:
      'linear-gradient(178deg, #2f3355 0%, #454a75 20%, #5f6592 42%, #7d84a8 62%, #99a0b6 78%, #b6bac6 100%)',
    scrim: 'linear-gradient(180deg, rgba(10, 14, 24, 0.08) 0px, rgba(10, 14, 24, 0.08) 220px, rgba(10, 14, 24, 0) 340px)',
  },
  // 扬沙浮尘：黄金时刻翻过来 —— 原图是金在上，页面要深在上；饱和度压成土黄
  dust: {
    gradient:
      'linear-gradient(178deg, #6e3a2e 0%, #a35a41 20%, #c87a4c 42%, #d59a63 62%, #dfae7e 78%, #e6c59e 100%)',
    scrim: 'linear-gradient(180deg, rgba(10, 14, 24, 0.38) 0px, rgba(10, 14, 24, 0.38) 220px, rgba(10, 14, 24, 0) 340px)',
  },
  // 高温：晚霞（深红到炽橙，热）—— 提了饱和与明度，不做暗红那版，满幅铺开才像热天
  hot: {
    gradient:
      'linear-gradient(178deg, #431a2c 0%, #7c2a3e 20%, #b04a4e 42%, #d96f4c 62%, #e89a5e 78%, #f0bd83 100%)',
    scrim: 'linear-gradient(180deg, rgba(10, 14, 24, 0.07) 0px, rgba(10, 14, 24, 0.07) 220px, rgba(10, 14, 24, 0) 340px)',
  },
  // 严寒：暮紫
  cold: {
    gradient:
      'linear-gradient(178deg, #141a3c 0%, #34275f 20%, #503471 42%, #884e8b 62%, #a9628c 78%, #e48986 100%)',
    scrim: '',
  },
  // 认不出的天：晨光（中性的一段）
  generic: {
    gradient:
      'linear-gradient(178deg, #4b5d9b 0%, #8e7eaf 20%, #b491b3 42%, #eea5a1 62%, #f6b5a3 78%, #fed4a6 100%)',
    scrim: 'linear-gradient(180deg, rgba(10, 14, 24, 0.48) 0px, rgba(10, 14, 24, 0.48) 220px, rgba(10, 14, 24, 0) 340px)',
  },
};

/**
 * 整页底色：压深层在下、天色在上，合成一串 background-image。
 *
 * 合成放在这里而不是组件里：背景这一层只有这一份真源，
 * 组件只负责把它画出去。
 */
export function heroBackdropBackground(backdrop: HeroBackdrop): string {
  const style = HERO_BACKDROPS[backdrop];

  return style.scrim ? `${style.scrim}, ${style.gradient}` : style.gradient;
}
