import { computed } from 'vue';

import { heroBackdropBackground, type HeroBackdrop } from '@/constants/weatherHero';
import { useConditionsStore } from '@/stores/conditions';
import { toFiniteNumber } from '@/utils/number';
import { isDarkTheme } from '@/utils/theme';
import { isThunderIcon, weatherGroup } from '@/utils/weather';
import { skyState } from '@/utils/weatherSky';

/**
 * 天气页的背景档位 —— 「此刻是什么天」由这一份说了算。
 *
 * 页面背景与顶部头图读的是同一个档位：一段天色铺在页面底层，
 * 顶部读数压在上面，两处得是同一种天。
 *
 * 深色模式下档位恒为 night：一段浅色的天压在深色页面上，
 * 整页的观感就被它拉浅，深色模式等于白做。读的是主题真值
 * （src/utils/theme.ts），不是系统的 prefers-color-scheme ——
 * 那边只管 WXSS，这里要的是「现在是不是深色」这个判断，
 * 好让天色一起翻。
 */
export function useWeatherBackdrop() {
  const conditionsStore = useConditionsStore();

  /** 当前天气落在哪一组外观上（十一种，见 utils/weather） */
  const group = computed(() => weatherGroup(conditionsStore.liveWeather?.icon));

  /** 背景档位 */
  const backdrop = computed<HeroBackdrop>(() => (isDarkTheme() ? 'night' : group.value));

  /** 实况。读不到的字段就是 null，不拿 0 顶 —— 0 是「实测是这个值」 */
  const live = computed(() => conditionsStore.liveWeather);

  return {
    /** 背景：那一档的天色 —— 顶部压深 + 渐变，两层合成一层画。整页底色就是它 */
    backgroundImage: computed(() => heroBackdropBackground(backdrop.value)),

    /**
     * 这一片天上正在发生什么：太阳、月亮、云、星、雨、雪、尘。
     *
     * 吃的是**实测天气**那一档（group），不是底色那一档：
     * 深色模式下底色被主题接走了，若现象也跟着走，深色模式的用户
     * 就永远看不到雨。现象跟实测走，光与星跟夜色走 —— 理由见 utils/weatherSky。
     */
    sky: computed(() =>
      skyState(group.value, {
        intensity: toFiniteNumber(live.value?.precipIntensity),
        cloud: toFiniteNumber(live.value?.cloud),
        thunder: isThunderIcon(live.value?.icon),
        dark: isDarkTheme(),
      }),
    ),
  };
}
