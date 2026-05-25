import math
import random

import pygame

from config import (
    CIWS_KILL_PROB,
    CIWS_SPEED_THRESHOLD,
    CIWS_TRIGGER_RADIUS,
    RADAR_CENTER,
    vec_len,
)


class CIWSSystem:
    """
    1130近防炮末端拦截自动演示：
    - 当目标距离舰艇足够近、且速度足够快时，触发近防炮模式
    - 80%概率摧毁目标，20%概率拦截失败并报警

    对应关系（简化模拟）：
    - 1130近防炮负责“末端防御”，在来袭目标已突破外层防空圈时自动开火
    - 实舰为高密度弹幕拦截；本程序用概率+可视化火焰锥形表达弹幕效果
    """

    def __init__(self):
        self.firing = False
        self.banner_timer = 0.0
        self.alert_timer = 0.0
        self.last_event_text = ""
        self._snd_ciws = None
        self._snd_alarm = None

    def reset(self):
        self.firing = False
        self.banner_timer = 0.0
        self.alert_timer = 0.0
        self.last_event_text = ""

    def bind_sounds(self, snd_ciws: pygame.mixer.Sound | None, snd_alarm: pygame.mixer.Sound | None):
        self._snd_ciws = snd_ciws
        self._snd_alarm = snd_alarm

    def update(self, dt: float, radar, *, on_kill=None, on_fail=None):
        self.firing = False
        self.banner_timer = max(0.0, self.banner_timer - dt)
        self.alert_timer = max(0.0, self.alert_timer - dt)

        # “速度>3px/frame”换算为“速度(像素/秒)”阈值，默认以60FPS估算
        threshold_px_per_s = CIWS_SPEED_THRESHOLD * 60.0
        candidates = []
        for t in radar.alive_targets():
            if t.kind not in ("asm", "aircraft"):
                continue
            if vec_len(t.rx, t.ry) <= CIWS_TRIGGER_RADIUS and t.speed_px_per_s() >= threshold_px_per_s:
                # 同时满足“距离近 + 来得快”，触发末端拦截条件
                candidates.append(t)

        if not candidates:
            return

        t = min(candidates, key=lambda x: vec_len(x.rx, x.ry))
        self.firing = True
        self.banner_timer = 0.9
        self.last_event_text = "1130近防炮开火！射速11000发/分"

        if self._snd_ciws is not None:
            self._snd_ciws.play()

        if random.random() <= CIWS_KILL_PROB:
            # 80%概率拦截成功：近防炮弹幕覆盖目标
            t.alive = False
            if on_kill is not None:
                on_kill(t)
        else:
            # 20%概率拦截失败：触发报警，交由上层逻辑扣分/扣血
            self.alert_timer = 1.2
            self.last_event_text = "警报：近防拦截失败！目标逼近！"
            if self._snd_alarm is not None:
                self._snd_alarm.play()
            if on_fail is not None:
                on_fail(t)

    def draw_effect(self, surf: pygame.Surface):
        if not self.firing:
            return

        cx, cy = RADAR_CENTER
        for i in range(3):
            ang0 = -math.pi / 6 + i * 0.05
            ang1 = math.pi / 6 + i * 0.05
            r = 70 + i * 10
            p1 = (cx + math.cos(ang0) * r, cy + math.sin(ang0) * r)
            p2 = (cx + math.cos(ang1) * r, cy + math.sin(ang1) * r)
            col = (255, 200 - i * 40, 30 + i * 40)
            pygame.draw.polygon(surf, col, [(cx, cy), p1, p2], 0)
