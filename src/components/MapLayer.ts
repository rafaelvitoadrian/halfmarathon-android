import L from 'leaflet'
import type { Area } from '../domain/offline'

// Batch geometry by style. Road names are inserted as text, never parsed as HTML.
export function drawOffline(view: L.Map, areas: Area[], group: L.LayerGroup) {
  const box = L.latLngBounds([])
  const lines: Record<string, L.LatLng[][]> = { park: [], water: [], road: [], major: [], trail: [] }
  const names: { text: string; points: L.LatLng[] }[] = []
  for (const area of areas)
    for (const w of area.ways) {
      const points: L.LatLng[] = []
      for (let i = 0; i < w.line.length; i += 2) {
        const p = L.latLng(w.line[i] / 1e5, w.line[i + 1] / 1e5)
        box.extend(p)
        points.push(p)
      }
      lines[w.kind].push(points)
      if (w.name) names.push({ text: w.name, points })
    }
  for (const kind of ['park', 'water'])
    if (lines[kind].length)
      L.polygon(
        lines[kind].map((p) => [p]),
        {
          color: kind === 'park' ? '#56ae73' : '#459ae2',
          stroke: false,
          fillOpacity: 0.36,
          interactive: false,
        },
      ).addTo(group)
  for (const kind of ['road', 'major', 'trail'])
    if (lines[kind].length)
      L.polyline(lines[kind], {
        color: kind === 'trail' ? '#37885c' : '#8291a4',
        weight: kind === 'major' ? 5 : 2.5,
        dashArray: kind === 'trail' ? '4 4' : undefined,
        opacity: 0.69,
        interactive: false,
      }).addTo(group)
  function click(e: L.LeafletMouseEvent) {
    let best = 14,
      label = ''
    for (const item of names) {
      let prev = view.latLngToLayerPoint(item.points[0])
      for (let i = 1; i < item.points.length; i++) {
        const next = view.latLngToLayerPoint(item.points[i])
        const dist = L.LineUtil.pointToSegmentDistance(e.layerPoint, prev, next)
        if (dist < best) {
          best = dist
          label = item.text
        }
        prev = next
      }
    }
    if (label) {
      const span = document.createElement('span')
      span.textContent = label
      L.popup({ autoPan: false }).setLatLng(e.latlng).setContent(span).openOn(view)
    }
  }
  view.on('click', click)
  return {
    box,
    clear: () => {
      view.off('click', click)
      view.closePopup()
    },
  }
}
