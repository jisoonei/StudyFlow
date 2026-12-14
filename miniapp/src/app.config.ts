export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/plans/index',
    'pages/focus/index',
    'pages/profile/index',
    'pages/login/index',
    'pages/collections/index',
    'pages/subjects/index',
    'pages/history/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#FFFFFF',
    navigationBarTitleText: 'StudyFlow',
    navigationBarTextStyle: 'black'
  },
  tabBar: {
    color: '#9A8FA8',
    selectedColor: '#7C5CD6',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      { pagePath: 'pages/index/index', text: '首页' },
      { pagePath: 'pages/plans/index', text: '计划' },
      { pagePath: 'pages/focus/index', text: '专注' },
      { pagePath: 'pages/profile/index', text: '我的' }
    ]
  }
})
