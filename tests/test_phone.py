"""render/phone.py: what a phone gets, on the text ffmpeg writes and on one small film if ffmpeg is here."""

import json
import shutil
import subprocess

import pytest

from kaleidophone.cli import main
from kaleidophone.render import phone


def test_every_second_gets_its_mean_and_a_last_sliver_joins_the_one_before():
    frames = [(n, 90.0 if n < 30 else 40.0) for n in range(60)] + [(60, 0.0), (61, 0.0)]
    s = phone.per_second(frames, 30)
    assert len(s) == 2 and s[0] == 90.0 and s[1] == pytest.approx(37.5)
    with pytest.raises(ValueError, match="nothing was measured"):
        phone.per_second([], 30)


def test_the_weakest_seconds_come_in_the_order_of_the_film():
    r = phone.PhoneReport("reel.mp4", "vmaf", [95, 40, 88, 55, 97, 91, 30])
    assert r.weakest(3) == [(1, 40), (3, 55), (6, 30)] and r.look_at == [1, 3, 6]
    text = phone.format_phone(r)
    assert text == "reel.mp4: vmaf 71 on average, weakest at 0:01 (40), 0:02 (88), 0:03 (55), 0:05 (91), 0:06 (30); 3 s worth a look"
    calm = phone.PhoneReport("calm.mp4", "ssim", [0.99, 0.97])
    assert phone.format_phone(calm).endswith("weakest at 0:00 (0.990), 0:01 (0.970); nothing to worry about")
    assert json.dumps(r.to_dict())


def test_the_two_logs_are_read():
    vmaf = json.dumps({"frames": [{"frameNum": 0, "metrics": {"vmaf": 91.5}}, {"frameNum": 3, "metrics": {"vmaf": 80.0}}]})
    assert phone.read_vmaf(vmaf) == [(0, 91.5), (3, 80.0)]
    ssim = "n:1 Y:0.98 U:0.99 V:0.99 All:0.981234 (17.2)\nn:2 Y:0.90 U:0.99 V:0.99 All:0.930000 (11.5)\n"
    assert phone.read_ssim(ssim) == [(0, 0.981234), (1, 0.93)]


def test_the_rung_is_pressed_by_its_longer_side():
    assert "scale=-2:1280:flags=bicubic" in phone.press_args("a.mp4", "b.mp4", False, 1280, 1600)
    wide = phone.press_args("a.mp4", "b.mp4", True, 854, 900)
    assert "scale=854:-2:flags=bicubic" in wide and "900k" in wide and "1350k" in wide


def test_one_sheet_is_one_file(capsys):
    assert main(["phone-check", "a.mp4", "b.mp4", "--sheet", "x.jpg"]) == 2
    assert "give one FILE" in capsys.readouterr().err


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs ffmpeg")
def test_a_field_of_grain_suffers_more_than_a_calm_picture(tmp_path):
    film, sheet = tmp_path / "film.mp4", tmp_path / "sheet.jpg"
    calm, grain = "gradients=s=360x640:r=30:d=2:speed=0.01", "nullsrc=s=360x640:r=30:d=2,geq=random(1)*255:128:128"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", calm, "-f", "lavfi", "-i", grain, "-filter_complex",
                    "[0:v]format=yuv420p,setsar=1[a];[1:v]format=yuv420p,setsar=1[b];[a][b]concat=n=2:v=1", "-crf", "12", str(film)], check=True)  # fmt: skip
    r = phone.phone_check(str(film), height=640, kbps=400, sheet=str(sheet))
    assert len(r.seconds) == 4 and min(r.seconds[:2]) > max(r.seconds[2:])
    assert sheet.stat().st_size > 1000
