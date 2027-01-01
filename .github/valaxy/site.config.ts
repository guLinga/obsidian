import { defineSiteConfig } from 'valaxy'

const base = process.env.VALAXY_BASE || '/'

export default defineSiteConfig({
  url: 'https://gulinga.github.io/obsidian/',
  lang: 'zh-CN',
  timezone: 'Asia/Shanghai',
  title: '忽略不计',
  subtitle: '我所表达的一切你都可以忽略不计，甚至我的喜悲请你也可以忽略不计',
  author: {
    name: '五亿个小铃铛',
    avatar: '/avatar.jpg',
    link: 'https://gulinga.github.io/obsidian/',
    status: {
      emoji: '☁️',
      message: '',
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
})
