/* ═══════════════════════════════════════════════════════════════════
   NSBEMAPS 3D

   Mapbox GL JS renders the basemap, extruded campus buildings, and
   app-owned route and tunnel layers.

   Building data: OpenStreetMap contributors, ODbL.
   Tunnel graph and portals: NSBE RIT Chapter #103, hand-surveyed.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const RIT = [-77.6765, 43.0844];           /* longitude, latitude */
  const STANDARD_STYLE = 'mapbox://styles/mapbox/standard';
  const SATELLITE_STYLE = 'mapbox://styles/mapbox/satellite-streets-v12';

  const COLOUR = {
    hot:          '#00b84d',
    hotDay:       '#4d7a5f',
    tunnel:       '#b8223a',
    roadHaloDay:  '#eef0ea'
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const el = (id) => document.getElementById(id);
  const arrival = el('arrival');
  const bar = el('arrival-bar');
  const word = el('arrival-word');

  let loaded = 0;
  const STAGES = 4;
  function progress(label) {
    loaded++;
    bar.parentElement.style.setProperty('--load', Math.min(loaded / STAGES, 1));
    if (label) word.textContent = label;
  }

  /* ── The map ──────────────────────────────────────────────────── */
  const mapContainer = el('map');
  let map = null;
  let isSatelliteMode = false;
  let styleSwitching = false;
  function moveMapCreditsToHeader() {
    const credits = el('topbar-credits');
    const logo = mapContainer.querySelector('.mapboxgl-ctrl-logo');
    const attribution = mapContainer.querySelector('.mapboxgl-ctrl-attrib');
    if (!logo || !attribution) {
      console.error('Mapbox logo and attribution controls were not found.');
      return;
    }
    attribution.classList.add('mapboxgl-compact');
    credits.prepend(logo);
    credits.append(attribution);
  }

  function focusMap(center, zoom, animated) {
    map.flyTo({
      center,
      zoom,
      pitch: 58,
      bearing: -18,
      duration: animated ? 1600 : 0,
      essential: true
    });
  }

  /* ── The fall ─────────────────────────────────────────────────── */
  const clouds = reduced ? null : new Clouds(arrival);

  function descend() {
    /* Logo first, alone, on black. Nothing moves for a beat. */
    const mark = el('arrival-mark');
    requestAnimationFrame(() => {
      mark.style.transition = 'opacity 0.9s var(--ease-reveal), transform 1.2s var(--ease-reveal)';
      mark.style.opacity = '1';
      mark.style.transform = 'scale(1)';
    });

    if (reduced) {
      setTimeout(land, 900);
      return;
    }

    const HOLD = 1500;          /* the logo gets its moment */
    const FALL = 3400;          /* through the decks */

    setTimeout(() => {
      word.textContent = 'Descending';

      /* The camera and the sky run off the same clock, so the ground
         arrives exactly as the last deck sweeps past. */
      const t0 = performance.now();
      const voidLayer = el('arrival-void');
      map.flyTo({
        center: RIT,
        zoom: 16.4,
        pitch: 58,
        bearing: -18,
        duration: FALL + 900,
        curve: 1.5,
        essential: true
      });

      (function fall(now) {
        const p = Math.min((now - t0) / FALL, 1);
        clouds.setProgress(p);

        /* The night dissolves early and gradually, so the campus is
           already glimpsed between the decks rather than switched on at
           the end. This is the difference between falling through cloud
           and watching a black screen. */
        const night = Math.max(0, 1 - p / 0.45);
        voidLayer.style.opacity = night.toFixed(3);

        /* The mark fades as the first deck reaches it. */
        if (p > 0.1) {
          const f = Math.max(0, 1 - (p - 0.1) / 0.25);
          mark.style.opacity = f.toFixed(3);
          mark.style.transform = 'scale(' + (1 + (1 - f) * 0.5).toFixed(3) + ')';
        }

        if (p < 1) requestAnimationFrame(fall);
        else land();
      })(t0);
    }, HOLD);
  }

  function land() {
    arrival.classList.add('is-gone');
    setTimeout(() => { arrival.style.display = 'none'; }, 1000);
    el('topbar').classList.add('is-in');
    el('readout').classList.add('is-in');
    el('trip').classList.add('is-in');
    el('radio').classList.add('is-in');
    setTimeout(() => document.body.classList.add('is-settled'), 1600);
  }

  /* ── Buildings ────────────────────────────────────────────────── */
  let buildingMarkers = [];
  let buildingLabelsVisible = false;
  let buildingExtrusionData = null;

  function ringCenter(ring) {
    let area = 0;
    let x = 0;
    let y = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const cross = ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
      area += cross;
      x += (ring[i][0] + ring[i + 1][0]) * cross;
      y += (ring[i][1] + ring[i + 1][1]) * cross;
    }
    if (Math.abs(area) < 1e-12) {
      const points = ring.slice(0, -1);
      return points.reduce((center, point) => [
        center[0] + point[0] / points.length,
        center[1] + point[1] / points.length
      ], [0, 0]);
    }
    return [x / (3 * area), y / (3 * area)];
  }

  function buildingCenter(feature) {
    const geometry = feature.geometry;
    const polygons = geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    const rings = polygons.map(polygon => polygon[0]).filter(ring => ring && ring.length >= 4);
    if (!rings.length) return null;
    return ringCenter(rings.reduce((largest, ring) => ring.length > largest.length ? ring : largest));
  }

  function clearBuildingMarkers() {
    buildingMarkers.forEach(({ marker }) => marker.remove());
    buildingMarkers = [];
    if (map.getLayer('rit-building-roof-caps')) map.removeLayer('rit-building-roof-caps');
    if (map.getLayer('rit-building-extrusions')) map.removeLayer('rit-building-extrusions');
    if (map.getSource('rit-buildings')) map.removeSource('rit-buildings');
  }

  function buildingHeightExpression(roofOffset = 0) {
    return [
      'interpolate', ['linear'], ['zoom'],
      13, 0,
      15.6, ['+', ['to-number', ['get', 'height'], 0], roofOffset]
    ];
  }

  function addBuildingExtrusions() {
    if (!buildingExtrusionData || isSatelliteMode) return;

    map.addSource('rit-buildings', { type: 'geojson', data: buildingExtrusionData });
    map.addLayer({
      id: 'rit-building-extrusions',
      type: 'fill-extrusion',
      source: 'rit-buildings',
      slot: 'middle',
      paint: {
        'fill-extrusion-color': buildingColorExpression(),
        'fill-extrusion-height': buildingHeightExpression(),
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 1,
        'fill-extrusion-vertical-gradient': false,
        'fill-extrusion-emissive-strength': 0.2
      }
    });
    map.addLayer({
      id: 'rit-building-roof-caps',
      type: 'fill-extrusion',
      source: 'rit-buildings',
      slot: 'middle',
      paint: {
        'fill-extrusion-color': buildingRoofColorExpression(),
        'fill-extrusion-base': buildingHeightExpression(),
        'fill-extrusion-height': buildingHeightExpression(0.15),
        'fill-extrusion-opacity': 0.5,
        'fill-extrusion-vertical-gradient': false,
        'fill-extrusion-emissive-strength': 0.2
      }
    });
  }

  function updateBuildingMarkerOffsets() {
    const zoom = map.getZoom();
    const pitch = Math.sin(map.getPitch() * Math.PI / 180);
    buildingMarkers.forEach(({ marker, height, latitude, element }) => {
      const heightFactor = Math.max(0, Math.min(1, (zoom - 13) / 2.6));
      const metresPerPixel = 156543.03392 * Math.cos(latitude * Math.PI / 180) / (2 ** zoom);
      const lift = height * heightFactor * pitch / metresPerPixel;
      marker.setOffset([0, -Math.max(2, lift)]);
      element.style.display = buildingLabelsVisible ? '' : 'none';
    });
  }

  function buildingColorExpression() {
    return [
      'case',
      ['boolean', ['feature-state', 'hover'], false], '#c66a45',
      isDay ? '#4d4d4d' : '#ffffff'
    ];
  }

  function buildingRoofColorExpression() {
    return [
      'case',
      ['boolean', ['feature-state', 'hover'], false], '#c66a45',
      isDay ? '#858585' : '#ffffff'
    ];
  }

  function addBuildings(geojson) {
    buildingExtrusionData = {
      ...geojson,
      features: geojson.features.map((feature, index) => {
        const properties = feature.properties || {};
        const words = String(properties.name || '')
          .replace(/\([^)]*\)/g, '')
          .match(/[A-Za-z0-9]+/g) || [];
        const initials = words.length > 1
          ? words.map(word => word[0]).join('').slice(0, 3).toUpperCase()
          : (words[0] || '').slice(0, 1).toUpperCase();
        return {
          ...feature,
          id: index,
          properties: {
            ...properties,
            initials: initials || String(properties.ritnum || `B${index + 1}`)
          }
        };
      })
    };
    clearBuildingMarkers();
    addBuildingExtrusions();

    let hoveredBuildingId = null;
    map.on('mousemove', 'rit-building-extrusions', event => {
      if (!event.features.length) return;
      if (hoveredBuildingId !== null) {
        map.setFeatureState(
          { source: 'rit-buildings', id: hoveredBuildingId },
          { hover: false }
        );
      }
      hoveredBuildingId = event.features[0].id;
      map.setFeatureState(
        { source: 'rit-buildings', id: hoveredBuildingId },
        { hover: true }
      );
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'rit-building-extrusions', () => {
      if (hoveredBuildingId !== null) {
        map.setFeatureState(
          { source: 'rit-buildings', id: hoveredBuildingId },
          { hover: false }
        );
      }
      hoveredBuildingId = null;
      map.getCanvas().style.cursor = '';
    });
    map.on('click', 'rit-building-extrusions', event => {
      const properties = event.features[0].properties;
      el('ro-title').textContent = properties.name || 'Unnamed structure';
      const bits = [];
      if (properties.ritnum) bits.push('Building ' + properties.ritnum);
      if (properties.levels) {
        bits.push(properties.levels + (properties.levels === '1' ? ' floor' : ' floors'));
      }
      el('ro-sub').textContent = bits.length ? bits.join(' · ') : 'No record in the open data.';
    });

    buildingExtrusionData.features.forEach(feature => {
      const center = buildingCenter(feature);
      if (!center) return;
      const element = document.createElement('span');
      element.className = 'building-initial-marker';
      element.textContent = feature.properties.initials;
      element.setAttribute('role', 'button');
      element.setAttribute('tabindex', '0');
      element.setAttribute('aria-label', feature.properties.name || 'Campus building');

      const properties = feature.properties;
      const marker = new mapboxgl.Marker({ element, anchor: 'center' })
        .setLngLat(center)
        .addTo(map);
      const describe = () => {
        el('ro-title').textContent = properties.name || 'Unnamed structure';
        const bits = [];
        if (properties.ritnum) bits.push('Building ' + properties.ritnum);
        if (properties.levels) {
          bits.push(properties.levels + (properties.levels === '1' ? ' floor' : ' floors'));
        }
        el('ro-sub').textContent = bits.length ? bits.join(' · ') : 'No record in the open data.';
      };
      element.addEventListener('pointerenter', describe);
      element.addEventListener('click', describe);
      element.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          describe();
        }
      });
      buildingMarkers.push({
        marker,
        element,
        latitude: center[1],
        height: Number(properties.height) || 0
      });
    });
    updateBuildingMarkerOffsets();
  }

  /* ── Tunnels ──────────────────────────────────────────────────── */
  let tunnelSegments = [];
  let tunnelOverlays = [];
  let portalMarkers = [];
  let campusData = null;
  let tunnelsVisible = false;

  function addTunnels(campus) {
    const nodes = campus.CAMPUS_GRAPH.nodes;
    const edges = campus.CAMPUS_GRAPH.edges || [];

    tunnelOverlays.forEach(id => {
      if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(id)) map.removeSource(id);
    });
    portalMarkers.forEach(marker => marker.remove());
    tunnelOverlays = [];
    portalMarkers = [];

    tunnelSegments = edges
      .filter(e => e.type === 'tunnel')
      .map(e => {
        const a = nodes[e.from], b = nodes[e.to];
        if (!a || !b) return null;
        return [a.coords, b.coords].map(([lat, lng]) => [lng, lat]);
      })
      .filter(Boolean);

    const lineFeatures = type => edges
      .filter(edge => edge.type === type)
      .map(edge => {
        const from = nodes[edge.from], to = nodes[edge.to];
        if (!from || !to) return null;
        return {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [from.coords, to.coords].map(([lat, lng]) => [lng, lat])
          }
        };
      })
      .filter(Boolean);

    [
      {
        id: 'rit-tunnels',
        type: 'tunnel',
        color: COLOUR.tunnel,
        dash: [7, 5]
      },
      {
        id: 'rit-portals',
        type: 'portal',
        color: COLOUR.hot,
        dash: [2, 4]
      }
    ].forEach(({ id, type, color, dash }) => {
      map.addSource(id, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: lineFeatures(type) }
      });
      map.addLayer({
        id,
        type: 'line',
        source: id,
        layout: {
          visibility: tunnelsVisible ? 'visible' : 'none',
          'line-cap': 'round',
          'line-join': 'round'
        },
        paint: {
          'line-color': color,
          'line-opacity': 0.9,
          'line-width': 4,
          'line-dasharray': dash
        }
      });
      tunnelOverlays.push(id);
    });

    Object.values(campus.TUNNEL_PORTALS || {}).forEach(portal => {
      const element = document.createElement('span');
      element.className = 'portal-marker-3d';
      element.setAttribute('aria-hidden', 'true');
      element.title = [portal.name, portal.level].filter(Boolean).join(' · ');
      element.style.display = tunnelsVisible ? '' : 'none';
      const marker = new mapboxgl.Marker({ element, anchor: 'center' })
        .setLngLat([portal.coords[1], portal.coords[0]])
        .addTo(map);
      portalMarkers.push(marker);
    });
  }

  /* Bound once at boot, not inside addTunnels — that runs again on every
     style swap and would stack a new listener each time. */
  let revealing = false;

  function wireTunnelToggle() {
    const reveal = new TunnelReveal(el('reveal-canvas'));
    const overlay = el('reveal');

    function showTunnels(on) {
      tunnelsVisible = on;
      tunnelOverlays.forEach(id => {
        map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
      });
      portalMarkers.forEach(marker => {
        marker.getElement().style.display = on ? '' : 'none';
      });
    }

    el('btn-tunnels').addEventListener('click', function () {
      if (!tunnelOverlays.length || revealing) return;

      const on = this.getAttribute('aria-pressed') === 'true';

      /* Switching off is just switching off. The ceremony is for
         arriving, not for leaving. */
      if (on) {
        showTunnels(false);
        this.setAttribute('aria-pressed', 'false');
        return;
      }

      this.setAttribute('aria-pressed', 'true');

      /* Reduced motion gets the tunnels, not the show. */
      if (reduced) { showTunnels(true); return; }

      revealing = true;
      overlay.hidden = false;
      requestAnimationFrame(() => overlay.classList.add('is-dark'));

      /* The mark folds into the line just as the line starts growing. */
      setTimeout(() => {
        overlay.classList.remove('is-dark');
        overlay.classList.add('is-folding');
        /* Keep the field dark while the particles fly; only the mark is
           leaving at this point. */
        el('reveal-void').style.opacity = '0.88';
      }, TunnelReveal.T_LOGO - 150);

      reveal.play(
        tunnelSegments,
        (lngLat) => {
          const point = map.project(lngLat);
          const rect = mapContainer.getBoundingClientRect();
          return { x: rect.left + point.x, y: rect.top + point.y };
        },
        {
          /* The particles have landed: switch the real layer on
             underneath them, so the handover is invisible. */
          onArrive: () => {
            showTunnels(true);
            overlay.classList.add('is-clearing');
            el('reveal-void').style.opacity = '';
          },
          onDone: () => {
            overlay.hidden = true;
            overlay.classList.remove('is-dark', 'is-folding', 'is-clearing');
            revealing = false;
          }
        }
      );
    });
  }

  /* ── Controls ─────────────────────────────────────────────────── */
  function wireTopbarMenu() {
    const controlsDock = el('map-controls-dock');
    const toggle = el('btn-menu');
    const menu = el('topbar-menu');
    const trip = el('trip');
    let transitionFrame = 0;

    function updateMenuSpace(immediate = false) {
      if (!window.matchMedia('(max-width: 720px)').matches) {
        menu.style.removeProperty('--controls-menu-limit');
        return;
      }

      const menuTop = controlsDock.getBoundingClientRect().bottom + 16;
      const tripRect = trip.getBoundingClientRect();
      const tripMaxHeight = parseFloat(getComputedStyle(trip).maxHeight);
      const tripTop = trip.classList.contains('is-minimized') || !Number.isFinite(tripMaxHeight)
        ? tripRect.top
        : Math.min(tripRect.top, tripRect.bottom - tripMaxHeight);
      const maxHeight = `${Math.max(0, Math.floor(tripTop - menuTop - 8))}px`;
      if (menu.style.getPropertyValue('--controls-menu-limit') === maxHeight) return;
      if (immediate) {
        menu.style.setProperty('transition', 'none');
        if (transitionFrame) cancelAnimationFrame(transitionFrame);
      }
      menu.style.setProperty('--controls-menu-limit', maxHeight);
      if (immediate) {
        transitionFrame = requestAnimationFrame(() => {
          menu.style.removeProperty('transition');
          transitionFrame = 0;
        });
      }
    }

    function setOpen(open) {
      if (open) {
        menu.scrollTop = 0;
        updateMenuSpace();
      }
      toggle.setAttribute('aria-expanded', String(open));
      controlsDock.classList.toggle('is-menu-open', open);
      if (!open) {
        menu.style.removeProperty('--controls-menu-limit');
        menu.style.removeProperty('transition');
        if (transitionFrame) cancelAnimationFrame(transitionFrame);
        transitionFrame = 0;
      }
    }

    toggle.addEventListener('click', () => {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    menu.addEventListener('click', event => {
      if (event.target instanceof Element && event.target.closest('button')) {
        setOpen(false);
      }
    });

    document.addEventListener('click', event => {
      if (!controlsDock.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (toggle.getAttribute('aria-expanded') === 'true') updateMenuSpace(true);
    });

    const tripResizeObserver = new ResizeObserver(() => {
      if (toggle.getAttribute('aria-expanded') === 'true') updateMenuSpace(true);
    });
    tripResizeObserver.observe(trip);
  }

  function wireControls() {
    el('btn-reset').addEventListener('click', () => {
      stopSpin();
      focusMap(RIT, 16.4, true);
    });

    el('trip-reset-bearing').addEventListener('click', () => {
      stopSpin();
      map.rotateTo(0, { duration: reduced ? 0 : 700, essential: true });
    });

    el('btn-zoom-in').addEventListener('click', () => {
      stopSpin();
      map.zoomIn({ duration: reduced ? 0 : 350, essential: true });
    });

    el('btn-zoom-out').addEventListener('click', () => {
      stopSpin();
      map.zoomOut({ duration: reduced ? 0 : 350, essential: true });
    });

    const perspectiveButton = el('btn-perspective');
    const updatePerspectiveState = () => {
      perspectiveButton.setAttribute('aria-pressed', String(map.getPitch() > 25));
    };
    perspectiveButton.addEventListener('click', () => {
      stopSpin();
      const pitch = map.getPitch() > 25 ? 0 : 58;
      perspectiveButton.setAttribute('aria-pressed', String(pitch > 25));
      map.easeTo({ pitch, duration: reduced ? 0 : 700, essential: true });
    });
    map.on('pitchend', updatePerspectiveState);
    map.on('moveend', updatePerspectiveState);

    const labels = el('btn-labels');
    labels.addEventListener('click', function () {
      const on = this.getAttribute('aria-pressed') === 'true';
      buildingLabelsVisible = !on;
      updateBuildingMarkerOffsets();
      this.setAttribute('aria-pressed', String(!on));
    });

    wireRotation();
    wireDaylight();
    el('btn-satellite').addEventListener('click', toggleSatelliteMode);
  }

  /* ── Rotation ─────────────────────────────────────────────────── */
  let spinRAF = null;

  function stopSpin() {
    if (spinRAF) cancelAnimationFrame(spinRAF);
    spinRAF = null;
    const b = el('btn-spin');
    if (b) b.setAttribute('aria-pressed', 'false');
  }

  function wireRotation() {
    const btn = el('btn-spin');

    btn.addEventListener('click', function () {
      if (spinRAF) { stopSpin(); return; }

      this.setAttribute('aria-pressed', 'true');
      let last = performance.now();

      (function orbit(now) {
        const dt = (now - last) / 1000;
        last = now;
        /* Six degrees a second: a full turn in a minute. Slow enough to
           read the buildings as you pass them. */
        map.rotateTo((map.getBearing() + 6 * dt) % 360, { duration: 0 });
        spinRAF = requestAnimationFrame(orbit);
      })(last);
    });

    /* Any direct interaction cancels the orbit — the user taking hold of
       the map always wins over an animation. */
    ['pointerdown', 'touchstart', 'wheel'].forEach(ev =>
      mapContainer.addEventListener(ev, stopSpin, { passive: true }));

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      let handled = true;
      switch (e.key) {
        case 'q': case 'Q': map.easeTo({ bearing: map.getBearing() - 30, duration: 600 }); break;
        case 'e': case 'E': map.easeTo({ bearing: map.getBearing() + 30, duration: 600 }); break;
        case 'r': case 'R': map.easeTo({ zoom: map.getZoom() + 0.32, duration: 600 }); break;
        case 'f': case 'F': map.easeTo({ zoom: map.getZoom() - 0.32, duration: 600 }); break;
        default: handled = false;
      }
      if (handled) { stopSpin(); e.preventDefault(); }
    });
  }

  /* ── Daylight ─────────────────────────────────────────────────── */
  let isDay = false;

  function wireDaylight() {
    el('btn-daylight').addEventListener('click', function () {
      isDay = !isDay;
      this.setAttribute('aria-pressed', String(isDay));
      this.textContent = isDay ? 'Night' : 'Day';
      document.body.classList.toggle('is-day', isDay);

      if (!isSatelliteMode) {
        map.setConfigProperty('basemap', 'lightPreset', isDay ? 'day' : 'night');
      }
      if (map.getLayer('rit-building-extrusions')) {
        map.setPaintProperty('rit-building-extrusions', 'fill-extrusion-color', buildingColorExpression());
      }
      if (map.getLayer('rit-building-roof-caps')) {
        map.setPaintProperty('rit-building-roof-caps', 'fill-extrusion-color', buildingRoofColorExpression());
      }
      if (lastRoute) drawRoute(lastRoute, false);
    });
  }

  function toggleSatelliteMode() {
    if (styleSwitching || revealing) return;

    const button = el('btn-satellite');
    const previousMode = isSatelliteMode;
    const nextMode = !previousMode;
    const nextStyle = nextMode ? SATELLITE_STYLE : STANDARD_STYLE;
    const previousStyle = previousMode ? SATELLITE_STYLE : STANDARD_STYLE;
    const standardConfig = {
      basemap: {
        lightPreset: isDay ? 'day' : 'night',
        showPointOfInterestLabels: true,
        showTransitLabels: true,
        showLandmarkIcons: true,
        showLandmarkIconLabels: true
      }
    };

    function restoreOverlays() {
      addBuildingExtrusions();
      if (campusData) addTunnels(campusData);
      if (lastRoute) drawRoute(lastRoute, false);
      updateBuildingMarkerOffsets();
    }

    function finishSwitch() {
      map.off('style.load', onStyleLoad);
      map.off('error', onStyleError);
      styleSwitching = false;
      button.disabled = false;
    }

    function failSwitch(error) {
      map.off('style.load', onStyleLoad);
      map.off('error', onStyleError);
      isSatelliteMode = previousMode;
      button.setAttribute('aria-pressed', String(previousMode));
      el('ro-sub').textContent = 'Map style failed to load. Check your Mapbox token and connection, then try again.';
      console.error('Mapbox style switch failed:', error);
      const restoreStyleOverlays = function () {
        try {
          restoreOverlays();
        } catch (restoreError) {
          console.error('Could not restore campus overlays after a map style error:', restoreError);
        } finally {
          styleSwitching = false;
          button.disabled = false;
        }
      };
      map.once('style.load', restoreStyleOverlays);
      try {
        if (previousMode) map.setStyle(previousStyle);
        else map.setStyle(previousStyle, { config: standardConfig });
      } catch (restoreError) {
        map.off('style.load', restoreStyleOverlays);
        styleSwitching = false;
        button.disabled = false;
        console.error('Could not restore the previous Mapbox style:', restoreError);
      }
    }

    function onStyleLoad() {
      finishSwitch();
      try {
        restoreOverlays();
      } catch (error) {
        el('ro-sub').textContent = 'The map loaded, but some campus overlays could not be restored.';
        console.error('Could not restore campus overlays after changing map style:', error);
      }
    }

    function onStyleError(event) {
      if (map.isStyleLoaded()) return;
      failSwitch(event.error || new Error('Mapbox did not load the selected map style.'));
    }

    styleSwitching = true;
    isSatelliteMode = nextMode;
    button.disabled = true;
    button.setAttribute('aria-pressed', String(nextMode));
    map.once('style.load', onStyleLoad);
    map.on('error', onStyleError);

    try {
      if (nextMode) map.setStyle(nextStyle);
      else map.setStyle(nextStyle, { config: standardConfig });
    } catch (error) {
      failSwitch(error);
    }
  }

  /* ── WITR 89.7 ────────────────────────────────────────────────── */
  /* The station's own Icecast. The mount moved off port 8000 at some
     point — the old player in the 2D map still points there and has
     been silently dead. This uses the current HTTPS mount, which matters:
     an http stream is blocked as mixed content the moment this page is
     served over https. */
  const WITR_STREAM = 'https://streaming.witr.rit.edu/live-mp3';
  const WITR_STATUS = 'https://streaming.witr.rit.edu/status-json.xsl';

  function wireRadio() {
    const dock = el('radio');
    const btn = el('radio-play');
    const track = el('radio-track');
    const live = el('radio-live');

    dock.hidden = false;

    let audio = null;
    let poll = null;

    /* The station's Icecast serves its status JSON without an
       Access-Control-Allow-Origin header, so a browser on another origin
       cannot read it. The stream itself is unaffected — <audio> playback
       is not gated by CORS — so the dock plays fine and simply has no
       track name to show. If WITR ever adds the header, this starts
       working on its own with no change here. */
    let metadataBlocked = false;

    function nowPlaying() {
      if (metadataBlocked) return;

      fetch(WITR_STATUS, { cache: 'no-store' })
        .then(r => r.json())
        .then(d => {
          let src = d.icestats && d.icestats.source;
          if (!src) return;
          if (!Array.isArray(src)) src = [src];
          /* Several mounts carry the same programme; the busiest one is
             the main feed. */
          const main = src.filter(s => /live/.test(s.listenurl || ''))
                          .sort((a, b) => (b.listeners || 0) - (a.listeners || 0))[0];
          if (!main) return;
          if (main.title) track.textContent = main.title;
          live.textContent = (main.listeners || 0) + ' listening';
        })
        .catch(() => {
          /* Stop asking, and stop claiming to be tuning in. */
          metadataBlocked = true;
          clearInterval(poll);
          if (dock.classList.contains('is-playing')) {
            track.textContent = 'Live from campus';
          }
        });
    }

    btn.addEventListener('click', () => {
      if (!audio) {
        audio = new Audio(WITR_STREAM);
        audio.preload = 'none';
        audio.volume = 0.7;

        audio.addEventListener('playing', () => {
          dock.classList.add('is-playing');
          if (metadataBlocked) {
            /* Already know we cannot read the track name. Say what is
               true — it is live — instead of tuning in forever. */
            track.textContent = 'Live from campus';
            live.textContent = 'on air';
          } else {
            nowPlaying();
            poll = setInterval(nowPlaying, 20000);
          }
        });

        const quiet = () => {
          dock.classList.remove('is-playing');
          clearInterval(poll);
        };
        audio.addEventListener('pause', quiet);

        audio.addEventListener('error', () => {
          quiet();
          track.textContent = 'Stream unreachable';
          live.textContent = 'off air?';
        });
      }

      if (audio.paused) {
        track.textContent = 'Tuning in…';
        audio.play().catch(() => {
          track.textContent = 'Blocked by the browser';
        });
      } else {
        audio.pause();
        track.textContent = 'Paused';
        live.textContent = 'RIT student radio';
      }
    });

    /* Show what is on before anyone presses play. */
    nowPlaying();
  }

  /* ── Where you are ────────────────────────────────────────────── */
  let locator = null;
  let router = null;
  let originKey = null;       /* the graph node you are nearest to */
  let originCoords = null;    /* [longitude, latitude] for Mapbox walking */
  let manualOriginKey = null;
  let mode = 'best';          /* Mapbox walking is the normal route */

  /* Anything past this and you are not on the mapped part of campus, so
     routing from the nearest node would be a polite fiction. */
  const SNAP_LIMIT_M = 400;

  function startLocator(campus) {
    const fromLine = el('trip-from');
    const originLabel = el('trip-origin');
    const manualOriginPicker = el('trip-origin-picker');
    const retryButton = el('location-retry');

    locator = new Locator(map, {
      onMove: (lngLat, accuracy, first) => {
        const snap = router.nearest(lngLat);
        retryButton.hidden = true;
        retryButton.disabled = false;

        if (!manualOriginKey) {
          originCoords = lngLat;
          if (snap.metres > SNAP_LIMIT_M) {
            originKey = null;
            fromLine.classList.remove('is-fixed');
            originLabel.textContent = 'off campus';
            manualOriginPicker.hidden = false;
          } else {
            originKey = snap.key;
            fromLine.classList.add('is-fixed');
            originLabel.textContent = campus.CAMPUS_GRAPH.nodes[snap.key].name;
            manualOriginPicker.hidden = true;
          }
        }

        refreshGo();

        /* Only chase the camera on the very first fix. After that the
           map is yours — nothing is more annoying than a map that keeps
           yanking itself back while you are reading it. */
        if (first) {
          focusMap(lngLat, 17, true);
        }
      },
      onError: (msg) => {
        if (!manualOriginKey) {
          originKey = null;
          originCoords = null;
          fromLine.classList.remove('is-fixed');
          originLabel.textContent = msg;
          manualOriginPicker.hidden = false;
          retryButton.hidden = false;
          retryButton.disabled = false;
        }
        refreshGo();
      }
    });

    retryButton.addEventListener('click', () => {
      retryButton.hidden = true;
      retryButton.disabled = true;
      originKey = null;
      originCoords = null;
      fromLine.classList.remove('is-fixed');
      originLabel.textContent = 'locating you…';
      refreshGo();
      locator.stop();
      locator.start();
    });

    locator.start();
  }

  /* ── Trip planning ────────────────────────────────────────────── */
  function wireTripPicker(select, pickerId, triggerId, optionsId) {
    const picker = el(pickerId);
    const trigger = el(triggerId);
    const label = trigger.querySelector('.trip-picker-label');
    const list = el(optionsId);
    const optionList = list.querySelector('[role="listbox"]');
    const search = list.querySelector('.trip-picker-search');
    const empty = list.querySelector('.trip-picker-empty');
    const placeholder = select.options[0]?.textContent.trim() || 'Choose a location';

    function optionItems() {
      return [...optionList.querySelectorAll('[role="option"]')].filter(option => !option.hidden);
    }

    function searchKey(value) {
      return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
    }

    function filterOptions(animate = false) {
      const query = searchKey(search.value.trim());
      const terms = query.split(/\s+/).filter(Boolean);
      let shown = 0;
      optionList.querySelectorAll('[role="option"]').forEach(option => {
        const haystack = searchKey(option.textContent);
        const matches = terms.every(term => haystack.includes(term));
        option.hidden = !matches;
        if (matches) shown++;
      });
      empty.hidden = shown > 0;
      if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        optionList.classList.add('is-filtering');
        requestAnimationFrame(() => requestAnimationFrame(() => {
          optionList.classList.remove('is-filtering');
        }));
      }
      if (trigger.getAttribute('aria-expanded') === 'true') positionMobileOptions();
    }

    function syncSelection() {
      const selected = select.options[select.selectedIndex];
      label.textContent = selected ? selected.textContent.trim() : placeholder;
      optionItems().forEach(option => {
        option.setAttribute('aria-selected', String(option.dataset.value === select.value));
      });
    }

    function closePicker(returnFocus = false) {
      picker.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      list.setAttribute('aria-hidden', 'true');
      search.value = '';
      filterOptions();
      if (returnFocus) trigger.focus();
    }

    function focusOption(index) {
      const items = optionItems();
      const item = items[Math.max(0, Math.min(index, items.length - 1))];
      if (!item) return;
      item.focus();
      if (list.classList.contains('is-mobile-overlay')) {
        const listRect = list.getBoundingClientRect();
        const itemRect = item.getBoundingClientRect();
        if (itemRect.top < listRect.top) list.scrollTop -= listRect.top - itemRect.top;
        else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom;
      } else {
        item.scrollIntoView({ block: 'nearest' });
      }
    }

    function positionMobileOptions(revealTrigger = false) {
      if (!window.matchMedia('(max-width: 720px)').matches) {
        list.classList.remove('is-mobile-overlay');
        return;
      }
      const trip = picker.closest('.trip');
      if (revealTrigger && trip) {
        const tripRect = trip.getBoundingClientRect();
        const triggerRect = trigger.getBoundingClientRect();
        const visibleTop = tripRect.top + 10;
        const visibleBottom = tripRect.bottom - 10;
        if (triggerRect.bottom > visibleBottom) {
          trip.scrollTop += triggerRect.bottom - visibleBottom;
        } else if (triggerRect.top < visibleTop) {
          trip.scrollTop -= visibleTop - triggerRect.top;
        }
      }
      const rect = trigger.getBoundingClientRect();
      const gap = 8;
      const edge = 12;
      const below = window.innerHeight - rect.bottom - gap - edge;
      const above = rect.top - gap - edge;
      const opensUp = below < Math.min(list.scrollHeight, 180) && above > below;
      const available = Math.max(80, opensUp ? above : below);
      const width = Math.min(rect.width, window.innerWidth - edge * 2);
      const left = Math.max(edge, Math.min(rect.left, window.innerWidth - width - edge));
      const height = Math.min(180, list.scrollHeight, available);

      list.style.setProperty('--picker-top', opensUp ? 'auto' : `${rect.bottom + gap}px`);
      list.style.setProperty('--picker-bottom', opensUp ? `${window.innerHeight - rect.top + gap}px` : 'auto');
      list.style.setProperty('--picker-left', `${left}px`);
      list.style.setProperty('--picker-width', `${width}px`);
      list.style.setProperty('--picker-max-height', `${height}px`);
      list.classList.add('is-mobile-overlay');
    }

    function openPicker() {
      positionMobileOptions(true);
      picker.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      list.setAttribute('aria-hidden', 'false');
      search.value = '';
      filterOptions();
      requestAnimationFrame(() => search.focus({ preventScroll: true }));
    }

    function choose(value) {
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      closePicker(true);
    }

    [...select.options].forEach((option, index) => {
      if (!option.value) return;
      const item = document.createElement('div');
      item.className = 'trip-option';
      item.id = `${optionsId}-${index}`;
      item.dataset.value = option.value;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(option.selected));
      item.tabIndex = -1;
      item.textContent = option.textContent.trim();
      item.addEventListener('click', () => choose(option.value));
      item.addEventListener('keydown', event => {
        const items = optionItems();
        const currentIndex = items.indexOf(item);
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          focusOption(currentIndex + 1);
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          focusOption(currentIndex - 1);
        } else if (event.key === 'Home') {
          event.preventDefault();
          focusOption(0);
        } else if (event.key === 'End') {
          event.preventDefault();
          focusOption(items.length - 1);
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          choose(option.dataset.value);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          closePicker(true);
        } else if (event.key === 'Tab') {
          closePicker();
        }
      });
      optionList.appendChild(item);
    });

    search.addEventListener('input', () => filterOptions(true));
    search.addEventListener('keydown', event => {
      const items = optionItems();
      if (event.key === 'ArrowDown' && items.length) {
        event.preventDefault();
        focusOption(0);
      } else if (event.key === 'ArrowUp' && items.length) {
        event.preventDefault();
        focusOption(items.length - 1);
      } else if (event.key === 'Enter' && items.length) {
        event.preventDefault();
        choose(items[0].dataset.value);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closePicker(true);
      } else if (event.key === 'Tab') {
        closePicker();
      }
    });

    trigger.addEventListener('click', () => {
      if (trigger.getAttribute('aria-expanded') === 'true') closePicker();
      else openPicker();
    });
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        openPicker();
      } else if (event.key === 'Escape') {
        closePicker();
      }
    });
    select.addEventListener('change', syncSelection);
    window.addEventListener('resize', () => {
      if (trigger.getAttribute('aria-expanded') === 'true') positionMobileOptions();
    });
    document.addEventListener('click', event => {
      if (!picker.contains(event.target)) closePicker();
    });

    syncSelection();
  }

  function wireTrip(campus) {
    router = new Router(campus.CAMPUS_GRAPH);

    const nodes = campus.CAMPUS_GRAPH.nodes;
    const dest = el('trip-dest');
    const manualOrigin = el('trip-origin-select');
    const go = el('trip-go');
    const trip = el('trip');
    const tripToggle = el('trip-toggle');
    const tripSummary = el('trip-summary');

    function setTripMinimized(minimized) {
      trip.classList.toggle('is-minimized', minimized);
      tripToggle.setAttribute('aria-expanded', String(!minimized));
      tripToggle.setAttribute('aria-label', minimized ? 'Expand route planner' : 'Minimize route planner');
      tripToggle.title = minimized ? 'Expand route planner' : 'Minimize';
    }

    /* Use the campus building footprints as the destination directory. The
       named housing complexes extend beyond the academic core, so retain
       only RIT housing families here rather than every nearby residence. */
    const locationsByKey = new Map();
    Object.keys(nodes)
      .filter(k => ['building', 'landmark', 'classroom'].includes(nodes[k].type))
      .forEach(k => locationsByKey.set(k, { key: k, name: nodes[k].name, coords: nodes[k].coords }));
    const normalizeLocationName = name => name
      .replace(/\([^)]*\)/g, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLocaleLowerCase();
    const knownLocationNames = new Set(
      [...locationsByKey.values()].map(location => normalizeLocationName(location.name))
    );
    (buildingExtrusionData?.features || []).forEach((feature, index) => {
      const p = feature.properties || {};
      const name = (p.name || '').trim();
      const kind = (p.kind || '').toLowerCase();
      if (!name) return;
      const housing = /^(university commons|riverknoll apartments|global village|greek house)/i.test(name);
      const campusBuilding = !housing &&
        !/^(jefferson liquor|jefferson place)$/i.test(name) &&
        !['residential', 'apartments', 'house', 'service', 'vacant', 'roof'].includes(kind);
      if (!housing && !campusBuilding) return;
      const normalizedName = normalizeLocationName(name);
      if (knownLocationNames.has(normalizedName)) return;
      const coords = buildingCenter(feature);
      if (!coords) return;
      const key = `osm-${feature.id || index}`;
      locationsByKey.set(key, { key, name, coords: [coords[1], coords[0]] });
      knownLocationNames.add(normalizedName);
    });
    const locations = [...locationsByKey.values()]
      .sort((a, b) => a.name.localeCompare(b.name));
    [dest, manualOrigin].forEach(select => {
      locations.forEach(k => {
        const o = document.createElement('option');
        o.value = k.key;
        o.textContent = k.name;
        o._location = k;
        select.appendChild(o);
      });
    });

    wireTripPicker(manualOrigin, 'trip-origin-picker', 'trip-origin-trigger', 'trip-origin-options');
    wireTripPicker(dest, 'trip-dest-picker', 'trip-dest-trigger', 'trip-dest-options');

    dest.addEventListener('change', refreshGo);
    manualOrigin.addEventListener('change', () => {
      manualOriginKey = manualOrigin.value || null;
      const pickedOrigin = locations.find(item => item.key === manualOriginKey);
      originKey = nodes[manualOriginKey] ? manualOriginKey : null;
      originCoords = pickedOrigin ? [pickedOrigin.coords[1], pickedOrigin.coords[0]] : null;
      if (manualOriginKey) {
        el('location-retry').hidden = true;
        el('trip-from').classList.add('is-fixed');
        el('trip-origin').textContent = pickedOrigin.name;
      } else {
        el('location-retry').hidden = false;
        el('trip-from').classList.remove('is-fixed');
        el('trip-origin').textContent = 'location unavailable';
      }
      refreshGo();
    });

    [['mode-comfort', 'comfort'], ['mode-best', 'best']]
      .forEach(([id, key]) => {
        el(id).addEventListener('click', function () {
          mode = key;
          ['mode-comfort', 'mode-best'].forEach(other =>
            el(other).setAttribute('aria-pressed', String(other === id)));
          /* Re-run straight away if a route is already on screen: the
             point of the modes is comparing them. */
          if (el('trip-result').classList.contains('is-shown')) plot();
        });
      });

    tripToggle.addEventListener('click', () => {
      setTripMinimized(!trip.classList.contains('is-minimized'));
    });

    go.addEventListener('click', async () => {
      await plot();
      const destinationName = dest.options[dest.selectedIndex].textContent.trim();
      tripSummary.textContent = `${destinationName} · ${el('trip-mins').textContent}`;
      setTripMinimized(true);
    });
  }

  function refreshGo() {
    const dest = el('trip-dest').value;
    el('trip-go').disabled = !(dest && originCoords);
  }

  async function plot() {
    const destKey = el('trip-dest').value;
    if (!destKey || !originCoords) return;
    const box = el('trip-result');
    const destination = [...el('trip-dest').options].find(option => option.value === destKey);
    const location = destination && destination._location;
    if (!location) return;

    let result;
    if (mode === 'comfort') {
      if (!originKey || !router.nodes[destKey]) {
        showRouteMessage('An indoor route is available only between places connected in the mapped tunnel graph.');
        return;
      }
      result = router.route(originKey, destKey, 'comfort');
    } else {
      try {
        const start = originCoords.join(',');
        const end = [location.coords[1], location.coords[0]].join(',');
        const url = `https://api.mapbox.com/directions/v5/mapbox/walking/${start};${end}` +
          `?geometries=geojson&overview=full&steps=true&access_token=${encodeURIComponent(MAPBOX_ACCESS_TOKEN)}`;
        const response = await fetch(url);
        const data = await response.json();
        const route = data.routes && data.routes[0];
        if (!response.ok || !route) throw new Error(data.message || 'No walking route found.');
        result = {
          minutes: Math.max(1, Math.round(route.duration / 60)),
          metres: route.distance,
          exposure: null,
          coordinates: route.geometry.coordinates,
          steps: route.legs.flatMap(leg => leg.steps.map(step => step.maneuver.instruction))
        };
      } catch (error) {
        showRouteMessage(error.message || 'Walking directions could not be loaded.');
        return;
      }
    }

    if (!result) {
      showRouteMessage('No path between those two in the mapped graph yet.');
      return;
    }

    el('trip-mins').textContent = result.minutes + ' min';
    el('trip-dist').textContent = Math.round(result.metres) + ' m';
    el('trip-exposed').textContent = result.exposure == null
      ? '—' : Math.round(result.exposure * 100) + '%';

    const steps = result.steps || router.describe(result);
    const list = el('trip-steps');
    list.replaceChildren(...steps.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));

    const notes = [];
    if (mode === 'comfort' && result.portals) {
      notes.push(result.portals + (result.portals === 1 ? ' portal' : ' portals') + ' on the way.');
    }
    if (mode === 'comfort' && result.exposure === 0) notes.push('Entirely under cover.');
    el('trip-note').textContent = notes.join(' ');

    box.classList.add('is-shown');
    drawRoute(result);
  }

  function showRouteMessage(message) {
    el('trip-steps').replaceChildren();
    el('trip-mins').textContent = '—';
    el('trip-dist').textContent = '—';
    el('trip-exposed').textContent = '—';
    el('trip-note').textContent = message;
    el('trip-result').classList.add('is-shown');
  }

  let lastRoute = null;
  let routeOverlays = [];

  function drawRoute(result, refit) {
    lastRoute = result;
    routeOverlays.forEach(id => {
      if (map.getLayer(id)) map.removeLayer(id);
    });
    if (map.getSource('campus-route')) map.removeSource('campus-route');
    map.addSource('campus-route', {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: result.coordinates }
      }
    });
    map.addLayer({
      id: 'campus-route-glow',
      type: 'line',
      source: 'campus-route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#F76902',
        'line-opacity': 0.42,
        'line-width': 26,
        'line-blur': 12,
        'line-emissive-strength': 0.6
      }
    });
    map.addLayer({
      id: 'campus-route-halo',
      type: 'line',
      source: 'campus-route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#F76902',
        'line-opacity': 0.68,
        'line-width': 10,
        'line-blur': 3,
        'line-emissive-strength': 0.8
      }
    });
    map.addLayer({
      id: 'campus-route-line',
      type: 'line',
      source: 'campus-route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#F76902',
        'line-opacity': 1,
        'line-width': 5,
        'line-emissive-strength': 1
      }
    });
    routeOverlays = ['campus-route-glow', 'campus-route-halo', 'campus-route-line'];

    if (refit !== false) {
      const bounds = result.coordinates.reduce(
        (current, point) => current.extend(point),
        new mapboxgl.LngLatBounds(result.coordinates[0], result.coordinates[0])
      );
      map.fitBounds(bounds, {
        duration: 1200,
        padding: { top: 120, bottom: 160, left: 380, right: 120 },
        pitch: 58,
        bearing: map.getBearing(),
        essential: true
      });
    }
  }

  /* ── What's on ───────────────────────────────────────────────── */
  function wireLife(campus) {
    const panel = el('life');
    const query = el('life-q');
    const list = el('life-list');
    const button = el('btn-life');
    const more = el('life-more');
    const status = el('life-status');
    const life = new CampusLife({
      nodes: campus.CAMPUS_GRAPH.nodes,
      locationMetadata: campus.RIT_LOCATIONS,
      onGo: (event) => {
        const dest = el('trip-dest');
        const option = [...dest.options].find(item => item.value === event.at);
        if (!option) {
          el('trip-note').textContent = event.location + ' is not in the routing list yet.';
          el('trip-result').classList.add('is-shown');
          return;
        }

        dest.value = event.at;
        dest.dispatchEvent(new Event('change'));
        if (originKey) {
          plot();
          close();
        } else {
          el('trip-note').textContent = 'Destination set. Waiting for your location.';
          el('trip-result').classList.add('is-shown');
        }
      }
    });

    let loading = false;
    let loaded = false;
    let closeTimer = null;

    function draw() {
      life.render(list, query.value);
    }

    async function loadMore() {
      if (loading || !life.hasMore()) return;
      loading = true;
      more.disabled = true;
      more.textContent = life.events.length ? 'Loading more events…' : 'Loading events…';
      status.textContent = '';

      try {
        await life.loadMore();
        loaded = true;
        draw();
        status.textContent = 'Showing ' + life.events.length +
          (life.events.length === 1 ? ' RIT CampusGroups event.' : ' RIT CampusGroups events.');
        more.hidden = !life.hasMore();
        more.textContent = 'Load more events';
      } catch (error) {
        console.error('CampusGroups events failed to load:', error);
        status.textContent = 'Could not load RIT events. Retry or open the full schedule.';
        more.hidden = false;
        more.textContent = 'Retry loading events';
      } finally {
        loading = false;
        more.disabled = false;
      }
    }

    function open() {
      if (closeTimer) clearTimeout(closeTimer);
      panel.hidden = false;
      requestAnimationFrame(() => panel.classList.add('is-open'));
      button.setAttribute('aria-pressed', 'true');
      draw();
      query.focus();
      if (!loaded) loadMore();
    }

    function close() {
      panel.classList.remove('is-open');
      button.setAttribute('aria-pressed', 'false');
      closeTimer = setTimeout(() => { panel.hidden = true; }, 400);
    }

    button.addEventListener('click', () =>
      button.getAttribute('aria-pressed') === 'true' ? close() : open());
    el('life-close').addEventListener('click', close);
    more.addEventListener('click', loadMore);
    query.addEventListener('input', draw);
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) close();
    });
  }

  /* ── Konami ───────────────────────────────────────────────────── */
  /* ↑ ↑ ↓ ↓ ← → ← → B A */
  function wireKonami() {
    const SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
                 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
    let at = 0;

    const flock = new Ritchie(el('balloons'));
    const note = el('konami-note');

    /* The fight song is RIT's and is not shipped with this project.
       Drop an audio file at assets/go-tigers.mp3 and it plays; without
       one the balloons simply fly in silence. */
    let song = null;
    function play() {
      if (!song) {
        song = new Audio('assets/go-tigers.mp3');
        song.volume = 0.65;
      }
      song.currentTime = 0;
      song.play().catch(() => { /* no file, or autoplay refused: fine */ });
    }

    window.addEventListener('keydown', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      at = (k === SEQ[at]) ? at + 1 : (k === SEQ[0] ? 1 : 0);
      if (at < SEQ.length) return;

      at = 0;
      play();
      flock.release(10);

      /* The ball you are standing on becomes the tiger, and stays one. */
      if (locator) locator.becomeTiger();

      note.classList.add('is-in');
      setTimeout(() => note.classList.remove('is-in'), 3200);

      /* A slow turn around the campus while they rise. */
      if (!reduced) {
        map.easeTo({ bearing: map.getBearing() + 150, duration: 5000, essential: true });
      }
    });
  }

  /* ── Boot ─────────────────────────────────────────────────────── */
  async function boot() {
    wireTopbarMenu();

    try {
      await window.loadMapbox();
    } catch (error) {
      console.error('Mapbox GL JS failed to load:', error);
      window.showMapboxError(mapContainer, error);
      el('ro-sub').textContent = 'Configure Mapbox GL JS to load the campus map.';
      [
        'btn-tunnels', 'btn-spin', 'btn-perspective', 'btn-zoom-in', 'btn-zoom-out',
        'btn-daylight', 'btn-satellite', 'btn-labels', 'btn-reset', 'trip-reset-bearing', 'trip-go'
      ]
        .forEach(id => { el(id).disabled = true; });
      land();
      return;
    }

    map = new mapboxgl.Map({
      container: mapContainer,
      accessToken: window.MAPBOX_ACCESS_TOKEN,
      style: STANDARD_STYLE,
      center: RIT,
      zoom: reduced ? 15.4 : 10.2,
      bearing: reduced ? -18 : 0,
      pitch: reduced ? 58 : 0,
      config: {
        basemap: {
          lightPreset: 'night',
          showPointOfInterestLabels: true,
          showTransitLabels: true,
          showLandmarkIcons: true,
          showLandmarkIconLabels: true
        }
      },
      attributionControl: false,
      antialias: true
    });
    map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'bottom-right');

    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          map.off('load', onLoad);
          map.off('error', onError);
          reject(new Error('Timed out waiting for the Mapbox map style.'));
        }, 20000);
        const onLoad = () => {
          clearTimeout(timeout);
          map.off('error', onError);
          resolve();
        };
        const onError = event => {
          if (map.isStyleLoaded()) return;
          clearTimeout(timeout);
          map.off('load', onLoad);
          map.off('error', onError);
          reject(event.error || new Error('Mapbox could not load its map style.'));
        };
        map.once('load', onLoad);
        map.on('error', onError);
      });
    } catch (error) {
      console.error('Mapbox style failed to load:', error);
      window.showMapboxError(mapContainer, error);
      el('ro-sub').textContent = 'Check your Mapbox token and network connection.';
      [
        'btn-tunnels', 'btn-spin', 'btn-perspective', 'btn-zoom-in', 'btn-zoom-out',
        'btn-daylight', 'btn-satellite', 'btn-labels', 'btn-reset', 'trip-reset-bearing', 'trip-go'
      ]
        .forEach(id => { el(id).disabled = true; });
      land();
      return;
    }

    moveMapCreditsToHeader();
    map.on('error', event => console.error('Mapbox map error:', event.error));
    map.setConfigProperty('basemap', 'lightPreset', 'night');
    map.setConfigProperty('basemap', 'showPointOfInterestLabels', true);
    map.setConfigProperty('basemap', 'showTransitLabels', true);
    map.setConfigProperty('basemap', 'showLandmarkIcons', true);
    map.setConfigProperty('basemap', 'showLandmarkIconLabels', true);
    map.on('moveend', updateBuildingMarkerOffsets);

    descend();
    progress('Reading the campus');

    try {
      const responses = await Promise.all([
        fetch('data/rit_buildings.geojson'),
        fetch('data/campus.json')
      ]);
      if (responses.some(response => !response.ok)) {
        throw new Error('Campus data request failed.');
      }
      const [buildings, campus] = await Promise.all(responses.map(response => response.json()));

      progress('Loading building names');
      addBuildings(buildings);
      progress('Tracing the tunnels');
      window.__campus = campus;
      campusData = campus;
      addTunnels(campusData);
      wireTrip(campus);
      startLocator(campus);
      wireLife(campus);
    } catch (error) {
      console.error('Campus data failed to load:', error);
      el('ro-sub').textContent = 'Campus data unavailable — the Mapbox map is still available.';
    }

    wireControls();
    wireTunnelToggle();
    wireRadio();
    wireKonami();
    progress('Ready');
  }

  boot();
})();
