import math
import os
import random
import sys

import pygame

from audio import make_sounds
from config import (
    COLOR_BG,
    GAME_PARAMS,
    FAIL_LIMIT,
    MAIN_SCENE_RECT,
    RADAR_POS,
    RADAR_SIZE,
    SCREEN_H,
    SCREEN_W,
    SHIP_HP_MAX,
    TITLE,
    vec_len,
)
from defense import CIWSSystem
from radar import RadarSystem
from ui import DefenseUI
from weapons import WeaponSystem


class Game:
    """
    主循环结构（60FPS）：
    - event：输入（鼠标选目标、按钮、1/2键发射、S开始、R重开）
    - update：雷达扫描、目标运动、武器追踪、近防炮自动拦截、波次管理
    - draw：UI面板、雷达屏、导弹曳光、爆炸粒子、字幕提示
    """

    def __init__(self, screen: pygame.Surface):
        self.screen = screen
        self.clock = pygame.time.Clock()

        self.radar = RadarSystem()
        self.weapons = WeaponSystem()
        self.ciws = CIWSSystem()
        self.ui = DefenseUI()

        self.sounds = {}
        self.bg_channel = None

        self.state = "start"  # start | playing | gameover
        self.wave = 0
        self.wave_timer = 0.0
        self.elapsed = 0.0
        self.ship_hp = SHIP_HP_MAX

        self.msg = ""
        self.msg_timer = 0.0

        self._init_audio()
        self.reset_to_start()

    def _init_audio(self):
        try:
            self.sounds = make_sounds()
            self.weapons.bind_sounds(self.sounds["launch"], self.sounds["hit"])
            self.ciws.bind_sounds(self.sounds["ciws"], self.sounds["alarm"])
            self.bg_channel = pygame.mixer.Channel(0)
            self.bg_channel.play(self.sounds["bg"], loops=-1)
        except Exception:
            self.sounds = {}
            self.bg_channel = None

    def reset_to_start(self):
        self.state = "start"
        self.wave = 0
        self.wave_timer = 0.0
        self.elapsed = 0.0
        self.ship_hp = SHIP_HP_MAX
        self.radar.reset()
        self.weapons.reset()
        self.ciws.reset()
        self.ui.reset()
        self.msg = ""
        self.msg_timer = 0.0

    def start_game(self):
        self.state = "playing"
        self.wave = 1
        self.wave_timer = 0.0
        self.elapsed = 0.0
        self.ship_hp = SHIP_HP_MAX
        self.radar.reset()
        self.weapons.reset()
        self.ciws.reset()
        self.ui.reset()
        self._spawn_wave(1)
        self._toast("任务开始：保卫航母编队！鼠标点选目标，按1/2发射", 2.2)

    def _toast(self, text: str, sec: float = 1.2):
        self.msg = text
        self.msg_timer = sec

    def _spawn_wave(self, wave: int):
        # 敌目标波次设计：
        # - 第1波：3架亚音速敌机（中速）
        # - 第2波：超音速反舰导弹加入（高速、直线逼近）
        # - 第3波：低空掠海目标 + 海面目标（用于演示YJ-18对海打击）
        if wave == 1:
            for _ in range(3):
                ang = random.random() * math.tau
                self.radar.spawn_target(
                    "aircraft",
                    start_angle=ang,
                    start_radius=170,
                    speed_px_per_s=random.uniform(85, 110),
                    path="sine",
                )
        elif wave == 2:
            for _ in range(2):
                ang = random.random() * math.tau
                self.radar.spawn_target(
                    "asm",
                    start_angle=ang,
                    start_radius=190,
                    speed_px_per_s=random.uniform(220, 260),
                    path="line",
                )
            for _ in range(2):
                ang = random.random() * math.tau
                self.radar.spawn_target(
                    "aircraft",
                    start_angle=ang,
                    start_radius=170,
                    speed_px_per_s=random.uniform(95, 120),
                    path="line",
                )
        elif wave == 3:
            for _ in range(2):
                ang = random.random() * math.tau
                self.radar.spawn_target(
                    "asm",
                    start_angle=ang,
                    start_radius=200,
                    speed_px_per_s=random.uniform(240, 280),
                    path="sine",
                )
            t = self.radar.spawn_target(
                "surface",
                start_angle=math.pi,
                start_radius=0,
                speed_px_per_s=0,
                path="line",
            )
            # 海面目标不从外圈“朝中心逼近”，而是横向运动，体现海面态势目标
            t.rx = -145
            t.ry = random.uniform(-70, 70)
            t.vx = 70
            t.vy = 0
            t.detected = True
            t.tracked = True

    def _handle_fire(self, weapon: str):
        t = self.radar.get_target(self.radar.selected_id)
        if t is None:
            self._toast("未选择目标：请在雷达上单击红点选择", 1.2)
            return

        if weapon == "HHQ9B" and t.kind == "surface":
            self._toast("HHQ-9B用于拦截空中/来袭导弹目标", 1.2)
            return
        if weapon == "YJ18" and t.kind != "surface":
            self._toast("YJ-18用于打击海面目标（演示用）", 1.2)
            return

        if not self.weapons.fire(weapon, t.tid):
            self._toast("弹药不足，无法发射！", 1.2)
            return

        if weapon == "HHQ9B":
            self._toast("HHQ-9B发射：火控持续更新目标航迹", 0.9)
        else:
            self._toast("YJ-18发射：对海面目标实施打击", 0.9)

    def _on_ciws_kill(self, t):
        self.weapons.success += 1
        self.weapons.score += 5

    def _on_ciws_fail(self, t):
        self.weapons.add_fail()
        self.ship_hp -= 15

    def _update_playing(self, dt: float):
        self.elapsed += dt
        self.wave_timer += dt

        self.radar.update(dt)
        self.weapons.update(dt, self.radar)

        # 目标脱离雷达覆盖仍未被处理：按“拦截失败/扣分”处理
        for t in self.radar.targets:
            if (not t.alive) and t.escaped:
                t.escaped = False
                if t.kind in ("asm", "aircraft", "surface"):
                    self.weapons.add_fail()

        self.ciws.update(dt, self.radar, on_kill=self._on_ciws_kill, on_fail=self._on_ciws_fail)

        for t in self.radar.alive_targets():
            if t.kind in ("asm", "aircraft") and vec_len(t.rx, t.ry) <= 10:
                # 目标突破：抵达舰艇近距，判定命中舰艇，扣血并计一次失败
                t.alive = False
                self.weapons.add_fail()
                self.ship_hp -= 30
                self._toast("目标突破防御！舰艇受损！", 1.2)

        if self.wave == 1 and self.wave_timer >= 10.0:
            self.wave = 2
            self.wave_timer = 0.0
            self._spawn_wave(2)
            self._toast("第2波：超音速反舰导弹加入！", 1.4)
        elif self.wave == 2 and self.wave_timer >= 12.0:
            self.wave = 3
            self.wave_timer = 0.0
            self._spawn_wave(3)
            self._toast("第3波：低空掠海目标来袭！", 1.4)

        if self.weapons.fail > FAIL_LIMIT or self.ship_hp <= 0:
            self.state = "gameover"

        self.msg_timer = max(0.0, self.msg_timer - dt)
        self.ui.update(dt)

    def _draw_playing(self):
        self.screen.fill(COLOR_BG)

        radar_rect = pygame.Rect(RADAR_POS[0], RADAR_POS[1], RADAR_SIZE, RADAR_SIZE)
        self.ui.draw_frame(self.screen, radar_rect, "双波段雷达（S发现 / X跟踪）")
        self.radar.draw(self.screen, RADAR_POS)

        self.weapons.draw(self.screen)
        self.ciws.draw_effect(self.screen)

        self.ui.draw_hud(
            self.screen,
            self.radar,
            self.weapons,
            self.ciws,
            ship_hp=self.ship_hp,
            wave=self.wave,
            elapsed_s=self.elapsed,
        )

        if self.msg_timer > 0 and self.msg:
            banner = self.ui.font_big.render(self.msg, True, (240, 240, 240))
            w, h = banner.get_size()
            self.screen.blit(banner, ((SCREEN_W - w) // 2, 305))

    def _draw_start(self):
        self.screen.fill(COLOR_BG)
        self.ui.draw_banner(self.screen, TITLE, "按 S 键开始任务（BEGIN）")

        ship = GAME_PARAMS["ship"]
        x = 80
        y = 280
        lines = [
            f"舰艇：055型驱逐舰 {ship['name']}（舷号{ship['hull_number']}）",
            f"满载排水量：{ship['full_load_displacement_tons']}吨    舰长：{ship['length_m']}m    舰宽：{ship['beam_m']}m",
            f"垂发：{ship['vls_cells']}单元通用垂发（冷热共架）",
            "雷达：346B S波段有源相控阵（四面阵列）+ X波段雷达",
            "武器：HHQ-9B（区域防空/反导）  YJ-18（反舰）  1130近防炮（11000发/分）",
            "操作：鼠标点选雷达目标，按 1 发射HHQ-9B，按 2 发射YJ-18（打海面目标）",
        ]
        for i, s in enumerate(lines):
            self.ui.draw_text(self.screen, s, (x, y + i * 24), color=(190, 210, 225))

    def _draw_gameover(self):
        self.screen.fill(COLOR_BG)
        self.ui.draw_banner(self.screen, "GAME OVER - 科技守卫，矢志不渝", "按 R 键重新开始")
        self.ui.draw_text(
            self.screen,
            f"最终分数：{self.weapons.score}    成功：{self.weapons.success}    失败：{self.weapons.fail}",
            (260, 260),
            color=(200, 220, 235),
        )

    def handle_event(self, e: pygame.event.Event):
        if e.type == pygame.QUIT:
            pygame.quit()
            sys.exit(0)

        if self.state == "start":
            if e.type == pygame.KEYDOWN and e.key == pygame.K_s:
                self.start_game()
            return

        if self.state == "gameover":
            if e.type == pygame.KEYDOWN and e.key == pygame.K_r:
                self.reset_to_start()
            return

        if e.type == pygame.MOUSEBUTTONDOWN and e.button == 1:
            action = self.ui.handle_click(e.pos)
            if action == "toggle_fleet":
                return
            if action == "fire_hhq9b":
                self._handle_fire("HHQ9B")
                return
            if action == "fire_yj18":
                self._handle_fire("YJ18")
                return

            picked = self.radar.pick_target_by_mouse(e.pos)
            if picked is not None:
                self._toast(f"目标已锁定：ID {picked}", 0.6)

        if e.type == pygame.KEYDOWN:
            if e.key == pygame.K_1:
                self._handle_fire("HHQ9B")
            elif e.key == pygame.K_2:
                self._handle_fire("YJ18")
            elif e.key == pygame.K_r:
                self.reset_to_start()

    def run_frame(self):
        dt = self.clock.tick(60) / 1000.0
        for e in pygame.event.get():
            self.handle_event(e)

        if self.state == "playing":
            self._update_playing(dt)
            self._draw_playing()
        elif self.state == "start":
            self._draw_start()
        else:
            self._draw_gameover()

        pygame.display.flip()


def main():
    if os.environ.get("SDL_VIDEODRIVER") is None:
        os.environ.setdefault("SDL_VIDEO_CENTERED", "1")

    pygame.init()
    pygame.display.set_caption(TITLE)
    screen = pygame.display.set_mode((SCREEN_W, SCREEN_H))

    game = Game(screen)
    while True:
        game.run_frame()


if __name__ == "__main__":
    main()
