import { View, Image, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import desk from '../../assets/tabs/desk.png'
import chat from '../../assets/tabs/chat.png'
import bell from '../../assets/tabs/bell.png'
import date from '../../assets/tabs/date.png'
import chart from '../../assets/tabs/chart.png'
const links = [
  [desk,'学习小窝','desk'], [chat,'学习助手','chat'], [chart,'学习统计','stats'],
  [bell,'学习提醒','bell'], [date,'倒数日','date']
]
export function Links() {
  return <View className="sf-links">{links.map(([src,label,id]) =>
    <View key={id} onClick={() => Taro.navigateTo({url:id==='stats'?'/pages/history/index':'/pages/hub/index?mode='+id})}>
      <Image src={src} mode="aspectFit" className="sf-tile"/><Text>{label}</Text>
    </View>)}</View>
}
