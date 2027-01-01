import { defineSiteConfig } from 'valaxy'

const base = process.env.VALAXY_BASE || '/'

export default defineSiteConfig({
  url: 'https://gulinga.github.io/obsidian/',
  lang: 'zh-CN',
  timezone: 'Asia/Shanghai',
  title: '忽略不计',
  subtitle: '我的喜悲请你忽略不计',
  author: {
    name: '忽略不计',
    avatar: '/avatar.jpeg',
    link: 'https://gulinga.github.io/obsidian/',
  },
  description: '读书笔记与随想',
  social: [
    {
      name: 'RSS',
      link: `${base}atom.xml`.replace('//', '/'),
      icon: 'i-ri-rss-line',
      color: 'orange',
    },
    {
      name: 'GitHub',
      link: 'https://github.com/guLinga/obsidian',
      icon: 'i-ri-github-line',
      color: '#6e5494',
    },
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
