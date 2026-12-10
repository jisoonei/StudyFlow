import { View } from '@tarojs/components'

import { Card, EmptyState, PageHeader } from '../../components/ui'

export default function PlansPage() {
  return (
    <View className="sf-page">
      <PageHeader title="学习计划" subtitle="按集合管理待办" />
      <Card>
        <EmptyState text="计划列表将在 F3-03 接入真实接口" />
      </Card>
    </View>
  )
}
