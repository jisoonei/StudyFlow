import { defineConfig } from '@tarojs/cli'

import devConfig from './dev'
import prodConfig from './prod'

const mode = process.env.TARO_APP_TRANSPORT || 'direct'
const cloudEnv = process.env.TARO_APP_CLOUD_ENV || ''
const service = process.env.TARO_APP_CLOUD_SERVICE || ''
if (mode !== 'direct' && mode !== 'container') throw Error('Unknown API transport')
if (mode === 'container') {
  if (process.env.TARO_ENV !== 'weapp' || process.env.TARO_APP_API_BASE ||
      ![cloudEnv, service].every(value => /^[a-z0-9][a-z0-9-]*$/.test(value))) {
    throw Error('Container requires weapp, explicit environment and service, and no direct API base')
  }
}
const API_BASE = mode === 'container' ? '' : process.env.TARO_APP_API_BASE || 'http://127.0.0.1:8000'

export default defineConfig<'webpack5'>(async (merge) => {
  const baseConfig = {
    projectName: 'studyflow-miniapp',
    date: '2026-12-10',
    designWidth: 750,
    deviceRatio: {
      640: 2.34 / 2,
      750: 1,
      828: 1.81 / 2
    },
    sourceRoot: 'src',
    // H5 产物单独输出，避免覆盖小程序包
    outputRoot: process.env.TARO_ENV === 'h5' ? 'dist-h5' : 'dist',
    plugins: [],
    defineConstants: {
      'process.env.TARO_APP_COMPANION_INSIGHTS': JSON.stringify(process.env.TARO_APP_COMPANION_INSIGHTS === 'true' ? 'true' : 'false'),
      'process.env.TARO_APP_TRANSPORT': JSON.stringify(mode),
      'process.env.TARO_APP_CLOUD_ENV': JSON.stringify(mode === 'container' ? cloudEnv : ''),
      'process.env.TARO_APP_CLOUD_SERVICE': JSON.stringify(mode === 'container' ? service : ''),
      'process.env.TARO_APP_API_BASE': JSON.stringify(API_BASE)
    },
    copy: {
      patterns: [],
      options: {}
    },
    framework: 'react' as const,
    compiler: {
      type: 'webpack5' as const,
      prebundle: { enable: false }
    },
    cache: { enable: false },
    mini: {
      postcss: {
        pxtransform: { enable: true, config: {} },
        cssModules: { enable: false }
      }
    },
    h5: {
      publicPath: '/',
      staticDirectory: 'static',
      output: { filename: 'js/[name].[hash:8].js', chunkFilename: 'js/[name].[chunkhash:8].js' },
      miniCssExtractPluginOption: { ignoreOrder: true },
      postcss: {
        autoprefixer: { enable: true, config: {} },
        cssModules: { enable: false }
      }
    }
  }

  if (process.env.NODE_ENV === 'development') {
    return merge({}, baseConfig, devConfig)
  }
  return merge({}, baseConfig, prodConfig)
})
