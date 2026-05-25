import math


SCREEN_W = 1024
SCREEN_H = 768
FPS = 60

TITLE = "科技守卫家园 - 055型南昌舰指挥模拟器"

RADAR_POS = (20, 20)
RADAR_SIZE = 300
RADAR_RADIUS = RADAR_SIZE // 2
RADAR_CENTER = (RADAR_POS[0] + RADAR_RADIUS, RADAR_POS[1] + RADAR_RADIUS)

S_BAND_RADIUS = 150
X_BAND_LOCK_SIZE = 14
RADAR_SCAN_SPEED = 2.6

CIWS_TRIGGER_RADIUS = 40
CIWS_SPEED_THRESHOLD = 3.0
CIWS_KILL_PROB = 0.8

COLOR_BG = (8, 12, 18)
COLOR_PANEL = (18, 28, 40)
COLOR_PANEL_BORDER = (60, 90, 120)
COLOR_TEXT = (220, 235, 245)
COLOR_DIM = (150, 175, 190)

COLOR_RADAR_GRID = (10, 80, 40)
COLOR_RADAR_LINE = (70, 255, 140)
COLOR_TARGET = (255, 70, 70)
COLOR_LOCK = (255, 220, 60)
COLOR_MISSILE_TRACE = (245, 245, 245)

GAME_PARAMS = {
    "ship": {
        "hull_number": "101",
        "name": "南昌舰",
        "full_load_displacement_tons": ">12000",
        "length_m": "~180",
        "beam_m": ">20",
        "vls_cells": 112,
        "radar": "346B型S波段有源相控阵雷达（4面阵列，360度覆盖）+ X波段雷达 + 综合射频系统",
        "main_gun": "130毫米舰艏主炮",
        "ciws": "1130近防炮（理论射速11000发/分钟）+ 红旗-10（24单元）",
        "missiles": {
            "HHQ-9B": "海红旗-9B远程防空导弹（射程200km）",
            "YJ-18": "鹰击-18反舰导弹",
            "CJ-10": "长剑-10巡航导弹（对陆攻击）",
        },
        "helicopter": "双机库，可搭载直-20反潜直升机",
    },
    "mission": {
        "name": "保卫航母编队，抵御敌空中饱和打击",
    },
}

AMMO_HHQ9B = 12
AMMO_YJ18 = 8

SCORE_AIR = 10
SCORE_MISSILE = 20
SCORE_FAIL = -5

FAIL_LIMIT = 3
SHIP_HP_MAX = 100

PANEL_STATUS_H = 70
PANEL_RIGHT_W = 310
PANEL_BOTTOM_H = 110

MAIN_SCENE_RECT = (20, 340, 680, 400)
RIGHT_PANEL_RECT = (SCREEN_W - PANEL_RIGHT_W - 20, 120, PANEL_RIGHT_W, 520)
CIWS_PANEL_RECT = (SCREEN_W - PANEL_RIGHT_W - 20, 650, PANEL_RIGHT_W, 98)

FLEET_PANEL_RECT = (SCREEN_W - PANEL_RIGHT_W - 20, 520, PANEL_RIGHT_W, 120)

BUTTON_RECT_FLEET = (RADAR_POS[0], RADAR_POS[1] + RADAR_SIZE + 12, 140, 34)

TOOLTIP_PADDING = 6


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def vec_len(x, y):
    return math.sqrt(x * x + y * y)


def norm(x, y):
    l = vec_len(x, y)
    if l <= 1e-6:
        return 0.0, 0.0
    return x / l, y / l

