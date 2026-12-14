#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=${1:?Supply a new output directory}
mkdir "$out"
out=$(cd "$out" && pwd)
tmp=$(mktemp -d ../sfpreviewXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
cp -R src config tsconfig.json babel.config.js package.json project.config.json "$tmp/"
ln -s "$PWD/node_modules" "$tmp/node_modules"
cp preview/local.ts "$tmp/src/api/client.ts"
cd "$tmp"
cat >src/lib/auth.tsx <<'TS'
import type { PropsWithChildren } from 'react'
export function AuthProvider({ children }: PropsWithChildren) { return <>{children}</> }
export function useAuth() {
  return { token: 'offline', username: '小爪', ready: true, isLoggedIn: true }
}
TS
cat >src/pages/login/index.tsx <<'TS'
import { View } from '@tarojs/components'
export default function Login() { return <View>本机体验版，无需登录</View> }
TS
python - <<'PY'
from pathlib import Path
p = Path('src/pages/profile/index.tsx')
s = p.read_text()
p.write_text(s[:s.index('  const { username')] + '''  const { username, token } = useAuth()
  return (
    <View className="sf-page sf-study">
      <PageHeader title="我的" subtitle="本机体验版 · 示例数据仅保存在本机" />
      <Personal key={token} token={token} username={username} />
    </View>
  )
}

''' + s[s.index('async function loadPersonal'):])
for f, old, new in [
    ('lib/focusTask.ts', 'sf_focus_task:', 'sf_preview_v1_focus:'),
    ('lib/timerRecovery.ts', 'sf_timer:', 'sf_preview_v1_timer:'),
    ('app.config.ts', "navigationBarTitleText: 'StudyFlow'", "navigationBarTitleText: '萌爪伴学 · 本机体验'")]:
    p = Path('src') / f
    s = p.read_text()
    assert old in s
    p.write_text(s.replace(old, new))
PY
if grep -RE 'Taro\.(login|request|uploadFile|connectSocket)|sf_token|sf_username|sf_timer:|sf_focus_task:' src; then exit 1; fi
unset TARO_APP_API_BASE
npm run typecheck
npm run build:weapp
cp -R dist "$out/weapp"
npm run build:h5
cp -R dist-h5 "$out/h5"
