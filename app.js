(() => {
  "use strict";

  const STORAGE_KEY = "metro-start:v2";
  const TILE_COLOR = "#0078d7";
  const SIZES = new Set(["small", "medium", "wide", "large"]);
  const THEMES = new Set(["dark", "light"]);
  const BADGE_POSITIONS = new Set(["top", "bottom"]);
  const DEFAULT_GROUP_ID = "docker-services";
  const DEFAULT_GROUPS = [
    { id: DEFAULT_GROUP_ID, name: "容器服务" },
  ];
  const ENGINES = {
    bing: {
      label: "Bing",
      url: "https://www.bing.com/search?q=",
    },
    google: {
      label: "Google",
      url: "https://www.google.com/search?q=",
    },
    baidu: {
      label: "百度",
      url: "https://www.baidu.com/s?wd=",
    },
    duckduckgo: {
      label: "DuckDuckGo",
      url: "https://duckduckgo.com/?q=",
    },
  };
  const DEFAULT_SETTINGS = {
    theme: "dark",
    showIcons: true,
    engine: "bing",
    activeGroup: "",
  };
  const DOCKER_SERVICES = [
    { id: "sun-panel", name: "Sun-Panel", port: 3003, size: "large", icon: "dashboard" },
    { id: "jellyfin", name: "Jellyfin", port: 8096, size: "wide", icon: "movie" },
    { id: "emby", name: "Emby", port: 8098, size: "wide", icon: "play" },
    { id: "portainer", name: "Portainer", port: 9000, size: "medium", icon: "cube" },
    { id: "home-assistant", name: "Home Assistant", port: 8123, size: "medium", icon: "home" },
    { id: "smartstrm", name: "SmartStrm", port: 8024, size: "wide", icon: "film" },
    { id: "auto-symlink", name: "AutoSymlink", port: 8095, size: "medium", icon: "link" },
    { id: "mdc-ng", name: "MDC-NG", port: 9208, size: "medium", icon: "database" },
    { id: "ecomp", name: "Ecomp", port: 5000, size: "medium", icon: "apps" },
    { id: "workbuddy", name: "WorkBuddy", port: 8788, size: "medium", icon: "terminal" },
    { id: "quantumark", name: "QuantumArk", port: 8790, size: "medium", icon: "cloud" },
    { id: "weiyu-mcp", name: "未雨 MCP", port: 8787, size: "small", icon: "server" },
    { id: "meatshell", name: "MeatShell", port: 8765, size: "small", icon: "tools" },
    { id: "danmu-api", name: "弹幕 API", port: 9321, size: "small", icon: "alarm" },
    { id: "scheduled-tasks", name: "定时任务", port: 3012, size: "small", icon: "calendar" },
    { id: "ophanim", name: "OPHANIM", port: 18789, size: "small", icon: "tv" },
  ];

  const ICON_ALIASES = {
    globe: "earth",
    world: "earth",
    internet: "earth",
    browser: "earth",
    settings: "cog",
    setting: "cog",
    video: "play",
    movie: "play",
    store: "shop",
    email: "mail",
    photo: "photo",
    github: "github",
  };

  const elements = {
    viewport: document.querySelector("#tile-viewport"),
    track: document.querySelector("#tile-track"),
    pageControls: document.querySelector("#page-controls"),
    pagePrev: document.querySelector("#page-prev"),
    pageNext: document.querySelector("#page-next"),
    pageDots: document.querySelector("#page-dots"),
    pageStatus: document.querySelector("#page-status"),
    emptyState: document.querySelector("#empty-state"),
    bookmarksTitle: document.querySelector("#bookmarks-title"),
    emptyCopy: document.querySelector("#empty-copy"),
    engine: document.querySelector("#engine"),
    searchForm: document.querySelector("#search-form"),
    searchInput: document.querySelector("#search-input"),
    settingsButton: document.querySelector("#settings-button"),
    bookmarkDialog: document.querySelector("#bookmark-dialog"),
    bookmarkForm: document.querySelector("#bookmark-form"),
    dialogTitle: document.querySelector("#dialog-title"),
    bookmarkId: document.querySelector("#bookmark-id"),
    bookmarkName: document.querySelector("#bookmark-name"),
    bookmarkUrl: document.querySelector("#bookmark-url"),
    bookmarkSize: document.querySelector("#bookmark-size"),
    bookmarkGroup: document.querySelector("#bookmark-group"),
    bookmarkBadgePosition: document.querySelector("#bookmark-badge-position"),
    bookmarkBadge: document.querySelector("#bookmark-badge"),
    bookmarkIcon: document.querySelector("#bookmark-icon"),
    iconPreview: document.querySelector("#icon-preview"),
    iconSuggestions: [...document.querySelectorAll(".icon-suggestions [data-icon]")],
    formError: document.querySelector("#form-error"),
    deleteButton: document.querySelector("#delete-button"),
    settingsDialog: document.querySelector("#settings-dialog"),
    themeToggle: document.querySelector("#theme-toggle"),
    iconsToggle: document.querySelector("#icons-toggle"),
    resetButton: document.querySelector("#reset-button"),
    groupEditor: document.querySelector("#group-editor"),
    groupCount: document.querySelector("#group-count"),
    settingsGroupSelect: document.querySelector("#settings-group-select"),
    settingsAddBookmark: document.querySelector("#settings-add-bookmark"),
    newGroupName: document.querySelector("#new-group-name"),
    addGroupButton: document.querySelector("#add-group-button"),
    storageBackend: document.querySelector("#storage-backend"),
    storageRevision: document.querySelector("#storage-revision"),
    storageStatus: document.querySelector("#storage-status"),
    storageSync: document.querySelector("#storage-sync"),
    storageReload: document.querySelector("#storage-reload"),
    storageHint: document.querySelector("#storage-hint"),
    toast: document.querySelector("#toast"),
  };

  const API_STATE = "api/state";
  const API_TIMEOUT_MS = 5000;
  const SAVE_DEBOUNCE_MS = 250;
  const remote = {
    mode: "local",
    revision: 0,
    saving: false,
    dirty: false,
    degraded: false,
    backend: "",
    host: "",
    timer: 0,
    announced: false,
  };

  let state = null;
  let activeGroupId = DEFAULT_GROUP_ID;
  let toastTimer = 0;
  let toastHideTimer = 0;
  let suppressClickUntil = 0;
  let dragState = null;
  let bookmarkArmTimer = 0;
  let resetArmTimer = 0;
  let groupArmTimer = 0;
  let groupArmId = "";
  let availableIcons = null;
  let tilePages = [];
  let currentPage = 0;
  let isPaging = false;
  let pageTimer = 0;
  let swipeState = null;
  let resizeFrame = 0;
  let layoutFrame = 0;
  let drawerCloseTimer = 0;
  let drawerLastFocus = null;
  let activeDrawer = null;
  let flipState = null;
  let flipTimer = 0;
  const PAGE_GAP = 22;
  const PAGE_TRANSITION_MS = 400;
  const TILE_FLIP_MS = 360;
  const DRAWER_TRANSITION_MS = 300;

  init();

  function init() {
    state = loadState();
    saveLocal();
    ensureActiveGroup();
    applySettings();
    renderBookmarks({ animateEntering: true });
    syncEngineUI();
    bindEvents();
    checkStorageAvailability();
    updateStorageUI();
    syncFromServer().catch((error) => {
      console.warn("服务器同步失败。", error);
      markOffline();
    });
  }

  async function apiRequest(url, options = {}) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS);
    try {
      return await fetch(url, { ...options, signal: controller.signal, cache: "no-store" });
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function syncFromServer({ reload = false } = {}) {
    let response;
    try {
      response = await apiRequest(API_STATE);
    } catch (error) {
      console.warn("无法连接服务器。", error);
      markOffline();
      return false;
    }

    if (!response.ok) {
      markOffline();
      return false;
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      markOffline();
      return false;
    }

    remote.mode = "server";
    remote.degraded = false;
    remote.backend = payload.storage?.backend || "";
    remote.host = payload.storage?.host || payload.storage?.path || "";
    remote.revision = Number(payload.revision) || 0;

    if (payload.data) {
      adoptServerState(payload.data, { reload });
    } else {
      await seedServer();
    }

    updateStorageUI();
    return true;
  }

  function adoptServerState(raw, { reload = false } = {}) {
    const next = sanitizeState(raw);
    if (!next) return;

    state = next;
    saveLocal();
    ensureActiveGroup();
    applySettings();
    renderBookmarks({ keepPage: !reload });
    syncEngineUI();
    if (elements.groupEditor && elements.settingsDialog?.open) renderGroupEditor();
    updateStorageUI();
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== "object") return null;
    try {
      const groups = sanitizeGroups(raw.groups);
      const groupIds = new Set(groups.map((group) => group.id));
      const fallbackGroupId = groups[0].id;
      const bookmarks = Array.isArray(raw.bookmarks)
        ? sanitizeBookmarks(raw.bookmarks, groupIds, fallbackGroupId)
        : [];
      return { groups, bookmarks, settings: sanitizeSettings(raw.settings) };
    } catch (error) {
      console.warn("服务器数据格式不正确，已忽略。", error);
      return null;
    }
  }

  async function seedServer() {
    const local = readLocalState();
    if (local) {
      // baseRevision 0 makes the import safe when several tabs start at once.
      const ok = await putServerState(local, 0);
      if (ok) {
        state = local;
        saveLocal();
        ensureActiveGroup();
        applySettings();
        renderBookmarks();
        syncEngineUI();
      } else {
        await pullServerState();
      }
      return;
    }

    const ok = await putServerState(state, 0);
    if (!ok) await pullServerState();
  }

  async function pullServerState() {
    try {
      const response = await apiRequest(API_STATE);
      if (!response.ok) return false;
      const payload = await response.json();
      remote.revision = Number(payload.revision) || 0;
      if (payload.data) adoptServerState(payload.data, { reload: true });
      return true;
    } catch {
      markOffline();
      return false;
    }
  }

  async function putServerState(payload, baseRevision) {
    try {
      const response = await apiRequest(API_STATE, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, baseRevision }),
      });

      if (response.status === 409) {
        const conflict = await response.json().catch(() => null);
        remote.revision = Number(conflict?.revision) || remote.revision;
        remote.dirty = false;
        if (conflict?.data) adoptServerState(conflict.data, { reload: true });
        if (!remote.announced) {
          remote.announced = true;
          showToast("其他设备已更新，已加载最新数据。", "error", 3600);
        }
        return false;
      }

      if (!response.ok) {
        remote.dirty = true;
        updateStorageUI();
        return false;
      }

      const result = await response.json();
      remote.revision = Number(result.revision) || remote.revision;
      remote.dirty = false;
      remote.degraded = false;
      updateStorageUI();
      return true;
    } catch (error) {
      console.warn("保存到服务器失败。", error);
      remote.dirty = true;
      markOffline();
      return false;
    }
  }

  function markOffline() {
    remote.mode = "local";
    remote.degraded = true;
    updateStorageUI();
    if (!remote.announced) {
      remote.announced = true;
      showToast("服务器不可达，当前改动只保存在本机。", "error", 4400);
    }
  }

  function scheduleRemoteSave() {
    if (remote.mode !== "server") return;
    remote.dirty = true;
    updateStorageUI();
    window.clearTimeout(remote.timer);
    remote.timer = window.setTimeout(flushRemoteSave, SAVE_DEBOUNCE_MS);
  }

  async function flushRemoteSave() {
    window.clearTimeout(remote.timer);
    if (remote.mode !== "server" || remote.saving) return;
    if (!remote.dirty) return;

    remote.saving = true;
    remote.dirty = false;
    updateStorageUI();
    try {
      await putServerState(state, remote.revision);
    } finally {
      remote.saving = false;
      updateStorageUI();
    }
  }

  function updateStorageUI() {
    const backendNames = { sqlite: "SQLite", mysql: "MySQL" };
    const label = remote.mode === "server" ? (backendNames[remote.backend] || "数据库") : "仅本机";
    if (elements.storageBackend) elements.storageBackend.textContent = label;

    if (elements.storageRevision) {
      elements.storageRevision.textContent = remote.mode === "server" ? `r${remote.revision}` : "离线";
    }

    if (elements.storageStatus) {
      let status = "仅本机";
      let stateName = "local";
      if (remote.mode === "server" && remote.saving) {
        status = "保存中";
        stateName = "saving";
      } else if (remote.mode === "server" && remote.dirty) {
        status = "待同步";
        stateName = "pending";
      } else if (remote.mode === "server") {
        status = "已同步";
        stateName = "synced";
      } else if (remote.degraded) {
        status = "离线";
        stateName = "offline";
      }
      elements.storageStatus.textContent = status;
      elements.storageStatus.dataset.state = stateName;
    }

    if (elements.storageHint) {
      elements.storageHint.textContent = remote.mode === "server"
        ? `数据保存在服务器（${label}${remote.host ? ` · ${remote.host}` : ""}），本机保留一份缓存。`
        : "服务器不可用，磁贴和设置暂存在当前浏览器。";
    }
  }

  function cloneDefaults() {
    return DOCKER_SERVICES.map(({ port, ...bookmark }) => ({
      ...bookmark,
      groupId: DEFAULT_GROUP_ID,
      url: `http://${getServiceHost()}:${port}/`,
    }));
  }

  function getServiceHost() {
    const host = window.location.hostname;
    if (!host || host === "0.0.0.0" || host === "[::]") return "localhost";
    return host;
  }

  function loadState() {
    const fallback = {
      groups: cloneGroups(),
      bookmarks: cloneDefaults(),
      settings: { ...DEFAULT_SETTINGS },
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fallback;

      const groups = sanitizeGroups(parsed.groups);
      const groupIds = new Set(groups.map((group) => group.id));
      const fallbackGroupId = groups[0].id;
      const bookmarks = Array.isArray(parsed.bookmarks)
        ? sanitizeBookmarks(parsed.bookmarks, groupIds, fallbackGroupId)
        : cloneDefaults().map((bookmark) => ({
          ...bookmark,
          groupId: groupIds.has(bookmark.groupId) ? bookmark.groupId : fallbackGroupId,
        }));
      const settings = sanitizeSettings(parsed.settings);

      return { groups, bookmarks, settings };
    } catch (error) {
      console.warn("无法读取本地快捷方式数据，已使用默认值。", error);
      return fallback;
    }
  }

  function cloneGroups() {
    return DEFAULT_GROUPS.map((group) => ({ ...group }));
  }

  function sanitizeBookmarks(items, groupIds, fallbackGroupId) {
    const seenIds = new Set();
    const result = [];

    for (const item of items) {
      const bookmark = sanitizeBookmark(item, groupIds, fallbackGroupId);
      if (!bookmark) continue;

      if (seenIds.has(bookmark.id)) {
        bookmark.id = createId();
      }

      seenIds.add(bookmark.id);
      result.push(bookmark);
    }

    return result;
  }

  function sanitizeBookmark(item, groupIds, fallbackGroupId) {
    if (!item || typeof item !== "object") return null;

    const name = String(item.name || "").trim().slice(0, 40);
    const url = parseWebUrl(item.url);
    if (!name || !url) return null;
    const badge = normalizeBadge(item.badge);

    return {
      id: typeof item.id === "string" && item.id ? item.id.slice(0, 100) : createId(),
      name,
      groupId: groupIds.has(item.groupId) ? item.groupId : fallbackGroupId,
      url: url.href,
      size: SIZES.has(item.size) ? item.size : "medium",
      color: TILE_COLOR,
      icon: normalizeIcon(item.icon),
      badge,
      badgePosition: badge
        ? (BADGE_POSITIONS.has(item.badgePosition) ? item.badgePosition : "top")
        : "",
    };
  }

  function sanitizeGroups(raw) {
    const seenIds = new Set();
    const seenNames = new Set();
    const result = [];

    for (const item of Array.isArray(raw) ? raw : []) {
      if (!item || typeof item !== "object") continue;
      const name = String(item.name || "").trim().slice(0, 24);
      if (!name || seenNames.has(name)) continue;

      let id = typeof item.id === "string" && item.id ? item.id.slice(0, 100) : createId();
      if (seenIds.has(id)) id = createId();
      seenIds.add(id);
      seenNames.add(name);
      result.push({ id, name });
    }

    return result.length ? result : cloneGroups();
  }

  function sanitizeSettings(raw) {
    const settings = raw && typeof raw === "object" ? raw : {};

    return {
      theme: THEMES.has(settings.theme) ? settings.theme : DEFAULT_SETTINGS.theme,
      showIcons: typeof settings.showIcons === "boolean" ? settings.showIcons : DEFAULT_SETTINGS.showIcons,
      engine: Object.hasOwn(ENGINES, settings.engine) ? settings.engine : DEFAULT_SETTINGS.engine,
      activeGroup: typeof settings.activeGroup === "string" ? settings.activeGroup.slice(0, 100) : "",
    };
  }

  function saveState() {
    saveLocal();
    scheduleRemoteSave();
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("无法保存本地快捷方式数据。", error);
    }
  }

  function readLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return sanitizeState(JSON.parse(raw));
    } catch (error) {
      console.warn("本地缓存不可读。", error);
      return null;
    }
  }

  function checkStorageAvailability() {
    try {
      const testKey = `${STORAGE_KEY}:test`;
      localStorage.setItem(testKey, "1");
      localStorage.removeItem(testKey);
    } catch {
      showToast("浏览器未允许本地存储，本次修改不会保存。", "error", 4400);
    }
  }

  function applySettings() {
    const { theme, showIcons } = state.settings;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.icons = showIcons ? "show" : "hide";
    elements.themeToggle.checked = theme === "dark";
    elements.iconsToggle.checked = showIcons;

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.content = theme === "dark" ? "#07101a" : "#dcebf3";
    }
  }

  function syncEngineUI() {
    elements.engine.value = state.settings.engine;
  }

  function renderBookmarks({
    keepPage = false,
    animateEntering = false,
    enteringId = "",
    revealId = "",
  } = {}) {
    window.clearTimeout(pageTimer);
    window.clearTimeout(flipTimer);
    flipState = null;
    stopPageAnimation();
    swipeState = null;
    elements.track.replaceChildren();
    elements.track.style.transition = "none";
    elements.track.style.transform = "translate3d(0, 0, 0)";

    const activeBookmarks = getActiveBookmarks();
    const fragment = document.createDocumentFragment();
    activeBookmarks.forEach((bookmark, index) => {
      fragment.append(createTile(bookmark, index));
    });

    elements.viewport.hidden = activeBookmarks.length === 0;
    elements.emptyState.hidden = activeBookmarks.length !== 0;
    elements.track.append(fragment);
    updateCount();
    syncGroupHeading();
    queuePageRebuild({ keepPage, animateEntering, enteringId, revealId });
  }

  function startEnteringAnimations(enteringId = "") {
    const wraps = [...elements.track.querySelectorAll(".tile-wrap")];
    const targets = enteringId
      ? wraps.filter((wrap) => wrap.dataset.id === enteringId)
      : wraps;
    if (!targets.length) return;

    const animationToken = createId();
    elements.track.dataset.enterToken = animationToken;
    targets.forEach((wrap, index) => {
      wrap.style.setProperty("--enter-order", String(index));
      wrap.classList.add("tile-entering");
    });

    window.setTimeout(() => {
      if (elements.track.dataset.enterToken !== animationToken) return;
      targets.forEach((wrap) => {
        wrap.classList.remove("tile-entering");
        wrap.style.removeProperty("--enter-order");
      });
    }, 1200);
  }

  function createTile(bookmark, index) {
    const wrap = document.createElement("li");
    wrap.className = `tile-wrap tile-wrap--${bookmark.size}`;
    wrap.dataset.id = bookmark.id;
    wrap.dataset.size = bookmark.size;
    wrap.style.setProperty("--order", String(index));
    if (bookmark.badge && (bookmark.badgePosition || "top") === "top") {
      wrap.classList.add("has-top-badge");
    }

    const tile = document.createElement("a");
    tile.className = `tile tile--${bookmark.size}`;
    tile.href = bookmark.url;
    tile.dataset.id = bookmark.id;
    tile.draggable = false;
    tile.setAttribute("aria-label", `${bookmark.name}，打开 ${getHostLabel(bookmark.url)}`);
    tile.style.setProperty("--tile-bg", TILE_COLOR);
    tile.style.setProperty("--tile-fg", getContrastColor(TILE_COLOR));

    const front = document.createElement("span");
    front.className = "tile-face tile-face--front";

    const icon = document.createElement("span");
    icon.className = `mif-${bookmark.icon} tile-icon`;
    icon.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.className = "tile-label branding-bar";
    label.textContent = bookmark.name;

    front.append(icon, label);

    if (bookmark.badge) {
      const badge = document.createElement("span");
      badge.className = `tile-badge badge-${bookmark.badgePosition || "top"}`;
      badge.textContent = bookmark.badge;
      badge.setAttribute("aria-hidden", "true");
      front.append(badge);
    }

    const back = document.createElement("span");
    back.className = "tile-face tile-face--back";
    back.setAttribute("aria-hidden", "true");

    const backHost = document.createElement("span");
    backHost.className = "tile-back-host";
    backHost.textContent = getHostLabel(bookmark.url);

    const backOpen = document.createElement("span");
    backOpen.className = "tile-back-open";
    backOpen.textContent = "打开";

    back.append(backHost, backOpen);
    tile.append(front, back);

    const editButton = document.createElement("button");
    editButton.className = "tile-edit";
    editButton.type = "button";
    editButton.dataset.editId = bookmark.id;
    editButton.title = `编辑 ${bookmark.name}`;
    editButton.setAttribute("aria-label", `编辑 ${bookmark.name}`);
    editButton.innerHTML = '<span class="mif-pencil2" aria-hidden="true"></span>';

    wrap.append(tile, editButton);
    return wrap;
  }

  function getActiveGroup() {
    return state.groups.find((group) => group.id === activeGroupId) || state.groups[0];
  }

  function getActiveBookmarks() {
    return state.bookmarks.filter((bookmark) => bookmark.groupId === activeGroupId);
  }

  function ensureActiveGroup() {
    const remembered = state.settings?.activeGroup;
    if (remembered && state.groups.some((group) => group.id === remembered)) {
      activeGroupId = remembered;
      return;
    }
    if (!state.groups.some((group) => group.id === activeGroupId)) {
      activeGroupId = state.groups[0].id;
    }
  }

  function rememberActiveGroup() {
    if (!state?.settings) return;
    if (state.settings.activeGroup === activeGroupId) return;
    state.settings.activeGroup = activeGroupId;
    saveState();
  }

  function updateCount() {
    elements.emptyCopy.textContent = `“${getActiveGroup().name}”还没有磁贴。添加一个常用地址，让它成为你的第一块磁贴。`;
  }

  function syncGroupHeading() {
    const group = getActiveGroup();
    elements.bookmarksTitle.textContent = group.name;
    elements.viewport.setAttribute("aria-label", `${group.name}磁贴`);
  }

  function selectGroup(groupId) {
    if (!state.groups.some((group) => group.id === groupId)) return;
    activeGroupId = groupId;
    rememberActiveGroup();
    renderBookmarks();
    if (elements.settingsDialog.open) syncSettingsGroupSelect();
  }

  function queuePageRebuild(options = {}) {
    window.cancelAnimationFrame(layoutFrame);
    layoutFrame = window.requestAnimationFrame(() => {
      rebuildPages(options);
    });
  }

  function rebuildPages({
    keepPage = true,
    focusId = "",
    animateEntering = false,
    enteringId = "",
    revealId = "",
  } = {}) {
    if (!elements.track) return;

    window.clearTimeout(pageTimer);
    stopPageAnimation();
    swipeState = null;
    const config = getPageConfig();
    const wraps = [...elements.track.querySelectorAll(".tile-wrap")];
    if (!wraps.length) {
      tilePages = [];
      currentPage = 0;
      isPaging = false;
      elements.track.replaceChildren();
      elements.viewport.style.height = "0px";
      elements.viewport.hidden = true;
      elements.pageControls.hidden = true;
      elements.track.style.transition = "none";
      elements.track.style.transform = "translate3d(0, 0, 0)";
      return;
    }

    const previousPage = keepPage ? currentPage : 0;
    tilePages = packTilesIntoPages(wraps, config);
    currentPage = Math.min(previousPage, tilePages.length - 1);
    if (revealId) {
      const revealPage = tilePages.findIndex((page) => page.some((wrap) => wrap.dataset.id === revealId));
      if (revealPage !== -1) currentPage = revealPage;
    }
    renderPages(config);
    if (animateEntering) startEnteringAnimations(enteringId);
    if (focusId) {
      window.requestAnimationFrame(() => focusTile(focusId));
    }
  }

  function renderPages(config) {
    const fragment = document.createDocumentFragment();
    const pages = tilePages.map((wraps, index) => {
      const page = document.createElement("ul");
      page.className = "tile-grid tile-page";
      page.dataset.page = String(index);
      page.setAttribute("aria-label", `第 ${index + 1} 页，共 ${tilePages.length} 页`);
      page.append(...wraps);
      fragment.append(page);
      return page;
    });

    elements.track.replaceChildren(fragment);
    elements.track.classList.remove("is-animating", "is-swiping", "is-sorting");
    elements.track.style.transition = "none";
    elements.track.style.transform = `translate3d(${-currentPage * config.pageStep}px, 0, 0)`;
    elements.viewport.hidden = false;
    elements.viewport.style.height = `${getMaxPageHeight()}px`;
    applyVisiblePage(currentPage);
    renderPageControls();
  }

  function getMaxPageHeight() {
    const pages = [...elements.track.querySelectorAll(".tile-page")];
    const heights = pages.map((page) => page.getBoundingClientRect().height);
    const maxHeight = Math.max(0, ...heights);
    return maxHeight > 0 ? maxHeight : getPageHeight(currentPage);
  }

  function getPageConfig() {
    const probe = elements.track.querySelector(".tile-grid, .tile-wrap");
    const gridStyle = getComputedStyle(probe || elements.track);
    const gap = Number.parseFloat(gridStyle.rowGap) || 0;
    const rowHeight = Number.parseFloat(gridStyle.gridAutoRows);
    const cell = Number.isFinite(rowHeight) && rowHeight > 0
      ? rowHeight
      : Number.parseFloat(gridStyle.getPropertyValue("--cell")) || 74;
    const columns = getGridColumnCount();
    const pageRows = 4;
    const pageWidth = elements.viewport.clientWidth || 1;
    const pageGap = Number.parseFloat(getComputedStyle(elements.track).columnGap) || PAGE_GAP;
    return {
      gap,
      cell,
      columns,
      pageRows,
      pageStep: pageWidth + pageGap,
      viewportWidth: pageWidth,
    };
  }

  function getGridColumnCount() {
    const width = window.innerWidth;
    if (width <= 760) return 5;
    if (width <= 1159) return 8;
    return 12;
  }

  function getPageHeight(pageIndex) {
    const page = elements.track.querySelectorAll(".tile-page")[pageIndex];
    if (!page) return 0;
    const gridHeight = page.getBoundingClientRect().height;
    if (gridHeight > 0) return Math.round(gridHeight);
    const bottom = [...page.querySelectorAll(".tile-wrap")]
      .reduce((value, wrap) => Math.max(value, wrap.offsetTop + wrap.offsetHeight), 0);
    return Math.round(bottom);
  }

  function getTileRowSpan(wrap) {
    return { small: 1, medium: 2, wide: 2, large: 4 }[wrap.dataset.size] || 2;
  }

  function getTileColumnSpan(wrap) {
    if (window.innerWidth <= 760 && ["medium", "wide", "large"].includes(wrap.dataset.size)) {
      return 4;
    }
    return { small: 1, medium: 2, wide: 4, large: 4 }[wrap.dataset.size] || 2;
  }

  function packTilesIntoPages(wraps, config) {
    const pages = [];
    let current = [];
    let occupied = new Set();

    const key = (row, column) => `${row}:${column}`;
    const canPlace = (row, column, rowSpan, columnSpan) => {
      if (column + columnSpan > config.columns || row + rowSpan > config.pageRows) return false;
      for (let r = row; r < row + rowSpan; r += 1) {
        for (let c = column; c < column + columnSpan; c += 1) {
          if (occupied.has(key(r, c))) return false;
        }
      }
      return true;
    };
    const findSpot = (rowSpan, columnSpan) => {
      for (let row = 0; row <= config.pageRows - rowSpan; row += 1) {
        for (let column = 0; column <= config.columns - columnSpan; column += 1) {
          if (canPlace(row, column, rowSpan, columnSpan)) {
            return { row, column };
          }
        }
      }
      return null;
    };
    const place = (wrap, row, column, rowSpan, columnSpan) => {
      for (let r = row; r < row + rowSpan; r += 1) {
        for (let c = column; c < column + columnSpan; c += 1) {
          occupied.add(key(r, c));
        }
      }
      current.push(wrap);
    };
    const nextPage = () => {
      if (current.length) pages.push(current);
      current = [];
      occupied = new Set();
    };

    for (const wrap of wraps) {
      const rowSpan = getTileRowSpan(wrap);
      const columnSpan = getTileColumnSpan(wrap);
      let spot = findSpot(rowSpan, columnSpan);

      if (!spot && current.length) {
        nextPage();
        spot = findSpot(rowSpan, columnSpan);
      }

      // All supported tile sizes fit one page; keep a safe fallback for malformed data.
      if (!spot) {
        nextPage();
        spot = { row: 0, column: 0 };
      }
      place(wrap, spot.row, spot.column, rowSpan, columnSpan);
    }

    if (current.length) pages.push(current);
    return pages;
  }

  function applyVisiblePage(pageIndex) {
    const pages = [...elements.track.querySelectorAll(".tile-page")];
    pages.forEach((page, index) => {
      const isHidden = index !== pageIndex;
      page.setAttribute("aria-hidden", String(isHidden));
      for (const link of page.querySelectorAll(".tile, .tile-edit")) {
        if (isHidden) link.setAttribute("tabindex", "-1");
        else link.removeAttribute("tabindex");
      }
    });
  }

  function renderPageControls() {
    const count = tilePages.length;
    elements.pageControls.hidden = count <= 1;
    elements.pageDots.replaceChildren();

    for (let index = 0; index < count; index += 1) {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "page-dot";
      dot.dataset.page = String(index);
      dot.setAttribute("aria-label", `第 ${index + 1} 页，共 ${count} 页`);
      dot.setAttribute("aria-current", index === currentPage ? "page" : "false");
      elements.pageDots.append(dot);
    }

    elements.pagePrev.disabled = currentPage === 0;
    elements.pageNext.disabled = currentPage === count - 1;
    elements.pageStatus.textContent = `第 ${currentPage + 1} 页，共 ${count} 页`;
    elements.viewport.setAttribute("aria-label", `${getActiveGroup().name}磁贴，第 ${currentPage + 1} 页，共 ${count} 页`);
  }

  function handlePageDotClick(event) {
    const dot = event.target.closest("[data-page]");
    if (!dot) return;
    goToPage(Number.parseInt(dot.dataset.page, 10));
  }

  function handlePagerWheel(event) {
    if (tilePages.length <= 1 || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    if (Math.abs(event.deltaX) < 12) return;
    goToPage(currentPage + (event.deltaX > 0 ? 1 : -1));
  }

  function handlePagerPointerDown(event) {
    if (tilePages.length <= 1 || event.button !== 0
      || event.target.closest(".tile-edit") || event.pointerType === "mouse"
      || hasOpenDialog()) return;
    swipeState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      deltaX: 0,
      active: false,
    };

  }

  function handlePagerPointerMove(event) {
    if (!swipeState || event.pointerId !== swipeState.pointerId) return;
    const dx = event.clientX - swipeState.startX;
    const dy = event.clientY - swipeState.startY;
    if (!swipeState.active) {
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy)) return;
      swipeState.active = true;
      elements.track.classList.remove("is-animating");
      elements.track.classList.add("is-swiping");
    }
    event.preventDefault();
    swipeState.deltaX = dx;
    const width = getPageStep();
    const base = -currentPage * width;
    const atStart = currentPage === 0 && dx > 0;
    const atEnd = currentPage === tilePages.length - 1 && dx < 0;
    const resistance = atStart || atEnd ? .28 : 1;
    elements.track.style.transform = `translate3d(${base + dx * resistance}px, 0, 0)`;
  }

  function handlePagerPointerUp(event) {
    if (!swipeState || event.pointerId !== swipeState.pointerId) return;
    const state = swipeState;
    swipeState = null;
    elements.track.classList.remove("is-swiping");

    if (!state.active) return;
    const threshold = Math.min(90, elements.viewport.clientWidth * .14);
    if (Math.abs(state.deltaX) >= threshold) {
      suppressClickUntil = Date.now() + 450;
      goToPage(currentPage + (state.deltaX < 0 ? 1 : -1));
    } else {
      snapToCurrentPage();
    }
  }

  function snapToCurrentPage() {
    const wasSwiping = elements.track.classList.contains("is-swiping");
    elements.track.classList.remove("is-swiping");

    if (wasSwiping) {
      animateTrackTo(-currentPage * getPageStep());
      isPaging = true;
      window.clearTimeout(pageTimer);
      pageTimer = window.setTimeout(() => {
        isPaging = false;
        elements.track.classList.remove("is-animating");
      }, PAGE_TRANSITION_MS + 20);
      return;
    }

    elements.track.classList.remove("is-animating");
    elements.track.style.transition = "none";
    elements.track.style.transform = `translate3d(${-currentPage * getPageStep()}px, 0, 0)`;
  }

  function goToPage(pageIndex) {
    if (isPaging || !tilePages.length) return;
    const target = Math.max(0, Math.min(tilePages.length - 1, pageIndex));
    if (target === currentPage) {
      snapToCurrentPage();
      return;
    }

    const config = getPageConfig();
    const startTransform = getComputedStyle(elements.track).transform;
    currentPage = target;
    isPaging = true;
    elements.track.classList.remove("is-swiping", "is-animating");
    elements.track.style.transition = "none";
    elements.track.style.transform = startTransform === "none"
      ? "translate3d(0, 0, 0)"
      : startTransform;
    void elements.track.offsetWidth;
    elements.track.classList.add("is-animating");
    elements.track.style.transition = "";
    elements.track.style.transform = `translate3d(${-currentPage * config.pageStep}px, 0, 0)`;
    elements.viewport.style.height = `${getMaxPageHeight()}px`;
    applyVisiblePage(currentPage);
    renderPageControls();

    window.clearTimeout(pageTimer);
    pageTimer = window.setTimeout(() => {
      isPaging = false;
      elements.track.classList.remove("is-animating");
    }, PAGE_TRANSITION_MS + 20);
  }

  function getPageStep() {
    const pageGap = Number.parseFloat(getComputedStyle(elements.track).columnGap) || PAGE_GAP;
    return elements.viewport.clientWidth + pageGap;
  }

  function handlePagerKeydown(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.defaultPrevented || hasOpenDialog() || isTypingTarget(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Home") goToPage(0);
    else if (event.key === "End") goToPage(tilePages.length - 1);
    else goToPage(currentPage + (event.key === "ArrowRight" ? 1 : -1));
  }

  function handleViewportResize() {
    if (!elements.track) return;
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(() => {
      queuePageRebuild({ keepPage: true });
    });
  }

  function stopPageAnimation() {
    elements.track.classList.remove("is-animating", "is-swiping");
    elements.track.style.transition = "none";
    isPaging = false;
  }

  function animateTrackTo(offsetX) {
    const startTransform = getComputedStyle(elements.track).transform;
    elements.track.classList.remove("is-animating");
    elements.track.style.transition = "none";
    elements.track.style.transform = startTransform === "none"
      ? "translate3d(0, 0, 0)"
      : startTransform;
    void elements.track.offsetWidth;
    elements.track.classList.add("is-animating");
    elements.track.style.transition = "";
    elements.track.style.transform = `translate3d(${offsetX}px, 0, 0)`;
  }

  function hasOpenDialog() {
    return Boolean(document.querySelector("dialog[open]"));
  }

  function isTypingTarget(target) {
    return target instanceof Element
      && Boolean(target.closest("input, textarea, select, [contenteditable], [role='textbox']"));
  }

  function bindEvents() {
    elements.settingsButton.addEventListener("click", openSettingsDrawer);
    elements.settingsAddBookmark.addEventListener("click", openAddFromSettings);
    elements.settingsGroupSelect.addEventListener("change", () => selectGroup(elements.settingsGroupSelect.value));
    elements.bookmarkForm.addEventListener("submit", handleBookmarkSubmit);
    elements.addGroupButton.addEventListener("click", addGroup);
    elements.newGroupName.addEventListener("keydown", handleNewGroupKeydown);
    elements.groupEditor.addEventListener("click", handleGroupEditorClick);
    elements.groupEditor.addEventListener("change", handleGroupEditorChange);
    elements.bookmarkIcon.addEventListener("input", updateIconPreview);
    elements.bookmarkIcon.addEventListener("blur", normalizeIconField);
    elements.themeToggle.addEventListener("change", handleThemeChange);
    elements.iconsToggle.addEventListener("change", handleIconsChange);
    elements.engine.addEventListener("change", handleEngineChange);
    elements.deleteButton.addEventListener("click", armDeleteBookmark);
    elements.resetButton.addEventListener("click", armResetBookmarks);

    elements.storageSync?.addEventListener("click", async () => {
      if (remote.mode !== "server") {
        const connected = await syncFromServer();
        showToast(connected ? "已连接服务器。" : "服务器仍不可用。", connected ? "info" : "error");
        return;
      }
      remote.dirty = true;
      await flushRemoteSave();
      showToast(remote.dirty ? "同步失败，请稍后重试。" : "已同步到服务器。", remote.dirty ? "error" : "info");
    });

    elements.storageReload?.addEventListener("click", async () => {
      const ok = await syncFromServer({ reload: true });
      showToast(ok ? "已从服务器重新加载。" : "无法从服务器加载。", ok ? "info" : "error");
    });

    window.addEventListener("online", () => {
      remote.announced = false;
      syncFromServer().catch(() => markOffline());
    });

    window.addEventListener("pagehide", () => {
      if (remote.mode !== "server" || !remote.dirty) return;
      window.clearTimeout(remote.timer);
      try {
        fetch(API_STATE, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...state, baseRevision: remote.revision }),
          keepalive: true,
        });
      } catch (error) {
        console.debug("页面关闭前同步失败。", error);
      }
    });

    elements.searchForm.addEventListener("submit", handleSearchSubmit);
    document.querySelector("#settings-form").addEventListener("submit", (event) => {
      event.preventDefault();
      closeDrawer();
    });
    for (const button of document.querySelectorAll("[data-close-dialog]")) {
      button.addEventListener("click", () => {
        const dialog = button.closest("dialog");
        if (dialog === elements.settingsDialog) {
          closeDrawer();
        } else if (dialog) {
          closeDialog(dialog);
        }
      });
    }

    elements.bookmarkDialog.addEventListener("click", (event) => {
      if (event.target === elements.bookmarkDialog) closeDialog(elements.bookmarkDialog);
    });
    elements.bookmarkDialog.addEventListener("close", resetDialogArms);

    elements.settingsDialog.addEventListener("click", (event) => {
      if (event.target === elements.settingsDialog) closeDrawer();
    });
    elements.settingsDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeDrawer();
    });
    elements.settingsDialog.addEventListener("close", () => {
      document.body.classList.remove("drawer-open");
      document.documentElement.classList.remove("drawer-open");
      resetDialogArms();
    });

    for (const button of elements.iconSuggestions) {
      button.addEventListener("click", () => {
        elements.bookmarkIcon.value = button.dataset.icon;
        updateIconPreview();
      });
    }

    elements.track.addEventListener("click", handleGridClick);
    elements.track.addEventListener("contextmenu", handleGridContextMenu);
    elements.track.addEventListener("keydown", handleGridKeydown);
    elements.track.addEventListener("pointerdown", handleDragStart);
    document.addEventListener("pointermove", handleDragMove, { passive: false });
    document.addEventListener("pointerup", handleDragEnd);
    document.addEventListener("pointercancel", handleDragEnd);

    document.addEventListener("keydown", handleGlobalKeydown);
    document.addEventListener("keydown", handlePagerKeydown);
    elements.pagePrev.addEventListener("click", () => goToPage(currentPage - 1));
    elements.pageNext.addEventListener("click", () => goToPage(currentPage + 1));
    elements.pageDots.addEventListener("click", handlePageDotClick);
    elements.viewport.addEventListener("wheel", handlePagerWheel, { passive: false });
    elements.viewport.addEventListener("pointerdown", handlePagerPointerDown);
    document.addEventListener("pointermove", handlePagerPointerMove, { passive: false });
    document.addEventListener("pointerup", handlePagerPointerUp);
    document.addEventListener("pointercancel", handlePagerPointerUp);
    window.addEventListener("resize", handleViewportResize, { passive: true });
    window.addEventListener("load", handleViewportResize, { once: true });
  }

  function openAddDialog() {
    elements.bookmarkForm.reset();
    elements.bookmarkId.value = "";
    elements.dialogTitle.textContent = "添加快捷方式";
    elements.bookmarkSize.value = "medium";
    populateBookmarkGroups(activeGroupId);
    elements.bookmarkBadgePosition.value = "";
    elements.bookmarkBadge.value = "";
    elements.bookmarkIcon.value = "earth";
    elements.deleteButton.hidden = true;
    clearFormError();
    updateIconPreview();
    openDialog(elements.bookmarkDialog);
    requestAnimationFrame(() => elements.bookmarkName.focus());
  }

  function openEditDialog(id) {
    const bookmark = state.bookmarks.find((item) => item.id === id);
    if (!bookmark) return;

    elements.bookmarkForm.reset();
    elements.bookmarkId.value = bookmark.id;
    elements.bookmarkName.value = bookmark.name;
    elements.bookmarkUrl.value = bookmark.url;
    elements.bookmarkSize.value = bookmark.size;
    populateBookmarkGroups(bookmark.groupId);
    elements.bookmarkBadgePosition.value = bookmark.badgePosition;
    elements.bookmarkBadge.value = bookmark.badge;
    elements.bookmarkIcon.value = bookmark.icon;
    elements.dialogTitle.textContent = "编辑快捷方式";
    elements.deleteButton.hidden = false;
    elements.deleteButton.textContent = "删除";
    elements.deleteButton.classList.remove("is-armed");
    clearFormError();
    updateIconPreview();
    openDialog(elements.bookmarkDialog);
    requestAnimationFrame(() => elements.bookmarkName.focus());
  }

  function populateBookmarkGroups(selectedId) {
    populateGroupSelect(elements.bookmarkGroup, selectedId);
  }

  function populateGroupSelect(select, selectedId) {
    const fragment = document.createDocumentFragment();

    state.groups.forEach((group) => {
      const option = document.createElement("option");
      option.value = group.id;
      option.textContent = group.name;
      fragment.append(option);
    });

    select.replaceChildren(fragment);
    select.value = state.groups.some((group) => group.id === selectedId)
      ? selectedId
      : state.groups[0].id;
  }

  function syncSettingsGroupSelect() {
    populateGroupSelect(elements.settingsGroupSelect, activeGroupId);
  }

  function openSettingsDrawer() {
    disarmGroupDelete();
    renderGroupEditor();
    elements.newGroupName.value = "";
    openDrawer(elements.settingsDialog);
    requestAnimationFrame(() => elements.themeToggle.focus({ preventScroll: true }));
  }

  function openAddFromSettings() {
    closeDrawer({ immediate: true });
    requestAnimationFrame(openAddDialog);
  }

  function renderGroupEditor() {
    const fragment = document.createDocumentFragment();
    elements.groupCount.textContent = `${state.groups.length} 个分组`;
    syncSettingsGroupSelect();

    state.groups.forEach((group, index) => {
      const item = document.createElement("div");
      item.className = "group-editor-item";
      item.dataset.groupId = group.id;

      const nameField = document.createElement("label");
      nameField.className = "group-name-field";
      const srLabel = document.createElement("span");
      srLabel.className = "sr-only";
      srLabel.textContent = "分组名称";
      const input = document.createElement("input");
      input.type = "text";
      input.className = "group-name-input";
      input.maxLength = 24;
      input.value = group.name;
      input.dataset.groupNameId = group.id;
      input.setAttribute("aria-label", `分组名称：${group.name}`);
      nameField.append(srLabel, input);

      const meta = document.createElement("span");
      meta.className = "group-tile-count";
      const count = state.bookmarks.filter((bookmark) => bookmark.groupId === group.id).length;
      meta.textContent = `${count} 个磁贴`;

      const actions = document.createElement("div");
      actions.className = "group-row-actions";

      const up = createGroupAction("arrow-up", "上移", group.id, "up", index === 0);
      const down = createGroupAction("arrow-down", "下移", group.id, "down", index === state.groups.length - 1);
      const remove = createGroupAction("bin", state.groups.length > 1 ? "删除" : "至少保留一个分组", group.id, "delete", state.groups.length <= 1);
      up.classList.add("group-action--move");
      down.classList.add("group-action--move");
      remove.classList.add("group-action--delete", "danger");
      actions.append(up, down, remove);

      item.append(nameField, meta, actions);
      fragment.append(item);
    });

    elements.groupEditor.replaceChildren(fragment);
  }

  function createGroupAction(icon, label, groupId, action, disabled) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "group-action";
    button.dataset.groupId = groupId;
    button.dataset.groupAction = action;
    button.disabled = disabled;
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = `<span class="mif-${icon}" aria-hidden="true"></span>`;
    return button;
  }

  function handleGroupEditorClick(event) {
    const button = event.target.closest("[data-group-action]");
    if (!button || button.disabled) return;
    const groupId = button.dataset.groupId;
    const action = button.dataset.groupAction;

    if (action === "up" || action === "down") {
      moveGroup(groupId, action === "up" ? -1 : 1);
    } else if (action === "delete") {
      armGroupDelete(groupId, button);
    }
  }

  function handleGroupEditorChange(event) {
    const input = event.target.closest("[data-group-name-id]");
    if (!input) return;
    renameGroup(input.dataset.groupNameId, input.value);
  }

  function handleNewGroupKeydown(event) {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    addGroup();
  }

  function addGroup() {
    const name = elements.newGroupName.value.trim().slice(0, 24);
    if (!name) {
      elements.newGroupName.focus();
      showToast("请输入分组名称。", "error");
      return;
    }
    if (state.groups.some((group) => group.name === name)) {
      elements.newGroupName.focus();
      showToast("已有同名分组，请换一个名称。", "error");
      return;
    }

    const group = { id: createId(), name };
    state.groups.push(group);
    activeGroupId = group.id;
    state.settings.activeGroup = group.id;
    elements.newGroupName.value = "";
    saveState();
    if (elements.settingsDialog.open) renderGroupEditor();
    renderBookmarks();
    showToast(`已添加分组“${name}”。`);
  }

  function renameGroup(groupId, rawName) {
    const group = state.groups.find((item) => item.id === groupId);
    if (!group) return;
    const name = String(rawName || "").trim().slice(0, 24);
    if (!name) {
      renderGroupEditor();
      showToast("分组名称不能为空。", "error");
      return;
    }
    if (state.groups.some((item) => item.id !== groupId && item.name === name)) {
      renderGroupEditor();
      showToast("已有同名分组，请换一个名称。", "error");
      return;
    }
    if (group.name === name) return;

    group.name = name;
    saveState();
    renderGroupEditor();
    syncGroupHeading();
    showToast("分组名称已更新。");
  }

  function moveGroup(groupId, offset) {
    const index = state.groups.findIndex((group) => group.id === groupId);
    const target = index + offset;
    if (index === -1 || target < 0 || target >= state.groups.length) return;
    const [group] = state.groups.splice(index, 1);
    state.groups.splice(target, 0, group);
    saveState();
    renderGroupEditor();
    showToast("分组顺序已更新。");
  }

  function armGroupDelete(groupId, button) {
    const group = state.groups.find((item) => item.id === groupId);
    if (!group) return;
    if (state.groups.length <= 1) {
      showToast("至少需要保留一个分组。", "error");
      return;
    }
    if (groupArmId !== groupId || !button.classList.contains("is-armed")) {
      disarmGroupDelete();
      groupArmId = groupId;
      button.classList.add("is-armed");
      button.title = "再次点击删除并迁移磁贴";
      button.setAttribute("aria-label", `再次点击删除分组 ${group.name}`);
      groupArmTimer = window.setTimeout(disarmGroupDelete, 3600);
      showToast(`再次点击将删除“${group.name}”，其中的磁贴会移到其他分组。`, "error", 3600);
      return;
    }

    const remaining = state.groups.filter((item) => item.id !== groupId);
    const targetGroup = remaining[0];
    state.bookmarks = state.bookmarks.map((bookmark) => (
      bookmark.groupId === groupId ? { ...bookmark, groupId: targetGroup.id } : bookmark
    ));
    state.groups = remaining;
    if (activeGroupId === groupId) activeGroupId = targetGroup.id;
    state.settings.activeGroup = activeGroupId;
    disarmGroupDelete();
    saveState();
    renderGroupEditor();
    renderBookmarks();
    showToast(`已删除“${group.name}”，磁贴已移到“${targetGroup.name}”。`);
  }

  function disarmGroupDelete() {
    window.clearTimeout(groupArmTimer);
    groupArmId = "";
    for (const button of elements.groupEditor.querySelectorAll("[data-group-action='delete'].is-armed")) {
      button.classList.remove("is-armed");
      button.title = "删除";
      const group = state.groups.find((item) => item.id === button.dataset.groupId);
      if (group) button.setAttribute("aria-label", `删除分组 ${group.name}`);
    }
  }

  function openDrawer(dialog) {
    window.clearTimeout(drawerCloseTimer);
    drawerLastFocus = document.activeElement;
    activeDrawer = dialog;
    document.body.classList.add("drawer-open");
    document.documentElement.classList.add("drawer-open");
    dialog.classList.remove("is-open", "is-closing");

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else if (typeof dialog.show === "function") {
      if (!dialog.open) dialog.show();
    } else {
      dialog.setAttribute("open", "");
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        dialog.classList.add("is-open");
      });
    });
  }

  function closeDrawer({ immediate = false } = {}) {
    const dialog = activeDrawer;
    if (!dialog?.open) return;

    const finish = () => {
      window.clearTimeout(drawerCloseTimer);
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      dialog.classList.remove("is-open", "is-closing", "is-entering");
      document.body.classList.remove("drawer-open");
      document.documentElement.classList.remove("drawer-open");
      if (drawerLastFocus instanceof HTMLElement) {
        drawerLastFocus.focus({ preventScroll: true });
      }
      drawerLastFocus = null;
      activeDrawer = null;
    };

    if (immediate) {
      finish();
      return;
    }

    if (dialog.classList.contains("is-closing")) return;
    dialog.classList.add("is-closing");
    drawerCloseTimer = window.setTimeout(finish, DRAWER_TRANSITION_MS);
  }

  function openDialog(dialog) {
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
    resetDialogArms();
  }

  function handleBookmarkSubmit(event) {
    event.preventDefault();
    clearFormError();

    const name = elements.bookmarkName.value.trim();
    const rawUrl = elements.bookmarkUrl.value.trim();
    const parsedUrl = parseWebUrl(rawUrl);
    const icon = normalizeIcon(elements.bookmarkIcon.value);
    const size = SIZES.has(elements.bookmarkSize.value) ? elements.bookmarkSize.value : "medium";
    const color = TILE_COLOR;
    const badge = normalizeBadge(elements.bookmarkBadge.value);
    const badgePosition = BADGE_POSITIONS.has(elements.bookmarkBadgePosition.value)
      ? elements.bookmarkBadgePosition.value
      : "";
    const id = elements.bookmarkId.value;
    const groupId = state.groups.some((group) => group.id === elements.bookmarkGroup.value)
      ? elements.bookmarkGroup.value
      : activeGroupId;

    if (!name) {
      showFormError("请填写快捷方式名称。");
      elements.bookmarkName.focus();
      return;
    }

    if (!parsedUrl) {
      showFormError("请输入有效的网址，例如 github.com 或 https://example.com。");
      elements.bookmarkUrl.focus();
      return;
    }

    if (id) {
      const index = state.bookmarks.findIndex((bookmark) => bookmark.id === id);
      if (index === -1) {
        showFormError("找不到要编辑的磁贴，请刷新页面后重试。");
        return;
      }

      state.bookmarks[index] = {
        ...state.bookmarks[index],
        name: name.slice(0, 40),
        groupId,
        url: parsedUrl.href,
        size,
        color,
        icon,
        badge,
        badgePosition: badge ? badgePosition || "top" : "",
      };
    } else {
      activeGroupId = groupId;
      state.settings.activeGroup = groupId;
      const bookmark = {
        id: createId(),
        name: name.slice(0, 40),
        groupId,
        url: parsedUrl.href,
        size,
        color,
        icon,
        badge,
        badgePosition: badge ? badgePosition || "top" : "",
      };
      state.bookmarks.push(bookmark);
      saveState();
      renderBookmarks({
        animateEntering: true,
        enteringId: bookmark.id,
        revealId: bookmark.id,
      });
      closeDialog(elements.bookmarkDialog);
      showToast("磁贴已添加。");
      return;
    }

    activeGroupId = groupId;
    state.settings.activeGroup = groupId;
    saveState();
    renderBookmarks({ revealId: id });
    closeDialog(elements.bookmarkDialog);
    showToast("磁贴已更新。");
  }

  function showFormError(message) {
    elements.formError.textContent = message;
    elements.formError.hidden = false;
  }

  function clearFormError() {
    elements.formError.hidden = true;
    elements.formError.textContent = "";
  }

  function updateIconPreview() {
    if (!elements.bookmarkIcon.value.trim()) {
      elements.bookmarkIcon.value = "earth";
    }
    const icon = normalizeIcon(elements.bookmarkIcon.value);
    elements.iconPreview.className = `mif-${icon} icon-preview`;
    elements.iconPreview.style.background = TILE_COLOR;
    elements.iconPreview.style.color = getContrastColor(TILE_COLOR);
  }

  function normalizeIconField() {
    elements.bookmarkIcon.value = normalizeIcon(elements.bookmarkIcon.value);
    updateIconPreview();
  }

  function handleThemeChange() {
    state.settings.theme = elements.themeToggle.checked ? "dark" : "light";
    applySettings();
    saveState();
  }

  function handleIconsChange() {
    state.settings.showIcons = elements.iconsToggle.checked;
    applySettings();
    saveState();
  }

  function handleEngineChange() {
    selectEngine(elements.engine.value);
  }

  function selectEngine(engine) {
    if (!Object.hasOwn(ENGINES, engine)) return;
    state.settings.engine = engine;
    syncEngineUI();
    saveState();
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    const query = elements.searchInput.value.trim();

    if (!query) {
      elements.searchForm.classList.remove("is-empty");
      void elements.searchForm.offsetWidth;
      elements.searchForm.classList.add("is-empty");
      elements.searchInput.focus();
      window.setTimeout(() => elements.searchForm.classList.remove("is-empty"), 360);
      return;
    }

    const directUrl = parseWebUrl(query);
    if (directUrl) {
      window.location.assign(directUrl.href);
      return;
    }

    const engine = ENGINES[state.settings.engine] || ENGINES.bing;
    window.location.assign(`${engine.url}${encodeURIComponent(query)}`);
  }

  function handleGridClick(event) {
    const editButton = event.target.closest("[data-edit-id]");
    if (editButton) {
      event.preventDefault();
      event.stopPropagation();
      openEditDialog(editButton.dataset.editId);
      return;
    }

    if (Date.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    if (event.button !== 0 || dragState?.active || hasOpenDialog()) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    const tile = event.target.closest(".tile");
    if (!tile || !elements.track.contains(tile)) return;
    if (tile.closest(".tile-page")?.getAttribute("aria-hidden") !== "false") return;

    const direction = getTileFlipDirection(event, tile);
    if (!direction) return;

    event.preventDefault();
    startTileFlip(tile, direction);
  }

  function getTileFlipDirection(event, tile) {
    if (tile.classList.contains("tile--small")) return { axis: "y", angle: -180 };

    const rect = tile.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const horizontalEdge = Math.min(x, rect.width - x) <= rect.width / 3;
    const verticalEdge = Math.min(y, rect.height - y) <= rect.height / 3;

    if (horizontalEdge) {
      return { axis: "y", angle: x < rect.width / 2 ? -180 : 180 };
    }
    if (verticalEdge) {
      return { axis: "x", angle: y < rect.height / 2 ? 180 : -180 };
    }
    return { axis: "y", angle: 180 };
  }

  function startTileFlip(tile, direction = { axis: "y", angle: 180 }) {
    if (!tile) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.location.assign(tile.href);
      return;
    }

    window.clearTimeout(flipTimer);
    if (flipState?.tile) resetTileFlip(flipState.tile);

    flipState = { tile };
    tile.dataset.flipAxis = direction.axis;
    tile.style.setProperty("--flip-angle", `${direction.angle}deg`);
    tile.setAttribute("aria-busy", "true");
    void tile.offsetWidth;
    tile.classList.add("is-flipping");

    flipTimer = window.setTimeout(() => {
      tile.classList.add("is-flipped");
      const targetUrl = tile.href;
      flipTimer = window.setTimeout(() => {
        window.location.assign(targetUrl);
      }, TILE_FLIP_MS + 40);
    }, 24);
  }

  function resetTileFlip(tile) {
    if (!tile) return;
    tile.classList.remove("is-flipping", "is-flipped");
    tile.style.removeProperty("--flip-angle");
    tile.removeAttribute("data-flip-axis");
    tile.removeAttribute("aria-busy");
    if (flipState?.tile === tile) flipState = null;
  }

  function handleGridContextMenu(event) {
    const wrap = event.target.closest(".tile-wrap");
    if (!wrap) return;
    event.preventDefault();
    openEditDialog(wrap.dataset.id);
  }

  function handleGridKeydown(event) {
    if (!event.altKey || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      return;
    }

    const wrap = event.target.closest(".tile-wrap");
    if (!wrap) return;

    const pageWraps = [...(wrap.closest(".tile-page")?.querySelectorAll(".tile-wrap") || [])];
    const index = pageWraps.indexOf(wrap);
    const offset = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= pageWraps.length) return;

    const target = pageWraps[targetIndex];
    if (offset < 0) {
      target.before(wrap);
    } else {
      target.after(wrap);
    }

    persistDomOrder();
    queuePageRebuild({ keepPage: true, focusId: wrap.dataset.id });
    showToast("磁贴顺序已更新。");
    event.preventDefault();
  }

  function handleGlobalKeydown(event) {
    if (event.key === "Enter" && !event.defaultPrevented && !event.altKey && !event.ctrlKey
      && !event.metaKey && !event.shiftKey) {
      const tile = event.target.closest?.(".tile");
      if (tile && elements.track.contains(tile)) {
        event.preventDefault();
        startTileFlip(tile, { axis: "y", angle: 180 });
        return;
      }
    }

    if (event.key === "Escape") {
      if (activeDrawer?.open) {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (elements.bookmarkDialog.open) {
        event.preventDefault();
        closeDialog(elements.bookmarkDialog);
      }
      return;
    }

    const target = event.target;
    const isTyping = target instanceof HTMLElement && (
      target.matches("input, textarea, select") || target.isContentEditable
    );

    if ((event.key === "/" && !isTyping) || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k")) {
      event.preventDefault();
      elements.searchInput.focus();
      elements.searchInput.select();
    }
  }

  function handleDragStart(event) {
    if (event.pointerType === "touch" || event.button !== 0 || event.target.closest(".tile-edit")) return;
    if (hasOpenDialog()) return;
    if (event.target.closest(".tile")?.classList.contains("is-flipping")) return;

    const tile = event.target.closest(".tile");
    const wrap = tile?.closest(".tile-wrap");
    if (!tile || !wrap) return;
    if (wrap.closest(".tile-page")?.getAttribute("aria-hidden") !== "false") return;

    dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      wrap,
      active: false,
      captureTarget: wrap,
    };
  }

  function handleDragMove(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    if (!dragState.active) {
      const distance = Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
      if (distance < 12) return;

      dragState.active = true;
      dragState.wrap.classList.add("dragging");
      elements.track.classList.add("is-sorting");

      try {
        dragState.captureTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture can fail if the pointer was already released.
      }
    }

    event.preventDefault();

    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".tile-wrap");
    if (!target || target === dragState.wrap || !elements.track.contains(target)) return;
    if (target.closest(".tile-page") !== dragState.wrap.closest(".tile-page")) return;

    const rect = target.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const isAfter = rect.width > rect.height
      ? event.clientX > centerX
      : event.clientY > centerY;

    if (isAfter) {
      target.after(dragState.wrap);
    } else {
      target.before(dragState.wrap);
    }
  }

  function handleDragEnd(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    const wasActive = dragState.active;
    const captureTarget = dragState.captureTarget;
    const movedId = dragState.wrap.dataset.id;

    if (wasActive) {
      suppressClickUntil = Date.now() + 450;
      elements.track.classList.remove("is-sorting");
      dragState.wrap.classList.remove("dragging");
      elements.track.querySelectorAll(".tile-entering").forEach((wrap) => wrap.classList.remove("tile-entering"));
      persistDomOrder();
      queuePageRebuild({ keepPage: true, focusId: movedId });
      showToast("磁贴顺序已保存。");
    }

    try {
      if (captureTarget.hasPointerCapture(event.pointerId)) {
        captureTarget.releasePointerCapture(event.pointerId);
      }
    } catch (error) {
      console.debug("Pointer capture release was unavailable.", error);
    }

    dragState = null;
  }

  function persistDomOrder() {
    const byId = new Map(state.bookmarks.map((bookmark) => [bookmark.id, bookmark]));
    const ordered = [...elements.track.querySelectorAll(".tile-wrap")]
      .map((wrap) => byId.get(wrap.dataset.id))
      .filter((bookmark) => bookmark?.groupId === activeGroupId);

    if (!ordered.length) return;

    const groupIds = state.bookmarks
      .filter((bookmark) => bookmark.groupId === activeGroupId)
      .map((bookmark) => bookmark.id);
    if (ordered.length !== groupIds.length || ordered.some((bookmark) => !groupIds.includes(bookmark.id))) {
      return;
    }

    const groupSlots = state.bookmarks
      .map((bookmark, index) => bookmark.groupId === activeGroupId ? index : -1)
      .filter((index) => index !== -1);
    groupSlots.forEach((index, position) => {
      state.bookmarks[index] = ordered[position];
    });
    saveState();
  }

  function focusTile(id) {
    const wrap = [...elements.track.querySelectorAll(".tile-wrap")]
      .find((item) => item.dataset.id === id);
    wrap?.querySelector(".tile")?.focus();
  }

  function armDeleteBookmark() {
    const id = elements.bookmarkId.value;
    if (!id) return;

    if (!elements.deleteButton.classList.contains("is-armed")) {
      elements.deleteButton.classList.add("is-armed");
      elements.deleteButton.textContent = "再次点击删除";
      window.clearTimeout(bookmarkArmTimer);
      bookmarkArmTimer = window.setTimeout(disarmDeleteButton, 3200);
      return;
    }

    state.bookmarks = state.bookmarks.filter((bookmark) => bookmark.id !== id);
    saveState();
    renderBookmarks();
    closeDialog(elements.bookmarkDialog);
    showToast("磁贴已删除。");
  }

  function disarmDeleteButton() {
    elements.deleteButton.classList.remove("is-armed");
    elements.deleteButton.textContent = "删除";
  }

  function armResetBookmarks() {
    if (!elements.resetButton.classList.contains("is-armed")) {
      elements.resetButton.classList.add("is-armed");
      elements.resetButton.textContent = "再次点击恢复默认";
      window.clearTimeout(resetArmTimer);
      resetArmTimer = window.setTimeout(disarmResetButton, 3200);
      return;
    }

    if (!state.groups.some((group) => group.id === DEFAULT_GROUP_ID)) {
      state.groups.push({ id: DEFAULT_GROUP_ID, name: "容器服务" });
    }
    state.bookmarks = cloneDefaults();
    activeGroupId = DEFAULT_GROUP_ID;
    state.settings.activeGroup = DEFAULT_GROUP_ID;
    saveState();
    renderGroupEditor();
    renderBookmarks();
    disarmResetButton();
    showToast("已恢复默认磁贴，自定义分组已保留。");
  }

  function disarmResetButton() {
    elements.resetButton.classList.remove("is-armed");
    elements.resetButton.textContent = "恢复默认磁贴";
  }

  function resetDialogArms() {
    window.clearTimeout(bookmarkArmTimer);
    window.clearTimeout(resetArmTimer);
    disarmDeleteButton();
    disarmResetButton();
    disarmGroupDelete();
    clearFormError();
  }

  function showToast(message, type = "info", duration = 2600) {
    window.clearTimeout(toastTimer);
    window.clearTimeout(toastHideTimer);

    elements.toast.textContent = message;
    elements.toast.dataset.type = type;
    elements.toast.hidden = false;

    requestAnimationFrame(() => {
      elements.toast.classList.add("is-visible");
    });

    toastTimer = window.setTimeout(() => {
      elements.toast.classList.remove("is-visible");
      toastHideTimer = window.setTimeout(() => {
        elements.toast.hidden = true;
      }, 220);
    }, duration);
  }

  function parseWebUrl(value) {
    let raw = String(value || "").trim();
    if (!raw || /\s/.test(raw)) return null;

    if (!/^[a-z][a-z\d+.-]*:\/\//i.test(raw)) {
      raw = `https://${raw}`;
    }

    try {
      const parsed = new URL(raw);
      if (!["http:", "https:"].includes(parsed.protocol)) return null;

      const host = parsed.hostname.toLowerCase();
      const isLocalhost = host === "localhost";
      const isIpv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
      const hasDomain = host.includes(".");

      if (!isLocalhost && !isIpv4 && !hasDomain) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function getHostLabel(url) {
    try {
      const parsed = new URL(url);
      return `${parsed.hostname.replace(/^www\./, "")}:${parsed.port || (parsed.protocol === "https:" ? "443" : "80")}`;
    } catch {
      return url;
    }
  }

  function normalizeColor(value) {
    const color = String(value || "").trim();
    return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : "#0078d7";
  }

  function normalizeBadge(value) {
    return String(value || "").trim().slice(0, 12);
  }

  function normalizeIcon(value) {
    const icon = String(value || "").trim().toLowerCase();
    if (!icon) return "earth";
    if (ICON_ALIASES[icon]) return ICON_ALIASES[icon];
    if (!/^[a-z0-9-]+$/.test(icon)) return "earth";

    const icons = getAvailableIcons();
    return icons.size === 0 || icons.has(icon) ? icon : "earth";
  }

  function getAvailableIcons() {
    if (availableIcons) return availableIcons;

    availableIcons = new Set();
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          const match = rule.selectorText?.match(/^\.mif-([a-z0-9-]+)::?before$/);
          if (match) availableIcons.add(match[1]);
        }
      } catch (error) {
        console.debug("Icon stylesheet could not be inspected.", error);
      }
    }

    return availableIcons;
  }

  function getContrastColor(hexColor) {
    const background = normalizeColor(hexColor);
    const backgroundLuminance = getRelativeLuminance(background);
    const dark = "#101820";
    const light = "#ffffff";
    const contrastRatio = (foregroundLuminance) => (
      (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
      (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
    );
    const darkContrast = contrastRatio(getRelativeLuminance(dark));
    const lightContrast = contrastRatio(getRelativeLuminance(light));
    return darkContrast >= lightContrast ? dark : light;
  }

  function getRelativeLuminance(hexColor) {
    const hex = normalizeColor(hexColor).slice(1);
    const rgb = [0, 2, 4].map((offset) => {
      const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  function createId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `tile-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
})();
