(function (global) {
  'use strict';

  let nextLayerId = 0;

  function toLngLat(coords) {
    return [coords[1], coords[0]];
  }

  function boundsFrom(points) {
    const bounds = new mapboxgl.LngLatBounds();
    points.forEach(point => bounds.extend(toLngLat(point)));
    return bounds;
  }

  class MapView {
    constructor(container, options) {
      this.native = new mapboxgl.Map({
        container,
        accessToken: global.MAPBOX_ACCESS_TOKEN,
        style: options.style || 'mapbox://styles/mapbox/standard',
        config: options.config,
        center: toLngLat(options.center),
        zoom: options.zoom,
        pitch: options.pitch || 0,
        bearing: options.bearing || 0,
        attributionControl: true,
        antialias: true
      });
      this.layers = new Set();
      this.activePopup = null;
      this.currentBaseLayer = null;

      this.native.addControl(
        new mapboxgl.NavigationControl({ visualizePitch: true }),
        'bottom-right'
      );
      this.native.on('style.load', () => {
        this.layers.forEach(layer => {
          if (layer instanceof Shape) layer.addNativeLayer(this);
        });
      });
    }

    addLayer(layer) {
      layer.addTo(this);
      return this;
    }

    removeLayer(layer) {
      if (layer) layer.removeFrom(this);
      return this;
    }

    hasLayer(layer) {
      return this.layers.has(layer);
    }

    flyTo(center, zoom, options) {
      const duration = options && options.duration;
      this.native.flyTo({
        center: toLngLat(center),
        zoom,
        duration: duration === undefined ? 1000 : duration * 1000,
        essential: true
      });
      return this;
    }

    flyToBounds(bounds, options) {
      const opts = options || {};
      this.native.fitBounds(boundsFrom(bounds.points), {
        padding: Array.isArray(opts.padding) ? opts.padding[0] : opts.padding || 50,
        duration: opts.duration === undefined ? 1000 : opts.duration * 1000,
        essential: true
      });
      return this;
    }

    closePopup() {
      if (!this.activePopup) return;
      this.activePopup.remove();
      this.activePopup = null;
    }

    showPopup(coords, content, options) {
      this.closePopup();
      this.activePopup = new mapboxgl.Popup({
        offset: options && options.offset ? options.offset : 12,
        closeButton: true,
        closeOnClick: true,
        maxWidth: '320px',
        className: 'poi-map-popup'
      })
        .setLngLat(toLngLat(coords))
        .setHTML(content)
        .addTo(this.native);
      this.activePopup.on('close', () => { this.activePopup = null; });
    }
  }

  class BaseLayer {
    constructor(options) {
      this.options = options;
      this.map = null;
    }

    addTo(map) {
      this.map = map;
      if (map.currentBaseLayer && map.currentBaseLayer !== this) {
        map.layers.delete(map.currentBaseLayer);
      }
      map.currentBaseLayer = this;
      map.layers.add(this);
      map.native.setStyle(this.options.style, { config: this.options.config || {} });
      return this;
    }

    removeFrom(map) {
      map.layers.delete(this);
      if (map.currentBaseLayer === this) map.currentBaseLayer = null;
      this.map = null;
    }
  }

  class LayerGroup {
    constructor() {
      this.layers = new Set();
      this.map = null;
    }

    addTo(map) {
      this.map = map;
      map.layers.add(this);
      this.layers.forEach(layer => layer.addTo(map));
      return this;
    }

    addLayer(layer) {
      this.layers.add(layer);
      if (this.map) layer.addTo(this.map);
      return this;
    }

    clearLayers() {
      if (this.map) this.layers.forEach(layer => layer.removeFrom(this.map));
      this.layers.clear();
      return this;
    }

    removeFrom(map) {
      this.clearLayers();
      map.layers.delete(this);
      this.map = null;
    }
  }

  class Marker {
    constructor(coords, icon) {
      this.coords = coords;
      this.icon = icon;
      this.map = null;
      this.popup = null;
      this.marker = null;
      this.element = document.createElement('div');
      this.element.className = icon.className || '';
      this.element.style.width = (icon.iconSize || [0, 0])[0] + 'px';
      this.element.style.height = (icon.iconSize || [0, 0])[1] + 'px';
      this.element.innerHTML = icon.html || '';
      this.element.addEventListener('click', event => {
        if (event.target.closest('.poi-popup-card')) return;
        if (this.popup && this.map) this.openPopup();
      });
    }

    addTo(target) {
      if (target instanceof LayerGroup) {
        target.addLayer(this);
        return this;
      }
      this.map = target;
      const size = this.icon.iconSize || [0, 0];
      const anchor = this.icon.iconAnchor || [size[0] / 2, size[1] / 2];
      this.marker = new mapboxgl.Marker({
        element: this.element,
        anchor: 'center',
        offset: [size[0] / 2 - anchor[0], size[1] / 2 - anchor[1]]
      })
        .setLngLat(toLngLat(this.coords))
        .addTo(target.native);
      target.layers.add(this);
      return this;
    }

    removeFrom(map) {
      if (this.marker) this.marker.remove();
      if (this.map) this.map.layers.delete(this);
      this.marker = null;
      this.map = null;
    }

    bindPopup(content) {
      this.popup = content;
      return this;
    }

    openPopup() {
      if (this.map) this.map.showPopup(this.coords, this.popup);
      return this;
    }

    on(name, callback) {
      this.element.addEventListener(name, callback);
      return this;
    }

    setLatLng(coords) {
      this.coords = coords;
      if (this.marker) this.marker.setLngLat(toLngLat(coords));
      return this;
    }
  }

  class Shape {
    constructor(type, coords, options) {
      this.type = type;
      this.coords = coords;
      this.options = options;
      this.map = null;
      this.id = 'nsbemaps-overlay-' + (++nextLayerId);
      this.center = coords[0];
      this.popup = null;
      this.popupHandler = null;
      this.sourceId = this.id + '-source';
      this.layerIds = type === 'polygon'
        ? [this.id + '-fill', this.id + '-line']
        : [this.id + '-line'];
    }

    feature() {
      const coordinates = this.type === 'polygon'
        ? [[...this.coords.map(toLngLat), toLngLat(this.coords[0])]]
        : this.coords.map(toLngLat);
      return {
        type: 'Feature',
        properties: {},
        geometry: {
          type: this.type === 'polygon' ? 'Polygon' : 'LineString',
          coordinates
        }
      };
    }

    addTo(target) {
      if (target instanceof LayerGroup) {
        target.addLayer(this);
        return this;
      }
      this.map = target;
      target.layers.add(this);
      this.addNativeLayer(target);
      return this;
    }

    addNativeLayer(map) {
      if (!map.native.isStyleLoaded() || map.native.getSource(this.sourceId)) return;
      map.native.addSource(this.sourceId, {
        type: 'geojson',
        data: this.feature()
      });
      if (this.type === 'polygon') {
        map.native.addLayer({
          id: this.layerIds[0],
          type: 'fill',
          source: this.sourceId,
          paint: {
            'fill-color': this.options.fillColor || this.options.color || '#00b84d',
            'fill-opacity': this.options.fillOpacity === undefined ? 0 : this.options.fillOpacity
          }
        });
      }
      map.native.addLayer({
        id: this.layerIds[this.layerIds.length - 1],
        type: 'line',
        source: this.sourceId,
        paint: {
          'line-color': this.options.color || '#00b84d',
          'line-opacity': this.options.opacity === undefined ? 1 : this.options.opacity,
          'line-width': this.options.weight || 2,
          'line-cap': this.options.lineCap || 'round',
          'line-join': 'round',
          ...(this.options.dashArray ? {
            'line-dasharray': String(this.options.dashArray).split(',').map(Number)
          } : {})
        }
      });
      this.addPopupHandler(map);
    }

    addPopupHandler(map) {
      if (!this.popup || this.popupHandler) return;
      this.popupHandler = event => {
        map.showPopup([event.lngLat.lat, event.lngLat.lng], this.popup);
      };
      map.native.on('click', this.layerIds[this.layerIds.length - 1], this.popupHandler);
    }

    removeFrom(map) {
      if (!this.map) return;
      if (this.popupHandler) {
        map.native.off('click', this.layerIds[this.layerIds.length - 1], this.popupHandler);
        this.popupHandler = null;
      }
      this.layerIds.forEach(id => {
        if (map.native.getLayer(id)) map.native.removeLayer(id);
      });
      if (map.native.getSource(this.sourceId)) map.native.removeSource(this.sourceId);
      map.layers.delete(this);
      this.map = null;
    }

    bindPopup(content) {
      this.popup = content;
      if (this.map && this.map.native.isStyleLoaded()) this.addPopupHandler(this.map);
      return this;
    }
  }

  class Popup {
    setLatLng(coords) {
      this.coords = coords;
      return this;
    }

    setContent(content) {
      this.content = content;
      return this;
    }

    openOn(map) {
      map.showPopup(this.coords, this.content, this.options);
      return this;
    }
  }

  global.MapboxMap = {
    map: (container, options) => new MapView(container, options),
    baseLayer: options => new BaseLayer(options),
    layerGroup: () => new LayerGroup(),
    divIcon: options => options,
    marker: (coords, options) => new Marker(coords, options.icon),
    polygon: (coords, options) => new Shape('polygon', coords, options),
    polyline: (coords, options) => new Shape('polyline', coords, options),
    popup: options => {
      const popup = new Popup();
      popup.options = options || {};
      return popup;
    },
    latLngBounds: points => ({ points })
  };
})(window);
