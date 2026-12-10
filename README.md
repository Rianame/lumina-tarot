# 星芒塔罗 · Lumina Tarot

一款 **ins 华丽风** 的纯静态塔罗牌网页应用：输入你想问的问题，选择牌阵，洗牌抽牌、翻牌后由 AI 结合牌面给出结构化解读；未配置 AI 或接口不可用时，自动回退到内置静态牌义解读，离线也能使用。

## ✨ 功能

- **两种牌阵**
  - 每日指引（单张牌 · 当下核心提示）
  - 过去 · 现在 · 未来（三张牌 · 梳理脉络与走向）
- **22 张大阿卡纳**，每张含正位 / 逆位，随机抽取、随机朝向
- **抽牌流程**：输入问题 → 选择牌阵 → 洗牌发牌动画 → 逐张 3D 翻牌 → 输出解读
- **AI 解读**：通用 OpenAI 兼容 Chat Completions 适配器，按「问题 + 牌阵 + 各位置牌名 + 正逆位」请求模型，输出分牌位解读 + 综合建议
- **离线兜底**：未填 Key、接口报错、超时或网络不可用时，使用内置静态牌义生成解读，页面功能完整可用
- **视觉**：深墨丝绒底色、香槟金箔渐变、衬线字体、玻璃拟态、牌背纹样与翻转动画，响应式适配手机
- **零构建依赖**：原生 HTML / CSS / JavaScript，无需打包工具，直接部署静态托管即可

## 📁 目录结构

```
tarot-app/
├── index.html          # 页面入口
├── css/
│   └── style.css       # 华丽风样式与卡牌动画
├── js/
│   ├── data.js         # 22 张大阿卡纳牌组数据、牌阵定义、兜底文案
│   ├── ai.js           # AI 适配器、本地设置存储、离线兜底解读
│   └── app.js          # 抽牌 / 翻牌 / 渲染 / 设置弹窗交互
└── README.md
```

## 🖥 本地预览

无需安装任何依赖，任选一种方式：

```bash
# 方式一：Python
cd tarot-app
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080

# 方式二：Node（如有 npx）
npx serve .
```

也可以直接双击 `index.html` 在浏览器中打开（本地 localStorage 与 fetch 均可用；个别浏览器对 file:// 限制较少，推荐使用本地服务器预览）。

## 🔌 AI 接口配置

点击页面右上角「AI 接口设置」，填写：

| 字段 | 说明 |
| --- | --- |
| 厂商预设 | 豆包 / 火山方舟 Ark、DeepSeek、OpenAI、Gemini 兼容端点，选择后自动填入 Base URL |
| Base URL | OpenAI 兼容接口根地址，例如 `https://api.deepseek.com` |
| 模型名称 | 你在对应平台开通的模型 ID，例如 `deepseek-chat`、`gpt-4o-mini` |
| API Key | 接口密钥，仅保存在当前浏览器的 `localStorage` |

请求格式为标准 OpenAI 兼容接口：`POST {Base URL}/chat/completions`，请求头 `Authorization: Bearer <Key>`，消息体包含 `model` 与 `messages`。其他提供兼容端点的厂商也可直接在「自定义」中填写。

### 预设 Base URL

- 豆包 / 火山方舟 Ark：`https://ark.cn-beijing.volces.com/api/v3`
- DeepSeek：`https://api.deepseek.com`
- OpenAI：`https://api.openai.com/v1`
- Gemini 兼容端点：`https://generativelanguage.googleapis.com/v1beta/openai/`

## 🚀 部署到 GitHub Pages

1. 将本目录代码推送到 GitHub 公开仓库（`main` 分支）。
2. 打开仓库 **Settings → Pages**。
3. **Build and deployment → Source** 选择 `Deploy from a branch`；**Branch** 选择 `main`，目录选择 `/ (root)`，保存。
4. 等待一两分钟，访问仓库主页提示的 Pages 地址（通常为 `https://<用户名>.github.io/<仓库名>/`）即可。

> 若通过自动化工具推送代码时没有 Pages 开关权限，需要在仓库 Settings → Pages 中手动选择 `main` 分支作为发布源。

## ⚠️ 安全提示（务必阅读）

- **API Key 只保存在浏览器 localStorage**，不会写入代码或提交到仓库；但纯静态页面运行在用户浏览器中，Key 对使用该页面的访问者在本地调试环境下可见，**不要在公开或共享设备上长期留存 Key**。
- 本项目代码中 **没有硬编码任何真实 Key**，仓库内也不应提交 Key。
- 正式对外提供服务时，建议增加一个**后端代理服务**：由后端持有 API Key 并转发模型请求，前端只调用自己的代理地址，避免 Key 暴露在前端；同时可在代理层做鉴权、限流与日志。

## 🧭 免责声明

塔罗解读仅用于自我觉察、娱乐与参考，不构成投资、医疗、法律、情感等方面的专业建议；重大决定请结合现实情况与理性判断。
