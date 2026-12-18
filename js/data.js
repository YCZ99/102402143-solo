/*
 * 归物 · 校园失物招领 —— 演示数据与 localStorage 存储层。
 *
 * 演示数据中的姓名、电话、微信号、QQ 号全部是虚构的，仅用于课程作业展示。
 */
(function (global) {
  "use strict";

  var CORE = global.GuiWuCore;
  if (!CORE) {
    throw new Error("GuiWuCore 未加载：请先引入 js/core.js");
  }

  var STORAGE_KEY = "guiwu.items.v1";
  var OWNER_KEY = "guiwu.owner.v1";

  var SEED_ITEMS = [
    {
      id: "seed_umbrella_001",
      type: "lost",
      title: "黑色长柄雨伞落在图书馆三楼",
      category: "umbrella",
      location: "library",
      happenedAt: "2026-12-16T09:10:00+08:00",
      description: "昨天下午在图书馆三楼靠窗自习区，离开时把一把黑色长柄伞落在座位旁。伞柄有一圈银色包边，伞面内侧有一小块白色标签。",
      contactName: "林同学",
      contactType: "wechat",
      contactValue: "lin_demo_2026",
      image: "",
      status: "open",
      ownerId: "seed",
      createdAt: "2026-12-16T09:25:00+08:00",
      updatedAt: "2026-12-16T09:25:00+08:00",
    },
    {
      id: "seed_card_002",
      type: "found",
      title: "捡到一张校园卡（尾号 2043）",
      category: "card",
      location: "canteen",
      happenedAt: "2026-12-16T12:05:00+08:00",
      description: "在二食堂一楼窗口旁捡到一张校园卡，卡面姓名已做遮挡，尾号 2043。请失主描述卡面信息或学号后四位认领。",
      contactName: "陈同学",
      contactType: "phone",
      contactValue: "13800002043",
      image: "",
      status: "open",
      ownerId: "seed",
      createdAt: "2026-12-16T12:18:00+08:00",
      updatedAt: "2026-12-16T12:18:00+08:00",
    },
    {
      id: "seed_headphones_003",
      type: "lost",
      title: "白色头戴式耳机忘在教学楼 A 区",
      category: "headphones",
      location: "teaching",
      happenedAt: "2026-12-16T14:20:00+08:00",
      description: "教学楼 A 区 305 教室，白色头戴式耳机忘在课桌抽屉里。耳罩有一点磨损，收纳袋是浅灰色的。",
      contactName: "周同学",
      contactType: "qq",
      contactValue: "1000001234",
      image: "",
      status: "open",
      ownerId: "seed",
      createdAt: "2026-12-16T14:35:00+08:00",
      updatedAt: "2026-12-16T14:35:00+08:00",
    },
    {
      id: "seed_keys_004",
      type: "found",
      title: "一串钥匙，挂着蓝色小熊",
      category: "keys",
      location: "sports",
      happenedAt: "2026-12-16T15:10:00+08:00",
      description: "运动场看台第三排捡到一串钥匙，有三把钥匙和一个蓝色小熊挂件。钥匙上还贴着一小段白色胶带。",
      contactName: "吴同学",
      contactType: "wechat",
      contactValue: "wu_demo_2026",
      image: "",
      status: "open",
      ownerId: "seed",
      createdAt: "2026-12-16T15:22:00+08:00",
      updatedAt: "2026-12-16T15:22:00+08:00",
    },
    {
      id: "seed_book_005",
      type: "lost",
      title: "《数据结构》教材落在教学楼 B 区",
      category: "book",
      location: "teaching",
      happenedAt: "2026-12-16T10:00:00+08:00",
      description: "《数据结构（C 语言版）》教材落在教学楼 B 区 201，扉页写有名字，里面夹着一张复习提纲。",
      contactName: "黄同学",
      contactType: "phone",
      contactValue: "13800005678",
      image: "",
      status: "open",
      ownerId: "seed",
      createdAt: "2026-12-16T10:18:00+08:00",
      updatedAt: "2026-12-16T10:18:00+08:00",
    },
    {
      id: "seed_bottle_006",
      type: "found",
      title: "白色保温杯，杯身有卡通贴纸",
      category: "bottle",
      location: "library",
      happenedAt: "2026-12-15T20:30:00+08:00",
      description: "图书馆二楼饮水机旁捡到一个白色保温杯，杯身贴有卡通贴纸，杯盖是浅蓝色。已经放在图书馆一楼服务台。",
      contactName: "郑同学",
      contactType: "wechat",
      contactValue: "zheng_demo_2026",
      image: "",
      status: "open",
      ownerId: "seed",
      createdAt: "2026-12-15T20:45:00+08:00",
      updatedAt: "2026-12-15T20:45:00+08:00",
    },
    {
      id: "seed_power_007",
      type: "lost",
      title: "黑色充电宝落在宿舍楼下自习室",
      category: "electronics",
      location: "dorm",
      happenedAt: "2026-12-15T22:00:00+08:00",
      description: "宿舍区 3 号楼楼下自习室，黑色充电宝落在一个靠墙插座旁，带一根短 Type-C 线。充电宝侧面有一道浅色划痕。",
      contactName: "许同学",
      contactType: "phone",
      contactValue: "13800009012",
      image: "",
      status: "open",
      ownerId: "seed",
      createdAt: "2026-12-15T22:12:00+08:00",
      updatedAt: "2026-12-15T22:12:00+08:00",
    },
    {
      id: "seed_studentcard_008",
      type: "found",
      title: "学生证已由失主认领",
      category: "card",
      location: "teaching",
      happenedAt: "2026-12-14T16:40:00+08:00",
      description: "教学楼 C 区一楼大厅捡到一本学生证，姓名和照片已做遮挡处理。失主已联系核对并领回，信息保留以便查询。",
      contactName: "何同学",
      contactType: "phone",
      contactValue: "13800003456",
      image: "",
      status: "done",
      ownerId: "seed",
      createdAt: "2026-12-14T16:55:00+08:00",
      updatedAt: "2026-12-15T09:10:00+08:00",
    },
    {
      id: "seed_backpack_009",
      type: "found",
      title: "蓝色双肩包已归还",
      category: "other",
      location: "library",
      happenedAt: "2026-12-13T18:20:00+08:00",
      description: "图书馆一楼存包柜旁捡到一个蓝色双肩包，里面有笔记本和水杯。已联系到失主并归还。",
      contactName: "郭同学",
      contactType: "wechat",
      contactValue: "guo_demo_2026",
      image: "",
      status: "done",
      ownerId: "seed",
      createdAt: "2026-12-13T18:35:00+08:00",
      updatedAt: "2026-12-14T10:20:00+08:00",
    },
    {
      id: "seed_scarf_010",
      type: "lost",
      title: "灰色围巾（已撤回）",
      category: "other",
      location: "teaching",
      happenedAt: "2026-12-12T08:30:00+08:00",
      description: "这条信息是演示用的已撤回状态，不会出现在公开列表中，只用于验证撤回/恢复流程。",
      contactName: "演示同学",
      contactType: "wechat",
      contactValue: "demo_withdrawn",
      image: "",
      status: "withdrawn",
      ownerId: "seed",
      createdAt: "2026-12-12T08:45:00+08:00",
      updatedAt: "2026-12-12T09:00:00+08:00",
    },
  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function createStore(storage, options) {
    var opts = options || {};
    var key = opts.key || STORAGE_KEY;
    var seed = opts.seed || SEED_ITEMS;
    var store = {
      recovered: false,
      storage: storage,
    };

    function readRaw() {
      try {
        return storage.getItem(key);
      } catch (error) {
        return null;
      }
    }

    function writeRaw(value) {
      // 如果 localStorage 被浏览器禁用或写满，异常交给上层处理。
      storage.setItem(key, value);
    }

    store.load = function () {
      var raw = readRaw();
      if (!raw) {
        store.recovered = false;
        var initial = clone(seed);
        try {
          store.save(initial);
        } catch (ignored) {
          // localStorage 被禁用时仍然返回演示数据，页面可以只读使用。
        }
        return initial;
      }
      try {
        var parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          throw new Error("数据不是数组");
        }
        store.recovered = false;
        return parsed;
      } catch (error) {
        store.recovered = true;
        var fallback = clone(seed);
        try {
          store.save(fallback);
        } catch (ignored) {
          // 如果连写回都失败，至少把演示数据返回给页面。
        }
        return fallback;
      }
    };

    store.save = function (items) {
      writeRaw(JSON.stringify(items));
      return items;
    };

    store.list = function () {
      return store.load();
    };

    store.get = function (id) {
      return CORE.getItemById(store.load(), id);
    };

    store.add = function (item) {
      var items = store.load();
      items.push(item);
      store.save(items);
      return item;
    };

    store.updateStatus = function (id, action, now) {
      var items = store.load();
      var updated = CORE.updateItemStatus(items, id, action, now);
      store.save(updated);
      return CORE.getItemById(updated, id);
    };

    store.myItems = function (ownerId) {
      return CORE.getMyItems(store.load(), ownerId);
    };

    store.stats = function () {
      return CORE.summaryStats(store.load());
    };

    store.reset = function () {
      var initial = clone(seed);
      store.save(initial);
      store.recovered = false;
      return initial;
    };

    return store;
  }

  function getOrCreateOwnerId(storage) {
    var existing = null;
    try {
      existing = storage.getItem(OWNER_KEY);
    } catch (error) {
      existing = null;
    }
    if (!existing) {
      existing = CORE.generateId("owner");
      try {
        storage.setItem(OWNER_KEY, existing);
      } catch (error) {
        // 无法持久化时仍然返回一个本次会话内可用的 id。
      }
    }
    return existing;
  }

  global.GuiWuData = {
    STORAGE_KEY: STORAGE_KEY,
    OWNER_KEY: OWNER_KEY,
    SEED_ITEMS: SEED_ITEMS,
    createStore: createStore,
    getOrCreateOwnerId: getOrCreateOwnerId,
  };
})(typeof window !== "undefined" ? window : globalThis);
