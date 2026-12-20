import type { PropsWithChildren } from 'react'
import { View } from '@tarojs/components'
import { AppButton } from './ui'

export default function HelpSheet({ title, children, close, action }:
  PropsWithChildren<{title:string; close:()=>void; action?:string}>) {
  return <View className="sf-modal sf-help" style={process.env.TARO_ENV==="h5" && action ? {bottom:"calc(64px + env(safe-area-inset-bottom))"} : undefined} catchMove>
    <View className="sf-modal__mask" onClick={close}/>
    <View className="sf-modal__panel">
      <View className="sf-help-title">{title}</View>
      {children}
      <AppButton onClick={close}>{action||'知道了'}</AppButton>
    </View>
  </View>
}
