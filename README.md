# Liu Muqing

基于 Jekyll 的个人主页。访问 `/` 或 `/home/` 可直接进入首页，默认使用中文和深色主题。

- 拖动克莱因瓶可旋转视角，点圆日可切换光色。工具栏提供三种材质、剖切、暂停、复位和放大。放大后支持滚轮和双指缩放。
- 首页和作品页都能操作 PGSB、FlexLoRA 与融媒体中心工单演示。展开 Weight Spectra 条目可调整示例奇异值。
- 论文按日期倒序排列。按 `⌘/Ctrl + K` 可搜索标题、会议、作者和年份。
- 支持中英文、深浅主题、键盘浏览、减少动态效果和无脚本访问。

## 本地预览

```sh
bundle install
bundle exec jekyll serve --host 127.0.0.1 --port 4000
```

打开 <http://127.0.0.1:4000>。修改配置后需要重启服务。

```sh
bundle exec jekyll build
```

静态产物位于 `_site/`。继续使用现有 GitHub Pages 发布方式。

## 内容维护

- 在 `_config.yml` 更新个人资料，也可用 `npm run profile:editor` 打开本地编辑器。
- 在 `_posts/` 发布博客，用 `channel: life` 或 `channel: academic` 区分。学习和分享内容分别放在 `_teaching/` 和 `_talks/`。
- 在 `_publications/` 添加论文，在 `_data/projects.yml` 维护项目。在 `_data/page_titles.yml` 维护页面标题。
- 首页由 `_includes/home-landing.html` 组织。交互作品共用 `_includes/showcase.html`，论文列表共用 `_includes/paper-list.html`。

写作格式和内容目录见 [维护指南](docs/WRITING.md)。浏览器验收与截图说明见 [tests/README.md](tests/README.md)。

网站保留 Jekyll / [Academic Pages](https://github.com/academicpages/academicpages.github.io) 的内容基础。原主题与本仓库的 MIT 许可见 [LICENSE](LICENSE)。
