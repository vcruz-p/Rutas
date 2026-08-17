<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{
  title: string
  value: string | number
  icon: Component
  trend?: string
  color?: 'primary' | 'success' | 'warning' | 'destructive'
}>()
</script>

<template>
  <div class="card p-5 animate-fade-in hover:shadow-md transition-shadow">
    <div class="flex items-start justify-between">
      <div class="space-y-1">
        <p class="text-sm text-muted-foreground">{{ title }}</p>
        <p class="text-2xl font-bold">{{ value }}</p>
        <p v-if="trend" class="text-xs text-muted-foreground">{{ trend }}</p>
      </div>
      <div
        class="rounded-lg p-2.5"
        :class="{
          'bg-primary/10 text-primary': color === 'primary' || !color,
          'bg-success/10 text-success': color === 'success',
          'bg-warning/10 text-warning': color === 'warning',
          'bg-destructive/10 text-destructive': color === 'destructive',
        }"
      >
        <component :is="icon" class="h-5 w-5" />
      </div>
    </div>
  </div>
</template>
