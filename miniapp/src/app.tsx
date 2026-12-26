import {AgendaSync} from './components/AgendaSync'
import { PropsWithChildren } from 'react'
import { useLaunch } from '@tarojs/taro'

import { AuthProvider } from './lib/auth'
import { Notices } from './components/Notices'
import './app.scss'
if (process.env.TARO_ENV === 'h5') require('./mobile.h5.scss')

function App({ children }: PropsWithChildren) {
  useLaunch(() => {
    // 启动时不做强制跳转：各页面按登录态自行引导
  })

  return <AuthProvider><AgendaSync/><Notices/>{children}</AuthProvider>
}

export default App
