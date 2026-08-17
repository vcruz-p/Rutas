<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  data: Record<string, unknown>[]
  xKey: string
  bars: { key: string; name: string; color: string }[]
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
    for (const bar of props.bars) {
      const v = Number(row[bar.key] || 0)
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

const barWidth = computed(() => {
  const totalSlots = props.data.length
  if (totalSlots === 0) return 0
  const slotW = innerW.value / totalSlots
  const groupW = slotW * 0.7
  return groupW / props.bars.length
})

function barX(index: number, barIndex: number): number {
  const slotW = innerW.value / props.data.length
  const groupW = slotW * 0.7
  const startX = padding.left + index * slotW + (slotW - groupW) / 2
  return startX + barIndex * barWidth.value
}

function barY(value: number): number {
  return padding.top + innerH.value - (value / maxValue.value) * innerH.value
}

function barHeight(value: number): number {
  return (value / maxValue.value) * innerH.value
}

function xLabel(index: number): number {
  const slotW = innerW.value / props.data.length
  return padding.left + index * slotW + slotW / 2
}
</script>

<template>
  <div class="w-full">
    <svg :viewBox="`0 0 ${chartW} ${chartH}`" class="w-full" :style="{ height: chartH + 'px' }">
      <!-- Grid + Y axis labels -->
      <g>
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
      </g>

      <!-- Bars -->
      <g v-for="(row, index) in data" :key="'bar-' + index">
        <rect
          v-for="(bar, bi) in bars"
          :key="'rect-' + index + '-' + bi"
          :x="barX(index, bi)"
          :y="barY(Number(row[bar.key] || 0))"
          :width="barWidth - 2"
          :height="barHeight(Number(row[bar.key] || 0))"
          :fill="bar.color"
          :rx="4"
          class="transition-all duration-300"
        >
          <title>{{ bar.name }}: {{ row[bar.key] }}</title>
        </rect>
      </g>

      <!-- X axis labels -->
      <text
        v-for="(row, index) in data"
        :key="'xlabel-' + index"
        :x="xLabel(index)"
        :y="chartH - 8"
        text-anchor="middle"
        font-size="11"
        fill="currentColor"
        opacity="0.7"
      >{{ row[xKey] }}</text>
    </svg>

    <!-- Legend -->
    <div class="flex flex-wrap gap-3 justify-center mt-2">
      <div v-for="bar in bars" :key="'leg-' + bar.key" class="flex items-center gap-1.5">
        <span class="inline-block w-3 h-3 rounded" :style="{ background: bar.color }" />
        <span class="text-xs text-muted-foreground">{{ bar.name }}</span>
      </div>
    </div>
  </div>
</template>
