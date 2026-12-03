export const portals = {
  student: { label: "學生", title: "學生登入", description: "閱讀班級消息，掌握每一則重要公告。", eyebrow: "學生專用入口" },
  teacher: { label: "教師", title: "教師登入", description: "發布與管理班級公告，掌握班級事務。", eyebrow: "教師專用入口" },
  assistant: { label: "小老師", title: "小老師登入", description: "協助班級事務，查看與處理已授權的工作。", eyebrow: "小老師專用入口" },
  admin: { label: "維護人員", title: "維護人員登入", description: "查看系統狀態，維護公告服務。", eyebrow: "維護人員入口" },
};
export function portalRole(hash, pathname = location.pathname, search = location.search) {
  const match = hash.match(/^#\/(student|teacher|assistant|admin)\/login$/);
  if (match) return match[1];
  const requested = new URLSearchParams(search).get("app");
  if (["student", "teacher", "assistant", "admin"].includes(requested)) return requested;
  const pathMatch = pathname.match(/\/(student|teacher|assistant|admin)\/?$/);
  return pathMatch?.[1] || "student";
}
export function portalAcceptsRole(portal, role) {
  return Object.hasOwn(portals, portal) && (portal === role || portal === 'teacher' && role === 'assistant');
}
