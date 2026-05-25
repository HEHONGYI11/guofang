import math
import random
from dataclasses import dataclass

import pygame

from config import (
    COLOR_LOCK,
    COLOR_RADAR_GRID,
    COLOR_RADAR_LINE,
    COLOR_TARGET,
    RADAR_CENTER,
    RADAR_RADIUS,
    RADAR_SCAN_SPEED,
    S_BAND_RADIUS,
    X_BAND_LOCK_SIZE,
    clamp,
    norm,
    vec_len,
)


@dataclass
class Target:
    """
    目标抽象：
    - 在雷达屏内使用“相对雷达中心的坐标”(rx, ry) 表示位置，单位像素
    - 速度用 (vx, vy) 表示，单位像素/秒

    设计对应关系：
    - S波段：更远距离“发现”目标（显示红点）
    - X波段：发现后“精确跟踪”（显示黄色锁框）
    """

    tid: int
    kind: str  # "aircraft" | "asm" | "surface"
    rx: float
    ry: float
    vx: float
    vy: float
    path: str  # "line" | "sine"
    phase: float
    alive: bool = True
    detected: bool = False
    tracked: bool = False
    escaped: bool = False

    def speed_px_per_s(self) -> float:
        return vec_len(self.vx, self.vy)

    def update(self, dt: float):
        if not self.alive:
            return

        if self.path == "sine":
            self.phase += dt * 2.2
            sway = math.sin(self.phase) * 60.0
            self.rx += self.vx * dt + sway * dt * 0.15
            self.ry += self.vy * dt
        else:
            self.rx += self.vx * dt
            self.ry += self.vy * dt


class RadarSystem:
    """
    346B型S波段雷达 + X波段雷达联合显示模拟：
    - 使用扫描线角度 theta 形成“旋转扫掠”效果
    - 扫描线速度用弧度/秒表示（每秒增加2~3弧度）
    - S波段半径更大：用于发现目标
    - X波段：对已发现目标进行锁定与精确跟踪
    """

    def __init__(self):
        self.theta = 0.0
        self.targets: list[Target] = []
        self._next_id = 1
        self.selected_id: int | None = None

    def reset(self):
        self.theta = 0.0
        self.targets.clear()
        self._next_id = 1
        self.selected_id = None

    def spawn_target(
        self,
        kind: str,
        *,
        start_angle: float,
        start_radius: float,
        speed_px_per_s: float,
        path: str,
    ) -> Target:
        """
        目标生成规则：
        - 从雷达外缘或远处进入（start_radius 接近雷达半径）
        - 初速度指向雷达中心，模拟“来袭”
        """

        rx = math.cos(start_angle) * start_radius
        ry = math.sin(start_angle) * start_radius
        dx, dy = norm(-rx, -ry)
        vx = dx * speed_px_per_s
        vy = dy * speed_px_per_s

        t = Target(
            tid=self._next_id,
            kind=kind,
            rx=rx,
            ry=ry,
            vx=vx,
            vy=vy,
            path=path,
            phase=random.random() * math.tau,
        )
        self._next_id += 1
        self.targets.append(t)
        return t

    def alive_targets(self) -> list[Target]:
        return [t for t in self.targets if t.alive]

    def get_target(self, tid: int | None) -> Target | None:
        if tid is None:
            return None
        for t in self.targets:
            if t.tid == tid and t.alive:
                return t
        return None

    def update(self, dt: float):
        # 扫描线角度推进：用“每秒2~3弧度”的速度连续扫掠（可视化表达搜索模式）
        self.theta = (self.theta + RADAR_SCAN_SPEED * dt) % (math.tau)

        for t in self.targets:
            t.update(dt)

            if not t.alive:
                continue

            r = vec_len(t.rx, t.ry)
            if r <= S_BAND_RADIUS:
                # S波段远距发现：进入150px半径即判定“被发现”
                t.detected = True
                # X波段精确跟踪：发现后立即进入锁定/跟踪状态（黄框）
                t.tracked = True

            if r > RADAR_RADIUS + 40:
                # 目标飞出雷达显示范围：移除目标（在玩法层面可视为“脱离态势”）
                t.alive = False
                t.escaped = True
                if self.selected_id == t.tid:
                    self.selected_id = None

        if self.selected_id is not None and self.get_target(self.selected_id) is None:
            self.selected_id = None

    def detected_count(self) -> int:
        return sum(1 for t in self.targets if t.alive and t.detected)

    def tracked_count(self) -> int:
        return sum(1 for t in self.targets if t.alive and t.tracked)

    def pick_target_by_mouse(self, mouse_pos: tuple[int, int]) -> int | None:
        mx, my = mouse_pos
        cx, cy = RADAR_CENTER
        dx = mx - cx
        dy = my - cy
        if vec_len(dx, dy) > RADAR_RADIUS:
            return None

        best_id = None
        best_d = 1e9
        for t in self.targets:
            if not t.alive or not t.detected:
                continue
            sx = cx + t.rx
            sy = cy + t.ry
            d = vec_len(mx - sx, my - sy)
            if d < best_d and d <= 14:
                best_d = d
                best_id = t.tid
        if best_id is not None:
            self.selected_id = best_id
        return best_id

    def draw(self, surf: pygame.Surface, radar_topleft: tuple[int, int]):
        """
        雷达屏绘制：
        - 圆形边界与网格线：对应雷达“距离环、方位参考”
        - 扫描线：模拟相控阵雷达的连续搜索（这里用可视化效果表达）
        - 目标点：S波段发现（红点）
        - 锁定框：X波段跟踪（黄框）
        """

        x0, y0 = radar_topleft
        cx, cy = x0 + RADAR_RADIUS, y0 + RADAR_RADIUS

        pygame.draw.circle(surf, (0, 25, 10), (cx, cy), RADAR_RADIUS)
        pygame.draw.circle(surf, COLOR_RADAR_GRID, (cx, cy), RADAR_RADIUS, 2)
        pygame.draw.circle(surf, COLOR_RADAR_GRID, (cx, cy), S_BAND_RADIUS, 1)
        pygame.draw.line(surf, COLOR_RADAR_GRID, (cx - RADAR_RADIUS, cy), (cx + RADAR_RADIUS, cy), 1)
        pygame.draw.line(surf, COLOR_RADAR_GRID, (cx, cy - RADAR_RADIUS), (cx, cy + RADAR_RADIUS), 1)

        scan_x = cx + math.cos(self.theta) * RADAR_RADIUS
        scan_y = cy + math.sin(self.theta) * RADAR_RADIUS
        pygame.draw.line(surf, COLOR_RADAR_LINE, (cx, cy), (scan_x, scan_y), 2)

        pygame.draw.circle(surf, (160, 220, 200), (cx, cy), 5)
        pygame.draw.polygon(
            surf,
            (180, 240, 220),
            [(cx, cy - 8), (cx - 6, cy + 6), (cx + 6, cy + 6)],
            0,
        )

        for t in self.targets:
            if not t.alive:
                continue
            if not t.detected:
                continue
            px = int(cx + t.rx)
            py = int(cy + t.ry)
            pygame.draw.circle(surf, COLOR_TARGET, (px, py), 4)

            if t.tracked:
                r = pygame.Rect(0, 0, X_BAND_LOCK_SIZE, X_BAND_LOCK_SIZE)
                r.center = (px, py)
                pygame.draw.rect(surf, COLOR_LOCK, r, 2)

            if self.selected_id == t.tid:
                pygame.draw.circle(surf, (255, 255, 255), (px, py), 9, 1)
