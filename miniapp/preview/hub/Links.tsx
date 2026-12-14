import { View, Image, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import bell from '../../assets/tabs/bell.png'
import date from '../../assets/tabs/date.png'
const links = [
  [bell,'学习提醒','bell'], [date,'倒数日','date']
]
export function Links() {
  return <View className="quick-line">{links.map(([src,label,id]) =>
    <View key={id} onClick={() => Taro.navigateTo({url:'/pages/hub/index?mode='+id})}>
      <Image src={src} mode="aspectFit" className="sf-tile"/><Text>{label}</Text>
    </View>)}</View>
}
