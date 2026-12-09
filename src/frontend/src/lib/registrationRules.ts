/** Registration-only rules. Count Unicode code points like Python len(), not UTF-16 units.
 * Do not normalize, trim or silently truncate passwords. Login keeps legacy behavior. */
export function registrationError(username: string, password: string): string | null {
  const nameLength = Array.from(username.trim()).length;
  if (nameLength === 0) return "请输入用户名";
  if (nameLength > 10) return "用户名需为 1–10 个字符";
  const passwordLength = Array.from(password).length;
  if (passwordLength < 8 || passwordLength > 16) return "密码长度需为 8–16 位";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return "密码需同时包含字母和数字";
  return null;
}
