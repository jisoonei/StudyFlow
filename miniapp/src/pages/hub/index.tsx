import { useRouter } from '@tarojs/taro'
import { View } from '@tarojs/components'
import { useAuth } from '../../lib/auth'
import { Schedule } from './schedule'
export default function Hub() {
  const { params } = useRouter()
  const {token,username} = useAuth()
  return <View className="sf-page sf-study">{token && username
    ? <Schedule key={token} owner={username} countdown={params.mode==='date'} taskId={Number(params.task)||undefined} />
    : '请先登录'}</View>
}
