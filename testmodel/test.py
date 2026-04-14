"""List Gemini models with generateContent via REST API (same as curl / Next.js).

The older `google.generativeai` SDK often talks to a legacy endpoint and can return
0 models on some setups. This script uses the public v1beta REST API.

Run from project root:
  export GEMINI_API_KEY="..."
  python3 testmodel/test.py

Or rely on GEMINI_API_KEY from .env.local next to this folder:
  python3 testmodel/test.py
"""

from __future__ import annotations

import json
import os
import ssl
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request


def _ssl_context() -> ssl.SSLContext:
    """macOS python.org builds often lack CA certs; certifi fixes it if installed."""
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def _fetch_json(url: str) -> dict:
    """HTTPS GET JSON; falls back to curl if Python's SSL trust store fails (common on macOS)."""
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=60, context=_ssl_context()) as resp:
            return json.load(resp)
    except urllib.error.HTTPError:
        raise
    except urllib.error.URLError as e:
        err = e.reason
        if isinstance(err, ssl.SSLError) or (
            err is not None and "CERTIFICATE_VERIFY_FAILED" in str(err)
        ):
            try:
                out = subprocess.check_output(
                    ["curl", "-fsS", "--max-time", "60", url],
                    stderr=subprocess.PIPE,
                )
            except (subprocess.CalledProcessError, FileNotFoundError) as curl_err:
                print(
                    "SSL certificate verify failed and curl fallback failed.\n"
                    "  Fix: run Install Certificates.command from your Python folder, or:\n"
                    "  pip install certifi\n"
                    f"  ({curl_err})",
                    file=sys.stderr,
                )
                raise SystemExit(1) from e
            return json.loads(out.decode("utf-8"))
        raise


def _load_env_local() -> None:
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    path = os.path.join(root, ".env.local")
    if not os.path.isfile(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val


def main() -> None:
    _load_env_local()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip().strip('"')
    if not api_key:
        print("Set GEMINI_API_KEY or add it to .env.local", file=sys.stderr)
        sys.exit(1)

    url = f"https://generativelanguage.googleapis.com/v1beta/models?key={urllib.parse.quote(api_key)}"

    try:
        payload = _fetch_json(url)
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        print(f"HTTP {e.code}: {body[:500]}", file=sys.stderr)
        sys.exit(1)

    models = payload.get("models") or []
    count = 0
    for m in models:
        methods = m.get("supportedGenerationMethods") or []
        if "generateContent" in methods:
            name = m.get("name", "")
            short = name[len("models/") :] if name.startswith("models/") else name
            print(short or name)
            count += 1

    print(f"# models with generateContent: {count}", file=sys.stderr)


if __name__ == "__main__":
    main()
