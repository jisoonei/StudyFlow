import { defineConfig } from '@tarojs/cli'

import devConfig from './dev'
import prodConfig from './prod'

const API_BASE = process.env.TARO_APP_API_BASE || 'http://127.0.0.1:8000'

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
      // 本地测试默认指向本机 FastAPI；正式接入时改成 https 域名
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
