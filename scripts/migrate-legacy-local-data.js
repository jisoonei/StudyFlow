/**
 * C 方案：旧本机数据的一次性安全迁移（只迁移可确认归属的数据）。
 *
 * 用法：
 * 1. 打开 StudyFlow 站点（与旧数据同一域名），登录目标账号。
 * 2. 打开浏览器开发者工具 Console，把本文件内容整段粘贴后回车。
 * 3. 默认 APPLY=false，只打印统计，不写入。确认统计无误后改成 true 再运行一次。
 *
 * 规则：
 * - 提醒：只迁移旧键 studyneko_reminders 中 link.kind === "task" 且 link.owner === ACCOUNT 的条目。
 * - Mock 数据：默认不迁移；只有你确认旧数据属于该账号时，才把 MIGRATE_LEGACY_MOCK 改为 true。
 * - 自定义提醒、提醒音设置、考试倒计时、历史分类偏好没有归属字段，不迁移、不删除。
 * - 所有旧键永远保留；目标已有同 id 数据时不覆盖；任何解析异常都会中止写入。
 */
(() => {
  const ACCOUNT = ""; // 必填：目标账号用户名
  const APPLY = false; // 确认统计后改为 true 才会写入
  const MIGRATE_LEGACY_MOCK = false; // 仅在你确认旧 Mock 数据属于该账号时才改 true

  const fail = (message) => {
    console.error("[迁移] 中止：" + message);
    throw new Error("[迁移] " + message);
  };

  const read = (key) => {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw);
    } catch (err) {
      fail(`键 ${key} 的数据已损坏，未写入任何内容（原数据保留）：${err.message}`);
    }
  };

  const readObject = (key) => {
    const value = read(key);
    if (value === null) return null;
    if (typeof value !== "object" || Array.isArray(value)) {
      fail(`键 ${key} 的结构不是预期对象，未写入任何内容（原数据保留）`);
    }
    return value;
  };

  try {
    if (!ACCOUNT) fail("请先填写 ACCOUNT（当前登录账号名）");

    const active = localStorage.getItem("studyflow:active-account:v1");
    if (active && active !== ACCOUNT) {
      fail(`ACCOUNT 与当前登录账号（${active}）不一致，请登录目标账号后再运行`);
    }

    const LEGACY_REMINDERS_KEY = "studyneko_reminders";
    const TARGET_REMINDERS_KEY = `studyflow:reminders:v2:${encodeURIComponent(ACCOUNT)}`;
    const LEGACY_MOCK_KEY = "studyflow:mock:v2";
    const TARGET_MOCK_KEY = `studyflow:mock:v2:${encodeURIComponent(ACCOUNT)}`;

    // ---- 提醒：仅迁移带 owner 证据的任务关联提醒 ----
    const legacyRaw = read(LEGACY_REMINDERS_KEY);
    const legacy = Array.isArray(legacyRaw) ? legacyRaw : [];
    if (legacyRaw !== null && !Array.isArray(legacyRaw)) {
      console.warn("[迁移] 旧提醒不是数组，按 0 条处理，原数据保留");
    }
    const valid = legacy.filter(
      (r) => r && typeof r === "object" && typeof r.id === "string",
    );
    const malformed = legacy.length - valid.length;
    const owned = valid.filter(
      (r) => r.link && r.link.kind === "task" && r.link.owner === ACCOUNT,
    );
    const unknown = valid.length - owned.length;

    const currentRaw = read(TARGET_REMINDERS_KEY);
    if (currentRaw !== null && !Array.isArray(currentRaw)) {
      fail(`目标键 ${TARGET_REMINDERS_KEY} 结构异常，未写入任何内容`);
    }
    const current = Array.isArray(currentRaw) ? currentRaw : [];
    const existing = new Set(
      current.filter((r) => r && typeof r.id === "string").map((r) => r.id),
    );
    const toAdd = owned.filter((r) => !existing.has(r.id));

    console.log(`[迁移] 账号：${ACCOUNT}`);
    console.log(
      `[迁移] 旧提醒 ${legacy.length} 条：可确认归属 ${owned.length}，无归属/其他账号 ${unknown}，损坏 ${malformed}`,
    );
    console.log(`[迁移] 目标已有 ${current.length} 条，本次将新增 ${toAdd.length} 条`);
    if (toAdd.length) {
      console.table(toAdd.map((r) => ({ id: r.id, title: r.title, time: r.time })));
    }

    // ---- Mock：默认跳过，需显式确认 ----
    const legacyMock = MIGRATE_LEGACY_MOCK ? readObject(LEGACY_MOCK_KEY) : null;
    const targetMockExists = localStorage.getItem(TARGET_MOCK_KEY) !== null;
    if (MIGRATE_LEGACY_MOCK) {
      if (!legacyMock) console.log("[迁移] 未找到旧 Mock 数据，跳过");
      else if (targetMockExists) console.log("[迁移] 目标账号已有 Mock 数据，跳过（不覆盖）");
      else console.log("[迁移] 已确认旧 Mock 数据归属，将在 APPLY 时复制到目标账号");
    }

    if (!APPLY) {
      console.log("[迁移] 预览模式（APPLY=false），未写入任何数据。");
    } else {
      if (toAdd.length) {
        localStorage.setItem(
          TARGET_REMINDERS_KEY,
          JSON.stringify([...current, ...toAdd]),
        );
        window.dispatchEvent(new Event("studyflow:reminders"));
      }
      if (MIGRATE_LEGACY_MOCK && legacyMock && !targetMockExists) {
        localStorage.setItem(TARGET_MOCK_KEY, JSON.stringify(legacyMock));
      }
      console.log("[迁移] 写入完成；旧键保留未动，请刷新页面确认。");
    }

    console.log(
      "[迁移] 提醒音设置、考试倒计时、历史分类偏好没有归属字段，未迁移；如需保留请在对应页面重新设置。",
    );
  } catch (err) {
    console.error("[迁移] 失败：", err);
  }
})();
