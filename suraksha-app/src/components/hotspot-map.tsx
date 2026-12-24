'use client'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { CameraRow } from '@/lib/types'

export function HotspotMap({ cameras }: { cameras: CameraRow[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!containerRef.current) return
    if (mapRef.current) {
      mapRef.current.remove()
      mapRef.current = null
    }

    const withCoords = cameras.filter((c) => c.latitude !== null && c.longitude !== null)
    const center: [number, number] =
      withCoords.length > 0
        ? [withCoords[0].latitude!, withCoords[0].longitude!]
        : [20.5937, 78.9629] // India geographic center
    const zoom = withCoords.length > 0 ? 13 : 5

    const map = L.map(containerRef.current).setView(center, zoom)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    for (const cam of withCoords) {
      const marker = L.circleMarker([cam.latitude!, cam.longitude!], {
        radius: 8,
        color: '#0f766e',
        fillColor: '#14b8a6',
        fillOpacity: 0.75,
      }).addTo(map)
      const safeName = cam.camera_name.replace(/[<>&"']/g, '')
      const safeLoc = cam.location_name.replace(/[<>&"']/g, '')
      marker.bindPopup(`<strong>${safeName}</strong><br/>${safeLoc}<br/>Status: ${cam.camera_status}`)
    }

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [cameras])

  return <div ref={containerRef} className="h-[460px] w-full rounded-xl border border-slate-200" />
}
