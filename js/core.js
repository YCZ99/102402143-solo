/*
 * 归物 · 校园失物招领 —— 核心纯函数。
 *
 * 这一层不访问 DOM、不访问 localStorage，因此可以直接用 QUnit 做白盒单元测试。
 * 上层 app.js 只负责渲染和事件；数据读写由 data.js 的 store 负责。
 */
(function (global, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.GuiWuCore = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var CATEGORIES = {
    card: "证件 / 校园卡",
    keys: "钥匙",
    bottle: "水杯",
    umbrella: "雨伞",
    headphones: "耳机",
    book: "书籍 / 文具",
    electronics: "电子产品",
    other: "其他",
  };

  var LOCATIONS = {
    teaching: "教学楼",
    library: "图书馆",
    canteen: "食堂",
    dorm: "宿舍区",
    sports: "运动场",
    other: "其他地点",
  };

  var CONTACT_TYPES = {
    phone: "手机",
    wechat: "微信",
    qq: "QQ",
  };

  var TYPE_LABELS = {
    lost: "寻物",
    found: "招领",
  };

  var STATUS_LABELS = {
    open: "进行中",
    done: "已完成",
    withdrawn: "已撤回",
  };

  var ALLOWED_CATEGORIES = Object.keys(CATEGORIES);
  var ALLOWED_LOCATIONS = Object.keys(LOCATIONS);
  var ALLOWED_CONTACT_TYPES = Object.keys(CONTACT_TYPES);

  function normalizeText(value) {
    return String(value == null ? "" : value).trim().toLowerCase();
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function truncate(value, length) {
    var text = String(value == null ? "" : value);
    if (text.length <= length) {
      return text;
    }
    return text.slice(0, Math.max(0, length - 1)) + "…";
  }

  function labelOf(map, key, fallback) {
    return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : (fallback || "其他");
  }

  function categoryLabel(key) {
    return labelOf(CATEGORIES, key, "其他");
  }

  function locationLabel(key) {
    return labelOf(LOCATIONS, key, "其他地点");
  }

  function contactTypeLabel(key) {
    return labelOf(CONTACT_TYPES, key, "联系方式");
  }

  function typeLabel(key) {
    return labelOf(TYPE_LABELS, key, "信息");
  }

  function statusLabel(item) {
    if (!item) {
      return "";
    }
    if (item.status === "withdrawn") {
      return "已撤回";
    }
    if (item.status === "done") {
      return item.type === "lost" ? "已找到" : "已归还";
    }
    return "进行中";
  }

  function statusActionLabel(item, action) {
    if (action === "done") {
      return item && item.type === "lost" ? "标记为已找到" : "标记为已归还";
    }
    if (action === "reopen") {
      return "重新开启";
    }
    if (action === "withdraw") {
      return "撤回信息";
    }
    if (action === "restore") {
      return "恢复发布";
    }
    return "";
  }

  function nextStatus(item, action) {
    if (!item) {
      return null;
    }
    if (action === "done" && item.status === "open") {
      return "done";
    }
    if (action === "reopen" && item.status === "done") {
      return "open";
    }
    if (action === "withdraw" && (item.status === "open" || item.status === "done")) {
      return "withdrawn";
    }
    if (action === "restore" && item.status === "withdrawn") {
      return "open";
    }
    return null;
  }

  function maskContact(type, value) {
    var text = String(value == null ? "" : value).trim();
    if (!text) {
      return "未填写";
    }
    if (type === "phone") {
      if (text.length <= 7) {
        return text;
      }
      return text.slice(0, 3) + "****" + text.slice(-4);
    }
    if (type === "qq") {
      if (text.length <= 4) {
        return text;
      }
      return text.slice(0, 2) + "****" + text.slice(-2);
    }
    if (text.length <= 3) {
      return text;
    }
    return text.slice(0, 2) + "***" + text.slice(-1);
  }

  function formatDateTime(value) {
    var date = value instanceof Date ? value : new Date(value);
    if (isNaN(date.getTime())) {
      return "时间未知";
    }
    function pad(number) {
      return String(number).padStart(2, "0");
    }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
      " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function formatRelativeTime(value, now) {
    var date = value instanceof Date ? value : new Date(value);
    var current = now instanceof Date ? now : new Date(now || Date.now());
    if (isNaN(date.getTime())) {
      return "时间未知";
    }
    var diff = current.getTime() - date.getTime();
    if (diff < 0) {
      return "刚刚";
    }
    if (diff < 60 * 1000) {
      return "刚刚";
    }
    if (diff < 60 * 60 * 1000) {
      return Math.floor(diff / (60 * 1000)) + " 分钟前";
    }
    if (diff < 24 * 60 * 60 * 1000) {
      return Math.floor(diff / (60 * 60 * 1000)) + " 小时前";
    }
    if (diff < 7 * 24 * 60 * 60 * 1000) {
      return Math.floor(diff / (24 * 60 * 60 * 1000)) + " 天前";
    }
    return formatDateTime(date).slice(0, 10);
  }

  function validateContact(type, value) {
    var text = String(value == null ? "" : value).trim();
    if (!text) {
      return "请填写联系方式";
    }
    if (type === "phone") {
      var digits = text.replace(/[^\d]/g, "");
      if (!/^[\d+\-\s]{7,20}$/.test(text) || digits.length < 7) {
        return "手机号格式不正确";
      }
      return "";
    }
    if (type === "wechat") {
      if (!/^[A-Za-z0-9_-]{5,30}$/.test(text)) {
        return "微信号应为 5–30 位字母、数字、下划线或短横线";
      }
      return "";
    }
    if (type === "qq") {
      if (!/^\d{5,12}$/.test(text)) {
        return "QQ 号应为 5–12 位数字";
      }
      return "";
    }
    return "请选择联系方式类型";
  }

  function validateItemForm(data, now) {
    var input = data || {};
    var errors = {};
    var current = now instanceof Date ? now : new Date(now || Date.now());
    var type = input.type === "found" ? "found" : (input.type === "lost" ? "lost" : "");
    if (!type) {
      errors.type = "请选择寻物或招领";
    }
    var title = String(input.title || "").trim();
    if (title.length < 2 || title.length > 40) {
      errors.title = "标题需为 2–40 个字";
    }
    var category = String(input.category || "");
    if (ALLOWED_CATEGORIES.indexOf(category) === -1) {
      errors.category = "请选择物品分类";
    }
    var location = String(input.location || "");
    if (ALLOWED_LOCATIONS.indexOf(location) === -1) {
      errors.location = "请选择地点";
    }
    var happenedAt = input.happenedAt ? new Date(input.happenedAt) : null;
    if (!happenedAt || isNaN(happenedAt.getTime())) {
      errors.happenedAt = "请选择丢失或拾获的时间";
    } else if (happenedAt.getTime() > current.getTime() + 24 * 60 * 60 * 1000) {
      errors.happenedAt = "时间不能晚于现在太多";
    }
    var description = String(input.description || "").trim();
    if (description.length < 4 || description.length > 300) {
      errors.description = "描述需为 4–300 个字";
    }
    var contactName = String(input.contactName || "").trim();
    if (contactName.length < 1 || contactName.length > 20) {
      errors.contactName = "请填写称呼（1–20 个字）";
    }
    var contactType = String(input.contactType || "");
    if (ALLOWED_CONTACT_TYPES.indexOf(contactType) === -1) {
      errors.contactType = "请选择联系方式类型";
    } else {
      var contactError = validateContact(contactType, input.contactValue);
      if (contactError) {
        errors.contactValue = contactError;
      }
    }
    var image = String(input.image || "");
    if (image && image.indexOf("data:image/") !== 0) {
      errors.image = "图片格式不正确";
    }
    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
      data: {
        type: type,
        title: title,
        category: category,
        location: location,
        happenedAt: happenedAt ? happenedAt.toISOString() : "",
        description: description,
        contactName: contactName,
        contactType: contactType,
        contactValue: String(input.contactValue || "").trim(),
        image: image,
      },
    };
  }

  function generateId(prefix) {
    var base = prefix || "item";
    try {
      if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return base + "_" + crypto.randomUUID();
      }
    } catch (error) {
      // file:// 或受限环境下 crypto.randomUUID 可能不可用，走下面的降级方案。
    }
    return base + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
  }

  function createItem(data, ownerId, now, id) {
    var timestamp = now instanceof Date ? now : new Date(now || Date.now());
    return {
      id: id || generateId("item"),
      type: data.type,
      title: data.title,
      category: data.category,
      location: data.location,
      happenedAt: data.happenedAt,
      description: data.description,
      contactName: data.contactName,
      contactType: data.contactType,
      contactValue: data.contactValue,
      image: data.image || "",
      status: "open",
      ownerId: ownerId || "anonymous",
      createdAt: timestamp.toISOString(),
      updatedAt: timestamp.toISOString(),
    };
  }

  function getItemById(items, id) {
    var list = items || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) {
        return list[i];
      }
    }
    return null;
  }

  function updateItemStatus(items, id, action, now) {
    var list = items || [];
    var timestamp = now instanceof Date ? now : new Date(now || Date.now());
    var target = getItemById(list, id);
    if (!target) {
      return list;
    }
    var status = nextStatus(target, action);
    if (!status) {
      return list;
    }
    return list.map(function (item) {
      if (item.id !== id) {
        return item;
      }
      return Object.assign({}, item, {
        status: status,
        updatedAt: timestamp.toISOString(),
      });
    });
  }

  function getMyItems(items, ownerId) {
    return (items || []).filter(function (item) {
      return item.ownerId === ownerId;
    }).sort(function (a, b) {
      return new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime();
    });
  }

  function sortItems(items, order) {
    var list = (items || []).slice();
    var byNewest = function (a, b) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    };
    if (order === "oldest") {
      return list.sort(function (a, b) {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
    }
    if (order === "newest") {
      return list.sort(byNewest);
    }
    // 默认：进行中优先，已完成其次，已撤回最后；同状态按最新创建。
    var rank = { open: 0, done: 1, withdrawn: 2 };
    return list.sort(function (a, b) {
      var ra = rank[a.status] == null ? 9 : rank[a.status];
      var rb = rank[b.status] == null ? 9 : rank[b.status];
      if (ra !== rb) {
        return ra - rb;
      }
      return byNewest(a, b);
    });
  }

  function filterItems(items, filters) {
    var options = filters || {};
    var query = normalizeText(options.query);
    var terms = query ? query.split(/\s+/).filter(Boolean) : [];
    var includeWithdrawn = Boolean(options.includeWithdrawn);
    var result = (items || []).filter(function (item) {
      if (!includeWithdrawn && item.status === "withdrawn") {
        return false;
      }
      if (options.type && options.type !== "all" && item.type !== options.type) {
        return false;
      }
      if (options.status && options.status !== "all" && item.status !== options.status) {
        return false;
      }
      if (options.category && options.category !== "all" && item.category !== options.category) {
        return false;
      }
      if (options.location && options.location !== "all" && item.location !== options.location) {
        return false;
      }
      if (options.ownerId && item.ownerId !== options.ownerId) {
        return false;
      }
      if (terms.length) {
        var haystack = normalizeText([
          item.title,
          item.description,
          categoryLabel(item.category),
          locationLabel(item.location),
          typeLabel(item.type),
        ].join(" "));
        for (var i = 0; i < terms.length; i += 1) {
          if (haystack.indexOf(terms[i]) === -1) {
            return false;
          }
        }
      }
      return true;
    });
    return sortItems(result, options.sort || "open-first");
  }

  function summaryStats(items) {
    var list = items || [];
    var stats = { total: list.length, open: 0, done: 0, withdrawn: 0, lost: 0, found: 0 };
    list.forEach(function (item) {
      if (item.status === "open") {
        stats.open += 1;
      } else if (item.status === "done") {
        stats.done += 1;
      } else if (item.status === "withdrawn") {
        stats.withdrawn += 1;
      }
      if (item.type === "lost") {
        stats.lost += 1;
      } else if (item.type === "found") {
        stats.found += 1;
      }
    });
    return stats;
  }

  function isOwner(item, ownerId) {
    return Boolean(item && ownerId && item.ownerId === ownerId);
  }

  return {
    CATEGORIES: CATEGORIES,
    LOCATIONS: LOCATIONS,
    CONTACT_TYPES: CONTACT_TYPES,
    TYPE_LABELS: TYPE_LABELS,
    STATUS_LABELS: STATUS_LABELS,
    ALLOWED_CATEGORIES: ALLOWED_CATEGORIES,
    ALLOWED_LOCATIONS: ALLOWED_LOCATIONS,
    ALLOWED_CONTACT_TYPES: ALLOWED_CONTACT_TYPES,
    normalizeText: normalizeText,
    escapeHtml: escapeHtml,
    truncate: truncate,
    categoryLabel: categoryLabel,
    locationLabel: locationLabel,
    contactTypeLabel: contactTypeLabel,
    typeLabel: typeLabel,
    statusLabel: statusLabel,
    statusActionLabel: statusActionLabel,
    nextStatus: nextStatus,
    maskContact: maskContact,
    formatDateTime: formatDateTime,
    formatRelativeTime: formatRelativeTime,
    validateContact: validateContact,
    validateItemForm: validateItemForm,
    generateId: generateId,
    createItem: createItem,
    getItemById: getItemById,
    updateItemStatus: updateItemStatus,
    getMyItems: getMyItems,
    sortItems: sortItems,
    filterItems: filterItems,
    summaryStats: summaryStats,
    isOwner: isOwner,
  };
});
