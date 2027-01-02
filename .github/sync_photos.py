"""同步郑柯炜公开房间及本人微博照片。仅在本次运行内比对，不保存特征。"""
import argparse
import hashlib
import io
import json
import os
import re
import subprocess
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT if (ROOT / 'index.html').exists() else ROOT / 'KK'
ALBUM = SITE / 'album.js'
PHOTOS = SITE / 'assets/album'
THUMBS = SITE / 'assets/thumbs/album'
CURSOR = Path(__file__).with_name('photos.last')
CHECKED = Path(__file__).with_name('weibo.checked')
MODELS = Path(os.getenv('KK_MODELS', Path.home() / '.cache/kk-models'))
ZOO = 'https://media.githubusercontent.com/media/opencv/opencv_zoo/48b10fa505aeb51fbd127fc60a5c660040e823b7/models/'
TZ = timezone(timedelta(hours=8))
ROOM, STAR = '29299236', '161808474'
PREFIX = 'const roomPhotos = '
SOURCE = re.compile(r'https://kd48-nosdn\.yunxinsvr\.com/[a-zA-Z0-9_+\-=/]+')
# 固定人工确认的初始样本，避免自动收录的照片反过来影响后续判断。
REFERENCE_END = '20261219-230343'


def latest(since):
    offset = 0
    candidates = {}
    cursor = since
    for _ in range(10):
        r = requests.post('https://msg48.org/api/search', timeout=25, allow_redirects=False,
                          json=dict(query='', msg_types=['IMAGE'], room_id=ROOM, idol_type='idol',
                                    group_by='none', offset=offset, limit=100, sort_order='desc'))
        r.raise_for_status()
        page = r.json()
        if not page.get('success') or not isinstance(page.get('results'), list):
            raise ValueError('未取得房间公开图片列表')
        items = page['results']
        done = False
        for msg in items:
            if (str(msg.get('server_id')) != ROOM or str(msg.get('user_id')) != STAR
                    or msg.get('msg_type') != 'IMAGE' or (msg.get('room_info') or {}).get('ownerName') != '郑柯炜'):
                continue
            key = datetime.fromtimestamp(int(msg['timestamp'])/1000, TZ).strftime('%Y%m%d-%H%M%S')
            if key <= since:
                done = True
                continue
            cursor = max(cursor, key)
            photo = json.loads(msg['content'])
            if re.search('举牌|签名板|手幅|合影|签绘|签售|to签', str(photo.get('name', '')) + str(photo.get('caption', '')), re.I):
                continue
            w, h = int(photo.get('w') or 0), int(photo.get('h') or 0)
            url = photo.get('url') or ''
            if w >= 560 and h and .58 <= w/h <= 1.12 and SOURCE.fullmatch(url):
                candidates[key] = url
        offset += len(items)
        if done or not items or offset >= int(page['total_count']):
            return cursor, candidates
    raise ValueError('房间记录未取完，保留上次进度')


def model(name, digest):
    path = MODELS / (name.split('/')[-1] + '.onnx')
    if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        path.parent.mkdir(exist_ok=True, parents=True)
        r = requests.get(ZOO + name + '.onnx', timeout=90)
        r.raise_for_status()
        if hashlib.sha256(r.content).hexdigest() != digest:
            raise ValueError('模型文件校验失败')
        path.write_bytes(r.content)
    return str(path)


def sign_risk(img, text_net, weibo=False):
    """不识别或留存姓名。任何可疑文字或近景大牌子都阻止自动入库。"""
    import cv2 as cv
    import numpy as np
    scaled = cv.resize(img, (736, 736))
    data = (scaled / 255. - [.485, .456, .406]) / [.229, .224, .225]
    text_net.setInput(data.transpose(2, 0, 1)[None].astype('float32'))
    scores = text_net.forward().squeeze()
    if scores.shape != (736, 736) or not np.isfinite(scores).all():
        raise ValueError('文字检测失败，停止入库')
    # 微博自带的作者标记位于右下角。只在文字检测时排除这条窄边，保存时保留水印。
    if weibo:
        scores[717:, 546:] = 0
    if np.count_nonzero(scores > .25) >= 8:
        return True
    # 无法读出手写字时，仍排除手持矩形纸板、屏幕等。
    edges = cv.Canny(cv.cvtColor(img, cv.COLOR_BGR2GRAY), 45, 120)
    edges = cv.morphologyEx(edges, cv.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    for shape in cv.findContours(edges, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE)[0]:
        if cv.contourArea(shape) < img.shape[0] * img.shape[1] * .035:
            continue
        corners = cv.approxPolyDP(shape, .035 * cv.arcLength(shape, True), True)
        if len(corners) == 4 and cv.isContourConvex(corners):
            return True
    return False


def classifier(album, weibo=False):
    import cv2 as cv
    import numpy as np
    cv.setNumThreads(1)
    detector = cv.FaceDetectorYN.create(model('face_detection_yunet/face_detection_yunet_2023mar',
        '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'), '', (480, 640), .65)
    matcher = cv.FaceRecognizerSF.create(model('face_recognition_sface/face_recognition_sface_2021dec',
        '0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79'), '')
    visual = cv.dnn.readNet(model('image_classification_mobilenet/image_classification_mobilenetv2_2022apr',
        'c0c3f76d93fa3fd6580652a45618618a220fced18babf65774ed169de0432ad5'))
    text_net = cv.dnn.readNet(model('text_detection_ppocr/text_detection_cn_ppocrv3_2023may',
        '03f550c6b406fda8bf54bd8327815f6c7e2edd98cea02348c93d879254366587'))

    def unit(v):
        return v / max(np.linalg.norm(v), 1e-8)

    def vector(img, face):
        return unit(matcher.feature(matcher.alignCrop(img, face)).flatten())

    def style(img):
        a = cv.resize(img, (224, 224))[:, :, ::-1] / 255.
        a = (a - [.485,.456,.406]) / [.229,.224,.225]
        visual.setInput(a.transpose(2,0,1)[None].astype('float32'))
        return unit(visual.forward().flatten())

    def detect(blob):
        img = cv.imdecode(np.frombuffer(blob, np.uint8), cv.IMREAD_COLOR)
        img = cv.resize(img, (480, 640))
        return img, detector.detect(img)[1]

    faces, looks, labels = [], [], []
    for item in album:
        if item['key'] > REFERENCE_END or item.get('post'):
            continue
        img, found = detect((PHOTOS / (item['key'] + '.jpg')).read_bytes())
        if found is not None and len(found) == 1:
            faces.append(vector(img, found[0]))
            looks.append(style(img))
            labels.append(item['style'])
    if len(faces) < 20:
        raise ValueError('可用的参考照片不足，跳过收录')

    def choose(blob):
        img, found = detect(blob)
        if found is None or len(found) != 1:
            return None
        face = found[0]
        if face[-1] < .86 or face[2] < 90 or sign_risk(img, text_net, weibo):
            return None
        similarities = np.array(faces) @ vector(img, face)
        if np.count_nonzero(similarities >= .60) < 3:
            return None
        closest = int(np.argmax(np.array(looks) @ style(img)))
        return labels[closest]
    return choose


def download(url):
    from PIL import Image
    with requests.get(url + '?imageView&thumbnail=900x1200&quality=88',
                      timeout=20, stream=True, allow_redirects=False) as r:
        if r.status_code in (404, 410):
            return None
        r.raise_for_status()
        if r.status_code != 200:
            raise ValueError('图片服务返回异常')
        blob = r.raw.read(3000001)
    if len(blob) > 3000000 or not blob.startswith(b'\xff\xd8'):
        return None
    with Image.open(io.BytesIO(blob)) as image:
        if image.format != 'JPEG' or image.width < 490 or max(image.size) > 1200 or image.getexif().get(34853):
            return None
        image.verify()
    return blob


def thumbnail(blob, width=384):
    args = ['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-frames:v', '1',
            '-vf', f'scale={width}:-2', '-c:v', 'libwebp', '-quality', '78', '-f', 'webp', 'pipe:1']
    data = subprocess.check_output(args, input=blob, timeout=30)
    if data[8:12] != b'WEBP':
        raise ValueError('缩略图生成失败')
    return data


def weibo_candidates(checked):
    from social_read import ACCOUNTS, post_ids, read_post
    rows = {}
    for uid in ACCOUNTS:
        for mid in sorted(post_ids(uid) - checked, reverse=True):
            post = read_post(uid, mid)
            stamp = datetime.strptime(post['published'], '%Y-%m-%d %H:%M').strftime('%Y%m%d-%H%M00')
            for n, url in enumerate(post['images'], 1):
                key = f'{stamp}-w{mid}-{n:02}'
                rows[key] = dict(key=key, url=url, source='微博', author=post['author'], post=post['post'])
            checked.add(mid)
            time.sleep(.4)
    return rows


def weibo_photo(url):
    from PIL import Image
    with requests.get(url.replace('/large/', '/mw1024/'), timeout=20, stream=True, allow_redirects=False) as r:
        if r.status_code in (404, 410):
            return None
        if r.status_code != 200:
            raise ValueError(f'微博图片服务异常 HTTP {r.status_code}')
        blob = r.raw.read(3000001)
    if len(blob) > 3000000 or not blob.startswith(b'\xff\xd8'):
        return None
    with Image.open(io.BytesIO(blob)) as img:
        if (img.format != 'JPEG' or img.width < 560 or max(img.size) > 2400
                or not .58 <= img.width / img.height <= 1.12 or img.getexif().get(34853)):
            return None
        img.verify()
    args = ['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-frames:v', '1', '-map_metadata', '-1',
            '-vf', 'scale=900:1200:force_original_aspect_ratio=decrease:force_divisible_by=2',
            '-c:v', 'mjpeg', '-q:v', '3', '-f', 'image2pipe', 'pipe:1']
    return subprocess.check_output(args, input=blob, timeout=30)


def preview_pixels(blob):
    # 小尺寸亮度对比，识别不同平台缩放、压缩或添加水印后的同一张照片。
    import cv2 as cv
    import numpy as np
    gray = cv.imdecode(np.frombuffer(blob, np.uint8), cv.IMREAD_GRAYSCALE)
    return cv.resize(gray, (32, 32), interpolation=cv.INTER_AREA).astype('float32')


def sync(weibo=False):
    album = json.loads(ALBUM.read_text('utf8').removeprefix(PREFIX).strip().removesuffix(';'))
    if weibo:
        previous = set(CHECKED.read_text('utf8').split()) if CHECKED.exists() else set()
        checked = previous.copy()
        candidates = weibo_candidates(checked)
    else:
        since = CURSOR.read_text().strip() if CURSOR.exists() else max(x['key'] for x in album if not x.get('post'))
        cursor, urls = latest(since)
        candidates = {key:dict(key=key, url=url) for key,url in urls.items()}
    seen = {x['url'] for x in album}
    previews = []
    choose = None
    new = []
    for key, row in sorted(candidates.items()):
        url = row['url']
        if url in seen or (PHOTOS / (key + '.jpg')).exists():
            continue
        blob = weibo_photo(url) if weibo else download(url)
        if not blob:
            continue
        if not previews:
            previews = [preview_pixels(p.read_bytes()) for p in PHOTOS.glob('*.jpg')]
        sample = preview_pixels(blob)
        if any(abs(other - sample).mean() < 8 for other in previews):
            continue
        if choose is None:
            choose = classifier(album, weibo)
        label = choose(blob)
        if label:
            seen.add(url)
            previews.append(sample)
            row['style'] = label
            new.append((row, blob, thumbnail(blob)))
    THUMBS.mkdir(parents=True, exist_ok=True)
    for row, blob, thumb in new:
        (THUMBS / (row['key'] + '.webp')).write_bytes(thumb)
        (PHOTOS / (row['key'] + '.jpg')).write_bytes(blob)
        album.append(row)
    if new:
        album.sort(key=lambda item:item['key'], reverse=True)
        lines = ',\n'.join('  ' + json.dumps(x, ensure_ascii=False) for x in album)
        ALBUM.write_text(PREFIX + '[\n' + lines + '\n];\n', 'utf8')
    if weibo:
        if checked != previous:
            CHECKED.write_text('\n'.join(sorted(checked)) + '\n', 'utf8')
    elif cursor > since:
        CURSOR.write_text(cursor + '\n', 'utf8')
    print('微博' if weibo else '口袋48', '照片候选', len(candidates), '新增', len(new), '合计', len(album))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--weibo', action='store_true', help='单独同步本人公开微博')
    sync(parser.parse_args().weibo)
