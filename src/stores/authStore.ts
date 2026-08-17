import { defineStore } from 'pinia'
import { supabase } from '@/services/supabase'
import type { Session } from '@supabase/supabase-js'
import type { UserProfile, UserRole } from '@/types'

interface AuthState {
  user: UserProfile | null
  session: Session | null
  loading: boolean
  error: string | null
}

export const useAuthStore = defineStore('auth', {
  state: (): AuthState => ({
    user: null,
    session: null,
    loading: false,
    error: null,
  }),

  getters: {
    isAuthenticated: (state) => !!state.session,
    isAdmin: (state) => state.user?.role === 'admin',
    isCliente: (state) => state.user?.role === 'cliente',
    userRole: (state): UserRole | null => state.user?.role ?? null,
    clienteId: (state) => state.user?.cliente_id ?? null,
  },

  actions: {
    async init() {
      this.loading = true
      const { data: { session } } = await supabase.auth.getSession()
      this.session = session
      if (session) {
        await this.fetchProfile(session.user.id)
      }
      this.loading = false

      supabase.auth.onAuthStateChange((_event, session) => {
        this.session = session
        if (session) {
          ;(async () => {
            await this.fetchProfile(session.user.id)
          })()
        } else {
          this.user = null
        }
      })
    },

    async fetchProfile(userId: string) {
      const { data, error } = await supabase
        .from('users_profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()
      if (error) {
        this.error = error.message
        return
      }
      this.user = data as UserProfile
    },

    async signIn(username: string, password: string) {
      this.loading = true
      this.error = null

      const { data: email, error: lookupError } = await supabase
        .rpc('get_email_by_username', { p_username: username })

      if (lookupError) {
        this.error = lookupError.message
        this.loading = false
        throw lookupError
      }
      if (!email) {
        const err = new Error('Usuario no encontrado')
        this.error = err.message
        this.loading = false
        throw err
      }

      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        this.error = error.message
        this.loading = false
        throw error
      }
      this.session = data.session
      if (data.user) {
        await this.fetchProfile(data.user.id)
      }
      this.loading = false
    },

    async signOut() {
      await supabase.auth.signOut()
      this.user = null
      this.session = null
    },

    clearError() {
      this.error = null
    },
  },
})
