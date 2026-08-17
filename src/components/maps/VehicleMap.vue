<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { GpsPositionWithVehicle, Ruta } from '@/types'
import { timeAgo } from '@/services/consumoService'

const props = defineProps<{
  positions: GpsPositionWithVehicle[]
  rutas?: Ruta[]
  showRoutes?: boolean
}>()

const mapContainer = ref<HTMLDivElement>()
let map: L.Map | null = null
const markers = new Map<string, L.Marker>()
const routePolylines: L.Polyline[] = []
const routeMarkers: L.Marker[] = []

function createVehicleIcon(velocidad: number) {
  const isMoving = velocidad > 0
  const color = isMoving ? '#22c55e' : '#f59e0b'
  return L.divIcon({
    className: 'vehicle-marker',
    html: `
      <div style="position: relative;">
        <div style="
          background: ${color};
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: 3px solid white;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 9.5l-2.7-3.5H7.5L5 9.5l-5.16 2.36a1 1 0 0 0-.84.99V16h3"/>
            <circle cx="6.5" cy="16.5" r="2.5"/>
            <circle cx="16.5" cy="16.5" r="2.5"/>
          </svg>
        </div>
        ${isMoving ? '<div style="position:absolute;inset:0;border-radius:50%;background:'+color+';opacity:0.4;animation:pulse-marker 2s ease-in-out infinite;"></div>' : ''}
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

function updateMarkers() {
  if (!map) return
  for (const pos of props.positions) {
    const matricula = pos.vehiculo?.matricula || 'N/A'
    const cliente = pos.vehiculo?.cliente?.nombre || 'N/A'
    const popupContent = `
      <div style="min-width: 180px;">
        <strong>${matricula}</strong><br/>
        Cliente: ${cliente}<br/>
        Velocidad: ${pos.velocidad} km/h<br/>
        Actualizado: ${timeAgo(pos.timestamp)}<br/>
        Estado: ${pos.velocidad > 0 ? 'En movimiento' : 'Detenido'}
      </div>
    `
    const existing = markers.get(pos.vehiculo_id)
    if (existing) {
      existing.setLatLng([pos.latitud, pos.longitud])
      existing.setIcon(createVehicleIcon(pos.velocidad))
      existing.setPopupContent(popupContent)
    } else {
      const marker = L.marker([pos.latitud, pos.longitud], {
        icon: createVehicleIcon(pos.velocidad),
      })
        .bindPopup(popupContent)
        .addTo(map!)
      markers.set(pos.vehiculo_id, marker)
    }
  }
  const activeIds = new Set(props.positions.map(p => p.vehiculo_id))
  for (const [id, marker] of markers) {
    if (!activeIds.has(id)) {
      map.removeLayer(marker)
      markers.delete(id)
    }
  }
}

function clearRouteLayers() {
  for (const p of routePolylines) { map?.removeLayer(p) }
  for (const m of routeMarkers) { map?.removeLayer(m) }
  routePolylines.length = 0
  routeMarkers.length = 0
}

function updateRoutes() {
  if (!map) return
  clearRouteLayers()
  if (!props.showRoutes || !props.rutas) return

  const colors: Record<string, string> = {
    pendiente: '#f59e0b',
    en_progreso: '#3b82f6',
    terminada: '#22c55e',
    cancelada: '#ef4444',
  }

  for (const ruta of props.rutas) {
    if (!ruta.coordenadas || ruta.coordenadas.length === 0) continue
    const color = colors[ruta.estado] || '#6b7280'
    const polyline = L.polyline(ruta.coordenadas as [number, number][], {
      color,
      weight: 4,
      opacity: 0.7,
      dashArray: ruta.estado === 'pendiente' ? '8 8' : undefined,
    }).addTo(map)
    polyline.bindPopup(`
      <div style="min-width:160px">
        <strong>${ruta.nombre}</strong><br/>
        Vehículo: ${ruta.vehiculo?.matricula || 'N/A'}<br/>
        Estado: ${ruta.estado}<br/>
        Distancia: ${ruta.distancia_km} km
      </div>
    `)
    routePolylines.push(polyline)

    if (ruta.origen_coords) {
      const m = L.marker([ruta.origen_coords.lat, ruta.origen_coords.lng], {
        icon: L.divIcon({
          className: 'route-pin',
          html: '<div style="background:#22c55e;width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);color:white;font-size:9px;font-weight:bold;">A</span></div>',
          iconSize: [24, 24],
          iconAnchor: [12, 24],
        }),
      }).addTo(map)
      routeMarkers.push(m)
    }
    if (ruta.destino_coords) {
      const m = L.marker([ruta.destino_coords.lat, ruta.destino_coords.lng], {
        icon: L.divIcon({
          className: 'route-pin',
          html: '<div style="background:#ef4444;width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid white;box-shadow:0 2px 4px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);color:white;font-size:9px;font-weight:bold;">B</span></div>',
          iconSize: [24, 24],
          iconAnchor: [12, 24],
        }),
      }).addTo(map)
      routeMarkers.push(m)
    }
  }
}

onMounted(() => {
  if (!mapContainer.value) return
  map = L.map(mapContainer.value, {
    center: [23.1136, -82.3666],
    zoom: 12,
    zoomControl: true,
  })
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  }).addTo(map)
  updateMarkers()
  updateRoutes()
})

watch(() => props.positions, updateMarkers, { deep: true })
watch(() => props.rutas, updateRoutes, { deep: true })
watch(() => props.showRoutes, updateRoutes)

onUnmounted(() => {
  if (map) {
    clearRouteLayers()
    map.remove()
    map = null
  }
  markers.clear()
})
</script>

<template>
  <div ref="mapContainer" class="w-full h-full min-h-[400px] rounded-lg" />
</template>
