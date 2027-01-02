import { defineSiteConfig } from 'valaxy'

const base = process.env.VALAXY_BASE || '/'

export default defineSiteConfig({
  url: 'https://gulinga.github.io/obsidian/',
  lang: 'zh-CN',
  timezone: 'Asia/Shanghai',
  title: '忽略不计',
  subtitle: '我所有的一切你都可以忽略不计\n荣耀、羞辱、恶名、美名、思想、表达、拥有、失去\n甚至我的喜悲你也可以忽略不计\n但我希望的是这一切都无法动摇我的决心\n“我爱你仅仅因为我爱你”',
  author: {
    name: '五亿个小铃铛',
    avatar: '/avatar.jpg',
    link: 'https://gulinga.github.io/obsidian/',
    status: {
      emoji: '☁️',
      message: '你也走了很远的路吧',
    },  
  },
  description: '',
  social: [
    // {
    //   name: 'RSS',
    //   link: `${base}atom.xml`.replace('//', '/'),
    //   icon: 'i-ri-rss-line',
    //   color: 'orange',
    // },
    // {
    //   name: 'GitHub',
    //   link: 'https://github.com/guLinga/obsidian',
    //   icon: 'i-ri-github-line',
    //   color: '#6e5494',
    // },
    {
      name: '网易云音乐',
      link: 'https://music.163.com/#/user/home?id=636523765',
      icon: 'i-ri-netease-cloud-music-line',
      color: '#c10000',
    },
    {
      name: 'Telegram',
      link: 'https://t.me/+8617837363249',
      icon: 'i-ri-telegram-line',
      color: '#2aabee',
    }
  ],
  search: {
    enable: true,
    provider: 'local',
  },
  sponsor: {
    enable: false,
  },
  llms: {
    enable: false,
  },
  statistics: {
    enable: true,
    readTime: {
      speed: {
        cn: 300,
        en: 200,
      },
    },
  },
  mediumZoom: {
    enable: true,
  }
})
