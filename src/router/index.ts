import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/Login.vue'),
    meta: { public: true },
  },
  {
    path: '/',
    component: () => import('@/components/layout/AppLayout.vue'),
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('@/views/Dashboard.vue'),
        meta: { title: 'Dashboard' },
      },
      {
        path: 'clientes',
        name: 'clientes',
        component: () => import('@/views/Clientes.vue'),
        meta: { title: 'Clientes', adminOnly: true },
      },
      {
        path: 'vehiculos',
        name: 'vehiculos',
        component: () => import('@/views/Vehiculos.vue'),
        meta: { title: 'Vehículos' },
      },
      {
        path: 'rutas',
        name: 'rutas',
        component: () => import('@/views/Rutas.vue'),
        meta: { title: 'Rutas' },
      },
      {
        path: 'monitor',
        name: 'monitor',
        component: () => import('@/views/MonitorGPS.vue'),
        meta: { title: 'Monitor GPS' },
      },
      {
        path: 'historial',
        name: 'historial',
        component: () => import('@/views/Historial.vue'),
        meta: { title: 'Historial' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to, _from, next) => {
  const auth = useAuthStore()

  if (to.meta.public) {
    if (auth.isAuthenticated) {
      next({ name: 'dashboard' })
    } else {
      next()
    }
    return
  }

  if (!auth.isAuthenticated) {
    next({ name: 'login' })
    return
  }

  if (to.meta.adminOnly && !auth.isAdmin) {
    next({ name: 'dashboard' })
    return
  }

  next()
})

export default router
