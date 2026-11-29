<template>
  <view class="wsky">
    <!-- 直射光：日面、月面，或多云天里透出来的那一点 -->
    <view v-if="light !== 'none'" class="wsky__glow" :class="`wsky__glow--${light}`" />

    <!-- 星。夜里才有 -->
    <view v-for="star in stars" :key="star.key" class="wsky__star" :style="star.style" />

    <!-- 云 -->
    <view
      v-for="cloud in clouds"
      :key="cloud.key"
      class="wsky__cloud"
      :class="{ 'wsky__cloud--heavy': heavy }"
      :style="cloud.style"
    />

    <!-- 雨 -->
    <view v-if="rain > 0" class="wsky__rain">
      <view v-for="drop in drops" :key="drop.key" class="wsky__drop" :style="drop.style" />
    </view>

    <!-- 雪 -->
    <view v-if="snow > 0" class="wsky__snow">
      <view v-for="flake in flakes" :key="flake.key" class="wsky__flake" :style="flake.style" />
    </view>

    <!-- 尘 -->
    <view v-if="dust > 0" class="wsky__dust">
      <view v-for="mote in motes" :key="mote.key" class="wsky__mote" :style="mote.style" />
    </view>

    <!-- 闪电 -->
    <view v-if="flash" class="wsky__flash" />
  </view>
</template>

<script setup lang="ts">
/**
 * 头图上那片天 —— 太阳、月亮、云、星、雨、雪、尘。
 *
 * 这一层是**装饰**，但装饰不能跟事实打架：它播什么由天色档位说了算
 * （见 utils/weatherSky 与 composables/useWeatherBackdrop）——
 * 现象跟实测天气走，光与星跟夜色走。深色模式下底色被主题接管，
 * 现象不跟着走 —— 雨不会下在晴天上，深色模式的夜里也照样下雨。
 *
 * 为什么是纯 CSS 而不是 canvas：
 *   · CSS 动画在视图层本地跑，运行时代价为零；canvas 每帧跨线；
 *   · canvas 的节点在页面隐藏后会被回收，回来时往死画布上画是原生崩溃
 *     （见 docs/mp-weixin-platform.md）；
 *   · 这一层要的东西（雨丝、飘云、闪一下）CSS 全都能做。
 *
 * 位置是写死的，不是随机：同一片天每次都长一个样 —— 随机的话每次刷新
 * 雨都在换位置，读起来像卡了一下。
 *
 * 两处平台上的坑（详见 docs/mp-weixin-platform.md）：
 *   · 行内 style 里的 rpx 不认 —— 尺寸一律先换算成 px（见下面的 px）；
 *   · 粒子一律从图层**之内**起步 —— 开发者工具窗口一失焦，渲染器会冻结
 *     CSS 动画的时钟，起点在层外的东西就永远停在画面外。
 */
import { computed } from 'vue';

import { useWeatherBackdrop } from '@/composables/useWeatherBackdrop';

/** 这一片天上有什么 */
const { sky } = useWeatherBackdrop();

const light = computed(() => sky.value.light);
const heavy = computed(() => sky.value.heavy);
const flash = computed(() => sky.value.flash);
const rain = computed(() => sky.value.rain);
const snow = computed(() => sky.value.snow);
const dust = computed(() => sky.value.dust);

/**
 * rpx → px。行内 style 的尺寸一律走这里。
 *
 * 为什么不能直接写 rpx：**rpx 是编译期换算的**，WXSS 里的 rpx 由小程序编译器
 * 按屏宽折成 px；行内 style 是运行时拼出来的字符串，浏览器不认 rpx ——
 * 那一条声明被整个丢掉，元素就成了 0 尺寸（雨丝、星、云会一个都不出现）。
 *
 * uni.upx2px 做的就是编译器那件事，只是放到运行时做。
 */
function px(rpx: number): string {
  return `${uni.upx2px(rpx)}px`;
}

/**
 * 雨丝。位置与长度是写死的（不是随机）—— 同一片天每次都长一个样。
 *
 * 池子给到 30 根，实际放几根由雨强决定（见 utils/weatherSky）：
 * 下标固定，所以雨从大变小时是「少几根」，不是「换成另一场雨」。
 */
const RAIN_POOL = Array.from({ length: 30 }, (_, i) => {
  const x = ((i * 37) % 100) + (i % 3) * 2;

  return {
    key: `drop-${i}`,
    style: [
      `left:${Math.min(x, 112)}%`,
      `height:${px(24 + ((i * 7) % 10) * 2)}`,
      // 负延迟：雨丝一出现就在半空，不用等它落下来
      `animation-delay:-${(((i * 0.618) % 1) * 0.8).toFixed(3)}s`,
    ].join(';'),
  };
});

/** 雪花。位置与大小写死，理由同上 */
const SNOW_POOL = Array.from({ length: 20 }, (_, i) => {
  const x = ((i * 41) % 100) + (i % 4) * 3;
  const size = px(6 + ((i * 5) % 4) * 3);

  return {
    key: `flake-${i}`,
    style: [
      `left:${Math.min(x, 108)}%`,
      `width:${size}`,
      `height:${size}`,
      // 负延迟：雪一出现就在半空
      `animation-delay:-${(((i * 0.754) % 1) * 6).toFixed(2)}s`,
    ].join(';'),
  };
});

/** 星。夜里才有 —— 位置写死，闪的节奏各不相同 */
const STAR_POOL = Array.from({ length: 14 }, (_, i) => {
  const x = ((i * 53) % 94) + 3;
  const y = ((i * 29) % 44) + 4;
  const size = px(3 + ((i * 7) % 3) * 2);

  return {
    key: `star-${i}`,
    style: [
      `left:${x}%`,
      `top:${y}%`,
      `width:${size}`,
      `height:${size}`,
      `animation-delay:-${(((i * 0.431) % 1) * 5).toFixed(2)}s`,
      `animation-duration:${(3.4 + ((i * 3) % 5) * 0.7).toFixed(1)}s`,
    ].join(';'),
  };
});

/**
 * 云。四朵，各走各的速。
 *
 * 云的走法是横过整片天（起点在屏幕外），不是原地漂 ——
 * 横过才像天上的云，原地漂像贴纸。
 */
const CLOUD_POOL = [
  { key: 'cloud-0', style: `top:4%;left:6%;width:${px(340)};height:${px(120)};animation-duration:64s;animation-delay:-18s;` },
  { key: 'cloud-1', style: `top:20%;left:34%;width:${px(280)};height:${px(100)};animation-duration:78s;animation-delay:-46s;` },
  { key: 'cloud-2', style: `top:0;left:62%;width:${px(400)};height:${px(136)};animation-duration:92s;animation-delay:-8s;` },
  { key: 'cloud-3', style: `top:32%;left:18%;width:${px(240)};height:${px(88)};animation-duration:70s;animation-delay:-58s;` },
];

/** 尘粒。扬沙与浮尘那几天才有 —— 横向慢慢飘 */
const DUST_POOL = Array.from({ length: 18 }, (_, i) => {
  const size = px(4 + ((i * 3) % 3));

  return {
    key: `mote-${i}`,
    style: [
      `left:${((i * 53) % 92) + 4}%`,
      `top:${((i * 37) % 78) + 8}%`,
      `width:${size}`,
      `height:${size}`,
      `animation-delay:-${(((i * 0.523) % 1) * 30).toFixed(2)}s`,
    ].join(';'),
  };
});

/* ── 放几朵、几颗、几根 ─────────────────────────────────────────────── */

const stars = computed(() => STAR_POOL.slice(0, sky.value.stars));
const clouds = computed(() => CLOUD_POOL.slice(0, sky.value.clouds));
const drops = computed(() => RAIN_POOL.slice(0, sky.value.rain));
const flakes = computed(() => SNOW_POOL.slice(0, sky.value.snow));
const motes = computed(() => DUST_POOL.slice(0, sky.value.dust));
</script>

<style lang="scss" scoped>
/*
 * 这一层铺在头图那片天上。
 *
 * 高度是定值：往下渐隐靠遮罩，起点要准 —— 隐得太早雨丝还没进画面就没了，
 * 隐得太晚雨丝就压到卡片上（卡片上压着读数，雨丝穿过去会把它读花）。
 */
.wsky {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: $fish-sky-height;
  z-index: 0;
  overflow: hidden;

  /* 这一层是背景，别接住手指 —— 头图上的地点行还要点得动 */
  pointer-events: none;

  /*
   * 往下渐隐。
   *
   * 用遮罩而不是盖一层底色：底色是整页那道渐变，盖一层既盖不住也盖不像。
   * 遮罩只动 alpha，雨丝是淡出而不是被一块颜色吃掉。
   */
  -webkit-mask-image: linear-gradient(180deg, $fish-sky-mask 0%, $fish-sky-mask 62%, $fish-sky-mask-0 100%);
  -webkit-mask-size: 100% 100%;
  -webkit-mask-repeat: no-repeat;
  mask-image: linear-gradient(180deg, $fish-sky-mask 0%, $fish-sky-mask 62%, $fish-sky-mask-0 100%);
  mask-size: 100% 100%;
  mask-repeat: no-repeat;
}

/* ── 直射光 ──────────────────────────────────────────────────────────── */

/*
 * 日面与月面。都在右上角，露一半在画面外 ——
 * 整个太阳摆在正中会像贴纸，缺了一半才是「天上的」。
 */
.wsky__glow {
  position: absolute;
  top: -70rpx;
  right: -70rpx;
  width: 420rpx;
  height: 420rpx;

  @if $fish-motion {
    animation: wsky-breathe $fish-dur-sky-drift ease-in-out infinite alternate;
  }
}

/* 晴：日面加一圈暖光晕 */
.wsky__glow--warm {
  background-image: radial-gradient(
    circle,
    $fish-sky-sun 0%,
    $fish-sky-sun 5%,
    $fish-sky-glow-warm 24%,
    $fish-sky-glow-warm-0 62%
  );
}

/* 多云：太阳被云挡着，只透出一点 */
.wsky__glow--soft {
  opacity: 0.62;
  background-image: radial-gradient(
    circle,
    $fish-sky-sun-soft 0%,
    $fish-sky-sun-soft 8%,
    $fish-sky-glow-warm 30%,
    $fish-sky-glow-warm-0 68%
  );
}

/* 夜与严寒：月面加冷光 */
.wsky__glow--cool {
  background-image: radial-gradient(
    circle,
    $fish-sky-moon 0%,
    $fish-sky-moon 4%,
    $fish-sky-glow-cool 24%,
    $fish-sky-glow-cool-0 64%
  );
}

/* ── 星 ──────────────────────────────────────────────────────────────── */

.wsky__star {
  position: absolute;
  border-radius: 50%;
  background-color: $fish-sky-star;

  @if $fish-motion {
    animation: wsky-twinkle $fish-dur-sky-twinkle ease-in-out infinite alternate;
  }
}

/* ── 云 ──────────────────────────────────────────────────────────────── */

/*
 * 一朵云是三个软边椭圆叠出来的。
 *
 * 不用 filter: blur —— 那是一道每帧都要重算的滤镜，几十朵云就是几十道；
 * 径向渐变本身就是软边，画出来一样是云的形状，代价接近零。
 */
.wsky__cloud {
  position: absolute;
  background-image:
    radial-gradient(ellipse 42% 58% at 26% 64%, $fish-sky-cloud 0%, $fish-sky-cloud-0 72%),
    radial-gradient(ellipse 38% 54% at 50% 46%, $fish-sky-cloud 0%, $fish-sky-cloud-0 70%),
    radial-gradient(ellipse 34% 48% at 74% 62%, $fish-sky-cloud 0%, $fish-sky-cloud-0 72%);

  @if $fish-motion {
    animation: wsky-cross $fish-dur-sky-cloud linear infinite;
  }
}

/* 压实的暗云：阴、雨、雪那几天 */
.wsky__cloud--heavy {
  background-image:
    radial-gradient(ellipse 42% 58% at 26% 64%, $fish-sky-cloud-heavy 0%, $fish-sky-cloud-heavy-0 72%),
    radial-gradient(ellipse 38% 54% at 50% 46%, $fish-sky-cloud-heavy 0%, $fish-sky-cloud-heavy-0 70%),
    radial-gradient(ellipse 34% 48% at 74% 62%, $fish-sky-cloud-heavy 0%, $fish-sky-cloud-heavy-0 72%);
}

/* ── 雨 ──────────────────────────────────────────────────────────────── */

.wsky__rain {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
}

/*
 * 雨丝起点在图层**之内**（top: 0），不是图层上方。
 *
 * 为什么：雨丝是「落」进来的 —— 起点放在图层外（top 为负）时，它得靠动画
 * 走进来才看得见。开发者工具的窗口一失焦，渲染器会冻结 CSS 动画的时钟
 * （后台标签页的老规矩），那一刻雨丝就永远停在画面外 —— 一片天看着什么也没有。
 * 起点放在层内，动画停摆时它也还是一道雨丝，动画跑起来才变成「在落」。
 */
.wsky__drop {
  position: absolute;
  top: 0;
  width: 3rpx;
  border-radius: 2rpx;
  background-image: linear-gradient(180deg, $fish-sky-rain-0 0%, $fish-sky-rain 100%);

  @if $fish-motion {
    animation: wsky-fall $fish-dur-sky-rain linear infinite;
  }
}

/* ── 雪 ──────────────────────────────────────────────────────────────── */

.wsky__snow {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
}

/* 雪同上：起点在层内，动画停摆时也还是一片雪 */
.wsky__flake {
  position: absolute;
  top: 0;
  border-radius: 50%;
  background-image: radial-gradient(circle, $fish-sky-snow 0%, $fish-sky-snow-0 70%);

  @if $fish-motion {
    animation: wsky-fall-snow $fish-dur-sky-snow linear infinite;
  }
}

/* ── 尘 ──────────────────────────────────────────────────────────────── */

.wsky__dust {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
}

.wsky__mote {
  position: absolute;
  border-radius: 50%;
  background-color: $fish-sky-dust;

  @if $fish-motion {
    animation: wsky-dust $fish-dur-sky-dust linear infinite;
  }
}

/* ── 闪电 ────────────────────────────────────────────────────────────── */

.wsky__flash {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  opacity: 0;
  background-image: radial-gradient(ellipse at 72% 0%, $fish-sky-flash 0%, $fish-sky-flash-0 70%);

  @if $fish-motion {
    animation: wsky-flash $fish-dur-sky-flash ease-out infinite;
  }
}

/* ==========================================================================
   关键帧
   ========================================================================== */

/* 光晕呼吸：慢，位移极小 —— 太阳不是在动，是空气在晃 */
@keyframes wsky-breathe {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }

  to {
    transform: translate3d(-24rpx, 36rpx, 0) scale(1.12);
  }
}

/*
 * 云横过天 —— 从屏外左侧走到屏外右侧。
 *
 * 距离按 750rpx 一屏算（$fish-screen-width）：走满一屏才真的走出画面，
 * 用 vw 是把同一件事换个单位说，WXSS 里没有理由多担一份单位支持的险。
 */
@keyframes wsky-cross {
  from {
    transform: translate3d(-$fish-screen-width, 0, 0);
  }

  to {
    transform: translate3d($fish-screen-width, 0, 0);
  }
}

/* 雨丝下落。斜着落，与风的方向一致 */
@keyframes wsky-fall {
  from {
    transform: translate3d(0, 0, 0) rotate(9deg);
  }

  to {
    transform: translate3d(-140rpx, $fish-distance-sky-fall) rotate(9deg);
  }
}

/* 落雪：比雨慢，横向还飘一点 */
@keyframes wsky-fall-snow {
  from {
    transform: translate3d(0, 0, 0) rotate(0deg);
  }

  to {
    transform: translate3d($fish-distance-snow, $fish-distance-snow-fall) rotate(180deg);
  }
}

/* 星闪 */
@keyframes wsky-twinkle {
  from {
    opacity: 0.25;
  }

  to {
    opacity: 1;
  }
}

/*
 * 尘粒在原地那一列里横着飘，飘到两头淡出。
 *
 * 走的是一整屏的距离还是各自那一列，取决于「动画停摆时怎么看」：
 * 横穿整屏的话，动画一停，尘粒就全跑到屏外去了；各守一列，停下来也是一片浮尘。
 */
@keyframes wsky-dust {
  from {
    opacity: 0;
    transform: translate3d(-60rpx, 0, 0);
  }

  20% {
    opacity: 0.65;
  }

  80% {
    opacity: 0.45;
  }

  to {
    opacity: 0;
    transform: translate3d(60rpx, -40rpx, 0);
  }
}

/* 闪电：一下亮，一下更亮 */
@keyframes wsky-flash {
  0%,
  86%,
  100% {
    opacity: 0;
  }

  88% {
    opacity: 0.42;
  }

  89% {
    opacity: 0.08;
  }

  91% {
    opacity: 0.3;
  }
}
</style>
