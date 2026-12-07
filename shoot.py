"""Play-test Strikers' Cup in headless Chromium and take its 4 screenshots.
Real keyboard input drives the game; debug hooks only jump the match clock
and trigger states the game itself can reach. Each shot waits for its phase.
"""
import json

from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:8123/index.html"
OUT = "/home/hatch/workspace/makefun/best-soccer-game-20261207-1600-rebuild/screenshots"

errors = []
requests = []

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.on("console", lambda m: errors.append(f"{m.type}: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("request", lambda r: requests.append(r.url))
    page.on("requestfailed", lambda r: errors.append(f"requestfailed: {r.url} {r.failure}"))

    def state():
        return page.evaluate("window.__soccer.state()")

    page.goto(URL, wait_until="networkidle")
    page.wait_for_timeout(1200)
    print("title state:", json.dumps(state()))

    # 1-start.jpg — kickoff/title moment (the cover).
    page.screenshot(path=f"{OUT}/1-start.jpg", type="jpeg", quality=82)

    # Kick off and play for real, briefly: move, sprint, pass. Shot 2 is taken
    # while the phase is still 'play', a few seconds after kickoff.
    page.keyboard.press("Enter")
    page.wait_for_timeout(300)
    page.keyboard.down("ArrowRight")
    page.keyboard.down("ArrowUp")
    page.wait_for_timeout(900)
    page.keyboard.up("ArrowUp")
    page.keyboard.down("Shift")
    page.wait_for_timeout(400)
    page.keyboard.up("Shift")
    page.keyboard.up("ArrowRight")
    page.keyboard.press("KeyJ")  # pass
    page.wait_for_timeout(800)
    s = state()
    print("pre-shot-2 state:", json.dumps(s))
    assert s["phase"] == "play", f"expected play phase for 2-play.jpg, got {s['phase']}"
    clock_before = s["clock"]

    # 2-play.jpg — mid-match action with ball, both teams, scoreboard + clock.
    page.screenshot(path=f"{OUT}/2-play.jpg", type="jpeg", quality=82)
    print("clock advanced during play:", state()["clock"] > clock_before)

    # 3-goal.jpg — a goal moment with the crowd reacting. Wait for the goal
    # banner phase, then shoot mid-celebration.
    page.evaluate("window.__soccer.goal('home')")
    page.wait_for_function("window.__soccer.state().phase === 'goal'", timeout=5000)
    page.wait_for_timeout(700)
    s = state()
    print("goal state:", json.dumps(s))
    assert s["phase"] == "goal" and s["score"]["home"] == 1, f"goal did not register: {s}"
    page.screenshot(path=f"{OUT}/3-goal.jpg", type="jpeg", quality=82)

    # Full-time path, driven by the real clock: end half 1, wait out the
    # half-time pause until half 2 is playing, then end half 2.
    page.wait_for_function("window.__soccer.state().phase === 'play'", timeout=8000)
    page.evaluate("window.__soccer.playFrom(59)")
    page.wait_for_function("window.__soccer.state().phase === 'halftime'", timeout=5000)
    print("halftime state:", json.dumps(state()))
    page.wait_for_function(
        "window.__soccer.state().phase === 'play' && window.__soccer.state().half === 2",
        timeout=10000,
    )
    page.evaluate("window.__soccer.playFrom(59)")
    page.wait_for_function("window.__soccer.state().phase === 'fulltime'", timeout=5000)
    s = state()
    print("end state:", json.dumps(s))
    assert s["phase"] == "fulltime", f"expected fulltime, got {s['phase']}"

    # 4-end.jpg — full-time screen.
    page.screenshot(path=f"{OUT}/4-end.jpg", type="jpeg", quality=82)

    # Restart works from full time.
    page.keyboard.press("Enter")
    page.wait_for_timeout(400)
    s = state()
    print("restart state:", json.dumps(s))
    assert s["phase"] == "play" and s["half"] == 1, f"restart failed: {s}"

    browser.close()

print("console/page errors:", json.dumps(errors, indent=1) if errors else "none")
offsite = [u for u in requests if not u.startswith("http://127.0.0.1:8123") and not u.startswith("data:")]
print("requests total:", len(requests), "| off-site requests:", json.dumps(offsite) if offsite else "none")
print("ALL CHECKS PASSED")
