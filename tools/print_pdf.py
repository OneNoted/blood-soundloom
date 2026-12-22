import os
import subprocess


def print_pdf(root, page, out):
    subprocess.run(
        [
            os.environ.get("CHROMIUM", "chromium"),
            "--headless", "--no-first-run", "--disable-background-networking",
            "--disable-gpu", "--disable-extensions", "--no-pdf-header-footer",
            f"--user-data-dir={root / 'profile'}", f"--print-to-pdf={out}", page.as_uri(),
        ],
        env={**os.environ, "XDG_CONFIG_HOME": str(root), "CHROMIUM_USER_FLAGS": ""},
        capture_output=True, timeout=30, check=True,
    )
