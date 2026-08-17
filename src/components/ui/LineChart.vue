<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  data: Record<string, unknown>[]
  xKey: string
  lines: { key: string; name: string; color: string }[]
  height?: number
}>(), { height: 250 })

const padding = { top: 16, right: 16, bottom: 28, left: 36 }
const chartW = 600
const chartH = computed(() => props.height)
const innerW = computed(() => chartW - padding.left - padding.right)
const innerH = computed(() => chartH.value - padding.top - padding.bottom)

const maxValue = computed(() => {
  let max = 0
  for (const row of props.data) {
    for (const line of props.lines) {
      const v = Number(row[line.key] || 0)
      if (v > max) max = v
    }
  }
  return max > 0 ? max * 1.1 : 1
})

const yTicks = computed(() => {
  const ticks: number[] = []
  const steps = 4
  for (let i = 0; i <= steps; i++) {
    ticks.push((maxValue.value * i) / steps)
  }
  return ticks
})

function pointX(index: number): number {
  if (props.data.length <= 1) return padding.left
  return padding.left + (index / (props.data.length - 1)) * innerW.value
}

function pointY(value: number): number {
  return padding.top + innerH.value - (value / maxValue.value) * innerH.value
}

function linePath(key: string): string {
  return props.data
    .map((row, i) => `${i === 0 ? 'M' : 'L'} ${pointX(i)} ${pointY(Number(row[key] || 0))}`)
    .join(' ')
}
</script>

<template>
  <div class="w-full">
    <svg :viewBox="`0 0 ${chartW} ${chartH}`" class="w-full" :style="{ height: chartH + 'px' }">
      <!-- Grid -->
      <line
        v-for="(_, i) in yTicks"
        :key="'grid-' + i"
        :x1="padding.left"
        :x2="chartW - padding.right"
        :y1="padding.top + innerH - (i / (yTicks.length - 1)) * innerH"
        :y2="padding.top + innerH - (i / (yTicks.length - 1)) * innerH"
        stroke="currentColor"
        stroke-opacity="0.15"
        stroke-dasharray="3 3"
      />
      <text
        v-for="(tick, i) in yTicks"
        :key="'ylabel-' + i"
        :x="padding.left - 6"
        :y="padding.top + innerH - (i / (yTicks.length - 1)) * innerH + 4"
        text-anchor="end"
        font-size="11"
        fill="currentColor"
        opacity="0.6"
      >{{ Math.round(tick) }}</text>

      <!-- Lines -->
      <path
        v-for="line in lines"
        :key="'line-' + line.key"
        :d="linePath(line.key)"
        fill="none"
        :stroke="line.color"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
      />

      <!-- Dots -->
      <g v-for="(line, li) in lines" :key="'dots-' + li">
        <circle
          v-for="(row, ri) in data"
          :key="'dot-' + li + '-' + ri"
          :cx="pointX(ri)"
          :cy="pointY(Number(row[line.key] || 0))"
          r="3"
          :fill="line.color"
        >
          <title>{{ line.name }}: {{ row[line.key] }}</title>
        </circle>
      </g>

      <!-- X labels -->
      <text
        v-for="(row, index) in data"
        :key="'xlabel-' + index"
        :x="pointX(index)"
        :y="chartH - 8"
        text-anchor="middle"
        font-size="11"
        fill="currentColor"
        opacity="0.7"
      >{{ row[xKey] }}</text>
    </svg>

    <!-- Legend -->
    <div class="flex flex-wrap gap-3 justify-center mt-2">
      <div v-for="line in lines" :key="'leg-' + line.key" class="flex items-center gap-1.5">
        <span class="inline-block w-4 h-0.5 rounded" :style="{ background: line.color }" />
        <span class="text-xs text-muted-foreground">{{ line.name }}</span>
      </div>
    </div>
  </div>
</template>
