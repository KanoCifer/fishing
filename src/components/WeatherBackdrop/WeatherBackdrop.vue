<template>
  <view class="backdrop" :style="{ backgroundImage }" />
</template>

<script setup lang="ts">
import { useWeatherBackdrop } from '@/composables/useWeatherBackdrop';

const { backgroundImage } = useWeatherBackdrop();
</script>

<style lang="scss" scoped>
/*
 * 背景铺的是**整页**，不是视口。
 *
 * 固定在视口上（fixed）的话，那段天色永远停在屏幕那一屏：往下滚，
 * 底色不变，只有卡片在动 —— 一整页内容压在同一条天色上，越往下越假。
 *
 * 这里改成绝对定位撑满页面内容高度（包含块是页面根节点 .data，
 * 它是 relative）：天色跟着页面一起长、一起滚，滚到哪一段是哪个颜色。
 * 页面内容比视口矮时由 .data 的 min-height 兜底，不会露白。
 */
.backdrop {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 0;
}
</style>
