import { PropsWithChildren } from 'react'
import { View, Text, Button } from '@tarojs/components'

interface ButtonProps {
  children: PropsWithChildren['children']
  onClick?: () => void
  ghost?: boolean
  disabled?: boolean
  loading?: boolean
}

/** 统一按钮：与网页端一致的圆角胶囊样式。 */
export function AppButton({ children, onClick, ghost, disabled, loading }: ButtonProps) {
  return (
    <Button
      className={`sf-btn${ghost ? ' sf-btn--ghost' : ''}${disabled || loading ? ' sf-btn--disabled' : ''}`}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading ? '请稍候…' : children}
    </Button>
  )
}

export function Card({ children }: PropsWithChildren) {
  return <View className="sf-card">{children}</View>
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View>
      <Text className="sf-title">{title}</Text>
      {subtitle ? <View className="sf-subtitle">{subtitle}</View> : null}
    </View>
  )
}

export function EmptyState({ text }: { text: string }) {
  return <View className="sf-empty">{text}</View>
}
