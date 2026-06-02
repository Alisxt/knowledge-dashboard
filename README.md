# 金渐成与天机奇谈资料库

这是一个可直接部署到 GitHub Pages 的静态资料库页面，数据来自：

- `D:\学习文件\AI\codex\pdf_trading_analysis`
- `D:\baiduyunpan\A-金渐成\pdf` 抽取出的原文
- `D:\学习文件\AI\codex\tianji_qitan_analysis`
- `D:\baiduyunpan\A-天机奇谈\pdf` 抽取出的原文

## 使用

本地预览：

```powershell
python -m http.server 8791
```

然后访问：

```text
http://localhost:8791
```

## 更新数据

当分析目录中的提炼文件或原文 JSONL 更新后，在本目录运行：

```powershell
python .\prepare_data.py
```

会重新生成 `data.js`。`tianji_data.js` 由天机奇谈分析目录生成后复制到本目录。

## 部署

仓库根目录即是静态站点根目录。推送到 GitHub 后，在仓库 `Settings -> Pages` 中选择 `Deploy from a branch`，分支选 `main`，目录选 `/root`。

## 页面内容

- 原文库：搜索和阅读两套资料的 PDF 原文。
- 交易模型：展示金渐成资料中提炼出的宏观周期、仓位、账户体系和 SOP。
- 买卖点：结构化展示精选价格节点。
- 股票群：按 AI 芯片、科技巨头、ETF、医疗、消费防御等分组。
- 内容模型：展示天机奇谈资料中提炼出的关键词、主体案例和风险线索。
- 风险案例：地产股、中国平安、贝壳、特斯拉、铜、地产主体等反面或高风险案例。
