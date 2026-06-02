const EMPTY_JJC_DATA = {
  stats: { articles: 0, tradeLogs: 0, priceNodes: 0, candidateLogs: 0 },
  articles: [],
  tradeLogs: [],
  priceNodes: [],
  modelSections: [],
  stockGroups: [],
};

const EMPTY_TIANJI_DATA = {
  generatedAt: "",
  stats: { articles: 0, keywords: 0, caseRows: 0, riskRows: 0, groups: 0 },
  articles: [],
  keywords: [],
  caseRows: [],
  riskRows: [],
  modelSections: [],
  entityGroups: [],
};

const DATA_WARNINGS = [];
const JJC_DATA = window.TRADING_APP_DATA || EMPTY_JJC_DATA;
const TIANJI_DATA = window.TIANJI_APP_DATA || EMPTY_TIANJI_DATA;
if (!window.TRADING_APP_DATA) DATA_WARNINGS.push("金渐成数据文件 data.js 没有加载成功");
if (!window.TIANJI_APP_DATA) DATA_WARNINGS.push("天机奇谈数据文件 tianji_data.js 没有加载成功");

const SOURCES = {
  jjc: {
    data: JJC_DATA,
    mark: "金",
    title: "金渐成交易资料库",
    subtitle: "原文、交易模型、买卖点、股票群与风险案例的本地检索台",
    placeholder: "搜索：英伟达、负成本、金字塔、茅台...",
    modelLabel: "交易模型",
    groupLabel: "股票群",
    riskLabel: "风险案例",
    tabs: [
      ["overview", "⌂", "总览"],
      ["articles", "¶", "原文库"],
      ["models", "◇", "交易模型"],
      ["points", "↕", "买卖点"],
      ["groups", "▦", "股票群"],
      ["risks", "!", "风险案例"],
    ],
  },
  tianji: {
    data: TIANJI_DATA,
    mark: "机",
    title: "天机奇谈地产资料库",
    subtitle: "原文、内容模型、关键词、主体案例与风险线索的本地检索台",
    placeholder: "搜索：万科、碧桂园、现金流、房价、厦门...",
    modelLabel: "内容模型",
    groupLabel: "主体群",
    riskLabel: "风险线索",
    tabs: [
      ["overview", "⌂", "总览"],
      ["articles", "¶", "原文库"],
      ["models", "◇", "内容模型"],
      ["keywords", "钥", "关键词"],
      ["cases", "案", "案例库"],
      ["groups", "▦", "主体群"],
      ["risks", "!", "风险线索"],
    ],
  },
};

const state = {
  source: "jjc",
  view: "overview",
  query: "",
  searchFocused: false,
  year: "all",
  sort: "desc",
  selectedArticleIds: {
    jjc: SOURCES.jjc.data.articles.length ? SOURCES.jjc.data.articles[SOURCES.jjc.data.articles.length - 1].id : 0,
    tianji: SOURCES.tianji.data.articles.length ? SOURCES.tianji.data.articles[SOURCES.tianji.data.articles.length - 1].id : 0,
  },
  pointsFilter: "all",
  pointsQuery: "",
  keywordCategory: "all",
  caseQuery: "",
  riskFilter: "all",
};

const els = {
  title: document.getElementById("appTitle"),
  subtitle: document.getElementById("appSubtitle"),
  brandMark: document.querySelector(".brand-mark"),
  search: document.getElementById("searchInput"),
  clearSearch: document.getElementById("clearSearch"),
  statsRow: document.getElementById("statsRow"),
  tabs: document.getElementById("tabs"),
  articleCount: document.getElementById("articleCount"),
  articleList: document.getElementById("articleList"),
  yearFilter: document.getElementById("yearFilter"),
  articleSort: document.getElementById("articleSort"),
};

function data() {
  return SOURCES[state.source].data;
}

function sourceConfig() {
  return SOURCES[state.source];
}

function normalize(text) {
  return String(text || "").toLowerCase();
}

function containsQuery(obj, query) {
  if (!query) return true;
  return normalize(JSON.stringify(obj)).includes(normalize(query));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function highlight(value) {
  const text = escapeHtml(value);
  if (!state.query) return text;
  const q = state.query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(q, "gi"), (match) => `<mark>${match}</mark>`);
}

function mdToHtml(md) {
  const lines = String(md || "").split(/\r?\n/);
  let html = "";
  let inTable = false;
  let inList = false;

  function closeBlocks() {
    if (inTable) {
      html += "</tbody></table></div>";
      inTable = false;
    }
    if (inList) {
      html += "</ul>";
      inList = false;
    }
  }

  for (const line of lines) {
    const raw = line.trim();
    if (!raw) {
      closeBlocks();
      continue;
    }
    if (/^\|.+\|$/.test(raw)) {
      if (/^\|\s*-+/.test(raw)) continue;
      const cells = raw.split("|").slice(1, -1).map((cell) => escapeHtml(cell.trim()));
      if (!inTable) {
        closeBlocks();
        html += '<div class="table-wrap"><table><tbody>';
        inTable = true;
      }
      html += `<tr>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`;
      continue;
    }
    if (raw.startsWith("- ")) {
      if (!inList) {
        closeBlocks();
        html += "<ul>";
        inList = true;
      }
      html += `<li>${escapeHtml(raw.slice(2))}</li>`;
      continue;
    }
    closeBlocks();
    if (raw.startsWith("# ")) html += `<h1>${escapeHtml(raw.slice(2))}</h1>`;
    else if (raw.startsWith("## ")) html += `<h2>${escapeHtml(raw.slice(3))}</h2>`;
    else if (raw.startsWith("### ")) html += `<h3>${escapeHtml(raw.slice(4))}</h3>`;
    else html += `<p>${escapeHtml(raw)}</p>`;
  }
  closeBlocks();
  return html;
}

function stat(label, value, icon, tone = "") {
  return `
    <div class="stat ${tone}">
      <span class="stat-icon" aria-hidden="true">${icon}</span>
      <b>${value}</b>
      <span>${label}</span>
      <small>${statHint(label)}</small>
    </div>`;
}

function statHint(label) {
  const hints = {
    "PDF 原文": "当前资料源",
    "精选交易日志": "人工归并",
    "精选价格节点": "核心节点",
    "自动候选日志": "查漏候选",
    "股票群": "资产分组",
    "关键词": "重新提炼",
    "主体案例": "事件样本",
    "风险线索": "上下文信号",
    "主体群": "案例分组",
  };
  return hints[label] || "当前统计";
}

function renderTabs() {
  els.tabs.innerHTML = sourceConfig()
    .tabs.map(([view, icon, label]) => `<button class="tab ${state.view === view ? "active" : ""}" data-view="${view}" data-icon="${icon}">${label}</button>`)
    .join("");
}

function setSourceChrome() {
  const config = sourceConfig();
  els.title.textContent = config.title;
  els.subtitle.textContent = config.subtitle;
  els.brandMark.textContent = config.mark;
  els.search.placeholder = config.placeholder;
  document.title = `${config.title}｜统一资料库`;
  document.querySelectorAll(".source-tab").forEach((button) => {
    button.classList.toggle("active", button.dataset.source === state.source);
  });
  document.body.dataset.source = state.source;
}

function setActiveTab(viewName) {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === viewName);
  });
}

function resetTransientFilters() {
  state.query = "";
  state.searchFocused = false;
  state.year = "all";
  state.pointsFilter = "all";
  state.pointsQuery = "";
  state.keywordCategory = "all";
  state.caseQuery = "";
  state.riskFilter = "all";
  els.search.value = "";
}

function switchSource(source) {
  if (!SOURCES[source] || state.source === source) return;
  state.source = source;
  state.view = "overview";
  resetTransientFilters();
  setSourceChrome();
  setupFilters();
  renderAll();
}

function renderStats() {
  const d = data();
  if (state.source === "jjc") {
    els.statsRow.innerHTML = [
      stat("PDF 原文", d.stats.articles, "文", "blue"),
      stat("精选交易日志", d.stats.tradeLogs, "志", "green"),
      stat("精选价格节点", d.stats.priceNodes, "点", "amber"),
      stat("自动候选日志", d.stats.candidateLogs, "候", "violet"),
      stat("股票群", d.stockGroups.length, "群", "rose"),
    ].join("");
    return;
  }

  els.statsRow.innerHTML = [
    stat("PDF 原文", d.stats.articles, "文", "blue"),
    stat("关键词", d.stats.keywords, "钥", "green"),
    stat("主体案例", d.stats.caseRows, "案", "amber"),
    stat("风险线索", d.stats.riskRows, "险", "rose"),
    stat("主体群", d.stats.groups, "群", "violet"),
  ].join("");
}

function hotSearchTerms() {
  if (state.source === "tianji") {
    return data().keywords.slice(0, 10).map((row) => row["关键词"]);
  }
  return ["英伟达", "微软", "金字塔买入", "负成本", "茅台", "腾讯", "联合健康", "BTC", "台积电", "美联储"];
}

function crossSearchResults(query) {
  if (!query) return [];
  return Object.entries(SOURCES).flatMap(([sourceKey, config]) => {
    return config.data.articles
      .filter((article) => containsQuery(article, query))
      .slice(0, 4)
      .map((article) => ({
        sourceKey,
        sourceName: sourceKey === "jjc" ? "金渐成" : "天机奇谈",
        id: article.id,
        date: article.date,
        title: article.title,
      }));
  });
}

function renderSearchPanel() {
  const panel = document.getElementById("searchPanel");
  if (!panel) return;
  const show = state.searchFocused || state.query;
  if (!show) {
    panel.innerHTML = "";
    panel.hidden = true;
    return;
  }
  const crossResults = crossSearchResults(state.query).slice(0, 8);
  panel.hidden = false;
  panel.innerHTML = `
    <div class="search-panel-section">
      <strong>${state.query ? "全库匹配" : "热门关键词"}</strong>
      <div class="search-chip-row">
        ${hotSearchTerms()
          .slice(0, 10)
          .map((term) => `<button class="search-chip" data-search="${escapeHtml(term)}">${escapeHtml(term)}</button>`)
          .join("")}
      </div>
    </div>
    ${
      state.query
        ? `<div class="search-panel-section">
          <strong>跨库结果</strong>
          ${
            crossResults.length
              ? crossResults
                  .map(
                    (item) => `
              <button class="search-result" data-source-open="${item.sourceKey}" data-open-article="${item.id}">
                <span>${item.sourceName} · ${escapeHtml(item.date)}</span>
                <b>${highlight(item.title)}</b>
              </button>`
                  )
                  .join("")
              : `<div class="empty small">暂无跨库匹配</div>`
          }
        </div>`
        : ""
    }
  `;
}

function articleSummary(article) {
  const text = article.summary || article.text || "";
  return String(text).replace(/\s+/g, " ").slice(0, 72);
}

function sourceBadgeText() {
  return state.source === "jjc" ? "金渐成" : "天机";
}

function setupFilters() {
  const years = Array.from(new Set(data().articles.map((a) => a.date.slice(0, 4)).filter(Boolean))).sort();
  els.yearFilter.innerHTML = `<option value="all">全部年份</option>${years
    .map((year) => `<option value="${year}" ${state.year === year ? "selected" : ""}>${year}</option>`)
    .join("")}`;
  els.articleSort.value = state.sort;
}

function filteredArticles() {
  let rows = data().articles.filter((article) => {
    const yearOk = state.year === "all" || article.date.startsWith(state.year);
    return yearOk && containsQuery(article, state.query);
  });
  rows = rows.sort((a, b) => (state.sort === "desc" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)));
  return rows;
}

function selectedArticle() {
  return data().articles.find((item) => item.id === state.selectedArticleIds[state.source]) || data().articles[0];
}

function renderArticleList() {
  const rows = filteredArticles();
  els.articleCount.textContent = `${rows.length}/${data().articles.length}`;
  if (!rows.length) {
    els.articleList.innerHTML = `<div class="empty">没有匹配文章</div>`;
    return;
  }
  els.articleList.innerHTML = rows
    .map((article) => {
      const tail = state.source === "tianji" && article.keywords ? escapeHtml(article.keywords) : escapeHtml(articleSummary(article));
      return `
      <button class="article-item ${article.id === state.selectedArticleIds[state.source] ? "active" : ""}" data-id="${article.id}" title="${escapeHtml(articleSummary(article))}">
        <span class="article-line"><span class="article-date">${escapeHtml(article.date)}</span><span class="article-source-badge">${sourceBadgeText()}</span></span>
        <strong>${highlight(article.title)}</strong>
        <span class="article-summary">${tail}</span>
      </button>`;
    })
    .join("");
}

function articleTextHtml(text) {
  const paragraphs = String(text || "")
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (!paragraphs.length) return `<p class="empty">暂无正文</p>`;
  return paragraphs.map((paragraph) => `<p>${highlight(paragraph)}</p>`).join("");
}

function renderArticlesView() {
  const allRows = filteredArticles();
  const article = selectedArticle();
  const currentIndex = allRows.findIndex((item) => item.id === article.id);
  const prevArticle = currentIndex > 0 ? allRows[currentIndex - 1] : null;
  const nextArticle = currentIndex >= 0 && currentIndex < allRows.length - 1 ? allRows[currentIndex + 1] : null;
  const keywordTags =
    state.source === "tianji" && article.keywords
      ? `<div class="tag-row article-keywords">${String(article.keywords)
          .split("；")
          .filter(Boolean)
          .map((keyword) => `<button class="tag" data-search="${escapeHtml(keyword)}">${escapeHtml(keyword)}</button>`)
          .join("")}</div>`
      : "";

  document.getElementById("articlesView").innerHTML = `
    <section class="reader-card">
      <div class="reader-head">
        <div>
          <span class="reader-kicker">原文详情</span>
          <h2>${escapeHtml(article.title)}</h2>
          <p>${state.source === "tianji" ? `当前筛选命中 ${allRows.length} 篇；关键词：${escapeHtml(article.keywords || "暂无")}` : `当前筛选命中 ${allRows.length} 篇，左侧列表选择文章后会在这里阅读全文。`}</p>
        </div>
        <div class="reader-actions">
          ${prevArticle ? `<button class="mini-button" data-open-article="${prevArticle.id}">上一篇</button>` : ""}
          ${nextArticle ? `<button class="mini-button" data-open-article="${nextArticle.id}">下一篇</button>` : ""}
          <button class="mini-button primary" data-copy-article="true">复制原文</button>
        </div>
      </div>
      <article class="article-detail article-reader">
        <div class="article-meta">${escapeHtml(article.date)} · ${escapeHtml(article.name)} · ${article.pages} 页 · ${article.chars} 字</div>
        ${keywordTags}
        <div class="article-text">${articleTextHtml(article.text)}</div>
      </article>
    </section>
    ${
      allRows.length && currentIndex === -1
        ? `<div class="reader-note">当前打开的文章不在筛选结果内；清空搜索或年份筛选可在左侧重新定位。</div>`
        : ""
    }
    ${
      allRows.length
        ? `<div class="related-strip">
          <div class="related-head">
            <strong>同筛选文章</strong>
            <span>${currentIndex >= 0 ? currentIndex + 1 : "-"} / ${allRows.length}</span>
          </div>
          <div class="related-list">
            ${allRows
              .slice(Math.max(0, currentIndex - 2), currentIndex >= 0 ? currentIndex + 3 : 5)
              .map(
                (item) => `
              <button class="related-item ${item.id === article.id ? "active" : ""}" data-open-article="${item.id}">
                <span>${escapeHtml(item.date)}</span>
                <strong>${highlight(item.title)}</strong>
              </button>`
              )
              .join("")}
          </div>
        </div>`
        : ""
    }
  `;
}

function renderOverview() {
  if (state.source === "jjc") return renderJjcOverview();
  return renderTianjiOverview();
}

function dataWarningHtml() {
  if (!DATA_WARNINGS.length) return "";
  return `<div class="reader-note">${DATA_WARNINGS.map(escapeHtml).join("；")}。请刷新页面或检查数据文件是否存在。</div>`;
}

function renderJjcOverview() {
  const d = data();
  const view = document.getElementById("overviewView");
  if (!d.articles.length) {
    view.innerHTML = `${dataWarningHtml()}<div class="empty">没有读取到金渐成数据。</div>`;
    return;
  }
  const latest = d.articles[d.articles.length - 1];
  const topGroups = [...d.stockGroups].sort((a, b) => b.articleCount - a.articleCount).slice(0, 4);
  view.innerHTML = `
    ${dataWarningHtml()}
    <div class="section-title">
      <div>
        <h2>金渐成总览</h2>
        <p>从 ${d.stats.articles} 篇原文里把交易体系拆成模型、节点、标的群和反面案例。</p>
      </div>
      <span class="result-count">数据生成 ${escapeHtml(d.generatedAt || "未记录")}</span>
    </div>
    <div class="grid-2">
      <div class="card">
        <h3><span class="card-icon">策</span>核心操作系统</h3>
        <p>美元潮汐判断方向，龙头资产定义池子，金字塔买入，倒金字塔卖出，最终把仓位做成低成本/负成本。</p>
        <div class="tag-row">
          <span class="tag">宏观周期</span><span class="tag buy">金字塔买入</span><span class="tag sell">分批减仓</span><span class="tag">负成本</span>
        </div>
      </div>
      <div class="card">
        <h3><span class="card-icon amber">新</span>最新文章</h3>
        <p><strong>${escapeHtml(latest.date)} · ${escapeHtml(latest.title)}</strong></p>
        <p class="card-summary">${escapeHtml(articleSummary(latest))}</p>
        <div class="tag-row"><button class="mini-button" data-open-article="${latest.id}">查看原文</button></div>
      </div>
    </div>
    <div class="section-title sub"><h2>高频股票群</h2></div>
    <div class="grid-2">
      ${topGroups
        .map(
          (group) => `
        <div class="group-card">
          <h3><span class="card-icon green">群</span>${escapeHtml(group.name)}</h3>
          <p>${escapeHtml(group.description)}</p>
          <div class="tag-row">${group.members.map((m) => `<button class="tag" data-search="${escapeHtml(m)}">${escapeHtml(m)}</button>`).join("")}</div>
          <div class="card-foot">${group.articleCount} 篇原文 · ${group.nodeCount} 个节点</div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

function topKeywords(limit = 18) {
  return data().keywords.slice(0, limit);
}

function renderTianjiOverview() {
  const d = data();
  const view = document.getElementById("overviewView");
  if (!d.articles.length) {
    view.innerHTML = `${dataWarningHtml()}<div class="empty">没有读取到天机奇谈数据。</div>`;
    return;
  }
  const topGroups = [...d.entityGroups].sort((a, b) => b.articleCount - a.articleCount).slice(0, 4);
  view.innerHTML = `
    ${dataWarningHtml()}
    <div class="section-title">
      <div>
        <h2>天机奇谈总览</h2>
        <p>从 ${d.stats.articles} 篇原文里拆出关键词、主体案例、风险线索和地产行业内容模型。</p>
      </div>
      <span class="result-count">数据生成 ${escapeHtml(d.generatedAt || "未记录")}</span>
    </div>
    <div class="grid-2">
      <div class="card">
        <h3><span class="card-icon">模</span>内容模型</h3>
        <p>主体是谁、发生什么事件、对应哪类风险、处在什么周期，再回到现金流、成交价、治理和政策环境。</p>
        <div class="tag-row">
          <span class="tag">主体</span><span class="tag buy">事件</span><span class="tag sell">风险</span><span class="tag">周期</span>
        </div>
      </div>
      <div class="card">
        <h3><span class="card-icon amber">热</span>高频关键词</h3>
        <div class="keyword-cloud small">
          ${topKeywords(14)
            .map((row) => keywordPill(row))
            .join("")}
        </div>
      </div>
    </div>
    <div class="section-title sub"><h2>主体群</h2></div>
    <div class="grid-2">
      ${topGroups
        .map(
          (group) => `
        <div class="group-card">
          <h3><span class="card-icon green">群</span>${escapeHtml(group.name)}</h3>
          <p>${escapeHtml(group.description)}</p>
          <div class="tag-row">${group.members.map((member) => `<button class="tag" data-search="${escapeHtml(member)}">${escapeHtml(member)}</button>`).join("")}</div>
          <div class="card-foot">${group.articleCount} 篇原文 · ${group.caseCount} 条案例 · ${group.riskCount} 条风险</div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

function keywordPill(row) {
  const count = Number(row["出现文章数"] || 0);
  const hotClass = count >= 130 ? "hot" : count >= 80 ? "warm" : "";
  return `<button class="keyword-pill ${hotClass}" data-search="${escapeHtml(row["关键词"])}" style="--weight:${Math.min(1.35, 0.9 + count / 260)}">${highlight(row["关键词"])}<span>${row["出现文章数"]}</span></button>`;
}

function renderModels() {
  document.getElementById("modelsView").innerHTML = `
    <div class="section-title"><div><h2>${escapeHtml(sourceConfig().modelLabel)}</h2><p>来自 Markdown 提炼文件，保留原有层级和表格。</p></div></div>
    ${data()
      .modelSections.filter((section) => containsQuery(section, state.query))
      .map(
        (section) => `
        <section class="card markdown">
          <h3><span class="card-icon">模</span>${escapeHtml(section.title)}</h3>
          ${mdToHtml(section.markdown)}
        </section>`
      )
      .join("")}
  `;
}

function statusClass(text) {
  if (/触发|执行|成交|持仓/.test(text)) return "done";
  if (/计划|未触发|观察/.test(text)) return "plan";
  if (/清仓|卖|减仓/.test(text)) return "sell";
  return "";
}

function renderPoints() {
  const d = data();
  const statuses = Array.from(new Set(d.priceNodes.map((row) => row["状态"]).filter(Boolean)));
  const rows = d.priceNodes.filter((row) => {
    const filterOk = state.pointsFilter === "all" || row["状态"] === state.pointsFilter;
    const queryOk = containsQuery(row, state.pointsQuery || state.query);
    return filterOk && queryOk;
  });
  document.getElementById("pointsView").innerHTML = `
    <div class="section-title"><div><h2>买卖点</h2><p>精选价格节点，区分已执行、计划、未触发和观察。</p></div><span class="result-count">${rows.length}/${d.priceNodes.length}</span></div>
    <div class="toolbar">
      <input id="pointsQuery" type="search" value="${escapeHtml(state.pointsQuery)}" placeholder="筛选标的/价格/备注">
      <select id="pointsFilter">
        <option value="all">全部状态</option>
        ${statuses.map((s) => `<option value="${escapeHtml(s)}" ${state.pointsFilter === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
      </select>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>标的</th><th>动作</th><th>价格/区间</th><th>状态</th><th>备注</th><th>来源</th></tr></thead>
        <tbody>
          ${rows
            .map(
              (row) => `
            <tr>
              <td>${highlight(row["标的"])}</td>
              <td>${highlight(row["方向/动作"])}</td>
              <td>${highlight(row["价格/区间"])}</td>
              <td><span class="tag ${statusClass(row["状态"])}">${escapeHtml(row["状态"])}</span></td>
              <td>${highlight(row["备注"])}</td>
              <td><button class="mini-button" data-source-file="${escapeHtml(row["来源文件"])}">${escapeHtml(row["来源文件"])}</button></td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function keywordCategories() {
  return Array.from(new Set(data().keywords.map((row) => row["类别"]).filter(Boolean))).sort();
}

function renderKeywords() {
  const d = data();
  const categories = keywordCategories();
  const rows = d.keywords.filter((row) => {
    const categoryOk = state.keywordCategory === "all" || row["类别"] === state.keywordCategory;
    return categoryOk && containsQuery(row, state.query);
  });
  document.getElementById("keywordsView").innerHTML = `
    <div class="section-title"><div><h2>关键词</h2><p>按出现文章数排序，点击关键词会进入全局搜索。</p></div><span class="result-count">${rows.length}/${d.keywords.length}</span></div>
    <div class="toolbar">
      <select id="keywordCategory">
        <option value="all">全部类别</option>
        ${categories.map((category) => `<option value="${escapeHtml(category)}" ${state.keywordCategory === category ? "selected" : ""}>${escapeHtml(category)}</option>`).join("")}
      </select>
    </div>
    <div class="keyword-cloud">
      ${rows
        .map(
          (row) => `
        ${keywordPill(row)}`
        )
        .join("")}
    </div>
    <div class="table-wrap keyword-table">
      <table>
        <thead><tr><th>关键词</th><th>类别</th><th>文章数</th><th>次数</th><th>样例文章</th></tr></thead>
        <tbody>
          ${rows
            .map(
              (row) => `
            <tr>
              <td><button class="link-button" data-search="${escapeHtml(row["关键词"])}">${highlight(row["关键词"])}</button></td>
              <td>${escapeHtml(row["类别"])}</td>
              <td>${row["出现文章数"]}</td>
              <td>${row["出现次数"]}</td>
              <td>${highlight(row["样例文章"])}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderCases() {
  const d = data();
  const rows = d.caseRows.filter((row) => containsQuery(row, state.caseQuery || state.query)).slice(0, 500);
  document.getElementById("casesView").innerHTML = `
    <div class="section-title"><div><h2>案例库</h2><p>主体-事件-关键词-摘要，适合从企业或城市反查文章。</p></div><span class="result-count">${rows.length}/${d.caseRows.length}</span></div>
    <div class="toolbar">
      <input id="caseQuery" type="search" value="${escapeHtml(state.caseQuery)}" placeholder="筛选主体/事件/关键词">
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>日期</th><th>主体</th><th>事件</th><th>关键词</th><th>摘要</th><th>来源</th></tr></thead>
        <tbody>
          ${rows
            .map(
              (row) => `
            <tr>
              <td>${escapeHtml(row["日期"])}</td>
              <td><button class="link-button" data-search="${escapeHtml(row["主体"])}">${highlight(row["主体"])}</button></td>
              <td><span class="tag">${highlight(row["动作/事件"])}</span></td>
              <td>${highlight(row["关键词"])}</td>
              <td>${highlight(row["摘要"])}</td>
              <td><button class="mini-button" data-source-file="${escapeHtml(row["来源文件"])}">打开原文</button></td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderGroups() {
  if (state.source === "jjc") return renderJjcGroups();
  return renderTianjiGroups();
}

function renderJjcGroups() {
  const d = data();
  document.getElementById("groupsView").innerHTML = `
    <div class="section-title"><div><h2>股票群</h2><p>按交易体系和资产角色分组，点击成员会进入全局搜索。</p></div></div>
    <div class="grid-2">
      ${d.stockGroups
        .filter((group) => containsQuery(group, state.query))
        .map(
          (group) => `
        <div class="group-card">
          <h3><span class="card-icon green">群</span>${escapeHtml(group.name)}</h3>
          <p>${escapeHtml(group.description)}</p>
          <p>${escapeHtml(group.rule)}</p>
          <div class="tag-row">${group.members.map((member) => `<button class="tag" data-search="${escapeHtml(member)}">${escapeHtml(member)}</button>`).join("")}</div>
          <div class="card-foot">${group.articleCount} 篇原文 · ${group.logCount} 条日志 · ${group.nodeCount} 个节点</div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

function renderTianjiGroups() {
  const d = data();
  document.getElementById("groupsView").innerHTML = `
    <div class="section-title"><div><h2>主体群</h2><p>按主体、风险、周期、城市和宏观变量分组；点击成员会进入全局搜索。</p></div></div>
    <div class="grid-2">
      ${d.entityGroups
        .filter((group) => containsQuery(group, state.query))
        .map(
          (group) => `
        <div class="group-card">
          <h3><span class="card-icon green">群</span>${escapeHtml(group.name)}</h3>
          <p>${escapeHtml(group.description)}</p>
          <p>${escapeHtml(group.rule)}</p>
          <div class="tag-row">${group.members.map((member) => `<button class="tag" data-search="${escapeHtml(member)}">${escapeHtml(member)}</button>`).join("")}</div>
          <div class="card-foot">${group.articleCount} 篇原文 · ${group.caseCount} 条案例 · ${group.riskCount} 条风险</div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

function renderRisks() {
  if (state.source === "jjc") return renderJjcRisks();
  return renderTianjiRisks();
}

function renderJjcRisks() {
  const riskRows = data().tradeLogs.filter((row) => /地产|平安|贝壳|特斯拉|铜|反面|清仓|路径|风险|做空/.test(JSON.stringify(row)));
  document.getElementById("risksView").innerHTML = `
    <div class="section-title"><div><h2>风险案例</h2><p>把“不能做什么”单独拎出来，很多时候这比买点更重要。</p></div><span class="result-count">${riskRows.length}</span></div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>日期</th><th>标的</th><th>动作</th><th>节点/价格</th><th>逻辑</th><th>来源</th></tr></thead>
        <tbody>
          ${riskRows
            .filter((row) => containsQuery(row, state.query))
            .map(
              (row) => `
            <tr>
              <td>${row["日期"]}</td>
              <td>${highlight(row["标的"])}</td>
              <td>${highlight(row["动作"])}</td>
              <td>${highlight(row["价格/节点"])}</td>
              <td>${highlight(row["操作逻辑"])}</td>
              <td><button class="mini-button" data-source-file="${escapeHtml(row["来源文件"])}">${escapeHtml(row["来源文件"])}</button></td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function riskTypes() {
  return Array.from(new Set(data().riskRows.map((row) => row["风险类型"].split(" / ")[0]).filter(Boolean))).sort();
}

function renderTianjiRisks() {
  const d = data();
  const types = riskTypes();
  const rows = d.riskRows
    .filter((row) => {
      const typeOk = state.riskFilter === "all" || row["风险类型"].startsWith(state.riskFilter);
      return typeOk && containsQuery(row, state.query);
    })
    .slice(0, 500);
  document.getElementById("risksView").innerHTML = `
    <div class="section-title"><div><h2>风险线索</h2><p>风险线索是上下文信号，不等于最终事实结论，适合做复盘入口。</p></div><span class="result-count">${rows.length}/${d.riskRows.length}</span></div>
    <div class="toolbar">
      <select id="riskFilter">
        <option value="all">全部风险</option>
        ${types.map((type) => `<option value="${escapeHtml(type)}" ${state.riskFilter === type ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}
      </select>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>日期</th><th>风险类型</th><th>涉及主体</th><th>关键词</th><th>摘要</th><th>来源</th></tr></thead>
        <tbody>
          ${rows
            .map(
              (row) => `
            <tr>
              <td>${escapeHtml(row["日期"])}</td>
              <td><span class="tag sell">${highlight(row["风险类型"])}</span></td>
              <td>${highlight(row["涉及主体"])}</td>
              <td>${highlight(row["关键词"])}</td>
              <td>${highlight(row["摘要"])}</td>
              <td><button class="mini-button" data-source-file="${escapeHtml(row["来源文件"])}">打开原文</button></td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderCurrentView() {
  const availableViews = sourceConfig().tabs.map(([view]) => view);
  if (!availableViews.includes(state.view)) state.view = "overview";
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  document.getElementById(`${state.view}View`).classList.add("active");
  document.body.classList.toggle("overview-mode", state.view === "overview");
  renderTabs();
  if (state.view === "overview") renderOverview();
  if (state.view === "articles") renderArticlesView();
  if (state.view === "models") renderModels();
  if (state.view === "points") renderPoints();
  if (state.view === "keywords") renderKeywords();
  if (state.view === "cases") renderCases();
  if (state.view === "groups") renderGroups();
  if (state.view === "risks") renderRisks();
}

function renderAll() {
  renderStats();
  renderTabs();
  renderArticleList();
  renderCurrentView();
  renderSearchPanel();
}

function openArticle(id) {
  state.selectedArticleIds[state.source] = Number(id);
  state.view = "articles";
  setActiveTab("articles");
  renderArticleList();
  renderCurrentView();
}

function openArticleInSource(source, id) {
  if (SOURCES[source]) {
    state.source = source;
    setSourceChrome();
    setupFilters();
  }
  openArticle(id);
}

function openSourceFile(filename) {
  const article = data().articles.find((item) => item.name === filename);
  if (article) openArticle(article.id);
}

document.addEventListener("click", async (event) => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.classList.contains("source-tab")) {
    switchSource(target.dataset.source);
    return;
  }
  if (target.classList.contains("tab")) {
    state.view = target.dataset.view;
    setActiveTab(state.view);
    renderCurrentView();
  }
  if (target.dataset.copyArticle) {
    const article = selectedArticle();
    if (!article) return;
    await navigator.clipboard.writeText(article.text);
    target.textContent = "已复制";
    window.setTimeout(() => (target.textContent = "复制原文"), 1200);
  }
  if (target.dataset.id) openArticle(target.dataset.id);
  if (target.dataset.sourceOpen && target.dataset.openArticle) {
    openArticleInSource(target.dataset.sourceOpen, target.dataset.openArticle);
    return;
  }
  if (target.dataset.openArticle) openArticle(target.dataset.openArticle);
  if (target.dataset.sourceFile) openSourceFile(target.dataset.sourceFile);
  if (target.dataset.search) {
    state.query = target.dataset.search;
    els.search.value = state.query;
    renderAll();
  }
});

document.addEventListener("input", (event) => {
  if (event.target === els.search) {
    state.query = event.target.value.trim();
    renderAll();
  }
  if (event.target && event.target.id === "pointsQuery") {
    state.pointsQuery = event.target.value.trim();
    renderPoints();
  }
  if (event.target && event.target.id === "caseQuery") {
    state.caseQuery = event.target.value.trim();
    renderCases();
  }
});

document.addEventListener("change", (event) => {
  if (event.target === els.yearFilter) {
    state.year = event.target.value;
    renderArticleList();
    if (state.view === "articles") renderArticlesView();
  }
  if (event.target === els.articleSort) {
    state.sort = event.target.value;
    renderArticleList();
    if (state.view === "articles") renderArticlesView();
  }
  if (event.target && event.target.id === "pointsFilter") {
    state.pointsFilter = event.target.value;
    renderPoints();
  }
  if (event.target && event.target.id === "keywordCategory") {
    state.keywordCategory = event.target.value;
    renderKeywords();
  }
  if (event.target && event.target.id === "riskFilter") {
    state.riskFilter = event.target.value;
    renderRisks();
  }
});

els.clearSearch.addEventListener("click", () => {
  state.query = "";
  state.pointsQuery = "";
  state.caseQuery = "";
  els.search.value = "";
  renderAll();
});

els.search.addEventListener("focus", () => {
  state.searchFocused = true;
  renderSearchPanel();
});

document.addEventListener("click", (event) => {
  if (event.target.closest(".global-search-wrap")) {
    state.searchFocused = true;
    renderSearchPanel();
    return;
  }
  if (event.target.closest(".search-panel")) return;
  state.searchFocused = false;
  renderSearchPanel();
});

setSourceChrome();
setupFilters();
renderAll();
