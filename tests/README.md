# 浏览器验收

使用 Ruby/Bundler、Node.js 18 及以上版本和 Chromium。

```sh
bundle install
npm install
npx playwright install chromium
npm run test:site
npm run test:navigation
```

两个脚本默认自行构建站点并启动临时静态服务，结束后清理临时目录。静态服务只响应实际文件或对应目录的 `index.html`。公式检查需要访问 MathJax CDN。三维场景使用 Chromium 的软件 WebGL。

## 站点和内容

`npm run test:site` 覆盖公开路由、旧链接、子路径部署、分类、搜索、长文排版、公式、相邻文章和站内资源。论文检查涵盖跨页面日期排序、作者、原文和引用链接。PGSB 与 Weight Spectra 正文按 arXiv 摘要规范化空白后比对 SHA-256。

脚本检查多种窗口宽度、两套主题、语言记忆、复制邮箱、无脚本访问、减少动态效果、存储与剪贴板拒绝、没有 WebGL 和首次绘制失败。使用 `GARDEN_CHECK=WebGL npm run test:site` 可筛选测试。通过 `GARDEN_ARTIFACTS` 指定截图与报告目录，默认位于 `local/previews/`。

## 导航与交互

`npm run test:navigation` 覆盖六个顶部导航入口、手机菜单、快捷键、焦点恢复、触控区域和屏幕溢出。测试比较克莱因瓶的材质、光色和剖切效果，检查暂停、重置、放大、触屏拖动与双指缩放。作品测试操作 PGSB、FlexLoRA、奇异值示例和本地工单，校验项目地址。

可用 `NAV_ORIGIN=http://127.0.0.1:4000 npm run test:navigation` 检查已有预览。`NAV_CHECK` 按名称筛选，`NAV_ARTIFACTS` 指定截图与报告目录，默认位于 `local/previews/integrated-navigation/`。

两个脚本均支持用 `GARDEN_CHROMIUM` 指定已有 Chromium 的可执行文件路径。导航测试也可单独指定 `NAV_CHROMIUM`。
