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
  return { token: 'offline', username: '小爪', ready: true, isLoggedIn: true, loginWithPassword: async (...args: unknown[])=>'unconfirmed' as string, loginWithWechat:async()=>({isNew:false}) }
}
TS
python - <<'PY'
from pathlib import Path
p=Path('src/pages/login/index.tsx')
s=p.read_text().replace('<Input','<Input disabled').replace('登录并绑定微信','模拟登录并进入').replace('继续使用微信','模拟微信进入').replace('和你一起，慢慢变好','仅预览 · 输入已关闭，不会绑定微信').replace("useState('')","useState('体验')",2)
s=s.replace("title:message,", "title:'本机体验，不会登录或绑定',")
s=s.replace("欢迎来到萌爪伴学","本机体验 · 模拟登录").replace("确认登录方式","模拟微信登录")
s=s.replace('placeholder="用户名"','placeholder="用户名"').replace('value={username}',"value='体验账号'").replace('value={password}',"value='offline'")
p.write_text(s)
p = Path('src/pages/profile/index.tsx')
s = p.read_text()
p.write_text(s[:s.index('  const { username')] + '''  const { username, token } = useAuth()
  return (
    <View className="sf-page sf-study">
      <View className="profile-hero"><PageHeader title="我的" subtitle="本机体验版 · 示例数据仅保存在本机" /><Image className="home-pal" src={otter} mode="aspectFit"/></View>
      <Links />
      <Personal key={token} token={token} username={username} />
      <AppButton ghost onClick={()=>Taro.navigateTo({url:'/pages/login/index'})}>预览登录页</AppButton>
    </View>
  )
}

''' + s[s.index('async function loadPersonal'):])
for f, old, new in [
    ('lib/schedule.ts','sf_schedule:v1:','sf_preview_n_schedule:'),
    ('pages/desk/index.tsx','sf_desk:v1:','sf_preview_n_desk:'),
    ('lib/focusTask.ts', 'sf_focus_task:', 'sf_preview_n_focus:'),
    ('lib/timerRecovery.ts', 'sf_timer:', 'sf_preview_n_timer:'),
    ('app.config.ts', "navigationBarTitleText: 'StudyFlow'", "navigationBarTitleText: '萌爪伴学 · 本机体验'")]:
    p = Path('src') / f
    s = p.read_text()
    assert old in s
    p.write_text(s.replace(old, new))
PY
# Legacy preview storage belongs exclusively to the single offline demo user.
sed -i "s/const raw=Taro.getStorageSync(studyKey(owner,dates))/const raw=Taro.getStorageSync(studyKey(owner,dates)) || Taro.getStorageSync(dates?'sf_preview_n_dates':'sf_preview_n_alarms')/" src/lib/localAgenda.ts
sed -i 's/sf_subject_help:v1:/sf_preview_n_subject_help:/' src/components/SubjectField.tsx
sed -i 's/sf_prep_start:v1:/sf_preview_n_prep_start:/' src/components/Prep.tsx
if grep -RE 'sf_schedule:v1:|Taro\.(login|request|uploadFile|connectSocket)|sf_token|sf_username|sf_timer:|sf_focus_task:' src; then exit 1; fi
unset TARO_APP_API_BASE TARO_APP_TRANSPORT TARO_APP_CLOUD_ENV TARO_APP_CLOUD_SERVICE
npm run typecheck
npm run build:weapp
cp -R dist "$out/weapp"
npm run build:h5
cp -R dist-h5 "$out/h5"
