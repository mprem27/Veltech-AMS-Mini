"""Operator-only AMS diagnostics. Report status and stage without collecting credentials."""
import asyncio
import json
import re

import httpx

PHASES = {"login-page", "captcha-image", "submit", "dashboard"}


def check_status(response, phase):
    try:
        response.raise_for_status()
    except httpx.HTTPStatusError as error:
        error.ams_phase = phase
        raise


def describe_failure(error):
    phase = getattr(error, "ams_phase", None)
    status = error.response.status_code if isinstance(error, httpx.HTTPStatusError) else None
    if status == 403:
        category = "upstream_refused"
    elif status == 429:
        category = "upstream_rate_limited"
    elif status is not None and status >= 500:
        category = "upstream_unavailable"
    elif isinstance(error, (TimeoutError, httpx.TimeoutException)):
        category = "upstream_timeout"
    elif isinstance(error, httpx.RequestError):
        category = "upstream_connectivity"
    else:
        category = "captcha_unavailable"
    return {"category": category, "phase": phase if phase in PHASES else None, "status": status}


async def probe():
    from app.services.ams.ams_adapter import AmsAdapter, AmsChallengeRequired

    try:
        prepared = await asyncio.wait_for(AmsAdapter().prepare_login(), 15)
    except (AmsChallengeRequired, httpx.HTTPError, TimeoutError) as error:
        report = describe_failure(error)
        if isinstance(error, httpx.HTTPStatusError) and error.response.is_stream_consumed:
            try:
                report["browserOnlyNotice"] = bool(
                    re.search(r"Open in a browser|Other mobile apps are not allowed", error.response.text[:8192], re.I)
                )
            except httpx.ResponseNotRead:
                pass
        return report
    try:
        return {"category": "ready" if prepared.get("requiresCaptcha") else "captcha_unavailable"}
    finally:
        await prepared["client"].aclose()


def main():
    report = asyncio.run(probe())
    print(json.dumps(report))
    return 0 if report["category"] == "ready" else 1


if __name__ == "__main__":
    raise SystemExit(main())
