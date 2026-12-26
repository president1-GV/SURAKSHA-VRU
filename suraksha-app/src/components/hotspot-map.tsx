'use client'

import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LocationRiskSummaryRow } from '@/lib/types'

export function HotspotMap({ sites }: { sites: LocationRiskSummaryRow[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!containerRef.current) return
    if (mapRef.current) {
      mapRef.current.remove()
      mapRef.current = null
    }

    const withCoords = sites.filter(
      (c) =>
        typeof c.latitude === 'number' &&
        typeof c.longitude === 'number' &&
        Number.isFinite(c.latitude) &&
        Number.isFinite(c.longitude) &&
        c.latitude >= -90 &&
        c.latitude <= 90 &&
        c.longitude >= -180 &&
        c.longitude <= 180
    )
    const center: [number, number] =
      withCoords.length > 0
        ? [withCoords[0].latitude!, withCoords[0].longitude!]
        : [20.5937, 78.9629] // India geographic center
    const zoom = withCoords.length > 0 ? 13 : 5

    const map = L.map(containerRef.current).setView(center, zoom)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    const bounds: Array<[number, number]> = []
    for (const site of withCoords) {
      bounds.push([site.latitude!, site.longitude!])
      const realHigh = Number(site.real_high_risk_count ?? 0)
      const realTotal = Number(site.real_event_count ?? 0)
      const demoTotal = Number(site.demo_event_count ?? 0)

      const color =
        realHigh > 0
          ? '#dc2626'
          : realTotal > 0
            ? '#0f766e'
            : demoTotal > 0
              ? '#7c3aed'
              : '#64748b'
      const radius = Math.min(20, Math.max(8, 8 + Math.log2(1 + realTotal + demoTotal) * 3))

      const marker = L.circleMarker([site.latitude!, site.longitude!], {
        radius,
        color,
        fillColor: color,
        fillOpacity: 0.65,
      }).addTo(map)

      // Build popup with DOM nodes (textContent) to prevent XSS
      const popupEl = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = site.camera_name
      popupEl.appendChild(title)
      popupEl.appendChild(document.createElement('br'))
      popupEl.appendChild(document.createTextNode(site.location_name))
      popupEl.appendChild(document.createElement('br'))
      popupEl.appendChild(document.createTextNode(`Calibration: ${site.calibration_status}`))
      popupEl.appendChild(document.createElement('br'))
      popupEl.appendChild(document.createTextNode(`REAL: ${realTotal} (${realHigh} HIGH) · SIM/DEMO: ${demoTotal}`))

      marker.bindPopup(popupEl)
    }

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 })
    }

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [sites])

  return <div ref={containerRef} className="h-[460px] w-full rounded-xl border border-slate-200" />
}
