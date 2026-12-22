import os
import subprocess


def headless(root, url, viewport="1360,960", budget=4000):
    return subprocess.run(
        [
            os.environ.get("CHROMIUM", "chromium"),
            "--headless", "--no-first-run", "--disable-background-networking",
            "--disable-gpu", "--disable-extensions", "--mute-audio",
            "--autoplay-policy=no-user-gesture-required",
            f"--window-size={viewport}", f"--user-data-dir={root / 'profile'}",
            f"--virtual-time-budget={budget}", "--dump-dom", url,
        ],
        env={**os.environ, "XDG_CONFIG_HOME": str(root), "CHROMIUM_USER_FLAGS": ""},
        capture_output=True, text=True, timeout=30, check=True,
    ).stdout
