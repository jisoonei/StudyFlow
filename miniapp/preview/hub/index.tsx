import { useRouter } from '@tarojs/taro'
import { View } from '@tarojs/components'
import { Schedule } from './schedule'
export default function Hub() {
  const { params } = useRouter()
  return <View className="sf-page sf-study"><Schedule countdown={params.mode==='date'} /></View>
}
