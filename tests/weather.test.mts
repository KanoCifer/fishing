/**
 * 天气映射的行为测试。
 *
 * 这一层是纯函数 —— 天气码怎么变成图标、变成天色、变成预报行，
 * 出来的结果直接决定界面上读到什么。改动落在这些函数上时，
 * 这里先响。
 *
 * 跑法：pnpm test
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { forecastDayLabel } from '../src/utils/date.ts';
import type { WeatherGroup } from '../src/types/view.ts';
import { forecastDays, isThunderIcon, weatherGroup, weatherIconSlug } from '../src/utils/weather.ts';
import { cardWeatherState, CARD_SKIES, IDLE_CLASS } from '../src/utils/weatherCard.ts';
import { skyState, type SkyInput } from '../src/utils/weatherSky.ts';

const COMPONENT = new URL('../src/components/WeatherDaySwitcher/WeatherDaySwitcher.vue', import.meta.url);
const SKY_COMPONENT = new URL('../src/components/WeatherSky/WeatherSky.vue', import.meta.url);
const TOKENS = new URL('../src/styles/tokens/_color.scss', import.meta.url);

/** 造一天预报。字段给不全的那几个由这个函数补上 */
function day(overrides = {}) {
  return {
    fxDate: '2026-10-21',
    tempMax: '23.6',
    tempMin: '15.2',
    tempAvg: '',
    iconDay: '100',
    textDay: '晴',
    precipProbability: '0',
    ...overrides,
  };
}

describe('天气码 → 图标名', () => {
  it('按区间归组，不按码名归组', () => {
    assert.equal(weatherIconSlug('100'), 'clear-day');
    // 中雨到特大暴雨共用一枚图形
    assert.equal(weatherIconSlug('302'), 'rain');
    assert.equal(weatherIconSlug('305'), 'rain');
    assert.equal(weatherIconSlug('400'), 'snow');
    assert.equal(weatherIconSlug('404'), 'sleet');
  });

  it('认不出的码落兜底云', () => {
    assert.equal(weatherIconSlug('999'), 'cloudy');
    assert.equal(weatherIconSlug('12345'), 'cloudy');
    assert.equal(weatherIconSlug(''), 'cloudy');
    assert.equal(weatherIconSlug(null), 'cloudy');
    assert.equal(weatherIconSlug(undefined), 'cloudy');
    assert.equal(weatherIconSlug('不是数字'), 'cloudy');
  });
});

describe('天气码 → 外观组', () => {
  it('组是界面天色的依据', () => {
    assert.equal(weatherGroup('100'), 'sunny');
    assert.equal(weatherGroup('104'), 'overcast');
    assert.equal(weatherGroup('150'), 'night');
    assert.equal(weatherGroup('313'), 'rain');
    assert.equal(weatherGroup('400'), 'snow');
  });

  it('认不出的码落通用组', () => {
    assert.equal(weatherGroup('999'), 'generic');
    assert.equal(weatherGroup(''), 'generic');
  });
});

describe('卡片天气态', () => {
  it('雷是唯一带闪电的那一段天', () => {
    assert.equal(cardWeatherState('thunderstorms').sky, 'storm');
    assert.equal(cardWeatherState('thunderstorms-hail').sky, 'storm');
    assert.equal(CARD_SKIES.storm.flash, true);
    assert.equal(CARD_SKIES.rain.flash, false);
  });

  it('夜里是夜里，晴是晴', () => {
    assert.equal(cardWeatherState('clear-day').sky, 'clear');
    assert.equal(cardWeatherState('clear-night').sky, 'night');
    assert.equal(cardWeatherState('partly-cloudy-night').sky, 'night');
    assert.equal(cardWeatherState('cloudy').sky, 'cloudy');
    assert.equal(cardWeatherState('snow').sky, 'snow');
  });

  it('雨丝跟着天色走，不跟着图标走', () => {
    assert.equal(CARD_SKIES.rain.rain, true);
    assert.equal(CARD_SKIES.snow.rain, false);
  });

  it('雪那一档下的是雪，不是雨', () => {
    assert.equal(CARD_SKIES.snow.snow, true);
    assert.equal(CARD_SKIES.rain.snow, false);
    assert.equal(CARD_SKIES.clear.snow, false);
  });
});

describe('页面天色动效', () => {
  /** 造一片天。除非特别说，读数都是没有，天也不深 */
  const sky = (group: WeatherGroup, input: Partial<SkyInput> = {}) =>
    skyState(group, { intensity: null, cloud: null, thunder: false, dark: false, ...input });

  it('晴天有日面，云量说了算', () => {
    const clear = sky('sunny', { cloud: 10 });

    assert.equal(clear.light, 'warm');
    assert.equal(clear.clouds, 0);
    assert.equal(clear.rain, 0);
  });

  it('阴天没有直射光，云是压实的', () => {
    const overcast = sky('overcast', { cloud: 90 });

    assert.equal(overcast.light, 'none');
    assert.equal(overcast.heavy, true);
  });

  it('雨丝多少跟着雨强走', () => {
    assert.equal(sky('rain', { intensity: 1 }).rain, 14); // 小雨
    assert.equal(sky('rain', { intensity: 5 }).rain, 20); // 中雨
    assert.equal(sky('rain', { intensity: 30 }).rain, 30); // 暴雨
  });

  it('雨夹雪：雨与雪各减一半', () => {
    const sleet = sky('sleet', { intensity: 5 });

    assert.equal(sleet.rain, 10);
    assert.equal(sleet.snow, 10);
  });

  it('雪天不下雨', () => {
    const snow = sky('snow', { intensity: 3 });

    assert.equal(snow.rain, 0);
    assert.ok(snow.snow > 0);
  });

  it('闪电只在雷阵雨那一段天里闪', () => {
    assert.equal(sky('rain', { thunder: true }).flash, true);
    assert.equal(sky('rain', { thunder: false }).flash, false);
    assert.equal(sky('snow', { thunder: true }).flash, false);
  });

  it('夜里是月亮与星', () => {
    const night = sky('night', { cloud: 20 });

    assert.equal(night.light, 'cool');
    assert.ok(night.stars > 0);
  });

  it('认不出的天不编现象', () => {
    const generic = sky('generic', { intensity: 10 });

    assert.equal(generic.rain, 0);
    assert.equal(generic.light, 'none');
  });

  it('雷阵雨由图标名判，不另写一张码表', () => {
    assert.equal(isThunderIcon('313'), true);
    assert.equal(isThunderIcon('314'), true);
    assert.equal(isThunderIcon('302'), false);
    assert.equal(isThunderIcon('999'), false);
  });

  it('阴雨没有光，也没有星', () => {
    const overcast = sky('overcast', { cloud: 10 });

    assert.equal(overcast.light, 'none');
    assert.equal(overcast.stars, 0);
  });

  it('云压满了就看不见星', () => {
    assert.equal(sky('night', { cloud: 90 }).stars, 0);
    assert.ok(sky('night', { cloud: 20 }).stars > 0);
  });

  it('深色模式：日面换成月面', () => {
    const dark = sky('sunny', { cloud: 10, dark: true });

    assert.equal(dark.light, 'cool');
    assert.ok(dark.stars > 0);
  });

  it('深色模式也要下雨 —— 现象跟实测走，不跟底色走', () => {
    const dark = sky('rain', { intensity: 5, cloud: 90, dark: true });

    assert.equal(dark.rain, 20);
    assert.equal(dark.light, 'none');
  });
});

describe('预报日归一', () => {
  it('高低温取整 —— 小数对钓鱼的人没有意义', () => {
    const [one] = forecastDays([day({ tempMax: '23.6', tempMin: '15.2' })]);

    assert.equal(one.max, 24);
    assert.equal(one.min, 15);
  });

  it('缺高低温的那天整条丢掉 —— 「今天」是剩下的第一行', () => {
    const rows = forecastDays([day({ fxDate: '2026-10-21', tempMax: '', tempMin: '' }), day({ fxDate: '2026-10-22' })]);

    assert.equal(rows.length, 1);
    assert.equal(rows[0].fxDate, '2026-10-22');
  });

  it('日均温：上游有就用上游的', () => {
    const [one] = forecastDays([day({ tempAvg: '19.4' })]);

    assert.equal(one.avg, 19);
  });

  it('日均温：上游没给就由最高与最低折半', () => {
    const [one] = forecastDays([day({ tempMax: '23', tempMin: '15', tempAvg: '' })]);

    assert.equal(one.avg, 19);
  });

  it('天气现象用上游原文，不自己按码编词', () => {
    const [one] = forecastDays([day({ iconDay: '302', textDay: '中雨' })]);

    assert.equal(one.text, '中雨');
  });

  it('夜里那一半也带着：图标与现象各归各', () => {
    const [one] = forecastDays([day({ iconDay: '100', textDay: '晴', iconNight: '150', textNight: '晴' })]);

    assert.equal(one.icon, '100');
    assert.equal(one.text, '晴');
    assert.equal(one.iconNight, '150');
    assert.equal(one.textNight, '晴');
  });

  it('降水概率 0 是有效值', () => {
    const [one] = forecastDays([day({ precipProbability: '0' })]);

    assert.equal(one.prob, 0);
  });
});

describe('预报行首标签', () => {
  it('第一行是今天', () => {
    assert.equal(forecastDayLabel('2026-10-21', 0), '今天');
  });

  it('其余各行说星期', () => {
    assert.equal(forecastDayLabel('2026-10-21', 1), '周三');
    assert.equal(forecastDayLabel('2026-10-22', 2), '周四');
  });

  it('日期认不出来时不编一个词出来', () => {
    assert.equal(forecastDayLabel('不是日期', 1), '');
  });
});

describe('卡片样式与类型对得上', () => {
  it('每个待机动作都有对应的样式类', () => {
    const source = readFileSync(COMPONENT, 'utf8');

    for (const className of Object.values(IDLE_CLASS)) {
      assert.ok(source.includes(`.${className} {`), `样式里没有 ${className}`);
    }
  });

  it('每一档天色都在令牌那张表里', () => {
    const tokens = readFileSync(TOKENS, 'utf8');

    for (const tier of Object.keys(CARD_SKIES)) {
      assert.ok(tokens.includes(`'${tier}':`), `令牌表里没有 ${tier} 这一档`);
    }
  });
});

describe('天色动效层与令牌对得上', () => {
  it('每一档光都有对应的样式类', () => {
    const source = readFileSync(SKY_COMPONENT, 'utf8');

    for (const light of ['warm', 'soft', 'cool']) {
      assert.ok(source.includes(`.wsky__glow--${light} {`), `样式里没有 warm 档的 ${light}`);
    }
  });

  it('动效用到的色值都在令牌层', () => {
    const tokens = readFileSync(TOKENS, 'utf8');

    for (const name of [
      'fish-sky-sun',
      'fish-sky-sun-soft',
      'fish-sky-moon',
      'fish-sky-cloud',
      'fish-sky-cloud-heavy',
      'fish-sky-star',
      'fish-sky-dust',
      'fish-sky-mask',
    ]) {
      assert.ok(tokens.includes(`$${name}:`), `令牌层里没有 ${name}`);
    }
  });
});
