# 郑柯炜非官方应援站

GitHub Pages 从 main 根目录发布。直播状态和回放由浏览器直接请求口袋48，archive.js 是离线目录。全站打卡及留言使用独立接口，个人应援天数保存在浏览器。LICENSE 与 Apache-2.0.txt 随 hls.js 分发。

行程由 SNH48 官博明确列名的场次和已核对的个人公告组成。使用 Python 3 和 requests 执行 `python .github/snh_weibo.py` 更新 cloud.json，确认变更后发布。仅有团队名、缺少时间或无法确认场次的消息不自动收录。

照片页按风格筛选。album.js 收录本人在口袋48公开房间发布、经人工筛选的单人照片，文件名使用北京时间的发布日期和时间。assets/album 存放展示图，原图由公开链接提供。photos.json 记录其他页面使用的旧配图。
