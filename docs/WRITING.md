# 写作与维护

## 预览与发布

运行 `bundle exec jekyll serve --host 127.0.0.1 --port 4000`，打开 http://127.0.0.1:4000。修改 `_config.yml` 后重启。
运行 `bundle exec jekyll build` 检查构建。发布沿用现有 GitHub Pages 分支。网站没有新增后端或部署服务。

## 首页与页面导航

`/` 与 `/home/` 使用同一份主页模板 `_includes/home-landing.html`，直接展示个人资料、交互式克莱因瓶、研究与作品、学术成果、近作和联系方式。导航中的「首页」返回 `/home/`。

各页共用顶部导航，小屏幕上使用右上角菜单。文章目录包含全部文章、生活、学术、学习、分享，对应 `/blogs/`、`/blogs/life/`、`/blogs/academic/`、`/blogs/study/`、`/blogs/sharing/`。导航支持点击、键盘 Enter、Escape 收起。原 `/teaching/`、`/talks/` 自动跳转到对应子目录。作品页为 `/portfolio/`，简历为 `/cv/`，个人资料与联系方式为 `/profile/`，论文列表为 `/publications/`。

学习内容继续维护在 `_teaching/`，分享内容在 `_talks/`；单篇永久链接不变。两类内容一并进入文章总览和首页最近三篇，按日期倒序。栏目标题在 `_data/page_titles.yml` 维护，导航名称与链接在 `_data/navigation.yml` 维护。

首次访问默认为中文和深色主题；主题与语言选择跨页面保存。点击搜索按钮或按 `⌘ K` / `Ctrl K` 可打开快速跳转，按标题、会议、年份或作者名筛选。用方向键选择、Enter 打开、Escape 关闭。

## 日常博客与学术博客

在 `_posts/` 新增 `YYYY-MM-DD-slug.md`。两类文章使用同一份 Markdown 格式：

```yaml
---
title: "书页之间"
date: 2026-09-25
channel: life
lang: zh-CN
tags: [阅读]
excerpt: "这篇文章的简短介绍。"
---
```

下方写正文。这个片段只是格式示例，不会作为文章发布。

- `channel: life` 是生活，`channel: academic` 是学术；省略时归入生活。
- `channel` 不参与网址生成。修改栏目不会改变文章链接。
- 保留既有 Jekyll 网址规则；`categories` 会影响网址，不应当作 life/academic 的替代字段。
- 自定义 `permalink` 时使用目录形式（如 `/notes/example/`）或明确的 `.html` 后缀。省略目录末尾 `/` 会导致输出文件与链接不一致，在普通静态服务上返回 404。
- 首页「近作」从博文、学习和分享中取最新三篇。「学术成果」独立显示最新三篇论文。文章目录仍按日期倒序混排论文与文章。
- 支持短随笔、长文、照片、引用、代码和数学公式；英文文章使用 `lang: en`。
- 为文章选择准确的图片替代文字；站内图片使用 `{{ '/images/photo.jpg' | relative_url }}`，以兼容子路径部署。
- 两份模板在 `_drafts/`。写好后移入 `_posts/` 并去掉 `published: false`。
- 需要预览尚未发布的草稿时运行 `bundle exec jekyll serve --drafts --unpublished`；这一预览开关不用于正式发布。

可以通过 Markdown 插入图片，也可使用以下带说明的写法：

```html
<figure>
  <img src="{{ '/images/photo.jpg' | relative_url }}" alt="具体描述照片">
  <figcaption>照片说明。</figcaption>
</figure>
```

## 论文与作品

在 `_publications/` 添加 Markdown。用 `date` 排序，`authors` 按原文顺序列出，`venue` 写会议或 arXiv。正文直接放论文原始英文摘要，模板会生成 Abstract 标题。列表的短介绍用 `excerpt` 和 `excerpt_zh`，原文、代码和引用链接对应 `paperurl`、`codeurl`、`bibtexurl`。

论文自动进入首页学术成果、论文列表、学术栏目、简历和搜索。既有 `/publication/2026-02-27-FlexLoRA/` 保留，旧 `.html` 地址通过 `redirect_from` 跳转。

`_includes/showcase.html` 由首页和作品页共用。PGSB 的 `art: basis`、FlexLoRA 的 `art: rank` 对应两种交互图。Weight Spectra 用 `art: spectra` 在论文列表中显示可折叠的奇异值示例。普通论文可省略 `art`。

工程项目在 `_data/projects.yml` 维护。融媒体中心的 `demo: media` 绑定本地工单演示，主标题仍使用 `url` 的 PythonAnywhere 地址。演示只改变浏览器内的状态，刷新即可清空。其他项目及 portfolio collection 条目在作品页依次显示。

## 个人资料与中英文

`_config.yml` 的 `author` 中包含：

- `name` / `name_zh`：英文／中文姓名。
- `bio` / `bio_zh`：英文／中文简介。
- `employer` / `employer_zh`：英文／中文学校或机构。
- `location`：首页机构旁的附加资料。
- `email`、`github`、`googlescholar`：联系与主页链接。

运行 `npm run profile:editor`，默认打开 http://127.0.0.1:4100，可直接编辑上述字段。

首页与公共界面支持中英文，文章保留原文。双语标签使用 `_includes/garden-text.html`；姓名、简介和学校的空中文字段回退到对应英文值。公共文案仅保留标题、导航与功能说明。

## 视觉与交互维护

`assets/css/main.scss` 汇总 `_sass/` 下的阅读、首页、导航、克莱因瓶和作品样式。公共脚本由 `_includes/scripts.html` 加载。以下脚本均位于 `assets/js/`。

| 文件 | 作用 |
| --- | --- |
| `garden.js`、`navigation.js` | 语言和主题、复制邮箱、奇异值示例、菜单与搜索 |
| `klein.js` | 参数曲面、WebGL 材质和 Canvas 2D 备用渲染 |
| `experience.js`、`spatial.js` | 手势、视角、剖切、光色、播放状态和背景等高线 |
| `work-models.js` | 用小型合成矩阵演示 PGSB 与 FlexLoRA，浏览器内计算 |
| `showcase.js` | 绘制交互图、按需显示数值、处理工单状态 |

导航栏与标签页共用 `assets/art/favicon.svg` 中的 MQ 标志。手机主屏幕图标为 `assets/art/mq-touch.png`。

克莱因瓶可拖动，也可用方向键旋转，按加减键缩放、空格播放或暂停、回车切换材质。点圆日可循环切换朱砂、青瓷和琥珀光色。点复位按钮或在画布上按 Home 会恢复朱砂红琉璃和初始视角，关闭剖切，保留播放或暂停状态。

双击或按放大按钮进入大图，支持双指缩放和滚轮。Esc 先收起剖切，再退出大图。系统启用减少动态效果时初始暂停。离开视口或切换浏览器标签后停止连续绘制。无脚本时显示 `assets/art/klein.webp`，导航和内容链接仍在页面中。

PGSB 依次显示左右共享基、预训练权重校准和核心矩阵均值合并。FlexLoRA 在 8 个示例层之间重新分配 32 个秩。点选图中的矩阵或层，或聚焦图后用方向键，可以查看矩阵大小与 Frobenius 范数、谱能量熵或秩变化。数值仅用于讲解机制。

## 验收

运行仓库的浏览器验收脚本需要 Node.js、Playwright 和 Chromium。具体命令见 `tests/README.md`。

验收覆盖公开路由、旧链接、文章分类与排序、真实论文与项目链接、主题与语言记忆、移动导航、复制邮箱、光影配色与拖动、暂停与重置、快捷搜索、减少动态效果，以及禁用脚本或 WebGL 的降级显示。测试内容只在临时目录生成，不写入正式内容。
