# 鳄梨视觉参考素材库（Visual Atlas）

基于《手把手带你搭建 AI 视频视觉参考图鉴》搭建的本地离线图鉴工作台，采用 **苹果极简 × 莫兰迪色系 + 毛玻璃质感** 设计，整合两份高质量参考库，共 **791 条**词条。

## 包含什么

| 来源 | 条数 | 说明 | 许可 |
|---|---:|---|---|
| [showheyohtaki/motion-prompt](https://github.com/showheyohtaki/motion-prompt) | 264 | 11 个分类包（动态图形、镜头运动与转场、摄影与光线、画风、网页动效、UI 组件、图解），原生简体中文 + **实时 Canvas 动画** + 27 张本地画风示例图 | MIT License © 2026 Shohei Ohtaki |
| [Atlas of Visual Effects（LetzAI）](https://atlas.letz.ai/) | 527 | 333 条历史视觉特效（1820s–2020s）+ 194 条机器与 AI 图像管线，含完整英文提示词与技术原理 | 非统一开源协议；仅引用显式公有领域 / CC 标注图片，版权图保留原站外链 |

## 怎么打开

- **最简单（双击）**：直接用浏览器打开 `index.html`（数据和动效都使用 `.js` 文件加载，避免跨域报错；264 条动效与画风可完全离线查看）。
- **推荐（本地服务，体验最稳）**：在本文件夹运行：

```bash
python3 -m http.server 8765
```

然后在浏览器访问 `http://127.0.0.1:8765`。

## 文件夹结构

```text
visual-atlas/
├── index.html              # 主页面（苹果风 × 莫兰迪色系）
├── css/style.css           # 样式表
├── js/
│   ├── runtime.js          # motion-prompt 动效注册运行时（MIT）
│   └── app.js              # 懒加载、搜索筛选、动画调度、弹窗与一键复制
├── data/
│   └── atlas-data.js       # 独立数据文件（791 条统一结构，数据和页面完全分离）
├── packs/                  # motion-prompt 的 11 个动画包及 artstyle 示例图（MIT）
├── assets/
│   ├── banner.jpg          # 莫兰迪 × 35mm 胶片专属顶部头图
│   └── artstyle/           # 画风静态备份图（MIT）
├── build_data.py           # 重新合并数据文件的 Python 脚本
├── LICENSE-motion-prompt.txt
└── README.md
```

## 怎么换头像 & 加新条目

1. **换头像**：把你的头像图片命名为 `avatar.jpg`，放到 `assets/avatar.jpg`，刷新页面即可自动显示为圆形头像。
2. **加新条目**：打开 `data/atlas-data.js`，在 `items` 数组里按同样字段追加记录即可，无需改页面代码。

## 性能与使用特性

- **按需懒加载**：每次渲染 24 张卡片，向下滚动或点「加载更多」展开，普通电脑打开 791 条也不卡。
- **屏幕外暂停动画**：仅播放当前出现在屏幕里的 Canvas 动画，并限制 30fps，右上角可随时「暂停/播放动画」。
- **一键复制**：每张卡支持「复制提示词」（保留英文原版，避免丢失专业术语）和「复制名称」，底部有「已复制」轻提示。
