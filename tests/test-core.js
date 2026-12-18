/* 归物 · QUnit 白盒测试
   重点覆盖：纯函数、表单校验、筛选/排序、状态流转、localStorage 存储层。 */

(function () {
  "use strict";

  var CORE = window.GuiWuCore;
  var DATA = window.GuiWuData;

  function makeItem(overrides) {
    return Object.assign({
      id: "item_a",
      type: "lost",
      title: "黑色长柄雨伞落在图书馆",
      category: "umbrella",
      location: "library",
      happenedAt: "2026-12-16T08:00:00+08:00",
      description: "黑色长柄雨伞落在图书馆三楼靠窗座位",
      contactName: "林同学",
      contactType: "wechat",
      contactValue: "lin_demo_2026",
      image: "",
      status: "open",
      ownerId: "owner_a",
      createdAt: "2026-12-16T08:00:00+08:00",
      updatedAt: "2026-12-16T08:00:00+08:00",
    }, overrides || {});
  }

  function validForm() {
    return {
      type: "lost",
      title: "黑色长柄雨伞",
      category: "umbrella",
      location: "library",
      happenedAt: "2026-12-16T09:00",
      description: "落在图书馆三楼靠窗座位",
      contactName: "林同学",
      contactType: "wechat",
      contactValue: "lin_demo_2026",
      image: "",
    };
  }

  function memoryStorage() {
    var data = {};
    return {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
      setItem: function (key, value) { data[key] = String(value); },
      removeItem: function (key) { delete data[key]; },
    };
  }

  QUnit.module("core 纯函数");

  QUnit.test("escapeHtml 转义标签和引号", function (assert) {
    var input = "<script>\"x\" & 'y'</script>";
    var expected = "&lt;script&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/script&gt;";
    assert.equal(CORE.escapeHtml(input), expected);
    assert.equal(CORE.escapeHtml(null), "");
  });

  QUnit.test("normalizeText 去空格并转小写", function (assert) {
    assert.equal(CORE.normalizeText("  AbC  "), "abc");
    assert.equal(CORE.normalizeText(null), "");
  });

  QUnit.test("statusLabel 按类型和状态返回中文标签", function (assert) {
    assert.equal(CORE.statusLabel({ type: "lost", status: "open" }), "进行中");
    assert.equal(CORE.statusLabel({ type: "lost", status: "done" }), "已找到");
    assert.equal(CORE.statusLabel({ type: "found", status: "done" }), "已归还");
    assert.equal(CORE.statusLabel({ type: "lost", status: "withdrawn" }), "已撤回");
  });

  QUnit.test("nextStatus 只允许合法状态流转", function (assert) {
    assert.equal(CORE.nextStatus({ type: "lost", status: "open" }, "done"), "done");
    assert.equal(CORE.nextStatus({ type: "found", status: "open" }, "done"), "done");
    assert.equal(CORE.nextStatus({ type: "lost", status: "done" }, "reopen"), "open");
    assert.equal(CORE.nextStatus({ type: "lost", status: "open" }, "withdraw"), "withdrawn");
    assert.equal(CORE.nextStatus({ type: "lost", status: "done" }, "withdraw"), "withdrawn");
    assert.equal(CORE.nextStatus({ type: "lost", status: "withdrawn" }, "restore"), "open");
    assert.equal(CORE.nextStatus({ type: "lost", status: "open" }, "restore"), null);
    assert.equal(CORE.nextStatus({ type: "lost", status: "withdrawn" }, "done"), null);
  });

  QUnit.test("statusActionLabel 为寻物/招领给出不同动作文案", function (assert) {
    assert.equal(CORE.statusActionLabel({ type: "lost", status: "open" }, "done"), "标记为已找到");
    assert.equal(CORE.statusActionLabel({ type: "found", status: "open" }, "done"), "标记为已归还");
    assert.equal(CORE.statusActionLabel({ type: "lost", status: "open" }, "withdraw"), "撤回信息");
    assert.equal(CORE.statusActionLabel({ type: "lost", status: "done" }, "reopen"), "重新开启");
    assert.equal(CORE.statusActionLabel({ type: "lost", status: "withdrawn" }, "restore"), "恢复发布");
  });

  QUnit.test("maskContact 对手机号、微信、QQ 脱敏", function (assert) {
    assert.equal(CORE.maskContact("phone", "13800002043"), "138****2043");
    assert.equal(CORE.maskContact("wechat", "lin_demo_2026"), "li***6");
    assert.equal(CORE.maskContact("qq", "1000001234"), "10****34");
    assert.equal(CORE.maskContact("phone", "123"), "123");
    assert.equal(CORE.maskContact("wechat", ""), "未填写");
  });

  QUnit.test("formatRelativeTime 处理刚刚/分钟/小时/天/更早", function (assert) {
    var now = new Date("2026-12-16T12:00:00+08:00");
    assert.equal(CORE.formatRelativeTime("2026-12-16T11:59:30+08:00", now), "刚刚");
    assert.equal(CORE.formatRelativeTime("2026-12-16T11:30:00+08:00", now), "30 分钟前");
    assert.equal(CORE.formatRelativeTime("2026-12-16T09:00:00+08:00", now), "3 小时前");
    assert.equal(CORE.formatRelativeTime("2026-12-14T12:00:00+08:00", now), "2 天前");
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(CORE.formatRelativeTime("2026-12-01T12:00:00+08:00", now)));
    assert.equal(CORE.formatRelativeTime("not-a-date", now), "时间未知");
  });

  QUnit.test("formatDateTime 输出形如 YYYY-MM-DD HH:mm", function (assert) {
    assert.ok(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(CORE.formatDateTime("2026-12-16T12:00:00+08:00")));
    assert.equal(CORE.formatDateTime("not-a-date"), "时间未知");
  });

  QUnit.test("validateContact 校验手机号、微信、QQ", function (assert) {
    assert.equal(CORE.validateContact("phone", "13800002043"), "");
    assert.ok(CORE.validateContact("phone", "abc"));
    assert.ok(CORE.validateContact("phone", "123"));
    assert.equal(CORE.validateContact("wechat", "lin_demo_2026"), "");
    assert.ok(CORE.validateContact("wechat", "a"));
    assert.equal(CORE.validateContact("qq", "1000001234"), "");
    assert.ok(CORE.validateContact("qq", "abc"));
  });

  QUnit.test("validateItemForm 接受完整合法表单", function (assert) {
    var result = CORE.validateItemForm(validForm(), new Date("2026-12-16T12:00:00+08:00"));
    assert.true(result.valid);
    assert.deepEqual(result.errors, {});
    assert.equal(result.data.title, "黑色长柄雨伞");
    assert.equal(result.data.contactValue, "lin_demo_2026");
  });

  QUnit.test("validateItemForm 拒绝缺字段的表单", function (assert) {
    var result = CORE.validateItemForm({}, new Date("2026-12-16T12:00:00+08:00"));
    assert.false(result.valid);
    assert.ok(result.errors.type);
    assert.ok(result.errors.title);
    assert.ok(result.errors.category);
    assert.ok(result.errors.location);
    assert.ok(result.errors.happenedAt);
    assert.ok(result.errors.description);
    assert.ok(result.errors.contactName);
    assert.ok(result.errors.contactType);
  });

  QUnit.test("validateItemForm 拒绝非法联系方式和未来时间", function (assert) {
    var now = new Date("2026-12-16T12:00:00+08:00");
    var badContact = validForm();
    badContact.contactType = "qq";
    badContact.contactValue = "abc";
    assert.ok(CORE.validateItemForm(badContact, now).errors.contactValue);

    var future = validForm();
    future.happenedAt = "2026-12-20T09:00";
    assert.ok(CORE.validateItemForm(future, now).errors.happenedAt);

    var badImage = validForm();
    badImage.image = "http://example.com/a.png";
    assert.ok(CORE.validateItemForm(badImage, now).errors.image);
  });

  QUnit.test("validateItemForm 拒绝过短/过长的标题和描述", function (assert) {
    var now = new Date("2026-12-16T12:00:00+08:00");
    var shortTitle = validForm();
    shortTitle.title = "a";
    assert.ok(CORE.validateItemForm(shortTitle, now).errors.title);

    var longTitle = validForm();
    longTitle.title = "一".repeat(41);
    assert.ok(CORE.validateItemForm(longTitle, now).errors.title);

    var shortDesc = validForm();
    shortDesc.description = "abc";
    assert.ok(CORE.validateItemForm(shortDesc, now).errors.description);

    var longDesc = validForm();
    longDesc.description = "一".repeat(301);
    assert.ok(CORE.validateItemForm(longDesc, now).errors.description);
  });

  QUnit.test("filterItems 按类型、分类、地点筛选", function (assert) {
    var items = [
      makeItem({ id: "a", type: "lost", category: "umbrella", location: "library", status: "open", createdAt: "2026-12-16T08:00:00+08:00" }),
      makeItem({ id: "b", type: "found", category: "card", location: "canteen", status: "open", createdAt: "2026-12-16T09:00:00+08:00", title: "捡到校园卡", description: "在二食堂捡到一张校园卡" }),
      makeItem({ id: "c", type: "lost", category: "card", location: "library", status: "done", createdAt: "2026-12-15T10:00:00+08:00", title: "校园卡已找到", description: "校园卡在图书馆服务台" }),
      makeItem({ id: "d", type: "lost", category: "umbrella", location: "library", status: "withdrawn", createdAt: "2026-12-14T08:00:00+08:00", title: "灰色围巾（已撤回）", description: "已撤回的信息" }),
    ];
    assert.deepEqual(CORE.filterItems(items, { type: "lost" }).map(function (x) { return x.id; }), ["a", "c"]);
    assert.deepEqual(CORE.filterItems(items, { category: "card" }).map(function (x) { return x.id; }), ["b", "c"]);
    assert.deepEqual(CORE.filterItems(items, { location: "library" }).map(function (x) { return x.id; }), ["a", "c"]);
    assert.deepEqual(CORE.filterItems(items, { includeWithdrawn: true }).map(function (x) { return x.id; }), ["b", "a", "c", "d"]);
  });

  QUnit.test("filterItems 支持关键词、多词与空结果", function (assert) {
    var items = [
      makeItem({ id: "a", title: "黑色长柄雨伞落在图书馆", description: "黑色长柄雨伞落在图书馆三楼靠窗座位", location: "library", category: "umbrella" }),
      makeItem({ id: "b", title: "捡到校园卡", description: "在二食堂捡到一张校园卡", location: "canteen", category: "card", createdAt: "2026-12-16T09:00:00+08:00" }),
      makeItem({ id: "c", title: "校园卡已找到", description: "校园卡在图书馆服务台", location: "library", category: "card", status: "done", createdAt: "2026-12-15T10:00:00+08:00" }),
    ];
    assert.deepEqual(CORE.filterItems(items, { query: "雨伞" }).map(function (x) { return x.id; }), ["a"]);
    assert.deepEqual(CORE.filterItems(items, { query: "图书馆 雨伞" }).map(function (x) { return x.id; }), ["a"]);
    assert.deepEqual(CORE.filterItems(items, { query: "校园卡" }).map(function (x) { return x.id; }), ["b", "c"]);
    assert.deepEqual(CORE.filterItems(items, { query: "不存在的关键词" }).map(function (x) { return x.id; }), []);
  });

  QUnit.test("filterItems 支持状态筛选", function (assert) {
    var items = [
      makeItem({ id: "a", status: "open", createdAt: "2026-12-16T08:00:00+08:00" }),
      makeItem({ id: "b", status: "open", createdAt: "2026-12-16T09:00:00+08:00" }),
      makeItem({ id: "c", status: "done", createdAt: "2026-12-15T10:00:00+08:00" }),
    ];
    assert.deepEqual(CORE.filterItems(items, { status: "open" }).map(function (x) { return x.id; }), ["b", "a"]);
    assert.deepEqual(CORE.filterItems(items, { status: "done" }).map(function (x) { return x.id; }), ["c"]);
  });

  QUnit.test("sortItems 支持进行中优先、最新、最早", function (assert) {
    var items = [
      makeItem({ id: "a", createdAt: "2026-12-16T08:00:00+08:00" }),
      makeItem({ id: "b", createdAt: "2026-12-16T09:00:00+08:00" }),
      makeItem({ id: "c", status: "done", createdAt: "2026-12-15T10:00:00+08:00" }),
      makeItem({ id: "d", status: "withdrawn", createdAt: "2026-12-14T08:00:00+08:00" }),
    ];
    assert.deepEqual(CORE.sortItems(items, "newest").map(function (x) { return x.id; }), ["b", "a", "c", "d"]);
    assert.deepEqual(CORE.sortItems(items, "oldest").map(function (x) { return x.id; }), ["d", "c", "a", "b"]);
    assert.deepEqual(CORE.sortItems(items, "open-first").map(function (x) { return x.id; }), ["b", "a", "c", "d"]);
  });

  QUnit.test("createItem 生成 open 状态、时间戳和归属", function (assert) {
    var item = CORE.createItem(validForm(), "owner_x", new Date("2026-12-16T12:00:00+08:00"), "fixed_id");
    assert.equal(item.id, "fixed_id");
    assert.equal(item.status, "open");
    assert.equal(item.ownerId, "owner_x");
    assert.equal(item.type, "lost");
    assert.equal(item.createdAt, "2026-12-16T04:00:00.000Z");
    assert.equal(item.updatedAt, "2026-12-16T04:00:00.000Z");
  });

  QUnit.test("updateItemStatus 更新状态但不修改原数组", function (assert) {
    var items = [makeItem({ id: "a", status: "open" }), makeItem({ id: "b", status: "open" })];
    var now = new Date("2026-12-16T12:00:00+08:00");
    var updated = CORE.updateItemStatus(items, "a", "done", now);
    assert.equal(updated.find(function (x) { return x.id === "a"; }).status, "done");
    assert.equal(items[0].status, "open");
    assert.equal(CORE.updateItemStatus(items, "a", "restore", now), items);
    assert.equal(CORE.updateItemStatus(items, "missing", "done", now), items);
  });

  QUnit.test("getMyItems 只返回当前 owner 的信息", function (assert) {
    var items = [
      makeItem({ id: "a", ownerId: "owner_a", updatedAt: "2026-12-16T08:00:00+08:00" }),
      makeItem({ id: "b", ownerId: "owner_b", updatedAt: "2026-12-16T09:00:00+08:00" }),
      makeItem({ id: "c", ownerId: "owner_a", updatedAt: "2026-12-15T08:00:00+08:00" }),
    ];
    assert.deepEqual(CORE.getMyItems(items, "owner_a").map(function (x) { return x.id; }), ["a", "c"]);
  });

  QUnit.test("summaryStats 统计各状态和类型", function (assert) {
    var items = [
      makeItem({ id: "a", type: "lost", status: "open" }),
      makeItem({ id: "b", type: "found", status: "open" }),
      makeItem({ id: "c", type: "lost", status: "done" }),
      makeItem({ id: "d", type: "lost", status: "withdrawn" }),
    ];
    assert.deepEqual(CORE.summaryStats(items), { total: 4, open: 2, done: 1, withdrawn: 1, lost: 3, found: 1 });
  });

  QUnit.test("isOwner 判断归属", function (assert) {
    var item = makeItem({ ownerId: "owner_a" });
    assert.true(CORE.isOwner(item, "owner_a"));
    assert.false(CORE.isOwner(item, "owner_b"));
    assert.false(CORE.isOwner(null, "owner_a"));
  });

  QUnit.module("store 持久化");

  QUnit.test("空存储时载入演示数据并写回", function (assert) {
    var storage = memoryStorage();
    var store = DATA.createStore(storage, { seed: [makeItem({ id: "seed1", ownerId: "seed" })] });
    var items = store.load();
    assert.equal(items.length, 1);
    assert.equal(items[0].id, "seed1");
    assert.ok(storage.getItem(DATA.STORAGE_KEY).indexOf("seed1") !== -1);
  });

  QUnit.test("add 写入后可以再次读取", function (assert) {
    var storage = memoryStorage();
    var store = DATA.createStore(storage, { seed: [] });
    store.load();
    store.add(makeItem({ id: "new1", ownerId: "owner_a" }));
    var items = store.load();
    assert.equal(items.length, 1);
    assert.equal(items[0].id, "new1");
  });

  QUnit.test("updateStatus 持久化状态变化", function (assert) {
    var storage = memoryStorage();
    var store = DATA.createStore(storage, { seed: [makeItem({ id: "a", ownerId: "owner_a" })] });
    store.load();
    var updated = store.updateStatus("a", "done", new Date("2026-12-16T12:00:00+08:00"));
    assert.equal(updated.status, "done");
    assert.equal(store.get("a").status, "done");
  });

  QUnit.test("损坏的 JSON 会回退到演示数据", function (assert) {
    var storage = memoryStorage();
    storage.setItem(DATA.STORAGE_KEY, "{bad json");
    var store = DATA.createStore(storage, { seed: [makeItem({ id: "seed2", ownerId: "seed" })] });
    var items = store.load();
    assert.equal(items.length, 1);
    assert.equal(items[0].id, "seed2");
    assert.true(store.recovered);
  });

  QUnit.test("reset 恢复演示数据", function (assert) {
    var storage = memoryStorage();
    var store = DATA.createStore(storage, { seed: [makeItem({ id: "seed3", ownerId: "seed" })] });
    store.load();
    store.add(makeItem({ id: "extra", ownerId: "owner_a" }));
    assert.equal(store.load().length, 2);
    store.reset();
    assert.equal(store.load().length, 1);
    assert.equal(store.load()[0].id, "seed3");
  });
})();
