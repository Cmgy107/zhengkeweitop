"""从 SNH48 官博提取明确列名的个人场次，保留原云握客户端接口。"""
from datetime import datetime, timedelta, timezone
from html import unescape
from pathlib import Path
from threading import Lock
from tempfile import NamedTemporaryFile
import json, re, time, requests, os

PROFILE='https://www.sina.cn/media/2689280541'
DETAIL='https://www.sina.cn/news/detail/{}.html'
ROOT=Path(__file__).resolve().parent
CACHE=(ROOT.parent if ROOT.name=='.github' else ROOT/'KK')/'cloud.json'
TZ=timezone(timedelta(hours=8))
lock=Lock()
last=None
checked=0
NAME='郑柯炜'
HINTS=r'云见面|云握|粉丝服务|出席成员|外务|参与成员|演出票务|线上握手|签售|活动安排|活动时间|演出时间|演出成员|见面会.{0,45}\d{1,2}[:：]\d\d'
DATE=re.compile(r'(?:(20\d\d)[年/.-])?(\d{1,2})[月/.-](\d{1,2})(?:日|号)?(?:[（(]?(?:周|星期)?[一二三四五六日天][）)]?)?')
TIME=re.compile(r'([01]?\d|2[0-3]):([0-5]\d)(?:\s*[-—–~至～]\s*([01]?\d|2[0-3]):([0-5]\d))?')
ROSTER=re.compile(r'(?:(?:出席|参加|参演|参与|出演|到场|演出|活动|表演|出场|特邀)?(?:成员|艺人|嘉宾|阵容)(?:名单)?|名单)\s*[:为]\s*')

def read(url):
    r=requests.get(url,timeout=10,allow_redirects=False)
    if r.status_code!=200:raise ValueError('新浪公开页暂不可用')
    return r.content.decode('utf-8-sig')

def find_posts(page):
    posts=re.findall(r'<a class="post-link" href="/news/detail/([0-9]{15,20})\.html">(.*?)</article>',page,re.S)
    if not posts:raise ValueError('官博列表格式已变化')
    # 官博列表可能截短名单。姓名命中或有排期提示均回到全文核对。
    return list(dict.fromkeys(mid for mid,body in posts if NAME in body or re.search(HINTS,body)))

def matched(line):
    return any(re.fullmatch(r'@?(?:SNH48[-－])?'+NAME+r'-?',word)
               for word in re.split(r'[、,，/；;。|\s]+|(?=@SNH48-)',line.strip(' :，；;·|')))

def event_label(line):
    if re.search('云见面|云握|线上握手',line):return '云握','云见面会'
    if '一日粉丝服务' in line:return '线下活动','一日粉丝服务'
    if '公演' in line:kind='公演'
    elif re.search('握手会|签售|见面会|签名会',line):kind='线下活动'
    else:kind='外务'
    title=re.search(r'《[^》\n]{1,38}》',line)
    if title:return kind,title[0]
    topic=re.search(r'#([^#\n]{1,36}(?:见面会|演唱会|音乐节|发布会|公演|活动))#',line)
    if topic:return kind,topic[1]
    name=re.sub(r'^(?:本周|本次|活动名称:|演出名称:|外务:|【外务】)','',line.split('#')[-1].strip())
    name=re.split(r'(?:活动)?(?:安排|排期|时间|如下|[:：])',name)[0].strip()
    if not 2<=len(name)<=35 or NAME in name:return None
    return kind,name

def sessions(text,published,mid):
    if NAME not in text:return [],False
    text=re.split('温馨提示|注意事项|活动规则|活动细则',text)[0]
    if re.search('取消|改期|延期|调整|变更|更正|暂停|不参加|不出席|缺席|请假|待定|暂定|回顾|回放|花絮',text):return [],True
    rows=[]
    label=day=slot=None
    for raw in text.splitlines():
        line=raw.strip()
        if not line:continue
        if re.match('开票时间|预约时间|报名时间|购票时间',line):
            label=day=slot=None
            continue
        if re.match('活动地点|演出地点|场地|地址|可使用券种',line):continue
        line,marked=re.subn(r'^(?:活动|演出|公演|出席|见面会|直播)?(?:时间|日期)\s*:\s*','',line)
        if marked:slot=None
        d=DATE.match(line)
        if d:
            year=int(d[1] or published.year)+(not d[1] and published.month==12 and int(d[2])==1)
            try:day=datetime(year,int(d[2]),int(d[3]))
            except ValueError:return [],True
            slot=None
            line=line[d.end():].strip()
        if not line:continue
        t=TIME.match(line)
        if t:
            slot=t
            line=line[t.end():].strip(' :|·')
            if not line:continue
        if TIME.search(line) or re.search('开售|截止|预约|竞价|购票|开票|报名|兑换',line):
            slot=None
            continue
        roster=ROSTER.search(line)
        if roster:
            if roster.start():
                if not t:slot=None
                label=event_label(line[:roster.start()].strip())
            line=line[roster.end():].strip()
            if not line:continue
        elif NAME not in line and re.search('安排|排期|外务|活动名称|演出名称|公演|见面会|演唱会|签售|发布会|音乐节|握手会|粉丝服务|录制|路演|直播活动|快闪|首映礼|开幕式|晚会|品牌活动',line):
            if not t:slot=None
            label=event_label(line)
            continue
        if day and slot and label and matched(line):
            start=day.replace(hour=int(slot[1]),minute=int(slot[2]))
            end=day.replace(hour=int(slot[3]),minute=int(slot[4])) if slot[3] else None
            if not published<=start<published+timedelta(days=90) or (end and end<=start):return [],True
            rows.append(dict(start=start.strftime('%Y-%m-%d %H:%M'),end=end.strftime('%H:%M') if end else '',
                             post=mid,member=NAME,category=label[0],title=label[1]))
        slot=None
    return rows,not rows

def parse(page,mid):
    meta=re.search(r'<script type="application/ld\+json">(.*?)</script>',page,re.S)
    body=re.search(r'<article class="article-content">(.*?)</article>',page,re.S)
    if not meta or not body:raise ValueError('微博正文不完整')
    info=next((x for x in json.loads(meta[1])['@graph'] if x.get('@type')=='NewsArticle'),{})
    author=info.get('author',{})
    if author.get('name')!='SNH48' or author.get('url')!='https://weibo.com/u/2689280541' or info.get('url')!=DETAIL.format(mid):
        raise ValueError('无法核实官博身份或原文')
    published=datetime.strptime(info['datePublished'][:10],'%Y-%m-%d')
    raw=re.sub(r'<br\s*/?>|</p>','\n',body[1],flags=re.I)
    text=unescape(re.sub('<[^>]*>','',raw)).replace('：',':').replace('\u200b','')
    return sessions(text,published,mid)

def refresh():
    global checked,last
    with lock:
        if last and time.monotonic()-checked<570:return last
        posts=find_posts(read(PROFILE))
        old=json.loads(CACHE.read_text('utf8')) if CACHE.exists() else []
        # 旧版只存时间，首次升级时读取原公告核对成员与类型。
        posts.extend(x['post'] for x in old if not x.get('member') and x['post'] not in posts)
        current=[]
        failed=[]
        review=[]
        for mid in posts:
            try:rows,warn=parse(read(DETAIL.format(mid)),mid)
            except (ValueError,requests.RequestException,KeyError):
                failed.append(mid)
                continue
            current.extend(rows)
            if warn:review.append(mid)
        now=datetime.now(TZ)
        # Keep history. A corrected announcement replaces its old rows. Never infer a cancellation from a missing post.
        if posts and len(failed)==len(posts):raise ValueError('公告详情暂不可用')
        saved={x['start']:x for x in old if x.get('member')==NAME and (x['post'] not in posts or x['post'] in failed)}
        for x in reversed(current):saved[x['start']]=x
        data=sorted(saved.values(),key=lambda x:x['start'])
        if data!=old or not CACHE.exists():
            with NamedTemporaryFile('w',encoding='utf8',dir=CACHE.parent,delete=False) as f:
                json.dump(data,f,ensure_ascii=False,indent=2)
            os.replace(f.name,CACHE)
        last=dict(rows=[x for x in data if x['category']=='云握'],events=data,review=review+failed,posts=len(posts),updated=now.strftime('%H:%M'))
        checked=time.monotonic()
        return last

if __name__=='__main__':print(refresh())
