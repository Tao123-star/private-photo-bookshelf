# 初始化空白书架与分享

## 给新用户的是什么

Skill 包包含制作规则、成书检查和 `assets/bookshelf-template/` 可运行模板。安装 Skill 不等于自动打开网页；首次使用时先生成独立工程，再启动本地书架。模板预构建了书柜、暖灯、中性装饰画、弧面书脊、抽出与归位、阅读器、文字编辑与备份、整册PDF及离线HTML下载。空白册没有正文入口或下载，界面不显示“待制作”。

默认24个空白书位，分两层并留出空间。没有旅行标题、日期、照片、视频、个人回忆、浏览器保存数据或私人装饰照片。模板不需要联网或 Node；运行需要 Python 3 和现代浏览器，WebGL 不可用时保留HTML书籍列表。修改3D源代码才需要 `npm install` 和 `npm run build`。

## 初始化与打开

在 Skill 目录执行（把目标替换为用户实际路径）：

```sh
python3 scripts/init_bookshelf.py "/path/to/我的旅行书架"
```

可选 `--title "我的旅行" --subtitle "私人影像书架" --slots 24`。初始化只接受不存在的目标目录，拒绝覆盖已有内容；每个书架生成独立标识，避免共用浏览器地址时串文字。已有书架沿用原工程，不重新初始化。

运行生成目录中的 `启动书架.py`，或 macOS 双击 `启动书架.command`。脚本启动仅监听本机的后台 HTTP 服务并打开浏览器；`--no-open` 只输出地址，关闭聊天不影响阅读。不要把直接双击 `index.html` 当作完整功能的打开方式。

## 把用户自己的册子加入书架

1. 按成书标准策划、编辑并制作本册，将精选媒体、来源、页面与样式保存在 `volumes/<稳定册号>/`。
2. 以 `assets/issue.template.json` 为基础写 `issue.json`；执行 `scripts/check_issue.py`。册内资源使用相对路径，封面与照片不得指向原片目录或其他用户的工程。
3. 在工程 `shelf-config.js` 的 `volumes` 中登记 `{slot: 1, manifest: "volumes/my-trip/issue.json"}`。`slot` 是稳定书位，排序不重编号。先登记书名但尚无正文时可用 `{slot: 1, title: "目的地", date: "2026.05", chronology: 202605}`；初始模板保持空数组。
4. 刷新验证本册及邻册的抽出、归位、入口、保存与下载。已命名册按时间放上层，其余空白册补位；超过现有容量时先调整书位或分组，不隐藏已有册子。

运行器会在清单内页前补封面。每页保留稳定 `id`；`photos` 为相对路径数组，`photo_captions` 为对应图片描述，读者可见图注使用 `caption`。可用 `layout` 指定 `letter`、`wide`、`family`、`triptych`、`diptych`、`walk`、`portrait`、`portrait-note`、`sequence`、`journal`、`back` 等基础版式；`tone` 设置本册主题类。不要用按图片数量推断的默认版式替代逐跨页设计。

册内 `stylesheet` 可扩展版式和本地字体，选择器限定在本册 `tone` 类，字体与图片也须随册保存。可选 `date_label`、`spine_date` 保留用户实际日期精度，`chronology` 用于排序；不补造日期。`shelf_cover` 指向独立完整排字封面，否则书架会在主视觉上排地名、副标题和日期。更新烘焙封面时同步重新生成该文件。

清单 `video.file` 接入本册视频；页面 `video: true` 和可选 `video_start_seconds` 设置入口。网页支持资料来源 `source: ["资料名称", "https://..."]`。动态内容的关键说明、图注与静态替代必须写入页面，下载书不依赖视频。导出照片默认保留所选阅读资源的像素尺寸，可显式设置 `export_max_edge`；不改原件。PDF为页面图像，离线HTML保留文字；要求文字可选PDF时另外制作并验证，不误称现有下载器具备此能力。

## 分享与搬家

分享 Skill 时只打包整个 `private-photo-bookshelf/` 技能目录；排除 `node_modules`、缓存、测试输出和用户数据。预构建 bundle、本地 vendor 组件及许可证必须保留。不要把个人书架、素材或文字备份放入 Skill。

给用户的工程可以整体复制；移动前在书内“编辑文字”中备份全部文字，移动后恢复。文字备份按册号和页面 `id` 对应，不依赖页序。原片另外保存，视频与精选阅读照片随工程走。首次创建需在实际打开页检查空书状态；接入新册再检查翻阅、编辑、备份恢复和导出。
