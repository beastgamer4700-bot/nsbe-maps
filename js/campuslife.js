/* Live event listings from RIT CampusGroups. */
(function (global) {
  'use strict';

  const EVENTS_URL = 'https://campusgroups.rit.edu/events';
  const API_URL = 'https://campusgroups.rit.edu/mobile_ws/v17/mobile_events_list';
  const PAGE_SIZE = 40;
  const DESTINATION_TYPES = ['building', 'landmark', 'classroom'];
  const LOCATION_ALIASES = [
    { pattern: /\b(?:sau|student alumni union)\b/, target: 'student alumni union bldg 04' },
    { pattern: /\b(?:shed|student hall for exploration)\b/, target: 'the shed makerspace studio' },
    { pattern: /\b(?:gleason|kate gleason|kgh)\b/, target: 'kate gleason college of engineering bldg 09' },
    { pattern: /\b(?:golisano|gccis)\b/, target: 'golisano college of computing bldg 70' },
    { pattern: /\bgosnell\b/, target: 'gosnell hall bldg 08' },
    { pattern: /\bgannett\b/, target: 'gannett hall bldg 07' },
    { pattern: /\beastman\b/, target: 'eastman hall bldg 01' },
    { pattern: /\b(?:gfh|gordon field house)\b/, target: 'gordon field house' },
    { pattern: /\b(?:residence halls|dorms|dorm quad)\b/, target: 'residence halls dorm quad' }
  ];

  function plainText(value) {
    const markup = String(value || '').replace(/<br\b[^>]*>|<\/(?:p|div|li)\s*>/gi, ' ');
    const parsed = new DOMParser().parseFromString(markup, 'text/html');
    return parsed.body.textContent.replace(/\s+/g, ' ').trim();
  }

  function field(record, name) {
    const index = record.fields.split(',').indexOf(name);
    return index < 0 ? null : record['p' + index];
  }

  function normalize(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function findDestination(location, nodes, locationMetadata) {
    const normalizedLocation = normalize(location);
    if (normalizedLocation.length < 3) return null;

    const destinations = Object.keys(nodes)
      .filter(key => DESTINATION_TYPES.includes(nodes[key].type))
      .map(key => ({ key, type: nodes[key].type, name: normalize(nodes[key].name) }));
    const uniqueKey = matches => matches.length === 1 ? matches[0].key : null;

    const roomCode = normalizedLocation.match(/\b(\d{1,2})\s+(\d{3,4})\b/);
    if (roomCode) {
      const code = roomCode[1] + ' ' + roomCode[2];
      const roomMatches = destinations.filter(item => item.type === 'classroom' && item.name.includes(code));
      const match = uniqueKey(roomMatches);
      if (match) return match;
    }

    const buildingCode = normalizedLocation.match(/\b(?:bldg|building)\s+(0?\d{1,2})\b/);
    if (buildingCode) {
      const code = 'bldg ' + buildingCode[1].padStart(2, '0');
      const buildingMatches = destinations.filter(item => item.type === 'building' && item.name.includes(code));
      const match = uniqueKey(buildingMatches);
      if (match) return match;
    }

    const exact = uniqueKey(destinations.filter(item => item.name === normalizedLocation));
    if (exact) return exact;

    const directMatches = destinations.filter(item =>
      item.name.length >= 5 &&
      (normalizedLocation.includes(item.name) || item.name.includes(normalizedLocation)));
    const buildingMatches = directMatches.filter(item => item.type === 'building');
    const directMatch = uniqueKey(buildingMatches) || uniqueKey(directMatches);
    if (directMatch) return directMatch;

    const locationTokens = new Set(normalizedLocation.split(' '));
    const acronymMatches = Object.keys(locationMetadata || {}).filter(key => {
      if (!nodes[key] || !DESTINATION_TYPES.includes(nodes[key].type)) return false;
      const name = locationMetadata[key].name || '';
      const acronyms = String(name).match(/\b[A-Z][A-Z0-9]{1,}\b/g) || [];
      return acronyms.some(acronym => locationTokens.has(normalize(acronym)));
    });
    const acronymMatch = uniqueKey(acronymMatches.map(key => ({ key })));
    if (acronymMatch) return acronymMatch;

    const alias = LOCATION_ALIASES.find(item => item.pattern.test(normalizedLocation));
    if (alias) {
      return uniqueKey(destinations.filter(item => item.name.includes(alias.target)));
    }
    return null;
  }

  function eventFromRecord(record, nodes, locationMetadata) {
    if (!record.fields || !record.fields.split(',').includes('eventId')) return null;

    const id = field(record, 'eventId');
    const title = plainText(field(record, 'eventName'));
    if (!id || !title) return null;

    const location = plainText(field(record, 'eventLocation')) || 'Location not listed';
    const rawUrl = field(record, 'eventUrlTitle') || field(record, 'eventUrl');
    let url = EVENTS_URL;
    try {
      const candidate = new URL(rawUrl || EVENTS_URL, EVENTS_URL);
      if (candidate.origin === 'https://campusgroups.rit.edu') url = candidate.href;
    } catch {
      url = EVENTS_URL;
    }

    const event = {
      id: String(id),
      title,
      dates: plainText(field(record, 'eventDates')) || 'Date not listed',
      location,
      group: plainText(field(record, 'clubName')),
      url
    };
    event.at = findDestination(location, nodes, locationMetadata);
    event.search = normalize([event.title, event.group, event.location, event.dates].join(' '));
    return event;
  }

  function CampusLife(opts) {
    opts = opts || {};
    this.nodes = opts.nodes || {};
    this.locationMetadata = opts.locationMetadata || {};
    this.onGo = opts.onGo || function () {};
    this.events = [];
    this.range = 0;
    this.total = null;
    this.exhausted = false;
  }

  CampusLife.prototype.hasMore = function () {
    return !this.exhausted && (this.total === null || this.range < this.total);
  };

  CampusLife.prototype.loadMore = async function () {
    if (!this.hasMore()) return 0;

    const params = new URLSearchParams({
      range: String(this.range),
      limit: String(PAGE_SIZE),
      filter4_contains: 'OR',
      filter4_notcontains: 'OR',
      order: 'undefined',
      search_word: ''
    });
    const response = await fetch(API_URL + '?' + params.toString() + '&&' + Date.now(), {
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
    if (!response.ok) throw new Error('CampusGroups returned HTTP ' + response.status);

    const records = await response.json();
    if (!Array.isArray(records)) throw new Error('CampusGroups returned an invalid event list');

    const counter = records.find(record => record.counter !== undefined);
    const total = Number(counter && counter.counter);
    if (Number.isFinite(total)) this.total = total;

    const page = records
      .map(record => eventFromRecord(record, this.nodes, this.locationMetadata))
      .filter(Boolean);
    const seen = new Set(this.events.map(event => event.id));
    const fresh = page.filter(event => !seen.has(event.id));
    this.events.push(...fresh);
    this.range += PAGE_SIZE;
    if (!fresh.length) this.exhausted = true;
    return fresh.length;
  };

  CampusLife.prototype.render = function (list, query) {
    list.replaceChildren();
    const needle = normalize(query);
    const matches = this.events.filter(event => !needle || event.search.includes(needle));

    if (!matches.length) {
      const item = document.createElement('li');
      item.className = 'life-empty';
      item.textContent = needle ? 'No loaded events match that search.' : 'No upcoming events were found.';
      list.appendChild(item);
      return;
    }

    matches.forEach(event => {
      const item = document.createElement('li');
      item.className = 'life-row';

      const title = document.createElement('div');
      title.className = 'life-title';
      title.textContent = event.title;

      const dates = document.createElement('div');
      dates.className = 'life-when';
      dates.textContent = event.dates;

      const details = document.createElement('div');
      details.className = 'life-sub';
      details.textContent = [event.location, event.group].filter(Boolean).join(' · ');

      const actions = document.createElement('div');
      actions.className = 'life-actions';

      const link = document.createElement('a');
      link.className = 'life-link';
      link.href = event.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Event details';
      actions.appendChild(link);

      if (event.at) {
        const go = document.createElement('button');
        go.className = 'life-go';
        go.type = 'button';
        go.textContent = 'GO';
        go.addEventListener('click', () => this.onGo(event));
        actions.appendChild(go);
      }

      item.append(title, dates, details, actions);
      list.appendChild(item);
    });
  };

  global.CampusLife = CampusLife;
})(window);
