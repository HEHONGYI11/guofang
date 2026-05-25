import math
import random
from dataclasses import dataclass

import pygame

from config import (
    AMMO_HHQ9B,
    AMMO_YJ18,
    COLOR_MISSILE_TRACE,
    RADAR_CENTER,
    RADAR_RADIUS,
    SCORE_AIR,
    SCORE_FAIL,
    SCORE_MISSILE,
    norm,
    vec_len,
)


@dataclass
class Missile:
    """
    导弹抽象：
    - 从舰艇位置（雷达中心）发射，追踪目标当前位置
    - 用白色曳光表示“导弹/火控指令线”

    对应关系：
    - HHQ-9B：区域防空/反导，主要打击空中与来袭导弹目标
    - YJ-18：反舰导弹，这里用于打击“海面目标”(surface)
    """

    weapon: str  # "HHQ9B" | "YJ18"
    target_id: int
    rx: float = 0.0
    ry: float = 0.0
    speed: float = 260.0
    alive: bool = True
    life_s: float = 0.0

    def update(self, dt: float, target_pos: tuple[float, float] | None):
        if not self.alive:
            return
        self.life_s += dt

        if target_pos is None:
            self.alive = False
            return

        tx, ty = target_pos
        dx, dy = norm(tx - self.rx, ty - self.ry)
        self.rx += dx * self.speed * dt
        self.ry += dy * self.speed * dt

        if vec_len(self.rx, self.ry) > RADAR_RADIUS + 20:
            self.alive = False


@dataclass
class Particle:
    """
    命中爆炸粒子：
    - 使用橙/红色小圆点向外扩散，模拟弹头爆炸火球与碎片
    """

    x: float
    y: float
    vx: float
    vy: float
    r: int
    life: float
    color: tuple[int, int, int]

    def update(self, dt: float):
        self.x += self.vx * dt
        self.y += self.vy * dt
        self.vx *= 0.92
        self.vy *= 0.92
        self.life -= dt


class WeaponSystem:
    def __init__(self):
        self.missiles: list[Missile] = []
        self.particles: list[Particle] = []
        self.ammo_hhq9b = AMMO_HHQ9B
        self.ammo_yj18 = AMMO_YJ18
        self.success = 0
        self.fail = 0
        self.score = 0
        self._snd_launch = None
        self._snd_hit = None

    def reset(self):
        self.missiles.clear()
        self.particles.clear()
        self.ammo_hhq9b = AMMO_HHQ9B
        self.ammo_yj18 = AMMO_YJ18
        self.success = 0
        self.fail = 0
        self.score = 0

    def bind_sounds(self, snd_launch: pygame.mixer.Sound | None, snd_hit: pygame.mixer.Sound | None):
        self._snd_launch = snd_launch
        self._snd_hit = snd_hit

    def can_fire(self, weapon: str) -> bool:
        if weapon == "HHQ9B":
            return self.ammo_hhq9b > 0
        if weapon == "YJ18":
            return self.ammo_yj18 > 0
        return False

    def fire(self, weapon: str, target_id: int) -> bool:
        # 发射指令：扣减弹药并创建“追踪弹体”
        if not self.can_fire(weapon):
            return False
        if weapon == "HHQ9B":
            self.ammo_hhq9b -= 1
            speed = 340.0
        else:
            self.ammo_yj18 -= 1
            speed = 300.0
        self.missiles.append(Missile(weapon=weapon, target_id=target_id, speed=speed))
        if self._snd_launch is not None:
            self._snd_launch.play()
        return True

    def add_fail(self, reason: str = ""):
        self.fail += 1
        self.score += SCORE_FAIL

    def _spawn_explosion(self, world_pos: tuple[int, int]):
        x, y = world_pos
        for _ in range(30):
            ang = random.random() * math.tau
            sp = random.uniform(80, 240)
            vx = math.cos(ang) * sp
            vy = math.sin(ang) * sp
            r = random.randint(2, 5)
            life = random.uniform(0.35, 0.75)
            if random.random() < 0.6:
                c = (255, random.randint(70, 140), 20)
            else:
                c = (255, 30, 30)
            self.particles.append(Particle(x=x, y=y, vx=vx, vy=vy, r=r, life=life, color=c))
        if self._snd_hit is not None:
            self._snd_hit.play()

    def update(self, dt: float, radar, *, on_kill=None):
        """
        命中判定：
        - 以目标当前位置为追踪点（体现火控系统持续更新目标数据链）
        - 导弹与目标距离 < 阈值 即判定命中
        """

        for m in self.missiles:
            if not m.alive:
                continue

            t = radar.get_target(m.target_id)
            target_pos = None
            if t is not None and t.alive:
                # 火控更新：每帧读取目标最新位置，体现“跟踪-制导-修正”的闭环
                target_pos = (t.rx, t.ry)

            m.update(dt, target_pos)

            if not m.alive:
                # 导弹提前失效（目标丢失/超界）：按“未命中”计入扣分
                if m.life_s < 4.0:
                    self.add_fail()
                continue

            if t is None or not t.alive:
                m.alive = False
                continue

            if vec_len(m.rx - t.rx, m.ry - t.ry) <= 8:
                # 命中判定：导弹与目标距离足够近 -> 命中、目标销毁、触发爆炸粒子
                t.alive = False
                m.alive = False

                self.success += 1
                if t.kind in ("asm",):
                    self.score += SCORE_MISSILE
                else:
                    self.score += SCORE_AIR

                wx = int(RADAR_CENTER[0] + t.rx)
                wy = int(RADAR_CENTER[1] + t.ry)
                self._spawn_explosion((wx, wy))

                if on_kill is not None:
                    on_kill(t)

        self.missiles = [m for m in self.missiles if m.alive]

        for p in self.particles:
            p.update(dt)
        self.particles = [p for p in self.particles if p.life > 0]

    def draw(self, surf: pygame.Surface):
        for m in self.missiles:
            sx, sy = RADAR_CENTER
            ex = int(sx + m.rx)
            ey = int(sy + m.ry)
            pygame.draw.line(surf, COLOR_MISSILE_TRACE, (sx, sy), (ex, ey), 2)
            pygame.draw.circle(surf, COLOR_MISSILE_TRACE, (ex, ey), 3)

        for p in self.particles:
            pygame.draw.circle(surf, p.color, (int(p.x), int(p.y)), p.r)
