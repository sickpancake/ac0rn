# Reuse the Ac0rn map

`MapViewport` is a Next.js client component for rendering a MapLibre style. It provides the angled camera, pan and zoom, keyboard controls, attribution, and the Black Salt control styles. Use Next.js with React 19.2+ and MapLibre GL JS 6. Copy `components/map/MapViewport.tsx` and `components/map/map.module.css` into your app. Give the container a height.

```tsx
import MapViewport from "@/components/map/MapViewport";

export default function MapPage() {
  return (
    <main style={{ height: "70dvh" }}>
      <MapViewport
        label="Oakville street map"
        options={{
          style: "https://tiles.openfreemap.org/styles/dark",
          center: [-79.687, 43.4675],
          zoom: 15,
        }}
      />
    </main>
  );
}
```

The camera opens at 45° by default. To show raised buildings, supply a MapLibre style with a `fill-extrusion` layer and geometry that contains height data in metres. The map works with GeoJSON and vector tile styles. Use each data provider’s attribution and verify that its tile URLs allow access from your site.

For feature selection, pass `onMount` from a client component. It receives the MapLibre instance and can return a cleanup function for external subscriptions. Keep `options` stable between renders unless you want to rebuild the map with new data or a new starting view.

`CarbonMap` adds Ac0rn’s Oakville building archive, emissions legend, estimated and reported values, and adaptive flat view. In Ac0rn, run `npm run dev` from `web/` and open `/dev/map` to test it. The streets and geographic labels use OpenFreeMap tiles, and the building archive is served by Ac0rn.
