"""只读查询郑柯炜两个微博账号的公开帖子。仅发送匿名 GET，输出 JSON。"""
import argparse
import json
import re
import time
from datetime import datetime

import requests

# 账号名、本人上传的微博图片文件名前缀
ACCOUNTS = {
    '8259576788': ('布丁布丁小布丁333', '0090Yles'),
    '9036309442': ('SNH48-郑柯炜', '009RxqSu'),
}
DETAIL = 'https://www.sina.cn/news/detail/{}.html'


def read(url):
    with requests.get(url, timeout=18, allow_redirects=False) as response:
        if response.status_code != 200:
            raise ValueError(f'微博公开页不可用 HTTP {response.status_code}')
        return response.content.decode('utf-8-sig')


def post_ids(uid):
    name, _ = ACCOUNTS[uid]
    page = read('https://www.sina.cn/media/' + uid)
    ids = re.findall(r'class="post-link" href="/news/detail/(\d{15,20})\.html"', page)
    if not ids or f'<div class="title">{name}</div>' not in page:
        raise ValueError('微博账号或列表未能核实')
    return set(ids)


def read_post(uid, mid):
    name, prefix = ACCOUNTS[uid]
    if not re.fullmatch(r'\d{15,20}', mid):
        raise ValueError('微博编号格式错误')
    link = DETAIL.format(mid)
    page = read(link)
    meta = re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S)
    body = re.search(r'<article class="article-content">(.*?)</article>', page, re.S)
    if not meta or not body:
        raise ValueError('微博正文不完整')
    data = next((a for a in json.loads(meta[1])['@graph'] if a.get('@type') == 'NewsArticle'), {})
    author = data.get('author', {})
    if (data.get('url') != link or author.get('url') != 'https://weibo.com/u/' + uid
            or author.get('name') != name):
        raise ValueError('微博作者或原帖不匹配')
    published = datetime.strptime(data['datePublished'][:16], '%Y-%m-%d %H:%M')
    images = []
    if not re.search(r'举牌|签名板|手幅|合影|签绘|签售|to签|转发微博|//@', body[1], re.I):
        pattern = r'<img [^>]*src="https?://(wx[1-4]\.sinaimg\.cn)/middle/(' + prefix + r'[a-zA-Z0-9]+\.jpg)"'
        images = [f'https://{host}/large/{file}' for host, file in re.findall(pattern, body[1])]
    return dict(id=mid, author=name, published=published.strftime('%Y-%m-%d %H:%M'),
                post=link, images=list(dict.fromkeys(images)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--account', choices=ACCOUNTS, help='只看指定微博账号，默认查询两个账号')
    parser.add_argument('--limit', type=int, default=6, help='最新帖子数，默认 6')
    args = parser.parse_args()
    if args.limit < 1:
        parser.error('帖子数必须大于零')
    accounts = [args.account] if args.account else ACCOUNTS
    posts = [(mid, uid) for uid in accounts for mid in post_ids(uid)]
    rows = []
    for mid, uid in sorted(posts, reverse=True)[:args.limit]:
        rows.append(read_post(uid, mid))
        time.sleep(.4)
    print(json.dumps(rows, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
