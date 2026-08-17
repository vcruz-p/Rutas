<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  data: { name: string; value: number; color: string }[]
  height?: number
}>(), { height: 250 })

const size = computed(() => props.height)
const cx = computed(() => size.value / 2)
const cy = computed(() => size.value / 2)
const outerR = computed(() => size.value * 0.38)
const innerR = computed(() => size.value * 0.2)

const total = computed(() => props.data.reduce((sum, d) => sum + d.value, 0) || 1)

interface Slice {
  path: string
  color: string
  name: string
  value: number
  percent: number
}

const slices = computed<Slice[]>(() => {
  const result: Slice[] = []
  let startAngle = -Math.PI / 2
  for (const d of props.data) {
    const angle = (d.value / total.value) * Math.PI * 2
    const endAngle = startAngle + angle
    result.push({
      path: arcPath(cx.value, cy.value, outerR.value, innerR.value, startAngle, endAngle),
      color: d.color,
      name: d.name,
      value: d.value,
      percent: (d.value / total.value) * 100,
    })
    startAngle = endAngle
  }
  return result
})

function polarToCart(cx: number, cy: number, r: number, angle: number) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) }
}

function arcPath(cx: number, cy: number, outerR: number, innerR: number, start: number, end: number): string {
  const largeArc = end - start > Math.PI ? 1 : 0
  const p1 = polarToCart(cx, cy, outerR, start)
  const p2 = polarToCart(cx, cy, outerR, end)
  const p3 = polarToCart(cx, cy, innerR, end)
  const p4 = polarToCart(cx, cy, innerR, start)
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ')
}
</script>

<template>
  <div class="w-full flex flex-col items-center">
    <svg :viewBox="`0 0 ${size} ${size}`" class="w-full" :style="{ maxWidth: size + 'px', height: size + 'px' }">
      <path
        v-for="(slice, i) in slices"
        :key="'slice-' + i"
        :d="slice.path"
        :fill="slice.color"
        stroke="hsl(var(--card))"
        stroke-width="2"
        class="transition-all duration-300"
      >
        <title>{{ slice.name }}: {{ slice.value }} ({{ slice.percent.toFixed(1) }}%)</title>
      </path>
      <text :x="cx" :y="cy" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="bold" fill="currentColor">
        {{ total }}
      </text>
    </svg>
    <div class="flex flex-wrap gap-3 justify-center mt-2">
      <div v-for="(d, i) in data" :key="'leg-' + i" class="flex items-center gap-1.5">
        <span class="inline-block w-3 h-3 rounded" :style="{ background: d.color }" />
        <span class="text-xs text-muted-foreground">{{ d.name }} ({{ d.value }})</span>
      </div>
    </div>
  </div>
</template>
