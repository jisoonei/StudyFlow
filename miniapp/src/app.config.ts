export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/plans/index',
    'pages/focus/index',
    'pages/profile/index',
    'pages/login/index',
    'pages/collections/index',
    'pages/assistant/index',
    'pages/history/index',
    'pages/hub/index'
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
      { pagePath: 'pages/index/index', text: '首页', iconPath: 'assets/tabs/home.png', selectedIconPath: 'assets/tabs/home-on.png' },
      { pagePath: 'pages/plans/index', text: '专注', iconPath: 'assets/tabs/focus.png', selectedIconPath: 'assets/tabs/focus-on.png' },
      { pagePath: 'pages/history/index', text: '历史', iconPath: 'assets/tabs/chart.png', selectedIconPath: 'assets/tabs/chart.png' },
      { pagePath: 'pages/assistant/index', text: '学习搭子', iconPath: 'assets/tabs/assistant.png', selectedIconPath: 'assets/tabs/assistant-on.png' },
      { pagePath: 'pages/profile/index', text: '我的', iconPath: 'assets/tabs/me.png', selectedIconPath: 'assets/tabs/me-on.png' }
    ]
  }
})
