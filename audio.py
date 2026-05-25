import math

import numpy as np
import pygame


def _ensure_mixer():
    if not pygame.mixer.get_init():
        pygame.mixer.init(frequency=44100, size=-16, channels=1, buffer=512)


def tone(freq: float, duration_s: float, volume: float = 0.4) -> pygame.mixer.Sound:
    """
    不依赖外部.wav资产的简易音效生成：
    - 发射：短促高频哔声
    - 命中：低频爆破哔声
    - 警报：间歇蜂鸣
    """

    _ensure_mixer()
    sr = 44100
    n = int(sr * duration_s)
    t = np.arange(n, dtype=np.float32) / sr
    wave = np.sin(2 * math.pi * freq * t)
    env = np.linspace(1.0, 0.0, n, dtype=np.float32)
    x = wave * env * volume
    audio = (x * 32767).astype(np.int16)
    return pygame.sndarray.make_sound(audio)


def make_sounds():
    launch = tone(880, 0.12, 0.35)
    hit = tone(110, 0.18, 0.45)
    ciws = tone(1400, 0.08, 0.25)
    alarm = tone(520, 0.25, 0.35)

    bg = tone(220, 1.2, 0.12)
    return {
        "launch": launch,
        "hit": hit,
        "ciws": ciws,
        "alarm": alarm,
        "bg": bg,
    }

