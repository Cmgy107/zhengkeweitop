import json
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen

path = Path("archive.js")
prefix = "const archive="
old = json.loads(path.read_text("utf8").removeprefix(prefix))
rows = {x["id"]: x.copy() for x in old}
uid = "161808474"
cursor = "0"
for _ in range(30):
    body = json.dumps(dict(userId=uid, record=True, next=cursor)).encode()
    req = Request("https://pocketapi.48.cn/live/api/v1/live/getLiveList", body,
                  {"Content-Type": "application/json"})
    with urlopen(req, timeout=25) as response:
        data = json.load(response)
    if not data.get("success"):
        raise RuntimeError("Pocket48 unavailable")
    page = data["content"]
    hits = [x for x in page["liveList"] if str(x["userInfo"]["userId"]) == uid
            and x["userInfo"].get("starName") == "郑柯炜"]
    if not hits:
        raise RuntimeError("No matching records")
    overlap = any(str(x["liveId"]) in rows for x in hits)
    for x in hits:
        key = str(int(x["liveId"]))
        date = datetime.fromtimestamp(int(x["ctime"])/1000, timezone(timedelta(hours=8)))
        rows[key] = dict(id=key, date=date.strftime("%Y-%m-%d %H:%M:%S"),
                         title=x.get("title") or "未命名直播", kind=int(x["liveType"]),
                         duration=x.get("duration") or "")
    if overlap or not page.get("next") or str(page["next"]) == "0":
        break
    cursor = str(page["next"])
else:
    raise RuntimeError("Pagination incomplete")
new = sorted(rows.values(), key=lambda x: x["date"], reverse=True)
# 首屏回放仅保留公开、无签名的官方地址，供浏览器连接详情接口失败时使用。
for i, row in enumerate(new):
    row.pop("vod", None)
    row.pop("chat", None)
    if i >= 8:
        continue
    req = Request("https://pocketapi.48.cn/live/api/v1/live/getLiveOne",
                  json.dumps({"liveId": row["id"]}).encode(), {"Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=8) as response:
            detail = json.load(response)
    except (OSError, ValueError):
        continue
    info = detail.get("content") or {}
    if not detail.get("success") or info.get("review") is not True:
        continue
    if str(info.get("liveId")) != row["id"] or str((info.get("user") or {}).get("userId")) != uid:
        continue
    vod, chat = info.get("playStreamPath") or "", info.get("msgFilePath") or ""
    if re.fullmatch(r"https://idol-vod\.48\.cn/" + uid + r"/[\w./-]+\.(m3u8|mp4|m4a|aac|mp3)", vod):
        row["vod"] = vod
        if re.fullmatch(r"https://source\.48\.cn/live/lrc/[\w./-]+\.lrc", chat):
            row["chat"] = chat
print(len(old), "->", len(new), "latest", new[0]["date"])
if new != old:
    path.write_text(prefix + json.dumps(new, ensure_ascii=False), "utf8")
