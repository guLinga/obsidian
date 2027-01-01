import type { ThemeConfig } from 'valaxy-theme-yun'
import { defineValaxyConfig } from 'valaxy'

const safelist = [
  'i-ri-home-line',
  'i-ri-article-line',
  'i-ri-folder-line',
  'i-ri-price-tag-3-line',
  'i-ri-archive-line',
  'i-ri-github-line',
  'i-ri-rss-line',
]

const base = process.env.VALAXY_BASE || '/'

export default defineValaxyConfig<ThemeConfig>({
  theme: 'yun',

  themeConfig: {
    type: 'nimbo',
    colors: {
      primary: '#0078E7',
    },
    banner: {
      enable: true,
      title: '忽略不计',
    },
    say: {
      enable: false,
    },
    nav: [
      { text: '首页', link: '/', icon: 'i-ri-home-line' },
      { text: '文章', link: '/posts/', icon: 'i-ri-article-line' },
      { text: '分类', link: '/categories/', icon: 'i-ri-folder-line' },
      { text: '标签', link: '/tags/', icon: 'i-ri-price-tag-3-line' },
      { text: '归档', link: '/archives/', icon: 'i-ri-archive-line' },
    ],
    pages: [
      {
        name: '文章',
        url: '/posts/',
        icon: 'i-ri-article-line',
        color: 'dodgerblue',
      },
      {
        name: '分类',
        url: '/categories/',
        icon: 'i-ri-folder-line',
        color: '#0078E7',
      },
      {
        name: '归档',
        url: '/archives/',
        icon: 'i-ri-archive-line',
        color: 'var(--va-c-text)',
      },
    ],
    footer: {
      since: 2026,
      icon: {
        url: 'https://gulinga.github.io/obsidian/',
        title: '忽略不计',
      },
      beian: {
        enable: false,
        icp: '',
      },
    },
  },

  build: {
    ignoreDeadLinks: true,
  },

  markdown: {
    theme: {
      light: 'github-light',
      dark: 'github-dark',
    },
  },

  vite: {
    base,
  },

  unocss: { safelist },
})
