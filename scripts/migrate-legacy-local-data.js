/**
 * C 方案：旧本机提醒的一次性安全迁移（仅迁移可确认归属的数据）。
 *
 * 用法：
 * 1. 打开 StudyFlow 正式站点（或需要迁移的同一域名环境），登录目标账号。
 * 2. 打开浏览器开发者工具 Console，把本文件内容整段粘贴后回车。
 * 3. 默认 APPLY=false，只打印统计，不写入。确认统计无误后把 APPLY 改成 true 再运行一次。
 *
 * 规则：
 * - 只迁移旧键 studyneko_reminders 中 link.kind === "task" 且 link.owner === ACCOUNT 的提醒；
 *   这类数据带有明确账号归属证据。
 * - 自定义提醒、提醒音设置、考试倒计时、历史分类偏好都没有归属字段，不迁移、不删除。
 * - 旧键永远保留，不删除；目标账号已有同 id 提醒时不覆盖。
 */
(() => {
  const ACCOUNT = ""; // 必填：目标账号用户名
  const APPLY = false; // 确认统计后改为 true 才会写入

  if (!ACCOUNT) {
    console.warn("[迁移] 请先填写 ACCOUNT（当前登录账号名）");
    return;
  }

  const LEGACY_KEY = "studyneko_reminders";
  const TARGET_KEY = `studyflow:reminders:v2:${encodeURIComponent(ACCOUNT)}`;

  const read = (key) => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  };

  const legacy = read(LEGACY_KEY);
  const owned = legacy.filter(
    (r) => r && r.link && r.link.kind === "task" && r.link.owner === ACCOUNT,
  );
  const unknown = legacy.length - owned.length;
  const current = read(TARGET_KEY);
  const existing = new Set(current.map((r) => r.id));
  const toAdd = owned.filter((r) => !existing.has(r.id));

  console.log(`[迁移] 账号：${ACCOUNT}`);
  console.log(`[迁移] 旧提醒 ${legacy.length} 条，可确认归属 ${owned.length} 条，无归属 ${unknown} 条`);
  console.log(`[迁移] 目标已有 ${current.length} 条，本次新增 ${toAdd.length} 条`);
  if (toAdd.length) console.table(toAdd.map((r) => ({ id: r.id, title: r.title, time: r.time })));

  if (!APPLY) {
    console.log("[迁移] 当前为预览模式（APPLY=false），未写入任何数据。");
  } else if (!toAdd.length) {
    console.log("[迁移] 没有需要写入的提醒。");
  } else {
    localStorage.setItem(TARGET_KEY, JSON.stringify([...current, ...toAdd]));
    window.dispatchEvent(new Event("studyflow:reminders"));
    console.log("[迁移] 已写入目标账号；旧键保留未动，请刷新提醒页确认。");
  }

  console.log(
    "[迁移] 提醒音设置、考试倒计时、历史分类偏好没有归属字段，未迁移；如需保留请在对应页面重新设置。",
  );
})();
