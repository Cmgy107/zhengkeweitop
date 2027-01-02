# 郑柯炜资料站

GitHub Pages 从 main 根目录发布。直播状态和回放由浏览器直接请求口袋48，archive.js 是离线目录。全站打卡及留言使用独立接口，个人应援天数保存在浏览器。LICENSE 与 Apache-2.0.txt 随 hls.js 分发。

行程由 SNH48 官博明确列名的场次和已核对的个人公告组成。使用 Python 3 和 requests 执行 `python .github/snh_weibo.py` 更新 cloud.json，确认变更后发布。仅有团队名、缺少时间或无法确认场次的消息不自动收录。

首页三张 hero-*.webp 为原有 SNH48 形象照的 AI 高清修复版，原始文件保留在 assets/kk-1.jpg 至 kk-3.jpg。

GitHub Actions 的 HII shows and public photos 每小时检查一次，也可手动运行。公演和照片分别处理，源站不可用时保留已有内容。个人行程与回放原有的手动更新方式不变。

- sync_shows.py 从 SNH48 官网票务页读取 HII 近期公演，保存在 shows.json。队伍场次不代表郑柯炜个人已确认出演。
- sync_photos.py 使用 MSG48 的公开房间图片索引和口袋图片地址，只向索引提交公开房间编号。按本人发言、图像类型、重复内容、文字与举牌风险、单人及与初始样本的匹配程度筛选，再按现有照片风格归类。OpenCV 模型在运行环境中处理，不保存脸部特征。自动判断可能漏选或错分。
- `python -B .github/social_read.py --limit 6` 只读查询「布丁布丁小布丁333」和「SNH48-郑柯炜」的新浪公开页，输出 JSON。可加 `--account 8259576788` 或 `--account 9036309442` 限定账号。只需 requests，不登录，不写入相册。结果按帖子列出，可能包含无图帖子。
- `python .github/sync_photos.py --weibo` 仅同步微博照片。每小时与口袋分开运行，核对作者、帖子和图片归属，按原规则筛选并跨平台去重。微博图保留原有水印。只覆盖新浪公开列表里可见的帖子，已处理的微博编号在 `.github/weibo.checked` 中。删除照片时保留其编号可避免同一帖再次导入。
- 照片详情中的「保存照片」下载站内 JPG，「查看原图」打开原平台图片，微博照片还提供「查看原帖」。旧照片默认标注为口袋48，微博照片在 album.js 中记录平台、作者和公开原帖地址。
- album.js 存放照片清单，assets/album 保留大图，assets/thumbs/album 存放对应的 384 像素宽 WebP 缩略图。同步时用 FFmpeg 自动生成缩略图，本地同步需要先安装支持 libwebp 的 FFmpeg。移除照片时请同时删除清单条目、大图和缩略图。
- photos.last 是已检查至的北京时间。回退进度可重新检查漏掉的时间段。
