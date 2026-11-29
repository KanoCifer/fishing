<template>
  <view class="mine" :style="{ minHeight: windowHeight + 'px' }">
    <PageBackdrop />

    <!--
      头图。照片一路顶进状态栏底下：这一页配了 navigationStyle: "custom"，
      导航栏是浮在内容之上的透明层，所以照片从屏幕最顶端开始。
      状态栏那行字压在照片上 —— 顶部压了一道暗渐变（见 .mine__hero-scrim），
      白字读得清。
    -->
    <view class="mine__hero" :style="{ height: heroHeight + 'px' }">
      <image class="mine__hero-img" :src="MINE_HERO.image" mode="aspectFill" />
      <view class="mine__hero-scrim" />
      <view class="mine__hero-fade" />

      <view class="mine__identity" :style="{ animationDelay: enterDelay(0) }">
        <UserCard :user="session.user" @choose-avatar="onChooseAvatar" @set-nickname="openProfile" />
      </view>
    </view>

    <!--
      骑在头图下沿的那一块。

      登录了是三个数：我手上有多少东西。没登录是一颗登录按钮 ——
      同一个位置，登录前后是同一件事的两面：**这一屏给你的那个入口**。
    -->
    <view v-if="session.loggedIn" class="mine__stats" :style="{ animationDelay: enterDelay(1) }">
      <view class="mine__stat mine__stat--tap" @tap="openMySpots">
        <view class="mine__stat-value">
          <text class="mine__stat-num">{{ spotsCount }}</text>
          <text class="mine__stat-unit">{{ stats.spots.unit }}</text>
        </view>
        <text class="mine__stat-label">{{ stats.spots.label }}</text>
      </view>

      <view class="mine__stat">
        <view class="mine__stat-value">
          <text class="mine__stat-num">{{ pendingCount }}</text>
          <text class="mine__stat-unit">{{ stats.pending.unit }}</text>
        </view>
        <text class="mine__stat-label">{{ stats.pending.label }}</text>
      </view>

      <view class="mine__stat mine__stat--tap" @tap="openRecords">
        <view class="mine__stat-value">
          <text class="mine__stat-num">{{ tripDays }}</text>
          <text class="mine__stat-unit">{{ stats.trips.unit }}</text>
        </view>
        <text class="mine__stat-label">{{ stats.trips.label }}</text>
      </view>
    </view>

    <view v-else class="mine__login-wrap" :style="{ animationDelay: enterDelay(1) }">
      <view class="mine__login" @tap="onLogin">
        <text class="mine__login-text">{{ loginLabel }}</text>
      </view>
    </view>

    <!--
      出口。一组白卡，三行。

      「我的钓点」不在这里 —— 它已经是数据卡上的第一格了。
      同一件事在一屏里说两遍，等于一次都没说。
    -->
    <view class="mine__card" :style="{ animationDelay: enterDelay(2) }">
      <MineRow :icon-src="shareIcon" :label="share.label" chevron open-type="share" />

      <MineRow
        inset
        divider
        :icon-src="contactIcon"
        :label="contact.label"
        chevron
        open-type="contact"
        :session-from="contact.sessionFrom"
        :send-message-title="contact.messageTitle"
        :send-message-path="contact.messagePath"
        :show-message-card="true"
      />

      <MineRow inset divider :icon-src="aboutIcon" :label="aboutEntry.label" chevron @tap="openAbout" />
    </view>

    <view v-if="session.loggedIn" class="mine__logout-wrap" :style="{ animationDelay: enterDelay(3) }">
      <view class="mine__logout" @tap="onLogout">
        <image class="mine__logout-icon" :src="logoutIcon" mode="aspectFit" />
        <text class="mine__logout-text">{{ logout.label }}</text>
      </view>
    </view>

    <!-- 落款 -->
    <text class="mine__foot" :style="{ animationDelay: enterDelay(4) }">渔碌 v{{ version }}</text>

    <ProfileSheet
      :open="profileOpen"
      :user="session.user"
      :saving="savingNickname"
      :uploading="session.uploading"
      @close="closeProfile"
      @choose-avatar="onChooseAvatar"
      @save="onSaveNickname"
    />
  </view>
</template>

<script setup lang="ts">
/**
 * 我的页 —— tabBar 的第四个页签，也是这一页唯一的主语：**你是谁**。
 *
 * 版式：满幅照片压顶 → 身份（头像 + 大字名字）→ 骑在照片下沿的数据卡
 * → 一组白卡（出口）→ 退出登录 → 落款。
 *
 * 为什么头图是照片而不是深色面：深色面是「应用在说话」，照片是「此刻」——
 * 这一页讲的是用户自己，底就该是渔碌的那片湖，而不是一块品牌色。
 */
import { computed, ref } from 'vue';
import { onLoad, onPageShow, onShareAppMessage } from '@dcloudio/uni-app';

import MineRow from '@/components/MineRow/MineRow.vue';
import PageBackdrop from '@/components/PageBackdrop/PageBackdrop.vue';
import ProfileSheet from '@/components/ProfileSheet/ProfileSheet.vue';
import UserCard from '@/components/UserCard/UserCard.vue';
import { useNavMetrics } from '@/composables/useNavMetrics';
import { useViewport } from '@/composables/useViewport';
import { APP_INFO, ABOUT_ENTRY, CONTACT, SHARE_APP } from '@/constants/about';
import { MINE_CTA, MINE_HERO, MINE_LOGOUT, MINE_STATS } from '@/constants/mine';
import { SHARE_CARDS } from '@/constants/share';
import { icon } from '@/constants/icons';
import { loginErrorMessage } from '@/utils/error';
import { useFishingLogStore } from '@/stores/fishingLog';
import { useSpotStore } from '@/stores/spots';
import { useSessionStore } from '@/stores/session';
import { toErrorMessage } from '@/utils/error';
import { enterDelay } from '@/utils/motion';
import { enableShareMenu } from '@/utils/share';
import { showToast } from '@/utils/toast';

/** px，来自运行时 API，不能用 rpx 代替（见 useNavMetrics 的注释） */
const { statusBarHeight } = useNavMetrics();

/**
 * 头图里照片的高度（rpx，不含状态栏那一段）。
 *
 * 整块头图算上状态栏是 896rpx，减去状态栏就是照片本身 ——
 * 于是照片的宽高比是 750/896 ≈ 0.837，源图在资产脚本里就按这个比例裁的
 * （见 scripts/optimize-assets.py），页面里再由 aspectFill 收尾，
 * 构图不会被二次切掉。
 */
const HERO_CONTENT_RPX = 800;

/**
 * 头图的高度（px）。
 *
 * 照片从屏幕最顶端铺下来，包含状态栏那一段 —— 状态栏是半透明压在照片上的，
 * 所以它要算进照片区里，不能在照片外面留一条。
 */
const heroHeight = statusBarHeight + uni.upx2px(HERO_CONTENT_RPX);

/** 可用窗口高度（px）。页面最小高度用它，见 useViewport */
const { windowHeight } = useViewport();

const session = useSessionStore();
const spotStore = useSpotStore();
const logStore = useFishingLogStore();

const aboutEntry = ABOUT_ENTRY;
const contact = CONTACT;
const share = SHARE_APP;
const logout = MINE_LOGOUT;
const stats = MINE_STATS;

/** 落款上的版本号 */
const version = APP_INFO.version;

/**
 * 数据卡上的三个数。
 *
 * 钓点那两条数的是**我提交过的** —— 含还在审核与被驳回的，
 * 它回答的是「我手上有几条」，不是「地图上公开着几条」。
 * 出钓天数是全历史的量，服务端算好（见 api/record.ts 的 stats）。
 */
const spotsCount = computed(() => spotStore.mySpots.length);
const pendingCount = computed(() => spotStore.mySpots.filter((spot) => spot.status === 'pending').length);
const tripDays = computed(() => logStore.stats?.checkin_days ?? 0);

/**
 * 行首图标。
 *
 * 一行一个色：蓝色是「去哪儿」，绿色是「这是什么」，两行之间才分得开。
 */
const shareIcon = computed(() => icon('share-2', 'blue'));
const contactIcon = computed(() => icon('message-square', 'blue'));
const aboutIcon = computed(() => icon('info', 'blue'));

/** 退出登录那一枚 */
const logoutIcon = computed(() => icon('log-out', 'destructive'));

/**
 * 登录按钮上的字。
 *
 * 登录进行中就说「登录中…」—— 不说的话用户会以为没点上，再点一次。
 */
const loginLabel = computed(() => (session.loggingIn ? MINE_CTA.loggingIn : MINE_CTA.login));

/** 资料编辑抽屉是否打开 */
const profileOpen = ref(false);

/** 正在写昵称。用来锁住保存按钮 */
const savingNickname = ref(false);

/** 去「我的钓点」页 */
function openMySpots() {
  uni.navigateTo({ url: '/pages/my-spots/index' });
}

/**
 * 去「记录」页。
 *
 * 那是 tab 页，所以走 switchTab 而不是 navigateTo。
 */
function openRecords() {
  uni.switchTab({ url: '/pages/records/index' });
}

/**
 * 去关于页。
 *
 * 关于页是子页不是 tab 页，所以走 navigateTo 而不是 switchTab。
 */
function openAbout() {
  uni.navigateTo({ url: '/pages/about/index' });
}

/** 打开资料抽屉 */
function openProfile() {
  profileOpen.value = true;
}

function closeProfile() {
  profileOpen.value = false;
}

/**
 * 拉我提交的钓点与出钓统计。
 *
 * 这一页要的只是几个数，所以取不到就当没有 ——
 * 不必为一个附属信息弹一个 toast 把用户打断。
 */
async function loadMyData(): Promise<void> {
  await Promise.all([spotStore.fetchMySpots(), logStore.fetchStats()]);
}

/**
 * 转发渔碌。
 *
 * 标题、路径、封面凑成微信聊天里那张卡片。
 *
 * 封面**显式指定**应用图标：不指定的话，微信会拿当前页面的截图当封面，
 * 而这一页的顶部是用户自己的身份面 —— 一张写着「渔碌｜查潮汐、找钓点、看天气。」
 * 的卡片上摆着分享者的头像，说不对（理由见 SHARE_APP.cover）。
 *
 * 文案在 @/constants/share（唯一出处）。
 */
onShareAppMessage(() => ({
  title: SHARE_CARDS.mine.title,
  path: SHARE_CARDS.mine.path,
  imageUrl: SHARE_CARDS.mine.cover,
}));

/**
 * 胶囊菜单里的项要显式开。
 *
 * 只开转发，不开「分享到朋友圈」—— 与钓点详情页同一套：朋友圈那一项
 * 留着只会多一个走不通的出口。
 *
 * 放在 onLoad：tab 页的 onLoad 只触发一次（页面实例一直在），
 * 而菜单项是页面级的设置，设一次就够。
 */
onLoad(() => {
  enableShareMenu();
});

/**
 * 进页面先恢复会话，再取我的数据。
 *
 * 小程序冷启动时内存里没有用户，但 Storage 里还留着上一轮的 token。
 * 不恢复的话，用户看到的是「未登录」，而实际上他上一轮登录过 ——
 * 一进「我的」就退登录是最容易失去信任的一种小毛病。
 *
 * 恢复失败（token 过期且刷新也失败）就退回未登录，不留一枚必然失败的 token。
 *
 * 取数要等会话恢复完：token 是异步读进内存的，没读进来就发请求必然 401。
 */
onPageShow(async () => {
  await session.restore();

  if (!session.loggedIn) {
    // 上一个账号的数：留着的话，登出之后这一页还会显示着别人的条数
    spotStore.clearMySpots();
    logStore.clear();
    return;
  }

  await loadMyData();
});

/**
 * 微信登录。
 *
 * 服务端在这次登录里自动建号，前端不需要先注册，所以这里没有「注册」分支。
 */
async function onLogin() {
  if (session.loggingIn) return;

  try {
    await session.login();
    showToast('登录成功', { icon: 'success' });
    await loadMyData();
  } catch (err) {
    showToast(loginErrorMessage(err));
  }
}

/**
 * 上传新头像。
 *
 * 头像一选到就传，不等用户点保存：chooseAvatar 给的是临时地址，
 * 1–5 分钟就失效，攒着必定传不上去。
 *
 * 上传端点需要鉴权，所以这一步只能在登录之后发生 —— 未登录时不会有这个事件。
 */
async function onChooseAvatar(tempPath: string) {
  try {
    await session.uploadAvatar(tempPath);
    showToast('头像已更新', { icon: 'success' });
  } catch (err) {
    showToast(toErrorMessage(err, '头像上传失败，可稍后重试'));
  }
}

/**
 * 保存昵称。
 *
 * 服务端目前没有独立的改昵称接口，昵称只能在登录请求里带过去，
 * 且仅在账号昵称为空时才写入（见 store 的 saveNickname）。
 * 已有昵称时 store 会拦下来，这里只负责把那句话讲给用户听。
 */
async function onSaveNickname(nickname: string) {
  if (savingNickname.value) return;

  savingNickname.value = true;
  try {
    await session.saveNickname(nickname);
    closeProfile();
    showToast('昵称已保存', { icon: 'success' });
  } catch (err) {
    showToast(toErrorMessage(err, '保存失败，请重试'));
  } finally {
    savingNickname.value = false;
  }
}

/**
 * 退出登录。
 *
 * 退出会作废这一台设备的会话，属于不可逆操作，所以先确认一次。
 * iOS 上退出登录是有确认弹窗的，不是随手一点就掉。
 */
function onLogout() {
  uni.showModal({
    title: '退出登录',
    content: '退出后本机不再保留登录状态，重新登录后才能同步你的钓点与反馈。',
    confirmText: '退出',
    confirmColor: '#ff3b30' /* color-allow: 系统弹窗的按钮色，由系统自己适配深浅 */,
    success: async (res) => {
      if (!res.confirm) return;
      await session.logout();
      // 钓点与统计是上一个账号的数据：留着的话，登出之后这一页
      // 还会显示着别人的数字。
      spotStore.clearMySpots();
      logStore.clear();
      showToast('已退出登录');
    },
  });
}
</script>

<style lang="scss" scoped>
.mine {
  background-color: $fish-grouped;

  /*
   * 底部让开自定义 tabBar 的整条高度。
   * 这一页没有单独的内容层，落款直接挂在根节点上，所以让位给根节点。
   *
   * border-box 是必须的：根节点用 min-height 顶满一屏，
   * 不锁 border-box 的话内边距会加在 min-height 之外，
   * 页面底下会多出一截可滚动的空白。
   */
  box-sizing: border-box;
  @include fish-tabbar-inset;
}

/*
 * 头图区。
 *
 * 照片一路顶到屏幕最上沿：这一页的导航栏是 custom 的透明层，
 * 上面那条状态栏也是半透明压在照片上的，所以照片从 0 开始，不让位。
 */
.mine__hero {
  position: relative;
  width: 100%;
  overflow: hidden;
}

/*
 * 照片。铺满头图区，裁切由 aspectFill 负责。
 *
 * 入场动的是 scale 不是淡入：淡入一张照片读作「图片加载出来了」，
 * 而这里要做的是「照片落到位」（见 fish-enter-media）。
 */
.mine__hero-img {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
  @include fish-enter-media;
}

/*
 * 头图上的两道压暗。
 *
 * 上面一道给状态栏：白字压在湖面的高光上读不出来。
 * 下面一道给身份块：名字是白字，压在亮水面上是读不出来的。
 * 不是给照片加滤镜，是给这两段文字保证一个下限对比度。
 */
.mine__hero-scrim {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  /* color-allow: 压在头图照片上的压暗层 */
  background-image:
    linear-gradient(180deg, rgba(9, 24, 40, 0.5) 0%, rgba(9, 24, 40, 0) 26%),
    linear-gradient(0deg, rgba(9, 24, 40, 0.72) 0%, rgba(9, 24, 40, 0) 52%);
}

/*
 * 照片的底缘淡进页面底色。
 *
 * 它在照片**里面**：淡出要是压在下面那张卡上，卡就跟页面底色化在一处了。
 * 这一层是照片与页面之间的那道接缝。
 */
.mine__hero-fade {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 180rpx;
  background-image: linear-gradient(0deg, $fish-page-base 0%, $fish-page-base-fade 100%);
}

/*
 * 身份块。贴在头图区左下，避开右边的山脊。
 *
 * 下边距 208rpx 是给数据卡让出来的位置 —— 数据卡骑在头图的下沿，
 * 身份块不能跟它撞在一起。
 */
.mine__identity {
  position: absolute;
  right: 40rpx;
  bottom: 208rpx;
  left: 40rpx;
  @include fish-enter;
}

/*
 * 数据卡。骑在头图的下沿上：一半在照片里，一半在页面上。
 *
 * 它是「从看这一页」到「看我有多少东西」的那一步，
 * 骑在两者的交界上才说得通。
 */
.mine__stats {
  position: relative;
  z-index: 2;
  display: flex;
  margin: -80rpx 32rpx 0;
  padding: 28rpx 8rpx;
  border-radius: $fish-radius-card;
  background-color: $fish-card-face;
  box-shadow: $smooth-shadow-md;
  @include fish-enter;
}

/*
 * 一格。
 *
 * 分隔线画在后两格的左边框上，不画独立的一条线 ——
 * 线要跟格子等高才分得清是「三格」，不是「三段文字」。
 */
.mine__stat {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.mine__stat + .mine__stat {
  border-left: 1rpx solid $fish-border-40;
}

/*
 * 只有能点的那两格才有按下反馈。
 *
 * 中间那格是事实（还有几条在等审核），不是入口 —— 它也暗一下，
 * 用户会以为点它有反应。
 */
.mine__stat--tap {
  @include fish-press-dim;
}

/* 数字与单位并排。单位是注脚 */
.mine__stat-value {
  display: flex;
  align-items: baseline;
}

/*
 * 数字。标题一档 + 加粗：数字要靠更重的字重才立得住
 * （与记录页总览条那一套是同一个决定）。
 */
.mine__stat-num {
  color: $fish-ink;
  @include fish-type(title);

  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.mine__stat-unit {
  margin-left: 4rpx;
  color: $fish-muted-60;
  @include fish-type(caption);
}

.mine__stat-label {
  margin-top: 2rpx;
  color: $fish-muted-60;
  @include fish-type(caption);
}

/*
 * 登录按钮。占的是数据卡那个位置。
 *
 * 实心白块：照片那一头全是中间调，白块在这儿是唯一能一眼看清的东西，
 * 所以它不能是半透明的。
 */
.mine__login-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  padding: 0 32rpx;
  margin-top: -80rpx;
  @include fish-enter;
}

.mine__login {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: $fish-btn-height;
  border-radius: $fish-radius-pill;
  background-color: $fish-card-face;
  box-shadow: $smooth-shadow-md;
  @include fish-press(0.97);
}

.mine__login-text {
  color: $fish-ink;
  @include fish-type(body);

  font-weight: 500;
}

/* 出口。一组白卡 */
.mine__card {
  margin: $fish-space-section 32rpx 0;
  border-radius: $fish-radius-card;
  background-color: $fish-card-face;
  overflow: hidden;
  box-shadow: $smooth-shadow-sm;
  @include fish-enter;
}

/*
 * 组件宿主节点要占满一行。
 *
 * 自定义组件在 WXML 里就是一个标签，它的默认 display 不是 block ——
 * 宿主节点里的行是块级的，行与行之间却会多出一截行内盒子的高度。
 * 显式钉住，行与行之间才是设计好的那个间距。
 */
mine-row {
  display: block;
}

/*
 * 退出登录。
 *
 * 一颗淡红底的药丸：破坏性操作是这一页最后一句，
 * 读到它的时候不需要再找左边。
 */
.mine__logout-wrap {
  display: flex;
  margin-top: $fish-space-section;
  @include fish-enter;
}

.mine__logout {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 96rpx;
  margin: 0 32rpx;
  border-radius: $fish-radius-pill;
  background-color: $fish-destructive-tint;
  @include fish-press-dim;
}

/* 图标 16pt —— 按钮里的图标那一档 */
.mine__logout-icon {
  width: $fish-icon-btn;
  height: $fish-icon-btn;
  flex-shrink: 0;
  margin-right: 14rpx;
}

.mine__logout-text {
  color: $fish-destructive;
  @include fish-type(body);

  font-weight: 500;
}

/* 落款 */
.mine__foot {
  @include fish-foot;
}
</style>
