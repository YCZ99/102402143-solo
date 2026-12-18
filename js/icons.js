/*
 * 归物 · 图标集（内联 SVG，不依赖外部图片或字体库）。
 * 所有图标都是 24×24 线框风格，颜色继承 currentColor。
 */
(function (global) {
  "use strict";

  var ICONS = {
    logo: '<path d="M4 8.5A7.5 7.5 0 0 1 19 7"/><path d="M19 3v4h-4"/><path d="M20 15.5A7.5 7.5 0 0 1 5 17"/><path d="M5 21v-4h4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
    location: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    "arrow-left": '<path d="m15 18-6-6 6-6"/>',
    "arrow-right": '<path d="m9 18 6-6-6-6"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    shield: '<path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6Z"/><path d="m9 12 2 2 4-4"/>',
    alert: '<path d="M12 4 3 20h18Z"/><path d="M12 9v5M12 17h.01"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m21 15-5-5L5 20"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h9a6 6 0 0 1 6 6v1"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    inbox: '<path d="M4 5h16v14H4Z"/><path d="M4 13h5l2 3h2l2-3h5"/>',
    send: '<path d="m21 3-7 18-4-7-7-4Z"/><path d="m10 14 4-4"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="16" r="1.2"/>',
    message: '<path d="M4 5.5A3.5 3.5 0 0 1 7.5 2h9A3.5 3.5 0 0 1 20 5.5v6a3.5 3.5 0 0 1-3.5 3.5H11l-4 3v-3.2A3.5 3.5 0 0 1 4 11.5Z"/><path d="M8 8h8M8 11h5"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    phone: '<path d="M6.5 3h3l1.5 4-2 1.5a12 12 0 0 0 6.5 6.5L17 13l4 1.5v3A2.5 2.5 0 0 1 18.5 20 15.5 15.5 0 0 1 4 5.5 2.5 2.5 0 0 1 6.5 3Z"/>',
    wechat: '<path d="M4 5.5A3.5 3.5 0 0 1 7.5 2h9A3.5 3.5 0 0 1 20 5.5v6a3.5 3.5 0 0 1-3.5 3.5H11l-4 3v-3.2A3.5 3.5 0 0 1 4 11.5Z"/><path d="M8 8h8M8 11h5"/>',
    qq: '<circle cx="12" cy="9" r="4"/><path d="M8 16c-2 1-3 3-3 4h14c0-1-1-3-3-4"/><circle cx="10.5" cy="9" r=".6" fill="currentColor"/><circle cx="13.5" cy="9" r=".6" fill="currentColor"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M12 9h5M12 12h5M12 15h3"/>',
    keys: '<circle cx="8" cy="8" r="3"/><path d="m10.2 10.2 8.3 8.3"/><path d="m15 15 2-2M17 17l2-2"/>',
    bottle: '<path d="M9 3h6"/><path d="M10 3v3l-2 3v9a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2-3V3"/><path d="M8 13h8"/>',
    umbrella: '<path d="M3 12a9 9 0 0 1 18 0Z"/><path d="M12 12v7a2 2 0 0 1-4 0"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="2"/><rect x="17" y="14" width="4" height="6" rx="2"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z"/><path d="M4 5.5V21.5"/><path d="M8 7h8M8 11h6"/>',
    electronics: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 3h2M10 18h4"/><path d="m13 8-2 4h3l-2 4"/>',
    other: '<path d="M4 8 12 4l8 4v8l-8 4-8-4Z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  };

  function icon(name, size) {
    var content = ICONS[name] || ICONS.other;
    var px = size || 20;
    return '<svg class="icon icon-' + name + '" width="' + px + '" height="' + px +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + content + '</svg>';
  }

  global.GuiWuIcons = {
    icon: icon,
    names: Object.keys(ICONS),
  };
})(typeof window !== "undefined" ? window : globalThis);
