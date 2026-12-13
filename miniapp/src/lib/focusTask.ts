// 旧 sf_focus_task 没有归属证据，不能分配给当前登录者。
export function focusTaskKey(username: string) {
  return 'sf_focus_task:v1:' + encodeURIComponent(username)
}
