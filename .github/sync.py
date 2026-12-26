import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.request import Request, urlopen

path = Path("archive.js")
prefix = "const archive="
old = json.loads(path.read_text("utf8").removeprefix(prefix))
rows = {x["id"]: x for x in old}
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
print(len(old), "->", len(new), "latest", new[0]["date"])
if new != old:
    path.write_text(prefix + json.dumps(new, ensure_ascii=False), "utf8")
