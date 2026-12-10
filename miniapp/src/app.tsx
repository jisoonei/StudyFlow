import { PropsWithChildren } from 'react'
import { useLaunch } from '@tarojs/taro'

import { AuthProvider } from './lib/auth'
import './app.scss'

function App({ children }: PropsWithChildren) {
  useLaunch(() => {
    // 启动时不做强制跳转：各页面按登录态自行引导
  })

  return <AuthProvider>{children}</AuthProvider>
}

export default App
