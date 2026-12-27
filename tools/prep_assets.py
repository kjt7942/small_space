"""질감(2048 WebP), 바위 GLB, 2k 환경맵 준비 스크립트.

실행: python tools/prep_assets.py
"""
from __future__ import annotations
import argparse, math, os, shutil, subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parent.parent
TEX_OUT = ROOT / "public" / "tex"
MDL_OUT = ROOT / "public" / "mdl"
SND_OUT = ROOT / "public" / "snd"
RES_DIR = Path(r"D:\claude\smallSpace\Assets\Resources")
SND_SRC = RES_DIR / "Sound"
SCAN_DIR = Path(r"D:\claude\smallSpace_hdrp\Assets\Frame\Scans")
BLENDER = Path(r"D:\tools\blender-4.5.9-windows-x64\blender.exe")
SIZE = 2048

BLENDER_SCRIPT = r"""
import bpy, math, os, sys
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
fbx_path, glb_out, tmp_dir = argv[0], argv[1], argv[2]
exr_pairs = [argv[i:i+2] for i in range(3, len(argv), 2)]

# 1) EXR -> linear 16-bit PNG (top-to-bottom)
for src, dst in exr_pairs:
    img = bpy.data.images.load(src)
    img.colorspace_settings.name = 'Non-Color'
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    arr = arr.reshape((h, w, 4))[::-1, :, :3]
    arr = np.clip(arr, 0.0, 1.0)
    np.save(dst, arr.astype(np.float16))
    bpy.data.images.remove(img)

# 2) rock_moss_set_01.fbx -> rocks.glb
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=fbx_path)

meshes = sorted([o for o in bpy.data.objects if o.type == 'MESH'], key=lambda o: o.name)
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        bpy.data.objects.remove(o, do_unlink=True)

for idx, obj in enumerate(meshes):
    me = obj.data
    me.materials.clear()
    mw = obj.matrix_world.copy()
    pts = [mw @ v.co for v in me.vertices]
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    cx = 0.5 * (min(xs) + max(xs))
    cy = 0.5 * (min(ys) + max(ys))
    zmin = min(zs)
    # Shift so bottom-center is at origin
    shifted = [Vector((p.x - cx, p.y - cy, p.z - zmin)) for p in pts]
    max_r = max(math.hypot(p.x, p.y) for p in shifted)
    inv_r = 1.0 / max_r if max_r > 1e-6 else 1.0
    for v, p in zip(me.vertices, shifted):
        v.co = p * inv_r
    me.update()
    obj.parent = None
    obj.location = (0.0, 0.0, 0.0)
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.scale = (1.0, 1.0, 1.0)
    obj.name = f"rock{idx:02d}"
    me.name = f"rock{idx:02d}_mesh"

for img in list(bpy.data.images):
    bpy.data.images.remove(img)
for mat in list(bpy.data.materials):
    bpy.data.materials.remove(mat)

os.makedirs(os.path.dirname(glb_out), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=glb_out,
    export_format='GLB',
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_tangents=False,
    export_materials='NONE',
    export_cameras=False,
    export_lights=False,
    export_animations=False,
    export_draco_mesh_compression_enable=False,
)
print(f"Exported {len(meshes)} rocks to {glb_out}")
"""


def load_rgb(path: Path) -> np.ndarray:
    if path.suffix == ".npy":
        arr = np.load(path).astype(np.float32)
    else:
        im = Image.open(path).convert("RGB")
        if im.size != (SIZE, SIZE):
            im = im.resize((SIZE, SIZE), Image.Resampling.LANCZOS)
        arr = np.asarray(im, dtype=np.float32) / 255.0
    if arr.shape[:2] != (SIZE, SIZE):
        im = Image.fromarray(np.clip(arr * 255.0 + 0.5, 0, 255).astype(np.uint8), "RGB")
        im = im.resize((SIZE, SIZE), Image.Resampling.LANCZOS)
        arr = np.asarray(im, dtype=np.float32) / 255.0
    return arr


def load_gray(path: Path) -> np.ndarray:
    if path.suffix == ".npy":
        arr = np.load(path).astype(np.float32)
        g = arr.mean(axis=2) if arr.ndim == 3 else arr
    else:
        im = Image.open(path)
        arr_raw = np.asarray(im)
        if arr_raw.dtype == np.uint16:
            g = arr_raw.astype(np.float32) / 65535.0
        elif arr_raw.ndim == 3:
            g = arr_raw[:, :, :3].mean(axis=2).astype(np.float32) / 255.0
        else:
            g = arr_raw.astype(np.float32) / 255.0
        if g.shape != (SIZE, SIZE):
            im_g = Image.fromarray(np.clip(g * 255.0 + 0.5, 0, 255).astype(np.uint8), "L")
            im_g = im_g.resize((SIZE, SIZE), Image.Resampling.LANCZOS)
            g = np.asarray(im_g, dtype=np.float32) / 255.0
    return np.clip(g, 0.0, 1.0)


def robust_norm(x: np.ndarray, mask: np.ndarray | None = None) -> np.ndarray:
    vals = x[mask] if (mask is not None and mask.any()) else x.ravel()
    lo, hi = np.percentile(vals, [2.0, 98.0])
    if hi - lo < 1e-4:
        return np.full_like(x, 0.5)
    return np.clip((x - lo) / (hi - lo), 0.0, 1.0)


def bleed_rgb(rgb: np.ndarray, alpha: np.ndarray, threshold: float = 0.08) -> np.ndarray:
    valid = alpha >= threshold
    if valid.all() or not valid.any():
        return rgb
    _, idx = distance_transform_edt(~valid, return_indices=True)
    filled = rgb[idx[0], idx[1]]
    out = rgb.copy()
    out[~valid] = filled[~valid]
    return out


def save_webp(arr: np.ndarray, out_path: Path, quality: int, mode: str = "RGB") -> None:
    u8 = np.clip(arr * 255.0 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(u8, mode).save(out_path, format="WEBP", quality=quality, method=6)


def build_pack(
    name: str,
    diff_p: Path,
    nor_p: Path,
    ao_p: Path | None = None,
    rough_p: Path | None = None,
    disp_p: Path | None = None,
    alpha_p: Path | None = None,
) -> None:
    diff = load_rgb(diff_p)
    nor = load_rgb(nor_p)
    lum = 0.2126 * diff[:, :, 0] + 0.7152 * diff[:, :, 1] + 0.0722 * diff[:, :, 2]

    alpha = load_gray(alpha_p) if alpha_p else None
    if alpha is not None:
        valid = alpha > 0.1
        diff_out = bleed_rgb(diff, alpha)
        rgba = np.dstack([diff_out, alpha])
        save_webp(rgba, TEX_OUT / f"{name}.webp", quality=88, mode="RGBA")
    else:
        valid = lum > 0.015
        save_webp(diff, TEX_OUT / f"{name}.webp", quality=88, mode="RGB")

    # Normal GL map (re-normalize slightly noisy normals, keep neutral on black padding)
    save_webp(nor, TEX_OUT / f"{name}_n.webp", quality=92, mode="RGB")

    lum_n = robust_norm(lum, valid)

    if ao_p is not None:
        ao = load_gray(ao_p)
    else:
        ao = np.clip(0.42 + 0.58 * lum_n, 0.35, 1.0)
        if alpha is not None:
            ao = np.where(valid, ao, 1.0)

    if rough_p is not None:
        rough = load_gray(rough_p)
    else:
        # Matte natural surface roughness derived from AO + luminance
        rough = np.clip(0.78 + 0.14 * (1.0 - ao) + 0.07 * (1.0 - lum_n), 0.72, 0.97)

    if disp_p is not None:
        height = load_gray(disp_p)
    else:
        if ao_p is not None:
            ao_n = robust_norm(ao, valid)
            height = np.clip(0.55 * ao_n + 0.45 * lum_n, 0.0, 1.0)
        else:
            height = lum_n
        if alpha is not None:
            height = np.where(valid, 0.15 + 0.85 * height, 0.0)

    m_pack = np.dstack([ao, rough, height])
    save_webp(m_pack, TEX_OUT / f"{name}_m.webp", quality=88, mode="RGB")
    print(f"[tex] {name}: diff/n/m saved (ao={'src' if ao_p else 'drv'}, rough={'src' if rough_p else 'drv'}, h={'src' if disp_p else 'drv'})")


def prep_textures() -> None:
    TEX_OUT.mkdir(parents=True, exist_ok=True)
    MDL_OUT.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="smallspace_prep_") as td:
        tmp = Path(td)
        b_script = tmp / "blender_prep.py"
        b_script.write_text(BLENDER_SCRIPT, encoding="utf-8")

        moss_nor_npy = tmp / "moss_nor.npy"
        moss_rough_npy = tmp / "moss_rough.npy"
        rock_nor_npy = tmp / "rock_nor.npy"

        cmd = [
            str(BLENDER), "-b", "--python-exit-code", "1", "-P", str(b_script), "--",
            str(SCAN_DIR / "rock_moss_set_01" / "rock_moss_set_01.fbx"),
            str(MDL_OUT / "rocks.glb"),
            str(tmp),
            str(SCAN_DIR / "moss_01" / "textures" / "moss_01_nor_gl_2k.exr"), str(moss_nor_npy),
            str(SCAN_DIR / "moss_01" / "textures" / "moss_01_rough_2k.exr"), str(moss_rough_npy),
            str(SCAN_DIR / "rock_moss_set_01" / "textures" / "rock_moss_set_01_nor_gl_2k.exr"), str(rock_nor_npy),
        ]
        print("[blender] converting EXRs and exporting rocks.glb ...")
        res = subprocess.run(cmd, check=True, capture_output=True, text=True)
        for line in res.stdout.splitlines():
            if "Exported" in line or "Error" in line:
                print(" ", line)

        # 1) Resources textures
        build_pack(
            "soil",
            RES_DIR / "forest_ground_04_Diffuse.jpg",
            RES_DIR / "forest_ground_04_nor_gl.jpg",
            ao_p=RES_DIR / "forest_ground_04_AO.jpg",
        )
        build_pack(
            "litter",
            RES_DIR / "forest_ground_06_Diffuse.jpg",
            RES_DIR / "forest_ground_06_nor_gl.jpg",
            ao_p=RES_DIR / "forest_ground_06_AO.jpg",
        )
        build_pack(
            "bark",
            RES_DIR / "bark_brown_02_Diffuse.jpg",
            RES_DIR / "bark_brown_02_nor_gl.jpg",
            ao_p=RES_DIR / "bark_brown_02_AO.jpg",
        )

        # 2) HDRP Scans textures
        build_pack(
            "moss",
            SCAN_DIR / "moss_01" / "textures" / "moss_01_diff_2k.jpg",
            moss_nor_npy,
            rough_p=moss_rough_npy,
            alpha_p=SCAN_DIR / "moss_01" / "textures" / "moss_01_alpha_2k.png",
        )
        build_pack(
            "brick",
            SCAN_DIR / "brick_moss_001" / "brick_moss_001_Diffuse.jpg",
            SCAN_DIR / "brick_moss_001" / "brick_moss_001_nor_gl.jpg",
            ao_p=SCAN_DIR / "brick_moss_001" / "brick_moss_001_AO.jpg",
            rough_p=SCAN_DIR / "brick_moss_001" / "brick_moss_001_Rough.jpg",
            disp_p=SCAN_DIR / "brick_moss_001" / "brick_moss_001_Displacement.jpg",
        )
        build_pack(
            "plaster",
            SCAN_DIR / "worn_mossy_plasterwall" / "worn_mossy_plasterwall_Diffuse.jpg",
            SCAN_DIR / "worn_mossy_plasterwall" / "worn_mossy_plasterwall_nor_gl.jpg",
            ao_p=SCAN_DIR / "worn_mossy_plasterwall" / "worn_mossy_plasterwall_AO.jpg",
            rough_p=SCAN_DIR / "worn_mossy_plasterwall" / "worn_mossy_plasterwall_Rough.jpg",
            disp_p=SCAN_DIR / "worn_mossy_plasterwall" / "worn_mossy_plasterwall_Displacement.jpg",
        )
        build_pack(
            "rock",
            SCAN_DIR / "rock_moss_set_01" / "textures" / "rock_moss_set_01_diff_2k.jpg",
            rock_nor_npy,
            rough_p=SCAN_DIR / "rock_moss_set_01" / "textures" / "rock_moss_set_01_rough_2k.jpg",
        )

    # 3) 2k ForestSlope.hdr -> env.hdr
    hdr_src = RES_DIR / "ForestSlope.hdr"
    hdr_dst = TEX_OUT / "env.hdr"
    shutil.copy2(hdr_src, hdr_dst)
    print(f"[hdr] copied {hdr_src.name} ({hdr_dst.stat().st_size:,} bytes) -> {hdr_dst.name}")


# ---------- Audio preparation (MP3 <= 6MB, noise-based SFX, spectral check) ----------

def _read_wav(path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(path), "rb") as w:
        sr = w.getframerate()
        ch = w.getnchannels()
        data = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        return data.reshape(-1, ch), sr


def _write_wav(path: Path, samples: np.ndarray, sr: int) -> None:
    s = np.clip(samples, -0.98, 0.98)
    if s.ndim == 1:
        s = s[:, None]
    pcm = (s * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(pcm.shape[1])
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def _encode_mp3(wav_in: Path, mp3_out: Path, bitrate: str) -> None:
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(wav_in), "-codec:a", "libmp3lame", "-b:a", bitrate, "-write_xing", "0", str(mp3_out)],
        check=True,
    )


def _loop_crossfade(samples: np.ndarray, sr: int, target_sec: float, fade_sec: float = 4.0) -> np.ndarray:
    """Trim to prime duration with equal-power crossfaded loop seam."""
    n_target = int(target_sec * sr)
    n_fade = int(fade_sec * sr)
    if samples.shape[0] < n_target + n_fade:
        n_target = samples.shape[0] - n_fade
    body = samples[:n_target].copy()
    tail = samples[n_target:n_target + n_fade]
    t = np.linspace(0.0, 0.5 * math.pi, n_fade, dtype=np.float32)[:, None]
    body[:n_fade] = body[:n_fade] * np.sin(t) + tail * np.cos(t)
    return body


def _peak_bin_ratio(samples: np.ndarray, sr: int) -> tuple[float, float]:
    """Max fraction of spectral energy concentrated in any single FFT bin (anti-xylophone check)."""
    mono = samples.mean(axis=1) if samples.ndim == 2 else samples
    n = min(len(mono), 2048)
    if n < 64:
        return 0.0, 0.0
    hop = max(64, n // 4)
    worst_ratio, worst_hz = 0.0, 0.0
    win = np.hanning(n)
    starts = range(0, max(1, len(mono) - n + 1), hop)
    for i in starts:
        seg = mono[i:i + n]
        if len(seg) < n:
            seg = np.pad(seg, (0, n - len(seg)))
        if float(np.mean(seg ** 2)) < 1e-6:
            continue
        mag2 = np.abs(np.fft.rfft(seg * win)) ** 2
        ratio = float(mag2.max() / (mag2.sum() + 1e-12))
        if ratio > worst_ratio:
            worst_ratio = ratio
            worst_hz = float(np.argmax(mag2) * sr / n)
    return worst_ratio, worst_hz


def _synth_wind(sr: int = 24000, sec: float = 53.0) -> np.ndarray:
    """Stereo foliage/air wind bed from pure broadband pink-shaped noise (no oscillators)."""
    rng = np.random.default_rng(20260401)
    n_total = int((sec + 4.0) * sr)
    t = np.arange(n_total, dtype=np.float32) / sr
    out = np.zeros((n_total, 2), dtype=np.float32)
    sos_low = butter(2, [80, 1400], btype="bandpass", fs=sr, output="sos")
    sos_air = butter(2, [900, 3800], btype="bandpass", fs=sr, output="sos")
    for ch in range(2):
        w1 = rng.standard_normal(n_total).astype(np.float32)
        w2 = rng.standard_normal(n_total).astype(np.float32)
        low = sosfilt(sos_low, w1)
        air = sosfilt(sos_air, w2)
        ph = ch * 1.7
        env_low = 0.58 + 0.24 * np.sin(2 * math.pi * t / 13.0 + ph) + 0.14 * np.sin(2 * math.pi * t / 29.0 + ph * 1.3)
        env_air = 0.42 + 0.26 * np.sin(2 * math.pi * t / 17.0 + ph + 0.8) + 0.16 * np.sin(2 * math.pi * t / 11.0)
        sig = low * env_low * 0.45 + air * np.maximum(0.12, env_air) * 0.24
        out[:, ch] = sig
    out = _loop_crossfade(out, sr, sec, 4.0)
    rms = float(np.sqrt(np.mean(out ** 2))) + 1e-9
    return out * (0.045 / rms)


def _synth_drop_moss(seed: int, sr: int = 24000) -> np.ndarray:
    """Soft toneless dew drop tapping spongy moss (pure filtered noise)."""
    rng = np.random.default_rng(seed)
    n = int(0.14 * sr)
    t = np.arange(n, dtype=np.float32) / sr
    w = rng.standard_normal(n).astype(np.float32)
    # Soft damped moss thud + tiny crisp surface wet contact
    lo_f = float(rng.uniform(220, 340))
    hi_f = float(rng.uniform(950, 1500))
    body = sosfilt(butter(2, [lo_f, hi_f], btype="bandpass", fs=sr, output="sos"), w)
    tick = sosfilt(butter(2, [1600, 4600], btype="bandpass", fs=sr, output="sos"), rng.standard_normal(n).astype(np.float32))
    env_body = (1.0 - np.exp(-t / 0.0025)) * np.exp(-t / float(rng.uniform(0.018, 0.028)))
    env_tick = np.exp(-t / float(rng.uniform(0.0035, 0.006)))
    sig = body * env_body * 0.85 + tick * env_tick * 0.35
    sig *= 0.22 / (float(np.max(np.abs(sig))) + 1e-9)
    return sig


def _synth_drop_well(seed: int, sr: int = 24000) -> np.ndarray:
    """Water drop into stone well: broadband noise splash + wide-Q noise cavity (no pure tone)."""
    rng = np.random.default_rng(seed)
    n = int(0.24 * sr)
    t = np.arange(n, dtype=np.float32) / sr
    w1 = rng.standard_normal(n).astype(np.float32)
    w2 = rng.standard_normal(n).astype(np.float32)
    # Initial splash impact (0..18ms)
    splash = sosfilt(butter(2, [1400, 6200], btype="bandpass", fs=sr, output="sos"), w1)
    env_sp = np.exp(-t / 0.007)
    # Broad watery cavity resonance made by crossfading two wide-bandpass noise bands (low->high sweep)
    f0 = float(rng.uniform(420, 560))
    f1 = float(rng.uniform(920, 1280))
    low_band = sosfilt(butter(2, [f0 * 0.65, f0 * 1.55], btype="bandpass", fs=sr, output="sos"), w2)
    hi_band = sosfilt(butter(2, [f1 * 0.65, f1 * 1.55], btype="bandpass", fs=sr, output="sos"), w2)
    sweep = np.clip((t - 0.008) / 0.045, 0.0, 1.0)
    cavity = (low_band * (1.0 - sweep) + hi_band * sweep) * (1.0 - np.exp(-np.maximum(0.0, t - 0.006) / 0.004)) * np.exp(-np.maximum(0.0, t - 0.006) / 0.036)
    # Soft water ripple tail
    ripple = sosfilt(butter(2, [350, 1800], btype="bandpass", fs=sr, output="sos"), rng.standard_normal(n).astype(np.float32))
    env_rip = (1.0 - np.exp(-t / 0.015)) * np.exp(-t / 0.075)
    sig = splash * env_sp * 0.45 + cavity * 0.72 + ripple * env_rip * 0.25
    sig *= 0.28 / (float(np.max(np.abs(sig))) + 1e-9)
    return sig


def _synth_cricket(seed: int, sr: int = 24000) -> np.ndarray:
    """Soft distant night insect chirp from wide-bandpass filtered noise (no pure-tone beep)."""
    rng = np.random.default_rng(seed)
    n_pulses = int(rng.integers(3, 5))
    pulse_dt = float(rng.uniform(0.042, 0.056))
    dur = n_pulses * pulse_dt + 0.14
    n = int(dur * sr)
    t = np.arange(n, dtype=np.float32) / sr
    w = rng.standard_normal(n).astype(np.float32)
    fc = float(rng.uniform(3900, 4800))
    # Wide bandwidth (~1.6kHz) so spectral energy spreads naturally, never a pure sine tone
    carrier = sosfilt(butter(2, [fc - 850, fc + 850], btype="bandpass", fs=sr, output="sos"), w)
    env = np.zeros(n, dtype=np.float32)
    for k in range(n_pulses):
        t0 = 0.03 + k * pulse_dt + float(rng.uniform(-0.003, 0.003))
        pw = pulse_dt * 0.68
        u = (t - t0) / pw
        m = (u >= 0.0) & (u <= 1.0)
        amp = 0.75 + 0.25 * math.sin(math.pi * (k + 0.5) / n_pulses)
        env[m] += amp * (np.sin(math.pi * u[m]) ** 2)
    sig = carrier * env
    sig *= 0.14 / (float(np.max(np.abs(sig))) + 1e-9)
    return sig


def prep_audio() -> None:
    SND_OUT.mkdir(parents=True, exist_ok=True)
    for old in SND_OUT.glob("*.mp3"):
        old.unlink()

    with tempfile.TemporaryDirectory(prefix="smallspace_snd_") as td:
        tmp = Path(td)

        # 1) Ambient stereo loops (128k, coprime prime durations + 4s equal-power crossfaded seam)
        ambients = [
            ("Shower.wav", "shower.mp3", 89.0),
            ("Rill.wav", "rill.mp3", 83.0),
            ("Drizzle.wav", "drizzle.mp3", 67.0),
        ]
        for src_name, dst_name, sec in ambients:
            samples, sr = _read_wav(SND_SRC / src_name)
            looped = _loop_crossfade(samples, sr, sec, 4.0)
            wav_p = tmp / (dst_name + ".wav")
            _write_wav(wav_p, looped, sr)
            _encode_mp3(wav_p, SND_OUT / dst_name, "128k")
            ratio, hz = _peak_bin_ratio(looped, sr)
            print(f"[snd] {dst_name:18s} {sec:4.0f}s 128k  {(SND_OUT/dst_name).stat().st_size/1024:7.1f}KB  peak_bin={ratio:.4f} @ {hz:.0f}Hz")

        # Noise-based wind bed (53s prime)
        wind = _synth_wind(24000, 53.0)
        w_ratio, w_hz = _peak_bin_ratio(wind, 24000)
        assert w_ratio < 0.08, f"wind too tonal: {w_ratio}"
        wav_p = tmp / "wind.wav"
        _write_wav(wav_p, wind, 24000)
        _encode_mp3(wav_p, SND_OUT / "wind.mp3", "128k")
        print(f"[snd] {'wind.mp3':18s}   53s 128k  {(SND_OUT/'wind.mp3').stat().st_size/1024:7.1f}KB  peak_bin={w_ratio:.4f} @ {w_hz:.0f}Hz (synth)")

        # 2) Short source SFX (96k mono)
        short_sets = [
            ("Canopy", 4, "canopy"),
            ("LeafBrush", 4, "leaf_brush"),
            ("MossRustle", 6, "moss_rustle"),
            ("TinyStep", 6, "step_soil"),
            ("Leaf", 4, "step_leaf"),
            ("Wood", 4, "step_wood"),
            ("RustleMoss", 4, "contact_moss"),
            ("RustleSoil", 4, "contact_soil"),
        ]
        for src_prefix, count, dst_prefix in short_sets:
            for i in range(count):
                src_p = SND_SRC / f"{src_prefix}{i}.wav"
                dst_p = SND_OUT / f"{dst_prefix}_{i}.mp3"
                _encode_mp3(src_p, dst_p, "96k")
        print(f"[snd] encoded {sum(c for _, c, _ in short_sets)} short source SFX @ 96k")

        # 3) Noise-based procedural SFX (dew drops + night crickets) with strict spectral check
        synth_checks = []
        for i in range(4):
            for kind, fn in [("drop_moss", _synth_drop_moss), ("drop_well", _synth_drop_well)]:
                sig = fn(1000 + i * 37 + (0 if kind == "drop_moss" else 500), 24000)
                ratio, hz = _peak_bin_ratio(sig, 24000)
                assert ratio < 0.08, f"{kind}_{i} too tonal: peak_bin_ratio={ratio:.4f} @ {hz:.0f}Hz"
                wav_p = tmp / f"{kind}_{i}.wav"
                _write_wav(wav_p, sig, 24000)
                _encode_mp3(wav_p, SND_OUT / f"{kind}_{i}.mp3", "96k")
                synth_checks.append((f"{kind}_{i}", ratio, hz))
        for i in range(3):
            sig = _synth_cricket(3000 + i * 53, 24000)
            ratio, hz = _peak_bin_ratio(sig, 24000)
            assert ratio < 0.08, f"cricket_{i} too tonal: peak_bin_ratio={ratio:.4f} @ {hz:.0f}Hz"
            wav_p = tmp / f"cricket_{i}.wav"
            _write_wav(wav_p, sig, 24000)
            _encode_mp3(wav_p, SND_OUT / f"cricket_{i}.mp3", "96k")
            synth_checks.append((f"cricket_{i}", ratio, hz))

        max_synth = max(synth_checks, key=lambda x: x[1])
        print(f"[snd] synth SFX check PASS (max peak_bin_ratio={max_synth[1]:.4f} on {max_synth[0]} @ {max_synth[2]:.0f}Hz, limit < 0.08)")

    total_bytes = sum(p.stat().st_size for p in SND_OUT.glob("*.mp3"))
    print(f"[snd] total public/snd/: {total_bytes/1024/1024:.2f} MB ({len(list(SND_OUT.glob('*.mp3')))} files)")
    assert total_bytes <= 6 * 1024 * 1024, f"Audio exceeds 6MB budget: {total_bytes}"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", choices=["tex", "audio"], default=None)
    args = ap.parse_args()
    if args.only in (None, "tex"):
        prep_textures()
    if args.only in (None, "audio"):
        prep_audio()


if __name__ == "__main__":
    main()
