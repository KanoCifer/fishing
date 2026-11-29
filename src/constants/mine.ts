/**
 * 「我的」页的文案与素材 —— 唯一出处。
 *
 * 这一页的文案都短，但每一句都在回答一个具体的问题：
 * 头图说「这是渔碌」，名字说「这是谁」，数据卡说「我手上有多少东西」。
 * 归在一处，是为了让这一屏上的每一句话都能被人单独找到出处。
 */

import { ENV } from '@/config/env';
import { MY_SPOTS_ENTRY, MY_SPOTS_UNIT } from '@/constants/my-spots';
import { RECORD_OVERVIEW } from '@/constants/record';
import { FISHING_SPOT_STATUS_LABELS } from '@/types/fishing';

/**
 * 满幅头图。
 *
 * 走 CDN，不进代码包：包里那份实测在真机上取不到（工具里能出，真机上是空白），
 * 而从 CDN 取是旧版 v1 验通过的那条路 —— 不拿一条没验过的路换包体那点空间。
 *
 * 源图与裁切在 scripts/optimize-assets.py 里 —— 改图回去改那里，别手改产物。
 * 产物出到 scripts/assets/cdn/，要自己上传到 CDN 基址下。
 */
export const MINE_HERO = {
  image: `${ENV.cdnBaseUrl}/mine-hero-v2.webp`,
} as const;

/**
 * 数据卡的三格。
 *
 * 三格说的是**同一个人手里的东西的三个数**，不是三个并列的功能：
 * 提交过的钓点、还在等审核的、出过多少天。摆在三张卡里会被读成三个结论，
 * 合成一张卡才是「我的数字」。
 *
 * 标签与单位都取自各自那一处的出处，不在这里另抄一份 ——
 * 「累计出钓 / 天」是记录页总览条那一套的说法（「我的」页与「记录」页
 * 对同一个量得用同一个词），「待审核」是钓点状态那一份的说法。
 */
export const MINE_STATS = {
  /** 我提交过的钓点。点它去「我的钓点」页 */
  spots: { label: MY_SPOTS_ENTRY.label, unit: MY_SPOTS_UNIT },
  /** 还在等审核的 */
  pending: { label: FISHING_SPOT_STATUS_LABELS.pending, unit: MY_SPOTS_UNIT },
  /** 出过多少天。点它去「记录」页 */
  trips: { label: RECORD_OVERVIEW.trips, unit: RECORD_OVERVIEW.unit },
} as const;

/**
 * 未登录时的那颗按钮。
 *
 * 它占的是数据卡那个位置 —— 登录前后是同一件事的两面：
 * 这一屏给你的那个入口。
 */
export const MINE_CTA = {
  /** 未登录 */
  login: '微信登录',
  /** 登录进行中 */
  loggingIn: '登录中…',
} as const;

/** 退出登录 */
export const MINE_LOGOUT = {
  /** 行上的字 */
  label: '退出登录',
} as const;
