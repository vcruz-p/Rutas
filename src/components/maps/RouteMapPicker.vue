<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLng } from '@/types'

const props = defineProps<{
  coordenadas: number[][] | null
  origenCoords: LatLng | null
  destinoCoords: LatLng | null
}>()

const emit = defineEmits<{
  'update:coordenadas': [value: number[][] | null]
  'update:origenCoords': [value: LatLng | null]
  'update:destinoCoords': [value: LatLng | null]
  'update:distancia': [value: number]
  'update:origen': [value: string]
  'update:destino': [value: string]
}>()

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
      { headers: { 'Accept-Language': 'es' } }
    )
    if (!res.ok) throw new Error('geocode error')
    const json = await res.json()
    const addr = json.address || {}
    const parts: string[] = []
    const road = addr.road || addr.pedestrian || addr.footway || addr.path
    const num = addr.house_number
    if (road) parts.push(road)
    if (num) parts.push(num)
    const area = addr.suburb || addr.neighbourhood || addr.city_district || addr.town || addr.village || addr.city || addr.municipality
    if (area) parts.push(area)
    if (parts.length === 0 && json.display_name) return json.display_name
    return parts.join(', ') || `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  }
}

const mapContainer = ref<HTMLDivElement>()
let map: L.Map | null = null
let routePolyline: L.Polyline | null = null
let originMarker: L.Marker | null = null
let destMarker: L.Marker | null = null
let waypoints: LatLng[] = []
let isDrawing = ref(false)

function createPinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'route-pin',
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;">
        <div style="background:${color};width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">
          <span style="transform:rotate(45deg);color:white;font-size:11px;font-weight:bold;">${label}</span>
        </div>
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  })
}

async function fetchRoute(points: LatLng[]): Promise<{ coordinates: number[][]; distance: number }> {
  if (points.length < 2) return { coordinates: [], distance: 0 }
  const coordStr = points.map(p => `${p.lng},${p.lat}`).join(';')
  const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error('OSRM error')
    const json = await res.json()
    if (!json.routes || json.routes.length === 0) return { coordinates: [], distance: 0 }
    const route = json.routes[0]
    const coordinates = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]])
    const distance = route.distance / 1000
    return { coordinates, distance }
  } catch {
    return { coordinates: points.map(p => [p.lat, p.lng]), distance: 0 }
  }
}

async function updateRoute() {
  if (routePolyline) {
    map?.removeLayer(routePolyline)
    routePolyline = null
  }
  if (waypoints.length < 2) {
    emit('update:coordenadas', null)
    emit('update:distancia', 0)
    return
  }

  const { coordinates, distance } = await fetchRoute(waypoints)
  if (coordinates.length > 0) {
    routePolyline = L.polyline(coordinates as [number, number][], {
      color: '#2563eb',
      weight: 4,
      opacity: 0.8,
    }).addTo(map!)
    const bounds = L.latLngBounds(coordinates.map(c => L.latLng(c[0], c[1])))
    map!.fitBounds(bounds, { padding: [40, 40] })
  }
  emit('update:coordenadas', coordinates)
  emit('update:distancia', Math.round(distance * 10) / 10)
}

function updateMarkers() {
  if (originMarker) { map?.removeLayer(originMarker); originMarker = null }
  if (destMarker) { map?.removeLayer(destMarker); destMarker = null }

  if (waypoints.length >= 1) {
    originMarker = L.marker([waypoints[0].lat, waypoints[0].lng], {
      icon: createPinIcon('#22c55e', 'A'),
      draggable: true,
    }).addTo(map!)
    originMarker.on('dragend', () => {
      const ll = originMarker!.getLatLng()
      waypoints[0] = { lat: ll.lat, lng: ll.lng }
      emit('update:origenCoords', waypoints[0])
      updateRoute()
    })
  }
  if (waypoints.length >= 2) {
    const last = waypoints[waypoints.length - 1]
    destMarker = L.marker([last.lat, last.lng], {
      icon: createPinIcon('#ef4444', 'B'),
      draggable: true,
    }).addTo(map!)
    destMarker.on('dragend', () => {
      const ll = destMarker!.getLatLng()
      waypoints[waypoints.length - 1] = { lat: ll.lat, lng: ll.lng }
      emit('update:destinoCoords', waypoints[waypoints.length - 1])
      updateRoute()
    })
  }
}

async function onMapClick(e: L.LeafletMouseEvent) {
  if (!isDrawing.value) return
  const point = { lat: e.latlng.lat, lng: e.latlng.lng }
  if (waypoints.length === 0) {
    waypoints.push(point)
    emit('update:origenCoords', point)
    const addr = await reverseGeocode(point.lat, point.lng)
    emit('update:origen', addr)
  } else if (waypoints.length === 1) {
    waypoints.push(point)
    emit('update:destinoCoords', point)
    const addr = await reverseGeocode(point.lat, point.lng)
    emit('update:destino', addr)
  } else {
    waypoints.push(point)
  }
  updateMarkers()
  updateRoute()
}

function toggleDrawing() {
  isDrawing.value = !isDrawing.value
  if (map) {
    map.getContainer().style.cursor = isDrawing.value ? 'crosshair' : ''
  }
}

function clearRoute() {
  waypoints = []
  if (routePolyline) { map?.removeLayer(routePolyline); routePolyline = null }
  if (originMarker) { map?.removeLayer(originMarker); originMarker = null }
  if (destMarker) { map?.removeLayer(destMarker); destMarker = null }
  isDrawing.value = false
  if (map) map.getContainer().style.cursor = ''
  emit('update:coordenadas', null)
  emit('update:origenCoords', null)
  emit('update:destinoCoords', null)
  emit('update:distancia', 0)
}

function loadExistingRoute() {
  if (!props.coordenadas || props.coordenadas.length === 0) return
  waypoints = []
  if (props.origenCoords) waypoints.push(props.origenCoords)
  if (props.destinoCoords) waypoints.push(props.destinoCoords)
  if (waypoints.length >= 2) {
    updateMarkers()
    routePolyline = L.polyline(props.coordenadas as [number, number][], {
      color: '#2563eb',
      weight: 4,
      opacity: 0.8,
    }).addTo(map!)
    const bounds = L.latLngBounds(props.coordenadas.map(c => L.latLng(c[0], c[1])))
    map!.fitBounds(bounds, { padding: [40, 40] })
  } else if (waypoints.length === 1) {
    updateMarkers()
    map!.setView([waypoints[0].lat, waypoints[0].lng], 14)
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
  map.on('click', onMapClick)
  loadExistingRoute()
})

onUnmounted(() => {
  if (map) {
    map.remove()
    map = null
  }
})

defineExpose({ clearRoute })
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-center gap-2">
      <button
        type="button"
        @click="toggleDrawing"
        class="btn-outline btn-sm"
        :class="isDrawing ? 'bg-primary text-primary-foreground' : ''"
      >
        {{ isDrawing ? 'Dibujando... Click en el mapa' : 'Dibujar ruta' }}
      </button>
      <button type="button" @click="clearRoute" class="btn-outline btn-sm text-destructive">
        Limpiar
      </button>
    </div>
    <div ref="mapContainer" class="w-full rounded-lg border border-border" style="height: 350px;" />
    <p class="text-xs text-muted-foreground">
      Haz clic en "Dibujar ruta" y luego marca los puntos en el mapa. El primer punto es el origen (A), el segundo el destino (B). Puedes arrastrar los marcadores para ajustar.
    </p>
  </div>
</template>
