from __future__ import annotations

import csv
import json
import re
from datetime import datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent / "pdf_trading_analysis"
OUT = ROOT / "data.js"


MODEL_FILES = [
    "交易模型与买卖点提炼.md",
    "仓位与现金管理规则.md",
    "宏观环境-资产选择映射.md",
    "错误案例与反面清单.md",
    "账户体系与资产配置.md",
    "交易SOP.md",
]


STOCK_GROUPS = [
    {
        "name": "AI 芯片主线",
        "description": "以英伟达为核心，AMD、博通作为备胎，台积电承接产业链确定性。",
        "members": ["英伟达", "AMD", "博通", "台积电"],
        "rule": "主线强时持有核心，备胎小仓防踏空；上涨后分批降成本。",
    },
    {
        "name": "美股科技巨头",
        "description": "长期成长资产，适合进取型账户和核心权益仓。",
        "members": ["微软", "苹果", "谷歌", "亚马逊", "Meta", "特斯拉"],
        "rule": "跌到节点分层买，涨到节点做低成本；特斯拉需要控制仓位。",
    },
    {
        "name": "宽基 ETF",
        "description": "普通人更容易长期执行的底仓，用于替代复杂选股。",
        "members": ["QQQ", "SPY", "VOO", "IVV", "TQQQ"],
        "rule": "标普/纳指 ETF 可长期定投；杠杆 ETF 只当工具，不长期扛。",
    },
    {
        "name": "医药健康",
        "description": "用于家庭/稳健账户，和科技股波动不完全同步。",
        "members": ["联合健康", "礼来", "默沙东", "诺和诺德", "强生"],
        "rule": "低位加仓，高位降成本；单票仓位要设上限。",
    },
    {
        "name": "消费与高息",
        "description": "防守、分红、守富资产，收益不一定快，但帮助降低组合波动。",
        "members": ["可口可乐", "Costco", "沃尔玛", "麦当劳", "宝洁", "VISA", "伯克希尔", "MO"],
        "rule": "看估值和分红，买入后更多是长期持有和再平衡。",
    },
    {
        "name": "债券现金防御",
        "description": "美债、TLT、BIL 是防守资产，也可在暴跌时变成现金弹药。",
        "members": ["美债", "TLT", "BIL"],
        "rule": "平时吃息，权益暴跌时可回笼资金加仓优质资产。",
    },
    {
        "name": "高波动机会",
        "description": "BTC、ETH、铜、日本股市等更依赖周期和执行纪律。",
        "members": ["BTC/大饼", "ETH/二饼", "铜", "日经/日本股市"],
        "rule": "周期资产要更早落袋，不适合无限持有或重仓扛波动。",
    },
    {
        "name": "A/H 股历史案例",
        "description": "茅台、腾讯是低成本/负成本样板；地产和平安是路径依赖反例。",
        "members": ["茅台", "腾讯", "中国平安", "贝壳", "宁德时代", "中国中免", "地产股"],
        "rule": "好资产可以长期滚，结构性下行板块不要硬抄底。",
    },
]


def read_jsonl(path: Path) -> list[dict]:
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.strip():
            rows.append(json.loads(line))
    return rows


def read_csv_by_suffix(suffix: str) -> list[dict]:
    matches = [p for p in SOURCE.glob("*.csv") if p.name.endswith(suffix)]
    if not matches:
        raise FileNotFoundError(suffix)
    path = matches[0]
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def looks_like_location(line: str) -> bool:
    return 1 <= len(line) <= 6 and re.fullmatch(r"[\u4e00-\u9fff·]+", line) is not None


def should_add_space(prev: str, current: str) -> bool:
    if not prev or not current:
        return False
    return bool(re.match(r"[A-Za-z0-9)]", prev[-1]) and re.match(r"[A-Za-z0-9(]", current[0]))


def prettify_article_text(raw_text: str, title: str) -> str:
    lines = [line.strip() for line in raw_text.splitlines()]
    lines = [line for line in lines if line]

    start = 0
    for idx, line in enumerate(lines[:12]):
        if re.search(r"20\d{2}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}", line):
            start = idx + 1
            break

    if start and start < len(lines) and looks_like_location(lines[start]):
        start += 1

    body_lines = lines[start:] if start else lines
    while body_lines and body_lines[0] in {title, "~", "原创", "金渐成", "金不换", "天玑"}:
        body_lines = body_lines[1:]

    paragraphs: list[str] = []
    current = ""
    end_marks = "。！？!?；;"
    soft_break_marks = "，,、：:"

    for line in body_lines:
        if re.fullmatch(r"[.。…\s]+", line) or line in {"... ...", "……"}:
            if current:
                paragraphs.append(current)
                current = ""
            continue

        if not current:
            current = line
        elif line[0] in "，,。.!！?？；;：:、）)]%":
            current += line
        elif should_add_space(current, line):
            current += " " + line
        else:
            current += line

        if line[-1] in end_marks or (len(current) > 240 and line[-1] in soft_break_marks):
            paragraphs.append(current)
            current = ""

    if current:
        paragraphs.append(current)

    cleaned = "\n\n".join(paragraphs)
    cleaned = re.sub(r"\s+([，。！？；：、）])", r"\1", cleaned)
    cleaned = re.sub(r"([（(])\s+", r"\1", cleaned)
    return cleaned.strip()


def compact_article(row: dict, index: int) -> dict:
    text = re.sub(r"\n{3,}", "\n\n", row["text"]).strip()
    title = row.get("title", row.get("name", ""))
    display_text = prettify_article_text(text, title)
    summary = re.sub(r"\s+", " ", display_text[:260]).strip()
    return {
        "id": index,
        "date": row.get("date", ""),
        "title": title,
        "name": row.get("name", ""),
        "pages": row.get("pages", 0),
        "chars": row.get("chars", len(text)),
        "text": display_text,
        "rawText": text,
        "summary": summary,
    }


def markdown_sections() -> list[dict]:
    sections = []
    for filename in MODEL_FILES:
        path = SOURCE / filename
        if path.exists():
            sections.append(
                {
                    "title": path.stem,
                    "file": filename,
                    "markdown": path.read_text(encoding="utf-8"),
                }
            )
    return sections


def count_mentions(articles: list[dict], members: list[str]) -> int:
    count = 0
    for article in articles:
        haystack = article["title"] + "\n" + article["text"]
        if any(member in haystack for member in members):
            count += 1
    return count


def attach_group_stats(groups: list[dict], articles: list[dict], logs: list[dict], nodes: list[dict]) -> list[dict]:
    result = []
    for group in groups:
        members = group["members"]
        log_count = sum(1 for row in logs if any(member in row.get("标的", "") for member in members))
        node_count = sum(1 for row in nodes if any(member in row.get("标的", "") for member in members))
        item = dict(group)
        item["articleCount"] = count_mentions(articles, members)
        item["logCount"] = log_count
        item["nodeCount"] = node_count
        result.append(item)
    return result


def main() -> None:
    articles = [compact_article(row, idx) for idx, row in enumerate(read_jsonl(SOURCE / "all_text.jsonl"))]
    trade_logs = read_csv_by_suffix("交易日志数据库_精选.csv")
    price_nodes = read_csv_by_suffix("价格节点清单_精选.csv")
    candidate_logs = read_csv_by_suffix("交易日志数据库_候选.csv")
    candidate_nodes = read_csv_by_suffix("价格节点清单_候选.csv")

    data = {
        "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "stats": {
            "articles": len(articles),
            "tradeLogs": len(trade_logs),
            "priceNodes": len(price_nodes),
            "candidateLogs": len(candidate_logs),
            "candidateNodes": len(candidate_nodes),
        },
        "articles": articles,
        "tradeLogs": trade_logs,
        "priceNodes": price_nodes,
        "candidateLogs": candidate_logs,
        "candidateNodes": candidate_nodes,
        "modelSections": markdown_sections(),
        "stockGroups": attach_group_stats(STOCK_GROUPS, articles, trade_logs, price_nodes),
    }
    OUT.write_text("window.TRADING_APP_DATA = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
