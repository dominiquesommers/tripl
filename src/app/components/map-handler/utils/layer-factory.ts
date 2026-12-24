import { signal } from '@angular/core';
import type { Map as MapboxMap, GeoJSONSource, Marker, Popup } from 'mapbox-gl';
import {
  MAP_STYLES,
  OFFLINE_BASE_STYLE,
  ROUTE_COLOR_EXPRESSION,
  ROUTE_MAP_ICONS
} from '../config/map-styles.config';
import { AuthService } from '../../../services/auth';
import { Trip } from '../../../models/trip';
import { registerStatusImages } from './route-status-images';


export const ALIGNED_ROUTE_TYPES = ['flying', 'walking'] as const;

export class MapLayerManager {
  currentStyle = signal<string>('');
  routesLayerReady = signal<boolean>(false);

  constructor(
    private map: MapboxMap,
    private authService: AuthService,
  ) {
    registerStatusImages(this.map);
  }

  private getStyle(user: any, trip: Trip | null) {
    return (!user) ? MAP_STYLES.LOGGED_OUT : (!trip ? MAP_STYLES.LOGGED_IN : MAP_STYLES.ACTIVE_TRIP);
  }

  public computeTargetStyle(user: any, trip: Trip | null) {
    return trip
        ? MAP_STYLES.ACTIVE_TRIP
        : (user ? MAP_STYLES.LOGGED_IN : MAP_STYLES.LOGGED_OUT);
  }

  public updateStyle(user: any, trip: Trip | null) {
    const targetStyle = this.computeTargetStyle(user, trip);
    if (this.currentStyle() === targetStyle) return;
    this.currentStyle.set(targetStyle);
    this.routesLayerReady.set(false);   // mark layers gone right away
    this.map.setStyle(`mapbox://styles/mapbox/${targetStyle}?optimize=true`);
  }

  // The helper accepts raw GeoJSON, not a Signal
  public updateRouteData(data: GeoJSON.FeatureCollection) {
    const source = this.map.getSource('all-routes') as GeoJSONSource;
    if (this.routesLayerReady() && source) {
      source.setData(data);
    }
  }

  public setLayerVisibility(type: string, isVisible: boolean) {
    const visibility = isVisible ? 'visible' : 'none';
    this.map.setLayoutProperty(`route-layer-${type}`, 'visibility', visibility);
  }

  initializeRouteLayers(data?: any) {
    this.routesLayerReady.set(false);
    // 1. DATA SOURCE (Shared by all three layers)
    if (!this.map.getSource('all-routes')) {
      this.map.addSource('all-routes', {
        type: 'geojson',
        data: data || {type: 'FeatureCollection', features: []}
      });
    }

    // 2. THE LINE LAYER
    if (!this.map.getLayer('route-lines')) {
      this.map.addLayer({
        id: 'route-lines',
        type: 'line',
        source: 'all-routes',
        layout: {
          'line-cap': 'round',
          'line-join': 'round'
        },
        paint: {
          'line-width': [
            'case',
            ['boolean', ['feature-state', 'hover'], false], 4,
            ['boolean', ['feature-state', 'disabled'], false], 2.5,
            3
          ],
          'line-color': ROUTE_COLOR_EXPRESSION,
          'line-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false], 1,
            ['boolean', ['feature-state', 'disabled'], false], 0.2,
            0.8
          ],
          'line-dasharray': [
            'match', ['get', 'traversedAs'],
            'tour', ['literal', [2, 3]],      // Dashed (2 unit line, 3 unit gap)
            'both', ['literal', [0.5, 2]],    // Dotted (short dot, wider gap)
            'segment', ['literal', [1, 0]],   // Solid (1 unit line, 0 gap)
            ['literal', [1, 0]]               // Default / null fallback: Solid
          ]
        }
      });
    }


    const dot = (key: string) => ['case', ['has', key], '●', ''];
    const color = (key: string) => ['match', ['get', key],
      'paid', 'rgb(34, 197, 94)',
      'pending', 'rgb(245, 158, 11)',
      'rgb(239, 68, 68)'];
    if (!this.map.getLayer('route-icons-bg')) {
      this.map.addLayer({
        id: 'route-icons-bg',
        type: 'symbol',
        source: 'all-routes',
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 150,
          'icon-image': 'map-pin',
          'icon-size': 0.85,
          'icon-allow-overlap': true,
          'icon-rotate': -90,
          'icon-rotation-alignment': 'map',
          'icon-offset': [0, 2.5],
          'icon-keep-upright': false,

          // 'text-field': ['format',
          //   dot('s0'), { 'text-color': color('s0') },
          //   dot('s1'), { 'text-color': color('s1') },
          //   dot('s2'), { 'text-color': color('s2') }
          // ] as any,
          // 'text-size': 13,
          // 'text-offset': [0, 0.9],           // in ems, tune to taste
          // 'text-rotation-alignment': 'viewport',
          // 'text-allow-overlap': true,
          // 'text-ignore-placement': true,
        },
        paint: {
          'icon-color': ROUTE_COLOR_EXPRESSION,
          'icon-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false], 1,
            ['boolean', ['feature-state', 'disabled'], false], 0.2,
            0.8
          ],
          // 'text-halo-color': 'rgba(30, 30, 32, 0.68)',
          // 'text-halo-width': 1,
          // 'text-opacity': ['case', ['boolean', ['feature-state', 'disabled'], false], 0.2, 1],
        }
      });
    }

    // 3. THE BASE ICON LAYER (Static size)
    if (!this.map.getLayer('route-icons')) {
      this.map.addLayer({
        id: 'route-icons',
        type: 'symbol',
        source: 'all-routes',
        filter: ['!', ['in', ['get', 'type'], ['literal', ALIGNED_ROUTE_TYPES]]],
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 150,
          'icon-image': [
            'match', ['get', 'type'],
            'driving', ROUTE_MAP_ICONS['driving'],
            'boat', ROUTE_MAP_ICONS['boat'],
            'bus', ROUTE_MAP_ICONS['bus'],
            'train', ROUTE_MAP_ICONS['train'],
            'twowheeler', ROUTE_MAP_ICONS['twowheeler'],
            'taxi', ROUTE_MAP_ICONS['taxi'],
            'other', ROUTE_MAP_ICONS['other'],
            ROUTE_MAP_ICONS['undefined']
          ],
          'icon-size': 0.5,
          'icon-allow-overlap': true,
          'icon-keep-upright': true,
          'icon-rotation-alignment': 'viewport',
        },
        paint: {
          'icon-color': [
            'case',
            ['boolean', ['feature-state', 'hover'], false], '#121212',
            ['boolean', ['feature-state', 'disabled'], false], '#a5a5a5',
            '#ffffff'
          ],
          'icon-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false], 1,
            ['boolean', ['feature-state', 'disabled'], false], 0.2,
            0.8
          ]
        }
      });
    }

    if (!this.map.getLayer('route-icons-aligned')) {
      this.map.addLayer({
        id: 'route-icons-aligned',
        type: 'symbol',
        source: 'all-routes',
        filter: ['in', ['get', 'type'], ['literal', ALIGNED_ROUTE_TYPES]],
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 150,
          'icon-image': [
            'match', ['get', 'type'],
            'flying', ROUTE_MAP_ICONS['flying'],
            'walking', ROUTE_MAP_ICONS['walking'],
            ROUTE_MAP_ICONS['undefined']
          ],
          'icon-size': 0.5,
          'icon-allow-overlap': true,
          'icon-rotation-alignment': 'map',
          'icon-pitch-alignment': 'map',
          'icon-keep-upright': false,
          'icon-rotate': 45
        },
        paint: {
          'icon-color': [
            'case',
            ['boolean', ['feature-state', 'hover'], false], '#121212',
            ['boolean', ['feature-state', 'disabled'], false], '#a5a5a5',
            '#ffffff'
          ],
          'icon-opacity': [
            'case',
            ['boolean', ['feature-state', 'hover'], false], 1,
            ['boolean', ['feature-state', 'disabled'], false], 0.2,
            0.8
          ]
        }
      });
    }

    if (!this.map.getLayer('route-status')) {
      this.map.addLayer({
        id: 'route-status',
        type: 'symbol',
        source: 'all-routes',
        filter: ['has', 'dots'],
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 150,
          'icon-image': ['get', 'dots'],
          'icon-offset': [0, 18],
          'icon-size': 0.5,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'icon-rotation-alignment': 'viewport'
        },
        paint: {
          // 'icon-opacity': ['case', ['boolean', ['feature-state', 'disabled'], false], 0.2, 1]
        }
      });
    }

    if (!this.map.getSource('drawing-line')) {
      this.map.addSource('drawing-line', {
        type: 'geojson',
        data: {type: 'FeatureCollection', features: []}
      });
    }

    if (!this.map.getLayer('drawing-line-layer')) {
      this.map.addLayer({
        id: 'drawing-line-layer',
        type: 'line',
        source: 'drawing-line',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          'visibility': 'none'
        },
        paint: {
          'line-color': '#252525',
          'line-width': 3,
          'line-dasharray': [2, 2],
          'line-opacity': 0.6
        }
      });
    }

    this.routesLayerReady.set(true);
  }

  public highlightRoute(selectedId: string | null) {
    // You can use a 'case' or 'match' logic here or simply
    // update a filter on a "highlight" layer
    this.map.setFilter('route-highlight-layer', [
      '==', ['get', 'id'], selectedId ?? ''
    ]);

    if (selectedId) {
      this.map.setPaintProperty('all-routes-layer', 'line-opacity', 0.2);
    } else {
      this.map.setPaintProperty('all-routes-layer', 'line-opacity', 1);
    }
  }

  /**
   * Refreshes the actual GeoJSON data
   */
  public setSourceData(data: any) {
    const source = this.map.getSource('all-routes') as mapboxgl.GeoJSONSource;
    source?.setData(data);
  }
}
