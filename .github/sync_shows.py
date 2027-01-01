"""同步 SNH48 官网票务页公布的 Team HII 剧场场次。"""
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
FILE = (ROOT if (ROOT / 'index.html').exists() else ROOT / 'KK') / 'shows.json'
TZ = timezone(timedelta(hours=8))
TICKETS = 'https://www.snh48.com/ticket.html'


def read(session, **params):
    response = session.get('https://api.snh48.com/getticketinfo.php',
                           params=dict(gid=1, **params, callback='concert'),
                           headers={'Referer': TICKETS}, timeout=18)
    response.raise_for_status()
    # 官网用 JSONP，仅解析固定回调里的 JSON。
    match = re.fullmatch(r'concert\((.*)\);?', response.text.strip(), re.S)
    data = json.loads(match[1]) if match else response.json()
    if str(data.get('status')) != '200' or not isinstance(data.get('desc'), list):
        raise ValueError('官网票务返回异常，保留上次排期')
    return data['desc']


def parse(items, month):
    shows = {}
    for item in items:
        if (item.get('group'), str(item.get('gid')), item.get('team')) != ('snh', '1', 'h'):
            continue
        start = item['date']
        if not start.startswith(month + '-'):
            continue
        datetime.strptime(start, '%Y-%m-%d %H:%M')
        title = item['title'].removesuffix(' 剧场公演').strip()
        if not title or re.search('延期|取消|暂停|待定', title + (item.get('bz') or '')):
            continue
        shows[start] = dict(start=start, team='HII', title=title, venue=item.get('theatre_id_name') or '')
    return shows


def refresh():
    today = datetime.now(TZ).date()
    first = today.replace(day=1)
    prev = (first - timedelta(days=1)).replace(day=1)
    lower = (prev - timedelta(days=1)).strftime('%Y-%m')
    upper = (first + timedelta(days=32)).strftime('%Y-%m')
    old = json.loads(FILE.read_text('utf8')) if FILE.exists() else []
    with requests.Session() as session:
        session.get(TICKETS, timeout=15).raise_for_status()
        months = [m for m in read(session, act='gettime') if lower <= m <= upper]
        if not months:
            raise ValueError('暂未获取到近期票务月份')
        shows = {x['start']: x for x in old if x['start'][:7] not in months or x['start'][:10] < today.isoformat()}
        for month in months:
            shows.update(parse(read(session, act='choose', date=month, team='HII'), month))
    rows = [shows[k] for k in sorted(shows)]
    if rows != old or not FILE.exists():
        FILE.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', 'utf8')
    print('H队公演', len(rows), '场，已核对', ', '.join(months))


if __name__ == '__main__':
    refresh()
