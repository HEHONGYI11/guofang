import math
import time

import pygame

from config import (
    BUTTON_RECT_FLEET,
    COLOR_BG,
    COLOR_DIM,
    COLOR_PANEL,
    COLOR_PANEL_BORDER,
    COLOR_TEXT,
    FLEET_PANEL_RECT,
    GAME_PARAMS,
    MAIN_SCENE_RECT,
    PANEL_RIGHT_W,
    PANEL_STATUS_H,
    RADAR_POS,
    RADAR_SIZE,
    RIGHT_PANEL_RECT,
    SCREEN_H,
    SCREEN_W,
    SHIP_HP_MAX,
    TOOLTIP_PADDING,
    clamp,
    vec_len,
)


def _pick_font(size: int) -> pygame.font.Font:
    names = [
        "SimHei",
        "Microsoft YaHei",
        "Noto Sans CJK SC",
        "WenQuanYi Micro Hei",
        "Arial Unicode MS",
        None,
    ]
    for n in names:
        if n is None:
            return pygame.font.SysFont(None, size)
        path = pygame.font.match_font(n)
        if path:
            return pygame.font.Font(path, size)
    return pygame.font.SysFont(None, size)


class DefenseUI:
    def __init__(self):
        self.font_title = _pick_font(26)
        self.font_big = _pick_font(22)
        self.font = _pick_font(18)
        self.font_small = _pick_font(14)
        self.show_fleet = False
        self.fleet_hint_timer = 0.0
        self._tooltip_text = ""
        self._tooltip_pos = (0, 0)

        self.btn_hhq9b = pygame.Rect(RADAR_POS[0] + 160, RADAR_POS[1] + RADAR_SIZE + 12, 170, 34)
        self.btn_yj18 = pygame.Rect(RADAR_POS[0] + 340, RADAR_POS[1] + RADAR_SIZE + 12, 170, 34)

    def reset(self):
        self.show_fleet = False
        self.fleet_hint_timer = 0.0

    def update(self, dt: float):
        self.fleet_hint_timer = max(0.0, self.fleet_hint_timer - dt)
        self._tooltip_text = ""

    def draw_frame(self, surf: pygame.Surface, rect: pygame.Rect, title: str | None = None):
        pygame.draw.rect(surf, COLOR_PANEL, rect, 0, border_radius=8)
        pygame.draw.rect(surf, COLOR_PANEL_BORDER, rect, 2, border_radius=8)
        if title:
            t = self.font.render(title, True, COLOR_TEXT)
            surf.blit(t, (rect.x + 10, rect.y + 8))

    def draw_text(self, surf: pygame.Surface, text: str, pos: tuple[int, int], *, color=COLOR_TEXT, small=False):
        f = self.font_small if small else self.font
        surf.blit(f.render(text, True, color), pos)

    def _set_tooltip(self, text: str, pos: tuple[int, int]):
        self._tooltip_text = text
        self._tooltip_pos = pos

    def handle_click(self, mouse_pos: tuple[int, int]) -> str | None:
        if pygame.Rect(BUTTON_RECT_FLEET).collidepoint(mouse_pos):
            self.show_fleet = not self.show_fleet
            self.fleet_hint_timer = 1.2
            return "toggle_fleet"
        if self.btn_hhq9b.collidepoint(mouse_pos):
            return "fire_hhq9b"
        if self.btn_yj18.collidepoint(mouse_pos):
            return "fire_yj18"
        return None

    def draw_hud(
        self,
        surf: pygame.Surface,
        radar,
        weapons,
        ciws,
        *,
        ship_hp: int,
        wave: int,
        elapsed_s: float,
    ):
        status_rect = pygame.Rect(20, 20 + RADAR_SIZE + 58, SCREEN_W - 40, PANEL_STATUS_H)
        self.draw_frame(surf, status_rect)

        left = status_rect.x + 12
        top = status_rect.y + 10

        ship = GAME_PARAMS["ship"]
        self.draw_text(surf, f"055型驱逐舰 {ship['name']}（舷号{ship['hull_number']}）", (left, top))
        self.draw_text(
            surf,
            f"HHQ-9B剩余：{weapons.ammo_hhq9b}    YJ-18剩余：{weapons.ammo_yj18}    舰艇生命：{ship_hp}/{SHIP_HP_MAX}",
            (left, top + 24),
        )

        right = status_rect.right - 300
        success_rate = 0.0
        total = weapons.success + weapons.fail
        if total > 0:
            success_rate = weapons.success / total * 100.0
        self.draw_text(
            surf,
            f"波次：{wave}    分数：{weapons.score}    成功率：{success_rate:.0f}%",
            (right, top),
        )
        self.draw_text(
            surf,
            f"探测目标：{radar.detected_count()}    已跟踪目标：{radar.tracked_count()}",
            (right, top + 24),
        )

        pygame.draw.rect(surf, (40, 60, 90), pygame.Rect(status_rect.right - 160, status_rect.y + 12, 140, 10), 0, 5)
        hp_w = int(140 * clamp(ship_hp / SHIP_HP_MAX, 0.0, 1.0))
        pygame.draw.rect(
            surf,
            (60, 220, 120) if ship_hp > 40 else (255, 140, 60),
            pygame.Rect(status_rect.right - 160, status_rect.y + 12, hp_w, 10),
            0,
            5,
        )
        self.draw_text(surf, "生命值", (status_rect.right - 160, status_rect.y + 28), small=True, color=COLOR_DIM)

        self._draw_buttons(surf, weapons)
        self._draw_scene(surf, elapsed_s)
        self._draw_right_panel(surf, radar, weapons, wave)
        self._draw_ciws_panel(surf, ciws)
        self._draw_fleet_panel(surf, radar)
        self._draw_tooltip(surf)

    def _draw_buttons(self, surf: pygame.Surface, weapons):
        b_fleet = pygame.Rect(BUTTON_RECT_FLEET)
        pygame.draw.rect(surf, (22, 40, 58), b_fleet, 0, border_radius=6)
        pygame.draw.rect(surf, COLOR_PANEL_BORDER, b_fleet, 2, border_radius=6)
        self.draw_text(surf, "编队命令", (b_fleet.x + 28, b_fleet.y + 8))

        pygame.draw.rect(surf, (22, 40, 58), self.btn_hhq9b, 0, border_radius=6)
        pygame.draw.rect(surf, COLOR_PANEL_BORDER, self.btn_hhq9b, 2, border_radius=6)
        self.draw_text(surf, "发射防空导弹(1)", (self.btn_hhq9b.x + 16, self.btn_hhq9b.y + 8))

        pygame.draw.rect(surf, (22, 40, 58), self.btn_yj18, 0, border_radius=6)
        pygame.draw.rect(surf, COLOR_PANEL_BORDER, self.btn_yj18, 2, border_radius=6)
        self.draw_text(surf, "发射反舰导弹(2)", (self.btn_yj18.x + 16, self.btn_yj18.y + 8))

        mx, my = pygame.mouse.get_pos()
        if self.btn_hhq9b.collidepoint((mx, my)):
            self._set_tooltip("HHQ-9B：200km级区域防空/反导（按1键）", (mx, my))
        elif self.btn_yj18.collidepoint((mx, my)):
            self._set_tooltip("YJ-18：反舰导弹（本演示用于打击海面目标，按2键）", (mx, my))
        elif pygame.Rect(BUTTON_RECT_FLEET).collidepoint((mx, my)):
            self._set_tooltip("显示/隐藏编队态势，并发出掩护命令提示", (mx, my))

    def _draw_scene(self, surf: pygame.Surface, elapsed_s: float):
        rect = pygame.Rect(MAIN_SCENE_RECT)
        self.draw_frame(surf, rect, "主态势示意（二维）")

        cx = rect.x + rect.w // 2
        cy = rect.y + rect.h // 2

        pygame.draw.circle(surf, (40, 80, 120), (cx, cy), 18, 0)
        pygame.draw.circle(surf, (180, 240, 220), (cx, cy), 18, 2)
        self.draw_text(surf, "南昌舰", (cx - 24, cy + 24), small=True, color=COLOR_DIM)

        ang = elapsed_s * 1.5
        hx = int(cx + math.cos(ang) * 70)
        hy = int(cy + math.sin(ang) * 40)
        pygame.draw.circle(surf, (200, 200, 240), (hx, hy), 6, 0)
        pygame.draw.line(surf, (230, 230, 255), (hx - 10, hy), (hx + 10, hy), 2)
        self.draw_text(surf, "直-20", (hx - 16, hy + 10), small=True, color=COLOR_DIM)

    def _draw_right_panel(self, surf: pygame.Surface, radar, weapons, wave: int):
        rect = pygame.Rect(RIGHT_PANEL_RECT)
        self.draw_frame(surf, rect, "任务简报")

        x = rect.x + 12
        y = rect.y + 40

        self.draw_text(surf, f"任务：{GAME_PARAMS['mission']['name']}", (x, y))
        y += 26

        threat = "低"
        near = 1e9
        for t in radar.alive_targets():
            if t.detected:
                d = vec_len(t.rx, t.ry)
                if d < near:
                    near = d
        if near < 60:
            threat = "高"
        elif near < 110:
            threat = "中"

        self.draw_text(surf, f"威胁等级：{threat}", (x, y))
        y += 26

        total = weapons.success + weapons.fail
        success_rate = 0
        if total > 0:
            success_rate = int(weapons.success / total * 100)
        self.draw_text(surf, f"拦截成功：{weapons.success}    失败：{weapons.fail}", (x, y))
        y += 26
        self.draw_text(surf, f"拦截成功率：{success_rate}%", (x, y))
        y += 26

        ship = GAME_PARAMS["ship"]
        self.draw_text(surf, "舰艇参数（嵌入真实数据）", (x, y), color=COLOR_DIM)
        y += 22
        self.draw_text(surf, f"满载排水量：{ship['full_load_displacement_tons']} 吨", (x, y), small=True)
        y += 18
        self.draw_text(surf, f"尺寸：长{ship['length_m']}m / 宽{ship['beam_m']}m", (x, y), small=True)
        y += 18
        self.draw_text(surf, f"垂发：{ship['vls_cells']} 单元通用垂发", (x, y), small=True)
        y += 18
        self.draw_text(surf, "雷达：346B S波段 + X波段", (x, y), small=True)
        y += 18
        self.draw_text(surf, "近防：1130近防炮 + HQ-10", (x, y), small=True)

        y += 28
        self.draw_text(surf, "操作提示：鼠标点选目标，按1/2发射", (x, y), color=COLOR_DIM)

    def _draw_ciws_panel(self, surf: pygame.Surface, ciws):
        rect = pygame.Rect((SCREEN_W - PANEL_RIGHT_W - 20, 650, PANEL_RIGHT_W, 98))
        self.draw_frame(surf, rect, "1130近防炮状态")

        x = rect.x + 12
        y = rect.y + 40
        state = "待机"
        if ciws.firing:
            state = "开火"
        elif ciws.alert_timer > 0:
            state = "报警"

        self.draw_text(surf, f"状态：{state}", (x, y))
        self.draw_text(surf, "末端拦截阈值：40px & 高速来袭", (x, y + 22), small=True, color=COLOR_DIM)

        if ciws.banner_timer > 0 or ciws.alert_timer > 0:
            self.draw_text(
                surf,
                ciws.last_event_text,
                (x, y + 42),
                color=(255, 220, 80) if ciws.alert_timer <= 0 else (255, 120, 80),
                small=True,
            )

        mx, my = pygame.mouse.get_pos()
        if rect.collidepoint((mx, my)):
            self._set_tooltip("1130近防炮：高速弹幕末端防御（演示为概率拦截+火焰锥形特效）", (mx, my))

    def _draw_fleet_panel(self, surf: pygame.Surface, radar):
        rect = pygame.Rect(FLEET_PANEL_RECT)
        self.draw_frame(surf, rect, "编队态势")

        x = rect.x + 12
        y = rect.y + 40
        self.draw_text(surf, "状态：" + ("已展开" if self.show_fleet else "隐藏"), (x, y))

        if self.fleet_hint_timer > 0:
            self.draw_text(surf, "掩护命令已发出", (x + 140, y), color=(170, 240, 220))

        if not self.show_fleet:
            return

        cx = rect.x + rect.w - 90
        cy = rect.y + rect.h // 2 + 10

        pygame.draw.circle(surf, (70, 120, 170), (cx, cy), 10, 2)
        escorts = [(-34, -18), (-34, 18), (34, -18), (34, 18)]
        for ox, oy in escorts:
            pygame.draw.circle(surf, (120, 180, 240), (cx + ox, cy + oy), 5, 0)

        nearest = None
        best = 1e9
        for t in radar.alive_targets():
            if not t.detected:
                continue
            d = vec_len(t.rx, t.ry)
            if d < best:
                best = d
                nearest = t

        if nearest is not None:
            ang = math.atan2(nearest.ry, nearest.rx)
            ex = cx + int(math.cos(ang) * 46)
            ey = cy + int(math.sin(ang) * 46)
            pygame.draw.line(surf, (255, 110, 90), (cx, cy), (ex, ey), 3)
            pygame.draw.polygon(
                surf,
                (255, 110, 90),
                [(ex, ey), (ex - int(math.cos(ang - 0.6) * 10), ey - int(math.sin(ang - 0.6) * 10)),
                 (ex - int(math.cos(ang + 0.6) * 10), ey - int(math.sin(ang + 0.6) * 10))],
                0,
            )
            self.draw_text(surf, "威胁方向", (x, y + 22), small=True, color=COLOR_DIM)

    def _draw_tooltip(self, surf: pygame.Surface):
        if not self._tooltip_text:
            return
        mx, my = self._tooltip_pos
        txt = self.font_small.render(self._tooltip_text, True, COLOR_TEXT)
        w, h = txt.get_size()
        r = pygame.Rect(mx + 12, my + 12, w + TOOLTIP_PADDING * 2, h + TOOLTIP_PADDING * 2)
        if r.right > SCREEN_W - 10:
            r.x = SCREEN_W - 10 - r.w
        if r.bottom > SCREEN_H - 10:
            r.y = SCREEN_H - 10 - r.h
        pygame.draw.rect(surf, (20, 26, 34), r, 0, border_radius=6)
        pygame.draw.rect(surf, (80, 110, 140), r, 1, border_radius=6)
        surf.blit(txt, (r.x + TOOLTIP_PADDING, r.y + TOOLTIP_PADDING))

    def draw_banner(self, surf: pygame.Surface, text: str, sub: str | None = None):
        title = self.font_title.render(text, True, COLOR_TEXT)
        tw, th = title.get_size()
        surf.blit(title, ((SCREEN_W - tw) // 2, 170))
        if sub:
            t = self.font.render(sub, True, COLOR_DIM)
            w, _ = t.get_size()
            surf.blit(t, ((SCREEN_W - w) // 2, 210))
