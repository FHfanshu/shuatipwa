# 刷题助手 — 前端设计系统文档

> 本文档是对现有 UI 的设计审计与改进指南。所有改动遵循 `docs/AGENT_RULES.md` 约束，
> 不改变功能逻辑，只提升视觉品质与交互质感。

---

## 1. 设计定位

**"温暖的学者书房"** — 这是一个本地离线刷题工具，用户是学生 / 备考者。
设计应该传达：**沉静、专注、温暖、值得信赖**，而不是科技感或花哨。

关键词：editorial（杂志排版）、warm minimalism（温暖极简）、tactile（触感）、
refined typography（精致字体）、subtle depth（含蓄层次）。

---

## 2. 现状审计

### 优点（保留）
- 6 套配色 + 明暗模式，CSS 变量体系完整
- Cormorant Garamond + DM Sans + Noto Serif SC 字体组合有品味
- `--ease-out-expo` / `--ease-spring` 缓动函数已定义
- `animate-reveal-up` staggered 入场动画已有基础
- 卡片圆角 2xl、边框 border-subtle 的克制风格统一
- SVG 折线图、环形进度条等数据可视化已自建，不依赖图表库

### 不足（改进）
1. **背景过于扁平** — 纯色 `--bg-primary`，缺少氛围与深度
2. **卡片层次感弱** — 只有 border，缺少分层阴影与材质
3. **字体使用不够大胆** — display 字体只在标题用，大数字仍用 sans
4. **微交互缺失** — 按钮无 ripple / sheen，选项无选中动效
5. **入场动画单调** — 全部用同一个 `reveal-up`，缺少节奏变化
6. **底部导航平淡** — 只有顶部一条线，缺少触感与精致度
7. **结果反馈弱** — 答对/答错只有颜色变化，缺少动效确认
8. **空状态单薄** — 图标 + 文字，缺少插画感与氛围
9. **滚动条隐藏** — 虽然干净，但长列表缺少滚动位置感知

---

## 3. 改进方案

### 3.1 氛围层（Atmosphere）

**目标**：让背景从"纯色"变成"有空气感的纸面"。

- `body` 背景叠加极淡的径向渐变 + noise 纹理（CSS 生成，不增加资源）
- `#root` 顶部加一条极淡的顶部光晕，模拟环境光
- 暗色模式下用更深的径向渐变，保持沉浸感

```css
body {
  background:
    radial-gradient(ellipse 80% 50% at 50% -10%, var(--copper-glow), transparent),
    var(--bg-primary);
}
```

### 3.2 字体系统（Typography）

**目标**：让 display 字体承担更多角色，大数字用 serif 提升格调。

- 大数字（百分比、题数）改用 `font-display`，`tabular-nums` + `tracking-tighter`
- 章节标题加大字重对比：display 用 600，body 用 400
- 新增 `.font-num` 工具类：serif + tabular + tight tracking
- meta 文字用 `tracking-widest` + uppercase 保持杂志感

### 3.3 卡片与层次（Depth）

**目标**：建立 3 级层次系统。

| 层级 | 用途 | 样式 |
|------|------|------|
| base | 页面背景 | 纹理 + 渐变 |
| raised | 卡片 | bg-card + 1px border + 极淡阴影 |
| elevated | 浮层/弹窗 | bg-card + 强阴影 + 玻璃感 |

新增 CSS 变量：
```css
--shadow-raised: 0 1px 2px rgba(0,0,0,0.04), 0 4px 12px -4px var(--copper-glow);
--shadow-elevated: 0 8px 32px -8px rgba(0,0,0,0.12), 0 24px 60px -20px var(--copper-glow);
```

### 3.4 微交互（Micro-interactions）

**目标**：让每次点击都有"触觉反馈"的视觉感。

- **按钮**：active 时 `scale(0.97)` + 极短过渡（已有，保留）
- **卡片**：hover 时 border-color 渐变 + shadow 渐入（已有，增强）
- **选项**：选中时加 `check` 图标滑入 + 背景色过渡
- **提交按钮**：加 subtle sheen 扫光（CSS ::before）
- **进度条**：填充时加 `ease-out-expo` + 延迟，让数字"追"进度
- **结果反馈**：答对时绿色脉冲扩散，答错时红色 shake

### 3.5 入场动画节奏（Motion Choreography）

**目标**：从"统一上移"变成"有编排的入场"。

- Hero 区：先标题（0s）→ 大数字（0.08s）→ 图表（0.16s）
- 列表项：stagger 0.05s 递增，但用 3 种缓动交替避免单调
- 新增 `animate-fade-scale`（缩放淡入）用于图标/小元素
- 新增 `animate-slide-fade`（横向滑入淡入）用于导航/标签

### 3.6 底部导航（BottomNav）

**目标**：从"能用"到"精致"。

- 活跃指示器：从顶部线段改为**胶囊背景** + 图标上方小圆点
- 图标 active 时微微上浮 1px + 放大 1.05
- 整体加 `safe-area-bottom` + 顶部 1px 渐变线（不是硬边）
- 背景玻璃感增强：`backdrop-blur-2xl` + 半透明 + 底部光晕

### 3.7 结果反馈（Answer Feedback）

**目标**：让"答对/答错"的瞬间有仪式感。

- 答对：选项背景从中心扩散绿色 + 顶部出现 ✓ 图标弹入
- 答错：错误选项 shake 一次 + 正确选项 gentle pulse
- 提交按钮：按下时进度条从按钮位置"流"出
- 自评（填空/简答）：参考答案区域用 `animate-slide-up` + 高亮边框

### 3.8 完成页（CompletionScreen）

**目标**：让结算页有"成就解锁"的感觉。

- 环形进度条：加外圈 glow（已有 ring-glow，增强）
- 评语文字：用 `font-display` 提升仪式感
- 三项数据：数字用 `font-display` + `tabular-nums`
- 入场：环形先画 → 数字跳变 → 评语上浮 → 数据 stagger

---

## 4. 实施约束

- 不新增第三方依赖
- 不改变任何业务逻辑和数据流
- 不改变文件结构（不拆分/合并组件）
- 保持 6 套配色 + 明暗模式兼容
- 保持 PWA 离线可用（不增加网络资源）
- 单文件不超 1000 行
- 改动后 `npm run check` 必须通过

---

## 5. 改动清单

| 文件 | 改动内容 |
|------|----------|
| `src/index.css` | 氛围背景、字体工具类、阴影变量、新动画、纹理 |
| `src/components/BottomNav.tsx` | 胶囊指示器、图标上浮、渐变顶边 |
| `src/pages/HomePage.tsx` | 大数字用 serif、hero 层次、入场节奏 |
| `src/components/QuestionCard.tsx` | 选项选中动效、结果反馈、按钮质感 |
| `src/components/CompletionScreen.tsx` | 数字用 serif、入场编排、glow 增强 |
