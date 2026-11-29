/**
 * 页面天色动效 —— 「此刻这片天」上正在发生什么。
 *
 * 整页背景那段天（constants/weatherHero.ts）只说「这片天是什么颜色」，
 * 这一层说「这片天上正在发生什么」：太阳、月亮、云、星、雨、雪、尘。
 *
 * 口径分两路，各有各的真源：
 *
 *   · **现象**（雨、雪、尘、闪电）跟**实测天气**走 —— 下不下雨是事实，
 *     不看主题、不看底色。
 *   · **光**（日面、月面）与**星**跟**夜色**走 —— 白天是太阳，夜里是月亮和星。
 *
 * 为什么这两路要分开：深色模式下一律走 night 底色（见 useWeatherBackdrop），
 * 若现象也跟底色走，深色模式的用户就永远看不到雨 —— 功能在一半人身上是死的。
 * 分开之后「夜里下雨」是雨与月同框，「深色模式里的晴天」是月与星，都读得通。
 *
 * 但「雨不会下在晴天上」这条仍然成立：现象取的是**实测天气**那一档，
 * 不是底色那一档 —— 底色在深色模式下被主题接管，现象不会被接管。
 */

import type { WeatherGroup } from '@/types/view';

import { rainLevelKeyOf, type RainLevelKey } from './precip';

/**
 * 直射光。
 *
 * 四档里三档是「天上有光」，一档是没有：
 *   · warm —— 晴天与高温：日面加光晕
 *   · soft —— 多云、扬沙：太阳被云挡着，只透出一点
 *   · cool —— 夜里与严寒：月面加冷光
 *   · none —— 阴、雨、雪、雾霾：没有直射光
 */
export type SkyLight = 'none' | 'warm' | 'soft' | 'cool';

/** 一片天上有哪些东西在动 */
export interface SkyState {
  /** 直射光 */
  light: SkyLight;
  /** 星的个数 */
  stars: number;
  /** 云的朵数 */
  clouds: number;
  /** 云是压实的暗云（阴、雨、雪），不是轻云 */
  heavy: boolean;
  /** 雨丝数 */
  rain: number;
  /** 雪花数 */
  snow: number;
  /** 闪电 */
  flash: boolean;
  /** 尘粒数 */
  dust: number;
}

/** 实况里读得到的那几项 */
export interface SkyInput {
  /** 降水强度（mm/h，1 小时雨强口径）。null = 没有读数 */
  intensity: number | null;
  /** 云量 0–100。null = 没有读数 */
  cloud: number | null;
  /** 是不是雷阵雨 */
  thunder: boolean;
  /**
   * 页面是不是夜间外观（深色模式）。
   *
   * 只改光与星，不改现象 —— 理由见文件头那两路。
   */
  dark: boolean;
}

/**
 * 每一档天色的底子。
 *
 * 光、云、暗云、尘都是这一档自己的性质；雨与雪另算（见 precipitationFor），
 * 因为它们的数量跟着实测强度走，不跟着档位走。
 */
interface SkyBase {
  /** 白天那一档的光 */
  light: SkyLight;
  /** 云的基准朵数 */
  clouds: number;
  heavy: boolean;
  dust: number;
  /**
   * 云量能不能改这朵数。
   *   · exact —— 云量说了算（晴天该几朵云就是几朵）
   *   · min   —— 云量只能在基准之上加（多云、夜里）
   *   · no    —— 不看云量（阴雨雪：那种天本来就压着云）
   */
  cover: 'exact' | 'min' | 'no';
}

const BASE: Readonly<Record<WeatherGroup, SkyBase>> = {
  // 晴：太阳在那儿。云量说了算 —— 晴就是没云。
  sunny: { light: 'warm', clouds: 0, heavy: false, dust: 0, cover: 'exact' },
  // 多云：太阳被云挡着，光透出一点
  cloudy: { light: 'soft', clouds: 2, heavy: false, dust: 0, cover: 'min' },
  // 阴：压实的一整片灰
  overcast: { light: 'none', clouds: 3, heavy: true, dust: 0, cover: 'no' },
  // 夜：月亮与星
  night: { light: 'cool', clouds: 1, heavy: false, dust: 0, cover: 'min' },
  // 雨、雪、雨夹雪：压着的云，下面在下东西
  rain: { light: 'none', clouds: 3, heavy: true, dust: 0, cover: 'no' },
  snow: { light: 'none', clouds: 3, heavy: true, dust: 0, cover: 'no' },
  sleet: { light: 'none', clouds: 3, heavy: true, dust: 0, cover: 'no' },
  // 扬沙浮尘：昏黄一片，尘粒横着走
  dust: { light: 'soft', clouds: 2, heavy: true, dust: 18, cover: 'no' },
  // 高温：太阳毒，光最强
  hot: { light: 'warm', clouds: 1, heavy: false, dust: 0, cover: 'no' },
  // 严寒：冷光，天压着
  cold: { light: 'cool', clouds: 2, heavy: true, dust: 0, cover: 'no' },
  // 认不出的天：不编现象
  generic: { light: 'none', clouds: 1, heavy: false, dust: 0, cover: 'no' },
};

/**
 * 云量 → 几朵云。
 *
 * 20 / 50 / 80 三道线，与气象上的云量分级一致（见 utils/weather 的 cloudLevel）：
 * 晴（≤20）少云（≤50）多云（≤80）阴。
 */
function cloudsByCover(cover: number | null): number {
  if (cover === null) return 1;
  if (cover <= 20) return 1;
  if (cover <= 50) return 2;
  if (cover <= 80) return 3;
  return 4;
}

/**
 * 这一档天上有几朵云。
 *
 * 晴天按云量走（云量 20 以下就是一朵也没有），多云与夜里以基准为准、
 * 云量只往上加 —— 阴雨雪那几档不看云量：那种天本来就压着云，
 * 云量是几成不改变它压不压。
 */
function resolveClouds(base: SkyBase, cover: number | null): number {
  if (base.cover === 'no') return base.clouds;

  const byCover = cloudsByCover(cover);

  // 晴天没有下限：云量低就是没有云
  if (base.cover === 'exact') return cover === null ? 0 : Math.max(0, byCover - 1);

  return Math.max(base.clouds, byCover);
}

/**
 * 这一片天是不是夜色。
 *
 * 两种夜色：天气码本身是夜（150–153 那几码），或者页面在深色模式里。
 * 两者都把日面换成月面、把星放出来。
 */
function isNightSky(group: WeatherGroup, dark: boolean): boolean {
  return group === 'night' || dark;
}

/**
 * 直射光。
 *
 * 夜色里没有日光：白天的日面换成月面，被云挡着的柔光也就没了 ——
 * 云挡着的太阳在夜里本来就不成立。阴雨雪那几档一直是 none，不动。
 */
function resolveLight(base: SkyBase, night: boolean): SkyLight {
  if (!night) return base.light;
  if (base.light === 'warm' || base.light === 'soft') return 'cool';

  return base.light;
}

/**
 * 几颗星。
 *
 * 夜里才有，且云压满了就看不见 —— 星是「夜里又晴」的证据，
 * 阴天夜空画一片星是自相矛盾。云量按 30 / 60 两道线分档。
 */
function resolveStars(light: SkyLight, cover: number | null): number {
  // 没有光就没有星：阴雨雪那几档连月面都不露
  if (light === 'none') return 0;

  if (cover === null) return 10;
  if (cover <= 30) return 12;
  if (cover <= 60) return 6;

  return 0;
}

/**
 * 雨强档 → 雨丝根数。
 *
 * 阈值来自 utils/precip 的雨强表（唯一真源），这里只把档位翻成「几根」。
 *
 * 没有读数时给一段中等强度的雨：图标说在下雨，天上就该有雨。
 * 测到 0 也留几根 —— 那多半是雨刚停，一丝余雨比一场晴天的雨更贴切。
 */
const DROP_COUNT: Readonly<Record<RainLevelKey, number>> = {
  light: 14,
  medium: 20,
  heavy: 26,
  storm: 30,
};

function rainDropCount(intensity: number | null): number {
  if (intensity === null) return DROP_COUNT.medium;

  const level = rainLevelKeyOf(intensity);
  return level ? DROP_COUNT[level] : 6;
}

/**
 * 这一档天上在下的东西。
 *
 * 雨夹雪：雨与雪各减一半 —— 雨夹雪本就是雨和雪混着下，
 * 两样都给满会读成一场雨加一场雪。
 */
function precipitationFor(group: WeatherGroup, intensity: number | null): { rain: number; snow: number } {
  if (group === 'rain') return { rain: rainDropCount(intensity), snow: 0 };
  if (group === 'sleet') return { rain: Math.round(rainDropCount(intensity) / 2), snow: 10 };
  if (group === 'snow') return { rain: 0, snow: 16 };

  return { rain: 0, snow: 0 };
}

/**
 * 一档天色 → 一片天上的动效。
 *
 * group 是**实测天气**那一档（深色模式下它不跟着底色走），
 * 所以这一层与整页底色永远是同一种天。
 */
export function skyState(group: WeatherGroup, input: SkyInput): SkyState {
  const base = BASE[group];
  const precipitation = precipitationFor(group, input.intensity);
  const night = isNightSky(group, input.dark);
  const light = resolveLight(base, night);

  return {
    light,
    stars: resolveStars(light, input.cloud),
    clouds: resolveClouds(base, input.cloud),
    heavy: base.heavy,
    dust: base.dust,
    rain: precipitation.rain,
    snow: precipitation.snow,
    // 闪电只在雷阵雨那一段天里闪
    flash: group === 'rain' && input.thunder,
  };
}
