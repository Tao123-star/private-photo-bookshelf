# 私人影像书架 · private-photo-bookshelf

将自己的旅行照片、视频与回忆制作成可编辑、可翻阅、可下载的私人影像书。当前版本 **v0.7.1**，包含 Codex Skill 与独立运行的空白书架模板。

![空白书架](docs/empty-bookshelf.png)

## 11月28日最新更新

- 每册完成后，正式电子书与实际使用素材直接按册归入私人影像书架，保留可编辑数据和来源。
- 新增正文修订标识 `text_revision`，避免旧版浏览器编辑遮盖新正文；备份可恢复到当前版本。
- 提供“2026年11月28日·最新”完整分享包，包含可安装Skill、可直接启动的空白书架、预览和使用说明。

## 包含什么

- 两层、默认24个空白书位，保留暖灯、弧面书脊、抽出、归位与翻阅。
- 素材盘点、重复照片建议、全程选片、封面、文字编辑、地方介绍、图注及版式验收。
- 正文编辑与保存、按册号和页面标识备份恢复、视频入口、整册PDF及离线HTML下载。
- 可直接成书，无需先补充详细回忆；省略交互仍须完成内容与设计检查。

不包含任何用户的旅行册、私人照片、视频、回忆或浏览器保存数据。空白书位没有阅读或下载入口，接入自己的册子后才启用。

## 安装与使用

将整个仓库文件夹放到 Codex 的 `~/.codex/skills/private-photo-bookshelf`，保留 `SKILL.md`、`assets`、`references`、`scripts` 和 `agents`。已有同名 Skill 时先备份，不直接覆盖个人修改。重启 Codex 或刷新技能列表后调用：

> 用 $private-photo-bookshelf 初始化一个空白旅行书架，保存到我指定的文件夹。

也可以在仓库目录手动初始化：

```sh
python3 scripts/init_bookshelf.py "/path/to/我的旅行书架"
python3 "/path/to/我的旅行书架/启动书架.py"
```

macOS 可双击生成目录中的 `启动书架.command`。安装 Skill 本身不会自动打开网页。

然后提供照片、视频、目的地与日期，例如：

> 用 $private-photo-bookshelf 把我指定文件夹的旅行素材制作成书，加入已有书架。直接完成，不用等待我补回忆；保留封面、地方介绍、有效图注与排版要求。

已有书架继续使用原工程，不重新初始化。原片默认只读，阅读副本、来源索引与编辑备份独立保存。

## 运行与制作条件

书架运行需要 Python 3 和现代浏览器，无需联网或安装 Node。WebGL 不可用时保留HTML书籍列表。首次运行须使用启动脚本提供的本机HTTP地址。

制作新册需要可读取本地素材的AI环境；资料核实、图像生成等使用该环境实际提供的能力。可用时协同 `photo-story-magazine`、`photo-magazine-cover` 与图像生成工具；不可用时遵循包内编辑与设计标准，并说明实际缺口。

模板的PDF下载为页面图像，离线HTML保留文字；文字可选PDF需另外制作。视频在网页中播放，下载书保留必要静态说明。手机尺寸已用浏览器模拟验证。

## 维护

- [Skill入口](SKILL.md)
- [完整成书标准](references/book-completeness.md)
- [初始化、接入册子与分享](references/template-and-sharing.md)
- [书架存储与迁移](references/shelf-storage.md)

更新3D渲染器时，在 `assets/bookshelf-template` 中执行 `npm install` 和 `npm run build`。分发时保留预构建文件与 `vendor` 下的第三方许可；不要提交个人册子、原始素材或文字备份。
