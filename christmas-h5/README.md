# Merry Christmas · Mobile H5

一个面向手机竖屏的黑金色 3D 粒子圣诞树体验，基于 React、Three.js、MediaPipe Tasks Vision 和 Vite。

## 功能
- Three.js 粒子树、星星、装饰球与飘雪
- 触屏：单指拖动旋转、双指捏合缩放
- 按钮：聚合、散开、烟花、飘雪、主题切换
- 可选摄像头手势：握拳聚合、张掌散开、三指烟花提示、双指雪花切换
- 摄像头拒绝或不可用时，触屏操作仍可使用
- 竖屏优先、自适应 DPR、移动端粒子数量优化

## 本地运行
需要 Node.js 20 或更高版本。

```bash
npm install
npm run dev
```
打开终端显示的本地地址。要测试摄像头，建议用 localhost 或 HTTPS。

## 生产构建

```bash
npm run build
npm run preview
```
构建产物在 `dist/`。

## 部署到 Vercel
1. 将项目推送到自己的 GitHub 仓库。
2. 在 Vercel 选择 Import Project 并导入仓库。
3. Framework Preset 选 Vite；Build Command 为 `npm run build`；Output Directory 为 `dist`。
4. Deploy，使用生成的 HTTPS 域名访问。

## 部署到 Netlify
- Build command: `npm run build`
- Publish directory: `dist`

## 部署到 GitHub Pages
`vite.config.ts` 已使用相对路径 `base: './'`。将仓库 Pages 来源设置为 GitHub Actions，并使用 Node 20 执行 `npm ci`、`npm run build`，发布 `dist` 目录。若采用仓库子路径，确保 Pages workflow 上传的就是 `dist`。

## 摄像头说明
- 摄像头必须在 HTTPS 或 localhost 环境下使用。
- 用户点击“开启摄像头手势”后才请求权限。
- 首次加载 MediaPipe WASM 和手部模型需要网络连接。
- 某些微信内置浏览器对 WebGL、摄像头权限和模型加载有额外限制，建议先在 iOS Safari / Android Chrome 验证，再测试微信。
- 当前手势识别为轻量基础识别；不同光线、手掌朝向和设备性能会影响识别稳定性。

## 许可
本项目为独立移动端实现。原始参考仓库： https://github.com/fuguther/gesture-christmas-tree-2 。请遵守原仓库及各依赖的许可证要求；本项目未复制原仓库内部组件源码。

## 故障排查（修复版）
- 如果 Console 只有 `Unchecked runtime.lastError: The message port closed before a response was received`，通常来自浏览器扩展的消息通道，不是 Three.js 错误；可用无痕窗口或暂时禁用扩展确认。
- 如果 3D 场景无法初始化，页面会显示兼容性提示；请使用最新版 Chrome / Safari，并检查浏览器是否禁用了硬件加速。
- 本版本将飘雪开关改为场景内状态更新，不再因切换飘雪而销毁并重建整个 WebGL 场景。
