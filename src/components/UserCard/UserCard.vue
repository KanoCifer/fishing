<template>
  <view class="identity">
    <!--
      头像。已登录时它就是「换头像」的入口 —— 微信只对带
      open-type="chooseAvatar" 的原生按钮开放头像选择器，没有等价的 JS 接口。
    -->
    <button
      v-if="loggedIn"
      class="identity__avatar-btn"
      open-type="chooseAvatar"
      hover-class="none"
      @chooseavatar="onChooseAvatar"
    >
      <view class="identity__avatar">
        <image v-if="avatarSrc" class="identity__photo" :src="avatarSrc" mode="aspectFill" />
        <image v-else class="identity__glyph" :src="userGlyph" mode="aspectFit" />

        <view class="identity__badge">
          <image class="identity__badge-icon" :src="cameraIcon" mode="aspectFit" />
        </view>
      </view>
    </button>

    <view v-else class="identity__avatar">
      <image class="identity__glyph" :src="userGlyph" mode="aspectFit" />
    </view>

    <view class="identity__text">
      <!--
        还没有昵称时，名字这一行本身就是入口。
        没有名字可显示，就别摆一个占位词 —— 那一行写「点这里设置昵称」，
        说清缺的是什么，也说清点它会发生什么。
      -->
      <text class="identity__name" :class="{ 'identity__name--action': canSetNickname }" @tap="onNameTap">{{
        displayName
      }}</text>

      <text class="identity__handle">{{ handleText }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * UserCard —— 压在头图上的身份块。
 *
 * 这一块只回答「这是谁」：头像、昵称、账号名。
 * 能不能改资料不由它说 —— 头像上的相机角标就是那一处提示，
 * 一件事只说一遍（见 docs/design-system.md）。
 */
import { computed } from 'vue';

import { mediaUrl } from '@/api/upload';
import { icon } from '@/constants/icons';
import type { AuthUser } from '@/types/auth';

const props = defineProps<{
  /** 当前用户。null = 未登录 */
  user: AuthUser | null;
}>();

const emit = defineEmits<{
  /** 选了新头像。参数是 chooseAvatar 给的临时路径（1–5 分钟有效） */
  chooseAvatar: [tempPath: string];
  /** 要去设置昵称 */
  setNickname: [];
}>();

const loggedIn = computed(() => props.user !== null);
const hasName = computed(() => !!props.user?.name?.trim());

/** 没有昵称、且已经登录 —— 这一行是入口而不是名字 */
const canSetNickname = computed(() => loggedIn.value && !hasName.value);

/**
 * 头像地址。服务端回的 photo 是相对路径，要拼上媒体根地址才是能加载的 URL。
 * 没头像时留空，模板改渲染占位人形。
 */
const avatarSrc = computed(() => {
  const photo = props.user?.photo;
  if (!photo || photo === 'default.png') return '';
  return mediaUrl(photo);
});

/**
 * 显示名。
 *
 * 未登录说「未登录」；登录了还没昵称，这一行让位给「点这里设置昵称」——
 * 摆一个「未设置昵称」的占位词，等于把「缺什么」说给用户听，
 * 却不告诉他怎么办。
 */
const displayName = computed(() => {
  if (!props.user) return '未登录';
  if (!hasName.value) return '点这里设置昵称';
  return props.user?.name ?? '';
});

/**
 * 第二行。已登录时给账号名（服务端由 openid 派生的 `wx_…`，是这位用户的
 * 账号标识，不是微信昵称）；未登录时给一句「登录能换来什么」。
 */
const handleText = computed(() => {
  if (!props.user) return '登录后同步你的钓点与记录';
  return props.user?.username ?? '';
});

const userGlyph = computed(() => icon('user', 'onAccent'));
const cameraIcon = computed(() => icon('camera', 'onAccent'));

/**
 * 点了名字那一行。只有「还没有昵称」时它才是入口 ——
 * 有昵称的时候那一行是纯粹的名字，点它什么也不会发生。
 */
function onNameTap() {
  if (!canSetNickname.value) return;
  emit('setNickname');
}

/**
 * 选到了新头像。
 *
 * ⚠️ 事件名是全小写的 `chooseavatar` —— 微信的原生事件就叫这个名字，
 * 写成 `chooseAvatar` **不报错、不回调**，表现是「点了没反应」，极难查。
 *
 * 临时路径只有 1–5 分钟有效，交给上层**立刻**上传，不要攒着。
 */
function onChooseAvatar(e: { detail?: { avatarUrl?: string } }) {
  const tempPath = e.detail?.avatarUrl;
  if (!tempPath) return;
  emit('chooseAvatar', tempPath);
}
</script>

<style lang="scss" scoped>
/*
 * 身份块。一行：头像在左，字在右。
 *
 * 为什么不做成上下（头像压中间）：这一页的头图是**湖面**，
 * 画面主体在右半边（远山脊）。身份在左下半屏，正好跟主体错开 ——
 * 两样东西各占一边，画面才不是一团。
 */
.identity {
  display: flex;
  align-items: center;
}

/*
 * 头像。56pt + 白环。
 *
 * 白环把头像从照片上切出来：照片本身有亮部（天光）也有暗部（山影），
 * 没有环，头像的下沿会化进湖面。
 */
.identity__avatar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 112rpx;
  height: 112rpx;
  box-sizing: border-box;
  border: 4rpx solid rgba(255, 255, 255, 0.92);
  border-radius: 50%;
  background-color: rgba(9, 24, 40, 0.28);
  box-shadow: 0 12rpx 32rpx rgba(9, 24, 40, 0.28);
}

/* 微信 button 的默认样式要一项项清掉 */
.identity__avatar-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 112rpx;
  height: 112rpx;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 50%;
  background-color: transparent;
  overflow: visible;
  line-height: 1;
  font-size: inherit;
  color: inherit;

  &::after {
    border: none;
  }
}

/* 真头像 */
.identity__photo {
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
}

/* 占位人形。图标本身烤成白色（icons.ts 的 user__onAccent）——
   不用 CSS 反色：filter 的支持度不保证，掉一次这个占位人形就压在照片上看不见 */
.identity__glyph {
  width: 64rpx;
  height: 64rpx;
  opacity: 0.92;
}

/*
 * 相机角标。压在照片上，所以描边用半透明的深色 ——
 * 白描边在湖面高光上会多出一道白圈，跟头像那圈白环撞在一起。
 */
.identity__badge {
  position: absolute;
  right: -8rpx;
  bottom: -8rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48rpx;
  height: 48rpx;
  border: 4rpx solid rgba(9, 24, 40, 0.35);
  border-radius: 50%;
  background-color: $fish-accent;
}

/* 角标里那枚相机。16pt —— 徽标图标那一档 */
.identity__badge-icon {
  width: $fish-icon-badge;
  height: $fish-icon-badge;
}

.identity__text {
  flex: 1;
  min-width: 0;
  margin-left: 24rpx;
}

/*
 * 名字。display 一档：这一屏里它是最大的字 ——
 * 头图那一版的主题就是「身份是大字压在照片上」。
 *
 * 字重压到 500：display 那一档默认 700，那是给数字用的（数字要靠更重的
 * 字重才立得住）。名字是文字，用 700 就越了「字重只有 400/500」这条。
 */
.identity__name {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: $fish-on-dark;
  @include fish-type(display, 500);

  text-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.28);
}

/*
 * 还没有昵称时这一行是入口，不是名字。
 * 下划线说清它是能点的 —— 一行字压在照片上，不点一下看不出它是入口。
 */
.identity__name--action {
  text-decoration: underline;
  text-underline-offset: 8rpx;
}

/* 账号名 */
.identity__handle {
  display: block;
  margin-top: 8rpx;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: rgba(255, 255, 255, 0.78);
  @include fish-type(caption);
}
</style>
