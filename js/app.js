/*
 * 归物 · 校园失物招领 —— 页面交互与渲染。
 *
 * 结构：
 *   - core.js  纯函数（检索、筛选、校验、状态流转）
 *   - data.js  演示数据 + localStorage store
 *   - icons.js 内联 SVG 图标
 *   - app.js   路由、页面模板、事件、剪贴板、图片压缩、状态更新
 */
(function () {
  "use strict";

  var CORE = window.GuiWuCore;
  var DATA = window.GuiWuData;
  var UI = window.GuiWuIcons;
  if (!CORE || !DATA || !UI) {
    throw new Error("归物脚本加载顺序错误：请先加载 core.js / data.js / icons.js");
  }

  var icon = UI.icon;
  var esc = CORE.escapeHtml;

  var storage;
  try {
    storage = window.localStorage;
    storage.getItem("__guiwu_probe__");
    storage.removeItem("__guiwu_probe__");
  } catch (error) {
    storage = {
      _data: {},
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(this._data, key) ? this._data[key] : null; },
      setItem: function (key, value) { this._data[key] = String(value); },
      removeItem: function (key) { delete this._data[key]; },
    };
  }

  var store = DATA.createStore(storage);
  var ownerId = DATA.getOrCreateOwnerId(storage);

  var els = {
    header: document.getElementById("site-header"),
    view: document.getElementById("view"),
    footer: document.getElementById("site-footer"),
    mobileNav: document.getElementById("mobile-nav"),
    toast: document.getElementById("toast"),
    modalRoot: document.getElementById("modal-root"),
  };

  var CATEGORY_ICON = {
    card: "card",
    keys: "keys",
    bottle: "bottle",
    umbrella: "umbrella",
    headphones: "headphones",
    book: "book",
    electronics: "electronics",
    other: "other",
  };

  var SEARCH_HISTORY_KEY = "guiwu.search.history.v1";
  var state = {
    view: "home",
    type: "all",
    category: "all",
    location: "all",
    status: "all",
    sort: "open-first",
    query: "",
    imageDraft: "",
    lastFocused: null,
    lastRouteKey: "",
    warnedRecovered: false,
  };

  var toastTimer = null;

  // ------------------------------------------------------------------ 通用工具
  function itemHref(item) {
    return "#/detail/" + encodeURIComponent(item.id);
  }

  function safeDecode(value) {
    try { return decodeURIComponent(value); } catch (error) { return value; }
  }

  function typeBadge(item) {
    return '<span class="badge badge-type type-' + esc(item.type) + '">' + esc(CORE.typeLabel(item.type)) + "</span>";
  }

  function statusBadge(item) {
    return '<span class="badge badge-status status-' + esc(item.status) + '">' + esc(CORE.statusLabel(item)) + "</span>";
  }

  function emptyStateHtml(title, text, actions) {
    return '<div class="empty-state"><div class="empty-icon">' + icon("inbox", 34) +
      "</div><h3>" + esc(title) + "</h3><p>" + esc(text) + "</p><div class=\"empty-actions\">" +
      (actions || "") + "</div></div>";
  }

  function itemCoverHtml(item) {
    var inner = item.image
      ? '<img class="cover-img" src="' + esc(item.image) + '" alt="' + esc(item.title) + '">'
      : '<div class="cover-placeholder">' + icon(CATEGORY_ICON[item.category] || "other", 64) + "</div>";
    return '<a class="item-cover cat-' + esc(item.category) + '" href="' + itemHref(item) +
      '" aria-label="查看 ' + esc(item.title) + '">' + inner + typeBadge(item) + statusBadge(item) + "</a>";
  }

  function itemCardHtml(item) {
    var relative = CORE.formatRelativeTime(item.happenedAt);
    return '<article class="item-card' + (item.status === "done" ? " is-done" : "") + '">' +
      itemCoverHtml(item) +
      '<div class="item-body">' +
        '<div class="item-meta"><span>' + icon("location", 14) + esc(CORE.locationLabel(item.location)) +
        "</span><span>" + icon("clock", 14) + esc(relative) + "</span></div>" +
        '<h3 class="item-title"><a href="' + itemHref(item) + '">' + esc(item.title) + "</a></h3>" +
        '<p class="item-desc">' + esc(CORE.truncate(item.description, 78)) + "</p>" +
        '<div class="item-foot">' +
          '<span class="item-publisher">' + icon("user", 14) + esc(item.contactName) + "</span>" +
          '<span class="item-contact">' + icon(item.contactType, 14) + esc(CORE.contactTypeLabel(item.contactType)) +
          "：" + esc(CORE.maskContact(item.contactType, item.contactValue)) + "</span>" +
        "</div>" +
      "</div>" +
    "</article>";
  }

  function detailVisualHtml(item) {
    var inner = item.image
      ? '<img src="' + esc(item.image) + '" alt="' + esc(item.title) + '">'
      : '<div class="cover-placeholder">' + icon(CATEGORY_ICON[item.category] || "other", 128) + "</div>";
    return '<div class="detail-visual cat-' + esc(item.category) + '">' + inner + typeBadge(item) + statusBadge(item) + "</div>";
  }

  function myCoverHtml(item) {
    var inner = item.image
      ? '<img src="' + esc(item.image) + '" alt="">'
      : icon(CATEGORY_ICON[item.category] || "other", 42);
    return '<div class="my-cover cat-' + esc(item.category) + '">' + inner + "</div>";
  }

  function statusActionsHtml(item) {
    var actions = [];
    if (item.status === "open") {
      actions.push({ name: "done", cls: "btn-primary", icon: "check" });
      actions.push({ name: "withdraw", cls: "btn-danger", icon: "close" });
    } else if (item.status === "done") {
      actions.push({ name: "reopen", cls: "btn-ghost", icon: "refresh" });
      actions.push({ name: "withdraw", cls: "btn-danger", icon: "close" });
    } else if (item.status === "withdrawn") {
      actions.push({ name: "restore", cls: "btn-primary", icon: "refresh" });
    }
    return actions.map(function (action) {
      return '<button type="button" class="btn ' + action.cls + ' btn-sm" data-action="set-status" data-id="' +
        esc(item.id) + '" data-status-action="' + action.name + '">' + icon(action.icon, 14) +
        esc(CORE.statusActionLabel(item, action.name)) + "</button>";
    }).join("");
  }

  function ownerPanelHtml(item) {
    return '<div class="owner-panel"><div class="owner-head">' + icon("lock", 18) +
      "<strong>这是你在本浏览器发布的信息</strong></div><p>状态更新后，公开列表和搜索页会立即同步。</p><div class=\"owner-actions\">" +
      statusActionsHtml(item) + "</div></div>";
  }

  function myCardHtml(item) {
    return '<article class="my-card">' + myCoverHtml(item) +
      '<div class="my-main">' +
        '<div class="my-top">' + typeBadge(item) + statusBadge(item) +
          '<span class="my-date">更新于 ' + esc(CORE.formatRelativeTime(item.updatedAt)) + "</span></div>" +
        '<h3><a href="' + itemHref(item) + '">' + esc(item.title) + "</a></h3>" +
        '<div class="my-meta"><span>' + icon("location", 14) + esc(CORE.locationLabel(item.location)) +
          "</span><span>" + icon("clock", 14) + esc(CORE.formatDateTime(item.happenedAt)) +
          "</span><span>" + icon(item.contactType, 14) + esc(CORE.contactTypeLabel(item.contactType)) + "：" +
          esc(CORE.maskContact(item.contactType, item.contactValue)) + "</span></div>" +
        '<div class="my-actions">' + statusActionsHtml(item) +
          '<a class="btn btn-ghost btn-sm" href="' + itemHref(item) + '">' + icon("eye", 14) + "查看详情</a>" +
        "</div>" +
      "</div>" +
    "</article>";
  }

  function heroArtHtml() {
    return '<div class="hero-art" aria-hidden="true"><div class="hero-art-glow"></div><div class="hero-art-board">' +
      '<div class="art-note"><span>今日校园</span></div>' +
      '<div class="art-card art-card-a"><span class="art-icon art-orange">' + icon("card", 24) +
        "</span><div><strong>校园卡</strong><span>食堂 · 刚刚</span></div></div>" +
      '<div class="art-card art-card-b"><span class="art-icon art-blue">' + icon("umbrella", 24) +
        "</span><div><strong>长柄雨伞</strong><span>图书馆 · 2 小时前</span></div></div>" +
      '<div class="art-card art-card-c"><span class="art-icon art-green">' + icon("headphones", 24) +
        "</span><div><strong>头戴耳机</strong><span>教学楼 · 4 小时前</span></div></div>" +
      '<div class="art-badge">' + icon("shield", 16) + "集中发布 · 可搜索 · 可更新</div>" +
      "</div></div>";
  }

  // ------------------------------------------------------------------ 检索历史
  function loadSearchHistory() {
    try {
      var raw = storage.getItem(SEARCH_HISTORY_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (item) { return typeof item === "string"; }).slice(0, 6);
    } catch (error) {
      return [];
    }
  }

  function saveSearchHistory(list) {
    try {
      storage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(list.slice(0, 6)));
    } catch (error) {
      // 搜索历史不是核心功能，存储失败时忽略。
    }
  }

  function addSearchHistory(query) {
    var q = String(query || "").trim();
    if (!q) return;
    var list = loadSearchHistory().filter(function (item) {
      return item.toLowerCase() !== q.toLowerCase();
    });
    list.unshift(q);
    saveSearchHistory(list);
  }

  // ------------------------------------------------------------------ 剪贴板
  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.top = "-1000px";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      try {
        var ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        if (ok) resolve(); else reject(new Error("copy failed"));
      } catch (error) {
        document.body.removeChild(textarea);
        reject(error);
      }
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  // ------------------------------------------------------------------ Toast / Modal
  function showToast(message, type) {
    var iconName = type === "success" ? "check" : (type === "error" ? "alert" : "shield");
    els.toast.innerHTML = icon(iconName, 18) + "<span>" + esc(message) + "</span>";
    els.toast.className = "toast show toast-" + (type || "info");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.className = "toast"; }, 2800);
  }

  function openModal(html) {
    closeModal(false);
    state.lastFocused = document.activeElement;
    els.modalRoot.innerHTML = '<div class="modal-backdrop">' + html + "</div>";
    document.body.classList.add("modal-open");
    var focusable = els.modalRoot.querySelector("button, [href], input, select, textarea");
    if (focusable) focusable.focus();
  }

  function closeModal(restoreFocus) {
    if (!els.modalRoot.innerHTML) return;
    els.modalRoot.innerHTML = "";
    document.body.classList.remove("modal-open");
    if (restoreFocus !== false && state.lastFocused && typeof state.lastFocused.focus === "function") {
      try { state.lastFocused.focus(); } catch (error) { /* ignore */ }
    }
    state.lastFocused = null;
  }

  function handleModalClick(event) {
    if (event.target.classList && event.target.classList.contains("modal-backdrop")) {
      closeModal();
      return;
    }
    var trigger = event.target.closest ? event.target.closest("[data-action]") : null;
    if (!trigger) return;
    var action = trigger.dataset.action;
    if (action === "modal-close") {
      closeModal();
    } else if (action === "modal-detail") {
      var id = trigger.dataset.id;
      closeModal();
      navigate("#/detail/" + encodeURIComponent(id));
    } else if (action === "modal-publish-again") {
      var type = trigger.dataset.type || "lost";
      closeModal();
      state.imageDraft = "";
      navigate("#/publish?type=" + encodeURIComponent(type));
    } else if (action === "modal-home") {
      closeModal();
      navigate("#/home");
    }
  }

  // ------------------------------------------------------------------ 路由
  function parseRoute() {
    var raw = window.location.hash.replace(/^#\/?/, "");
    var pieces = raw.split("?");
    var pathPart = pieces[0] || "";
    var params = new URLSearchParams(pieces[1] || "");
    var parts = pathPart.split("/").filter(Boolean);
    if (!parts.length || parts[0] === "home") return { name: "home", params: params };
    if (parts[0] === "search") return { name: "search", params: params, q: params.get("q") || "" };
    if (parts[0] === "publish") return { name: "publish", params: params, type: params.get("type") || "" };
    if (parts[0] === "detail" && parts[1]) {
      return { name: "detail", params: params, id: safeDecode(parts[1]) };
    }
    if (parts[0] === "mine") return { name: "mine", params: params };
    return { name: "notfound", params: params };
  }

  function navigate(hash) {
    if (window.location.hash === hash) {
      render();
    } else {
      window.location.hash = hash;
    }
  }

  function renderFooter() {
    els.footer.innerHTML = '<div class="footer-inner"><div class="footer-brand">' + icon("logo", 16) +
      "<span><strong>归物</strong> · 校园失物招领</span></div>" +
      "<span>课程作业演示 · 数据保存在当前浏览器本地，不会上传服务器</span></div>";
  }

  function renderChrome(route) {
    var active = route.name === "home" || route.name === "detail" ? "home" : route.name;
    if (active === "notfound") active = "";
    els.header.innerHTML = '<div class="header-inner">' +
      '<a class="brand" href="#/home" aria-label="归物首页">' +
        '<span class="brand-mark">' + icon("logo", 22) + "</span>" +
        '<span class="brand-text"><strong>归物</strong><small>校园失物招领</small></span>' +
      "</a>" +
      '<nav class="nav" aria-label="主导航">' +
        '<a class="nav-link' + (active === "home" ? " active" : "") + '" href="#/home">' + icon("home", 16) + "首页</a>" +
        '<a class="nav-link' + (active === "search" ? " active" : "") + '" href="#/search">' + icon("search", 16) + "搜索</a>" +
        '<a class="nav-link' + (active === "mine" ? " active" : "") + '" href="#/mine">' + icon("user", 16) + "我的发布</a>" +
      "</nav>" +
      '<a class="btn btn-primary header-cta' + (route.name === "publish" ? " active" : "") + '" href="#/publish">' +
        icon("plus", 16) + "发布信息</a>" +
      "</div>";

    els.mobileNav.innerHTML =
      '<a class="mobile-nav-link' + (active === "home" ? " active" : "") + '" href="#/home">' + icon("home", 20) + "<span>首页</span></a>" +
      '<a class="mobile-nav-link' + (active === "search" ? " active" : "") + '" href="#/search">' + icon("search", 20) + "<span>搜索</span></a>" +
      '<a class="mobile-nav-link mobile-publish' + (route.name === "publish" ? " active" : "") + '" href="#/publish">' +
        '<span class="mobile-publish-circle">' + icon("plus", 24) + "</span><span>发布</span></a>" +
      '<a class="mobile-nav-link' + (active === "mine" ? " active" : "") + '" href="#/mine">' + icon("user", 20) + "<span>我的</span></a>";
  }

  // ------------------------------------------------------------------ 筛选控件
  function filterOptionsHtml(list, current) {
    return list.map(function (option) {
      return '<option value="' + esc(option.value) + '"' +
        (current === option.value ? " selected" : "") + ">" + esc(option.label) + "</option>";
    }).join("");
  }

  function filterControlsHtml() {
    var typeButtons = [
      { value: "all", label: "全部" },
      { value: "lost", label: "寻物" },
      { value: "found", label: "招领" },
    ].map(function (item) {
      var active = state.type === item.value;
      return '<button type="button" class="seg-btn' + (active ? " active" : "") +
        '" data-action="filter-type" data-value="' + item.value + '" aria-pressed="' + active + '">' +
        esc(item.label) + "</button>";
    }).join("");

    var categoryButtons = '<button type="button" class="chip' + (state.category === "all" ? " active" : "") +
      '" data-action="filter-category" data-value="all" aria-pressed="' + (state.category === "all") + '">' +
      icon("grid", 16) + "全部</button>" +
      CORE.ALLOWED_CATEGORIES.map(function (key) {
        var active = state.category === key;
        return '<button type="button" class="chip' + (active ? " active" : "") +
          '" data-action="filter-category" data-value="' + esc(key) + '" aria-pressed="' + active + '">' +
          icon(CATEGORY_ICON[key] || "other", 16) + esc(CORE.categoryLabel(key)) + "</button>";
      }).join("");

    var locationOptions = filterOptionsHtml([{ value: "all", label: "全部地点" }].concat(
      CORE.ALLOWED_LOCATIONS.map(function (key) { return { value: key, label: CORE.locationLabel(key) }; })
    ), state.location);

    var statusOptions = filterOptionsHtml([
      { value: "all", label: "全部状态" },
      { value: "open", label: "进行中" },
      { value: "done", label: "已完成" },
    ], state.status);

    var sortOptions = filterOptionsHtml([
      { value: "open-first", label: "进行中优先" },
      { value: "newest", label: "最新发布" },
      { value: "oldest", label: "最早发布" },
    ], state.sort);

    return '<div class="toolbar">' +
      '<div class="toolbar-top">' +
        '<div class="segmented" role="group" aria-label="信息类型">' + typeButtons + "</div>" +
        '<div class="filter-row">' +
          '<label class="select-wrap">' + icon("location", 16) +
            '<select data-filter="location" aria-label="筛选地点">' + locationOptions + "</select>" +
            icon("chevron-down", 14) + "</label>" +
          '<label class="select-wrap">' + icon("check", 16) +
            '<select data-filter="status" aria-label="筛选状态">' + statusOptions + "</select>" +
            icon("chevron-down", 14) + "</label>" +
          '<label class="select-wrap">' + icon("filter", 16) +
            '<select data-filter="sort" aria-label="排序方式">' + sortOptions + "</select>" +
            icon("chevron-down", 14) + "</label>" +
          '<button type="button" class="btn btn-ghost btn-sm reset-btn" data-action="reset-filters">' +
            icon("refresh", 14) + "重置筛选</button>" +
        "</div>" +
      "</div>" +
      '<div class="chip-row" role="group" aria-label="物品分类">' + categoryButtons + "</div>" +
    "</div>";
  }

  function resetFilters() {
    state.type = "all";
    state.category = "all";
    state.location = "all";
    state.status = "all";
    state.sort = "open-first";
  }

  function bindFilterControls(container, rerender) {
    if (!container) return;
    container.querySelectorAll('[data-action="filter-type"]').forEach(function (button) {
      button.addEventListener("click", function () {
        state.type = button.dataset.value || "all";
        rerender();
      });
    });
    container.querySelectorAll('[data-action="filter-category"]').forEach(function (button) {
      button.addEventListener("click", function () {
        state.category = button.dataset.value || "all";
        rerender();
      });
    });
    container.querySelectorAll("select[data-filter]").forEach(function (select) {
      select.addEventListener("change", function () {
        state[select.dataset.filter] = select.value;
        rerender();
      });
    });
    var reset = container.querySelector('[data-action="reset-filters"]');
    if (reset) {
      reset.addEventListener("click", function () {
        resetFilters();
        rerender();
      });
    }
  }

  // ------------------------------------------------------------------ 首页
  function renderHome() {
    var all = store.load();
    var publicAll = all.filter(function (item) { return item.status !== "withdrawn"; });
    var stats = CORE.summaryStats(all);
    var locationCount = new Set(publicAll.map(function (item) { return item.location; })).size;
    var items = CORE.filterItems(all, {
      type: state.type,
      category: state.category,
      location: state.location,
      status: state.status,
      sort: state.sort,
    });

    els.view.innerHTML =
      '<section class="hero"><div class="container"><div class="hero-inner">' +
        '<div class="hero-copy">' +
          '<span class="eyebrow">CAMPUS LOST &amp; FOUND</span>' +
          "<h1>让每一件丢失的东西，<br>都有机会回家。</h1>" +
          '<p class="hero-sub">集中发布、搜索校园里的失物与招领信息。少刷一次群聊，多一次找回的机会。</p>' +
          '<form class="search-bar hero-search" id="hero-search" role="search">' +
            '<div class="search-input-wrap">' + icon("search", 20) +
              '<input id="hero-search-input" name="q" type="search" placeholder="搜索物品名称、地点或描述，例如：校园卡、图书馆" autocomplete="off">' +
            "</div>" +
            '<button class="btn btn-primary" type="submit">' + icon("search", 16) + "搜索</button>" +
          "</form>" +
          '<div class="hero-actions">' +
            '<a class="btn btn-primary btn-lg" href="#/publish?type=lost">' + icon("search", 18) + "我丢了东西</a>" +
            '<a class="btn btn-soft btn-lg" href="#/publish?type=found">' + icon("inbox", 18) + "我捡到东西</a>" +
          "</div>" +
          '<div class="hero-stats">' +
            '<div class="stat"><span class="stat-number">' + stats.open + '</span><span class="stat-label">条信息进行中</span></div>' +
            '<div class="stat"><span class="stat-number">' + stats.done + '</span><span class="stat-label">件已找到 / 归还</span></div>' +
            '<div class="stat"><span class="stat-number">' + locationCount + '</span><span class="stat-label">个校园地点</span></div>' +
          "</div>" +
        "</div>" +
        heroArtHtml() +
      "</div></div></section>" +
      '<section class="section"><div class="container">' +
        '<div class="section-head"><div>' +
          '<span class="section-kicker">最新信息</span>' +
          "<h2>看看有没有你丢失的东西</h2>" +
          '<p class="section-sub">共 ' + publicAll.length + ' 条公开信息，按“进行中优先”展示；已完成的信息会保留，方便核对。</p>' +
        "</div>" +
        '<a class="btn btn-ghost" href="#/publish">' + icon("plus", 16) + "发布信息</a></div>" +
        '<div id="home-filters">' + filterControlsHtml() + "</div>" +
        '<div class="item-grid" id="home-grid">' +
          (items.length ? items.map(itemCardHtml).join("") :
            emptyStateHtml("还没有符合条件的信息", "试试放宽筛选条件，或者发布一条新的寻物 / 招领信息。",
              '<button type="button" class="btn btn-ghost" data-action="reset-filters">' + icon("refresh", 16) +
              "重置筛选</button><a class=\"btn btn-primary\" href=\"#/publish\">" + icon("plus", 16) + "发布信息</a>")) +
        "</div>" +
      "</div></section>";

    var heroForm = document.getElementById("hero-search");
    if (heroForm) {
      heroForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var input = heroForm.querySelector('input[name="q"]');
        var q = input ? input.value.trim() : "";
        addSearchHistory(q);
        navigate("#/search" + (q ? "?q=" + encodeURIComponent(q) : ""));
      });
    }
    bindFilterControls(document.getElementById("home-filters"), renderHome);
    var homeGrid = document.getElementById("home-grid");
    if (homeGrid) {
      homeGrid.addEventListener("click", function (event) {
        var button = event.target.closest ? event.target.closest('[data-action="reset-filters"]') : null;
        if (button) {
          resetFilters();
          renderHome();
        }
      });
    }
    document.title = "首页 · 归物";
  }

  // ------------------------------------------------------------------ 搜索页
  function renderSearch() {
    var history = loadSearchHistory();
    var recent = history.length
      ? '<span class="chip-label">最近：</span>' + history.map(function (q) {
          return '<button type="button" class="chip chip-sm" data-action="search-chip" data-query="' + esc(q) + '">' + esc(q) + "</button>";
        }).join("")
      : "";
    var popular = ["校园卡", "钥匙", "雨伞", "耳机", "图书馆"].map(function (q) {
      return '<button type="button" class="chip chip-sm" data-action="search-chip" data-query="' + esc(q) + '">' + esc(q) + "</button>";
    }).join("");

    els.view.innerHTML =
      '<section class="search-hero"><div class="container">' +
        '<a class="back-link" href="#/home">' + icon("arrow-left", 16) + "返回首页</a>" +
        '<div class="search-title"><div><h1>搜索物品</h1><p>按名称、描述、地点或分类查找校园里的失物与招领信息。</p></div></div>' +
        '<form class="search-bar search-form" id="search-form" role="search">' +
          '<div class="search-input-wrap">' + icon("search", 20) +
            '<input id="search-input" name="q" type="search" value="' + esc(state.query) + '" placeholder="输入物品名称、地点或关键词" autocomplete="off">' +
            '<button type="button" class="search-clear" data-action="clear-search" aria-label="清空搜索" style="' +
              (state.query ? "" : "display:none;") + '">' + icon("close", 16) + "</button>" +
          "</div>" +
          '<button class="btn btn-primary" type="submit">搜索</button>' +
        "</form>" +
        '<div class="search-chips">' + recent + '<span class="chip-label">热门：</span>' + popular + "</div>" +
        '<div id="search-filters" class="search-toolbar">' + filterControlsHtml() + "</div>" +
      "</div></section>" +
      '<section class="section search-results"><div class="container">' +
        '<div class="search-summary"><span id="search-count"></span><span>搜索范围：公开信息（不含已撤回）</span></div>' +
        '<div class="item-grid" id="search-grid"></div>' +
      "</div></section>";

    var form = document.getElementById("search-form");
    var input = document.getElementById("search-input");
    var clearButton = form ? form.querySelector('[data-action="clear-search"]') : null;

    function updateUrl() {
      var q = state.query ? "?q=" + encodeURIComponent(state.query) : "";
      window.history.replaceState(null, "", "#/search" + q);
    }

    function toggleClear() {
      if (clearButton) clearButton.style.display = state.query ? "grid" : "none";
    }

    if (form && input) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        state.query = input.value.trim();
        input.value = state.query;
        addSearchHistory(state.query);
        updateUrl();
        toggleClear();
        renderSearchResults();
      });
      input.addEventListener("input", function () {
        state.query = input.value;
        updateUrl();
        toggleClear();
        renderSearchResults();
      });
    }
    if (clearButton) {
      clearButton.addEventListener("click", function () {
        state.query = "";
        if (input) {
          input.value = "";
          input.focus();
        }
        updateUrl();
        toggleClear();
        renderSearchResults();
      });
    }
    els.view.querySelectorAll('[data-action="search-chip"]').forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.query = chip.dataset.query || "";
        if (input) input.value = state.query;
        addSearchHistory(state.query);
        updateUrl();
        toggleClear();
        renderSearchResults();
      });
    });

    bindFilterControls(document.getElementById("search-filters"), renderSearch);

    var searchGrid = document.getElementById("search-grid");
    if (searchGrid) {
      searchGrid.addEventListener("click", function (event) {
        var button = event.target.closest ? event.target.closest("[data-action]") : null;
        if (!button) return;
        if (button.dataset.action === "clear-search") {
          state.query = "";
          if (input) { input.value = ""; input.focus(); }
          updateUrl();
          toggleClear();
          renderSearchResults();
        } else if (button.dataset.action === "reset-filters") {
          resetFilters();
          renderSearch();
        }
      });
    }

    renderSearchResults();
    document.title = (state.query ? "搜索“" + state.query + "”" : "搜索") + " · 归物";
  }

  function renderSearchResults() {
    var all = store.load();
    var items = CORE.filterItems(all, {
      query: state.query,
      type: state.type,
      category: state.category,
      location: state.location,
      status: state.status,
      sort: state.sort,
    });
    var count = document.getElementById("search-count");
    var grid = document.getElementById("search-grid");
    if (!count || !grid) return;
    count.textContent = state.query
      ? "找到 " + items.length + " 条与“" + state.query + "”相关的信息"
      : "共 " + items.length + " 条公开信息";
    grid.innerHTML = items.length
      ? items.map(itemCardHtml).join("")
      : emptyStateHtml("没有找到相关物品", "试试更短的关键词，或者清空部分筛选条件；也可以发布一条新的信息。",
          '<button type="button" class="btn btn-ghost" data-action="clear-search">' + icon("close", 16) +
          "清空搜索</button><button type=\"button\" class=\"btn btn-ghost\" data-action=\"reset-filters\">" +
          icon("refresh", 16) + "重置筛选</button><a class=\"btn btn-primary\" href=\"#/publish\">" +
          icon("plus", 16) + "发布信息</a>");
  }

  // ------------------------------------------------------------------ 详情页
  function renderDetail(id) {
    var all = store.load();
    var item = CORE.getItemById(all, id);
    if (!item) {
      renderMissingItem();
      return;
    }
    if (item.status === "withdrawn" && !CORE.isOwner(item, ownerId)) {
      els.view.innerHTML = '<section class="container page-head"><a class="back-link" href="#/home">' +
        icon("arrow-left", 16) + '返回首页</a><div class="empty-state" style="margin-top:20px;">' +
        '<div class="empty-icon">' + icon("lock", 34) + "</div><h3>这条信息已撤回</h3>" +
        "<p>发布者已撤回这条信息，它不会出现在公开列表和搜索结果中。</p>" +
        '<div class="empty-actions"><a class="btn btn-primary" href="#/search">' + icon("search", 16) +
        '搜索其他信息</a><a class="btn btn-ghost" href="#/home">' + icon("home", 16) + "返回首页</a></div></div></section>";
      document.title = "信息已撤回 · 归物";
      return;
    }

    var owner = CORE.isOwner(item, ownerId);
    var related = all.filter(function (other) {
      return other.id !== item.id && other.status !== "withdrawn" && other.category === item.category;
    }).slice(0, 3);
    if (!related.length) {
      related = all.filter(function (other) {
        return other.id !== item.id && other.status !== "withdrawn";
      }).slice(0, 3);
    }
    var relatedHtml = related.length
      ? '<section class="related"><h2>也许你还在找</h2><div class="related-grid">' + related.map(itemCardHtml).join("") + "</div></section>"
      : "";

    els.view.innerHTML =
      '<section class="container detail-page">' +
        '<a class="back-link" href="#/home">' + icon("arrow-left", 16) + "返回首页</a>" +
        (owner && item.status === "withdrawn"
          ? '<div class="notice notice-warning">' + icon("alert", 18) +
            "<span>这条信息已撤回，公开列表和搜索结果中不会展示；点击下方“恢复发布”可以让它重新公开。</span></div>"
          : "") +
        '<div class="detail-layout">' +
          detailVisualHtml(item) +
          '<div class="detail-info">' +
            '<div class="detail-badges">' + typeBadge(item) + statusBadge(item) + "</div>" +
            '<h1 class="detail-title">' + esc(item.title) + "</h1>" +
            '<div class="detail-meta">' +
              '<div class="meta-item">' + icon("grid", 18) + "<div><strong>物品分类</strong>" + esc(CORE.categoryLabel(item.category)) + "</div></div>" +
              '<div class="meta-item">' + icon("location", 18) + "<div><strong>地点</strong>" + esc(CORE.locationLabel(item.location)) + "</div></div>" +
              '<div class="meta-item">' + icon("clock", 18) + "<div><strong>" + (item.type === "lost" ? "丢失时间" : "拾获时间") + "</strong>" +
                esc(CORE.formatDateTime(item.happenedAt)) + "</div></div>" +
              '<div class="meta-item">' + icon("user", 18) + "<div><strong>发布者</strong>" + esc(item.contactName) + "</div></div>" +
            "</div>" +
            '<p class="detail-description">' + esc(item.description) + "</p>" +
            '<div class="contact-card">' +
              '<div class="contact-head"><span class="contact-icon">' + icon(item.contactType, 22) + "</span><div>" +
                "<small>发布者联系方式</small><strong>" + esc(item.contactName) + " · " + esc(CORE.contactTypeLabel(item.contactType)) + "</strong></div></div>" +
              '<div class="contact-value"><code>' + esc(item.contactValue) + "</code>" +
                '<button type="button" class="btn btn-primary btn-sm" data-action="copy-contact" data-contact="' +
                  esc(item.contactValue) + '">' + icon("copy", 16) + "复制联系方式</button></div>" +
              '<p class="contact-note">' + icon("shield", 14) +
                "<span>请先核对物品特征，再联系发布者；不要提前转账或泄露验证码。</span></p>" +
            "</div>" +
            (owner ? ownerPanelHtml(item)
              : '<div class="notice">' + icon("shield", 16) +
                "<span>信息由发布者自行填写，平台仅提供展示。如遇索要钱财、验证码等情况，请提高警惕。</span></div>") +
            '<div class="notice" style="margin-top:10px;">' + icon("clock", 16) +
              "<span>发布时间：" + esc(CORE.formatDateTime(item.createdAt)) +
              (item.updatedAt && item.updatedAt !== item.createdAt
                ? " · 最近更新：" + esc(CORE.formatDateTime(item.updatedAt))
                : "") + "</span></div>" +
          "</div>" +
        "</div>" +
        relatedHtml +
      "</section>";

    bindCopyButtons(els.view);
    bindStatusButtons(els.view);
    document.title = item.title + " · 归物";
  }

  function renderMissingItem() {
    els.view.innerHTML = '<section class="container page-head"><a class="back-link" href="#/home">' +
      icon("arrow-left", 16) + '返回首页</a><div class="empty-state" style="margin-top:20px;">' +
      '<div class="empty-icon">' + icon("inbox", 34) + "</div><h3>这条信息不存在</h3>" +
      "<p>它可能已被删除，或者链接有误。可以回到首页看看其他信息。</p>" +
      '<div class="empty-actions"><a class="btn btn-primary" href="#/home">' + icon("home", 16) +
      '返回首页</a><a class="btn btn-ghost" href="#/search">' + icon("search", 16) + "搜索其他信息</a></div></div></section>";
    document.title = "信息不存在 · 归物";
  }

  // ------------------------------------------------------------------ 我的发布
  function renderMine() {
    var all = store.load();
    var mine = CORE.getMyItems(all, ownerId);
    els.view.innerHTML =
      '<section class="container page-head">' +
        '<div class="my-head"><div><a class="back-link" href="#/home">' + icon("arrow-left", 16) + "返回首页</a>" +
          "<h1>我的发布</h1><p>只显示当前浏览器发布的信息；清除浏览器数据后无法恢复。</p></div>" +
          '<a class="btn btn-primary" href="#/publish">' + icon("plus", 16) + "发布新信息</a></div>" +
        '<div class="my-note">' + icon("shield", 16) +
          "<span>状态更新后，公开列表和搜索页会立即同步；撤回的信息只在这里保留，可以随时恢复发布。</span></div>" +
        (mine.length
          ? '<div class="my-list">' + mine.map(myCardHtml).join("") + "</div>"
          : emptyStateHtml("你还没有发布过信息", "如果捡到了东西，或者丢了东西，发布一条信息，让更多同学看到。",
              '<a class="btn btn-primary" href="#/publish">' + icon("plus", 16) +
              '发布第一条信息</a><a class="btn btn-ghost" href="#/search">' + icon("search", 16) + "去搜索看看</a>")) +
      "</section>";
    bindStatusButtons(els.view);
    document.title = "我的发布 · 归物";
  }

  // ------------------------------------------------------------------ 发布页
  function toLocalDateTimeInput(date) {
    function pad(n) { return String(n).padStart(2, "0"); }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
      "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error("没有选择图片"));
        return;
      }
      if (!/^image\//.test(file.type)) {
        reject(new Error("请选择图片文件"));
        return;
      }
      if (file.size > 8 * 1024 * 1024) {
        reject(new Error("图片不能超过 8MB"));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("文件读取失败")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("图片读取失败")); };
        img.onload = function () {
          var maxSide = 900;
          var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          var canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function updateImagePreview() {
    var preview = document.getElementById("image-preview");
    if (!preview) return;
    if (state.imageDraft) {
      preview.classList.remove("empty");
      preview.innerHTML = '<img src="' + esc(state.imageDraft) + '" alt="物品照片预览">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="remove-image">' + icon("close", 14) + "移除图片</button>";
    } else {
      preview.classList.add("empty");
      preview.innerHTML = '<div class="image-empty">' + icon("image", 22) + "<span>还没有选择图片</span></div>";
    }
  }

  function collectForm(form) {
    var formData = new FormData(form);
    return {
      type: formData.get("type") || "",
      title: formData.get("title") || "",
      category: formData.get("category") || "",
      location: formData.get("location") || "",
      happenedAt: formData.get("happenedAt") || "",
      description: formData.get("description") || "",
      contactName: formData.get("contactName") || "",
      contactType: formData.get("contactType") || "",
      contactValue: formData.get("contactValue") || "",
      image: state.imageDraft || "",
    };
  }

  function clearFieldError(form, name) {
    if (!name) return;
    var errorEl = form.querySelector('[data-error-for="' + name + '"]');
    if (errorEl) errorEl.textContent = "";
    var field = form.querySelector('[data-field="' + name + '"]');
    if (field) field.classList.remove("has-error");
    form.querySelectorAll('[name="' + name + '"]').forEach(function (input) {
      input.removeAttribute("aria-invalid");
    });
  }

  function showFormErrors(form, errors) {
    form.querySelectorAll(".field-error").forEach(function (el) { el.textContent = ""; });
    form.querySelectorAll(".has-error").forEach(function (el) { el.classList.remove("has-error"); });
    form.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
    Object.keys(errors).forEach(function (name) {
      var errorEl = form.querySelector('[data-error-for="' + name + '"]');
      if (errorEl) errorEl.textContent = errors[name];
      var field = form.querySelector('[data-field="' + name + '"]');
      if (field) field.classList.add("has-error");
      form.querySelectorAll('[name="' + name + '"]').forEach(function (input) {
        input.setAttribute("aria-invalid", "true");
      });
    });
    var firstInvalid = form.querySelector('[aria-invalid="true"]');
    if (firstInvalid) firstInvalid.focus();
  }

  function renderPublish(route) {
    var initialType = route.type === "found" ? "found" : "lost";
    var categoryOptions = CORE.ALLOWED_CATEGORIES.map(function (key) {
      return '<label class="cat-option"><input type="radio" name="category" value="' + esc(key) +
        '"><span class="cat-option-inner">' + icon(CATEGORY_ICON[key] || "other", 18) +
        "<span>" + esc(CORE.categoryLabel(key)) + "</span></span></label>";
    }).join("");
    var locationOptions = '<option value="">请选择地点</option>' +
      CORE.ALLOWED_LOCATIONS.map(function (key) {
        return '<option value="' + esc(key) + '">' + esc(CORE.locationLabel(key)) + "</option>";
      }).join("");
    var contactTypeOptions = CORE.ALLOWED_CONTACT_TYPES.map(function (key) {
      return '<option value="' + esc(key) + '"' + (key === "wechat" ? " selected" : "") + ">" +
        esc(CORE.contactTypeLabel(key)) + "</option>";
    }).join("");

    els.view.innerHTML =
      '<section class="container page-head">' +
        '<a class="back-link" href="#/home">' + icon("arrow-left", 16) + "返回首页</a>" +
        "<h1>发布信息</h1><p>把物品特征、地点和时间写清楚，能大大提高被认领的机会。</p>" +
        '<div class="publish-layout">' +
          '<form id="publish-form" class="form-card" novalidate>' +
            '<div class="form-section">' +
              '<div class="field" data-field="type">' +
                '<div class="field-label">信息类型 <span>*</span></div>' +
                '<div class="segmented type-segmented" role="radiogroup" aria-label="信息类型">' +
                  '<label class="seg-radio"><input type="radio" name="type" value="lost"' + (initialType === "lost" ? " checked" : "") + '>' +
                    '<span class="seg-radio-card"><span class="seg-radio-title">' + icon("search", 16) + "寻物</span><small>我丢了东西</small></span></label>" +
                  '<label class="seg-radio"><input type="radio" name="type" value="found"' + (initialType === "found" ? " checked" : "") + '>' +
                    '<span class="seg-radio-card"><span class="seg-radio-title">' + icon("inbox", 16) + "招领</span><small>我捡到东西</small></span></label>" +
                "</div>" +
                '<p class="field-error" data-error-for="type"></p>' +
              "</div>" +
              '<div class="field" data-field="title">' +
                '<label class="field-label" for="publish-title">物品名称 <span>*</span></label>' +
                '<input id="publish-title" name="title" type="text" maxlength="40" placeholder="例如：黑色长柄雨伞" autocomplete="off">' +
                '<div class="field-row"><span class="field-hint">写清颜色、品牌或显著特征</span><span class="counter" data-counter-for="title">0/40</span></div>' +
                '<p class="field-error" data-error-for="title"></p>' +
              "</div>" +
              '<div class="field" data-field="category">' +
                '<div class="field-label">物品分类 <span>*</span></div>' +
                '<div class="category-picker" role="radiogroup" aria-label="物品分类">' + categoryOptions + "</div>" +
                '<p class="field-error" data-error-for="category"></p>' +
              "</div>" +
              '<div class="form-grid">' +
                '<div class="field" data-field="location">' +
                  '<label class="field-label" for="publish-location">地点 <span>*</span></label>' +
                  '<select id="publish-location" name="location">' + locationOptions + "</select>" +
                  '<p class="field-error" data-error-for="location"></p>' +
                "</div>" +
                '<div class="field" data-field="happenedAt">' +
                  '<label class="field-label" for="publish-time">丢失 / 拾获时间 <span>*</span></label>' +
                  '<input id="publish-time" name="happenedAt" type="datetime-local" value="' + toLocalDateTimeInput(new Date()) + '">' +
                  '<p class="field-error" data-error-for="happenedAt"></p>' +
                "</div>" +
              "</div>" +
              '<div class="field" data-field="description">' +
                '<label class="field-label" for="publish-description">详细描述 <span>*</span></label>' +
                '<textarea id="publish-description" name="description" maxlength="300" placeholder="描述物品特征、丢失/拾获经过、是否已放在某处等，方便失主核对。"></textarea>' +
                '<div class="field-row"><span class="field-hint">至少 4 个字，建议写清可核对的细节</span><span class="counter" data-counter-for="description">0/300</span></div>' +
                '<p class="field-error" data-error-for="description"></p>' +
              "</div>" +
            "</div>" +
            '<div class="form-section">' +
              '<div class="section-label">' + icon("user", 18) + "联系方式</div>" +
              '<div class="form-grid">' +
                '<div class="field" data-field="contactName">' +
                  '<label class="field-label" for="publish-contact-name">称呼 <span>*</span></label>' +
                  '<input id="publish-contact-name" name="contactName" type="text" maxlength="20" placeholder="例如：林同学">' +
                  '<p class="field-error" data-error-for="contactName"></p>' +
                "</div>" +
                '<div class="field" data-field="contactType">' +
                  '<label class="field-label" for="publish-contact-type">联系方式类型 <span>*</span></label>' +
                  '<select id="publish-contact-type" name="contactType">' + contactTypeOptions + "</select>" +
                  '<p class="field-error" data-error-for="contactType"></p>' +
                "</div>" +
              "</div>" +
              '<div class="field" data-field="contactValue">' +
                '<label class="field-label" for="publish-contact-value">联系方式 <span>*</span></label>' +
                '<input id="publish-contact-value" name="contactValue" type="text" maxlength="40" placeholder="微信号，例如：lin_demo_2026">' +
                '<div class="field-row"><span class="field-hint">只在详情页完整展示，列表页会脱敏</span></div>' +
                '<p class="field-error" data-error-for="contactValue"></p>' +
              "</div>" +
            "</div>" +
            '<div class="form-section">' +
              '<div class="field" data-field="image">' +
                '<div class="field-label">物品照片（可选）</div>' +
                '<label class="dropzone" id="dropzone" for="publish-image">' +
                  '<input type="file" id="publish-image" accept="image/*" hidden>' +
                  '<div class="dropzone-inner">' + icon("image", 28) + "<strong>点击选择物品照片</strong><span>支持 JPG / PNG / WebP，自动压缩到 900px 以内</span></div>" +
                "</label>" +
                '<div id="image-preview" class="image-preview empty"><div class="image-empty">' + icon("image", 22) + "<span>还没有选择图片</span></div></div>" +
                '<p class="field-error" data-error-for="image"></p>' +
              "</div>" +
              '<div class="form-actions">' +
                '<button type="submit" class="btn btn-primary btn-lg">' + icon("send", 18) + "发布信息</button>" +
                '<a class="btn btn-ghost btn-lg" href="#/home">取消</a>' +
              "</div>" +
            "</div>" +
          "</form>" +
          '<aside class="publish-side">' +
            '<div class="tip-card"><h3>' + icon("shield", 18) + "发布小贴士</h3><ul>" +
              "<li>写清颜色、品牌、伤痕等特征，方便失主核对。</li>" +
              "<li>联系方式只会在详情页完整展示，列表页默认脱敏。</li>" +
              "<li>不要发布身份证号、银行卡号等敏感信息。</li>" +
              "<li>物品找回或归还后，请在「我的发布」更新状态。</li>" +
            "</ul></div>" +
            '<div class="tip-card soft"><h3>' + icon("clock", 18) + "发布后会发生什么？</h3><ol>" +
              "<li>信息立即出现在首页和搜索结果中。</li>" +
              "<li>其他同学可以在详情页查看联系方式。</li>" +
              "<li>你可以在「我的发布」标记已找到 / 已归还，或撤回信息。</li>" +
            "</ol></div>" +
          "</aside>" +
        "</div>" +
      "</section>";

    var form = document.getElementById("publish-form");
    if (!form) return;

    function bindCounter(input, max, counter) {
      if (!input || !counter) return;
      function update() { counter.textContent = input.value.length + "/" + max; }
      input.addEventListener("input", update);
      update();
    }
    bindCounter(form.querySelector('[name="title"]'), 40, form.querySelector('[data-counter-for="title"]'));
    bindCounter(form.querySelector('[name="description"]'), 300, form.querySelector('[data-counter-for="description"]'));

    var contactType = form.querySelector('[name="contactType"]');
    var contactValue = form.querySelector('[name="contactValue"]');
    function updateContactPlaceholder() {
      if (!contactType || !contactValue) return;
      var placeholders = {
        phone: "手机号，例如：13800000000",
        wechat: "微信号，例如：lin_demo_2026",
        qq: "QQ 号，例如：1000001234",
      };
      contactValue.placeholder = placeholders[contactType.value] || "请输入联系方式";
      contactValue.inputMode = (contactType.value === "phone" || contactType.value === "qq") ? "numeric" : "text";
    }
    if (contactType) {
      contactType.addEventListener("change", updateContactPlaceholder);
      updateContactPlaceholder();
    }

    form.addEventListener("input", function (event) { clearFieldError(form, event.target.name); });
    form.addEventListener("change", function (event) { clearFieldError(form, event.target.name); });

    var fileInput = document.getElementById("publish-image");
    var dropzone = document.getElementById("dropzone");
    var preview = document.getElementById("image-preview");
    function handleImageFile(file) {
      if (!file) return;
      compressImage(file).then(function (dataUrl) {
        state.imageDraft = dataUrl;
        updateImagePreview();
        var errorEl = form.querySelector('[data-error-for="image"]');
        if (errorEl) errorEl.textContent = "";
      }).catch(function (error) {
        showToast(error.message || "图片处理失败", "error");
      });
    }
    if (fileInput) {
      fileInput.addEventListener("change", function () {
        handleImageFile(fileInput.files && fileInput.files[0]);
        fileInput.value = "";
      });
    }
    if (dropzone) {
      dropzone.addEventListener("dragover", function (event) {
        event.preventDefault();
        dropzone.classList.add("dragging");
      });
      dropzone.addEventListener("dragleave", function () { dropzone.classList.remove("dragging"); });
      dropzone.addEventListener("drop", function (event) {
        event.preventDefault();
        dropzone.classList.remove("dragging");
        handleImageFile(event.dataTransfer.files && event.dataTransfer.files[0]);
      });
    }
    if (preview) {
      preview.addEventListener("click", function (event) {
        var button = event.target.closest ? event.target.closest('[data-action="remove-image"]') : null;
        if (!button) return;
        state.imageDraft = "";
        updateImagePreview();
      });
    }
    updateImagePreview();

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = collectForm(form);
      var result = CORE.validateItemForm(data);
      if (!result.valid) {
        showFormErrors(form, result.errors);
        return;
      }
      var submitButton = form.querySelector('button[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      try {
        var item = CORE.createItem(result.data, ownerId);
        store.add(item);
        state.imageDraft = "";
        if (window.history && typeof window.history.replaceState === "function") {
          window.history.replaceState(null, "", "#/publish?type=" + encodeURIComponent(item.type));
        }
        renderPublish({ type: item.type });
        openSuccessModal(item);
        document.title = "发布信息 · 归物";
      } catch (error) {
        if (submitButton) submitButton.disabled = false;
        showToast("保存失败：浏览器存储可能不可用或空间已满", "error");
        document.title = "发布信息 · 归物";
      }
    });

    document.title = "发布信息 · 归物";
  }

  function openSuccessModal(item) {
    var html = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="success-title">' +
      '<button type="button" class="modal-close" data-action="modal-close" aria-label="关闭">' + icon("close", 18) + "</button>" +
      '<div class="modal-icon">' + icon("check", 30) + "</div>" +
      '<h2 class="modal-title" id="success-title">发布成功</h2>' +
      '<p class="modal-text">你的信息已进入公开列表，其他同学可以搜索和查看；物品找回或归还后，记得在「我的发布」更新状态。</p>' +
      '<div class="modal-summary">' + typeBadge(item) + statusBadge(item) +
        "<strong>" + esc(item.title) + '</strong><span class="modal-meta">' + icon("location", 14) + " " +
        esc(CORE.locationLabel(item.location)) + " · " + icon("clock", 14) + " " +
        esc(CORE.formatDateTime(item.happenedAt)) + "</span></div>" +
      '<div class="modal-actions">' +
        '<button type="button" class="btn btn-primary" data-action="modal-detail" data-id="' + esc(item.id) + '">' +
          icon("eye", 16) + "查看详情</button>" +
        '<button type="button" class="btn btn-ghost" data-action="modal-publish-again" data-type="' + esc(item.type) + '">' +
          icon("plus", 16) + "继续发布</button>" +
        '<button type="button" class="btn btn-ghost" data-action="modal-home">' + icon("home", 16) + "返回首页</button>" +
      "</div>" +
    "</div>";
    openModal(html);
  }

  // ------------------------------------------------------------------ 状态 / 复制按钮绑定
  function bindCopyButtons(root) {
    root.querySelectorAll('[data-action="copy-contact"]').forEach(function (button) {
      button.addEventListener("click", function () {
        var text = button.dataset.contact || "";
        copyText(text).then(function () {
          showToast("联系方式已复制", "success");
        }).catch(function () {
          showToast("复制失败，请手动选择联系方式", "error");
        });
      });
    });
  }

  function bindStatusButtons(root) {
    root.querySelectorAll('[data-action="set-status"]').forEach(function (button) {
      button.addEventListener("click", function () {
        handleStatusAction(button);
      });
    });
  }

  function handleStatusAction(button) {
    var id = button.dataset.id;
    var action = button.dataset.statusAction;
    try {
      var updated = store.updateStatus(id, action);
      if (!updated) {
        showToast("当前状态不能执行这个操作", "error");
        return;
      }
      var message = "状态已更新为「" + CORE.statusLabel(updated) + "」";
      if (action === "withdraw") message = "信息已撤回，可在「我的发布」恢复";
      if (action === "restore") message = "信息已恢复发布";
      showToast(message, "success");
      render();
    } catch (error) {
      showToast("更新失败：浏览器存储可能不可用", "error");
    }
  }

  // ------------------------------------------------------------------ 404
  function renderNotFound() {
    els.view.innerHTML = '<section class="container page-head"><div class="empty-state" style="margin-top:20px;">' +
      '<div class="empty-icon">' + icon("inbox", 34) + "</div><h3>页面不存在</h3>" +
      "<p>你访问的页面可能已经移动，或者链接写错了。</p>" +
      '<div class="empty-actions"><a class="btn btn-primary" href="#/home">' + icon("home", 16) +
      '返回首页</a><a class="btn btn-ghost" href="#/search">' + icon("search", 16) + "去搜索看看</a></div></div></section>";
    document.title = "页面不存在 · 归物";
  }

  // ------------------------------------------------------------------ 主渲染
  function render() {
    var route = parseRoute();
    var routeKey = route.name === "detail" ? "detail/" + (route.id || "") : route.name;
    var routeChanged = routeKey !== state.lastRouteKey;
    var wasOnPublish = state.lastRouteKey === "publish";
    state.lastRouteKey = routeKey;
    state.view = route.name;

    store.load();
    if (store.recovered && !state.warnedRecovered) {
      state.warnedRecovered = true;
      showToast("本地数据格式异常，已恢复演示数据", "info");
    }

    if (route.name === "search") {
      state.query = route.q || "";
    }
    if (route.name === "publish" && !wasOnPublish) {
      state.imageDraft = "";
    }

    renderChrome(route);
    if (route.name === "home") {
      renderHome();
    } else if (route.name === "search") {
      renderSearch();
    } else if (route.name === "detail") {
      renderDetail(route.id);
    } else if (route.name === "publish") {
      renderPublish(route);
    } else if (route.name === "mine") {
      renderMine();
    } else {
      renderNotFound();
    }

    if (routeChanged) {
      window.scrollTo(0, 0);
    }
  }

  function init() {
    renderFooter();
    els.modalRoot.addEventListener("click", handleModalClick);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeModal();
    });
    window.addEventListener("hashchange", function () { render(); });
    if (!window.location.hash) {
      window.location.hash = "#/home";
    }
    render();
  }

  init();
})();
