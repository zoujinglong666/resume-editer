import { createRouter, createWebHistory } from 'vue-router'
import LandingPage from '../components/LandingPage.vue'
import App from '../App.vue'
import TemplateGalleryPage from '../components/TemplateGalleryPage.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'landing', component: LandingPage },
    { path: '/editor', name: 'editor', component: App },
    { path: '/templates', name: 'templates', component: TemplateGalleryPage },
    // 兜底：未知路径回落地页
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

export default router
