import { View, Text } from '@tarojs/components'

import { Card, PageHeader } from '../../components/ui'

export default function FocusPage() {
  return (
    <View className="sf-page">
      <PageHeader title="专注" subtitle="计时与记录将在 F3-03 接入" />
      <Card>
        <View className="sf-row">
          <Text className="sf-muted">当前状态</Text>
          <Text className="sf-muted">未开始</Text>
        </View>
        <View className="sf-empty">25:00</View>
      </Card>
    </View>
  )
}
