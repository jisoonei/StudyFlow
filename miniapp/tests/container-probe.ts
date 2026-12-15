// Offline only. Inject a double, never import a runtime SDK or use a real environment.
import type Taro from '@tarojs/taro'

type Input = {
  url: string
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  header: Record<string, string>
  data?: Record<string, unknown>
}

export function probe(cloud: Pick<typeof Taro.cloud, 'init' | 'callContainer'>) {
  const env = 'offline-fixture'
  cloud.init({ env })
  return async ({ url, method, header, data }: Input) => {
    const prefix = 'https://fixture.invalid/api/'
    if (!url.startsWith(prefix)) throw Error('unexpected host')
    const route = url.slice(prefix.length).replace(/^v1\//, '')
    if (!/^[a-z0-9]+(?:\/[a-z0-9]+)*(?:\?[a-zA-Z0-9=&]+)?$/.test(route))
      throw Error('unexpected path')
    const result = await cloud.callContainer({
      config: { env },
      path: '/api/v1/' + route,
      method,
      header: {
        'X-WX-SERVICE': 'offline-service',
        'Content-Type': 'application/json',
        ...(header.Authorization ? { Authorization: header.Authorization } : {})
      },
      ...(data === undefined ? {} : { data }),
      timeout: 10000
    })
    if (!Number.isInteger(result.statusCode) || result.statusCode < 100 || result.statusCode > 599)
      throw Error('invalid response')
    return { statusCode: result.statusCode, data: result.statusCode === 204 ? undefined : result.data }
  }
}
