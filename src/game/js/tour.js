// Public URLs use stable tour IDs. Only this table knows the engine's indices.
const tourMarkers = {
  entrance: [0, '中心广场'],
  nanming: [1, '南明门'],
  library: [7, '图书馆'],
  lake: [8, '丫丫湖'],
};

function tourRequest(location, catalog) {
  const params = new URLSearchParams(location.search);
  const language = params.getAll('lang');
  const invalidLanguage = language.length > 1 ||
    (language.length === 1 && !['zh', 'en'].includes(language[0]));
  const lang = !invalidLanguage && language[0] === 'en' ? 'en' : 'zh';
  const origin = !invalidLanguage && catalog.find(p => location.hash === '#landmark=' + p.id);
  return { lang, origin, invalid: invalidLanguage || (!!location.hash && !origin) };
}

function tourPath(lang, stop) {
  return (lang === 'en' ? '/en/tour/' : '/tour/') + (stop ? '#landmark=' + stop.id : '');
}

function matchMarkers(catalog, markers) {
  return catalog.map(stop => {
    const [index, name] = tourMarkers[stop.id];
    const marker = markers.find(p => p.id === index && p.name === name);
    return marker && { ...stop, marker };
  }).filter(Boolean);
}

// Only suggest a single destination when it is unambiguous. Include non-pilot
// markers in the comparison, especially 百年之娇 beside the library.
function nearbyTour(stops, markers, d, selected) {
  if (d[75] >= 0 || d[90]) return;
  const distance = p => Math.hypot(p.x - d[128], p.y - d[129]);
  const explicit = stops.find(s => s.marker.id === selected);
  if (explicit && distance(explicit.marker) < 3) return explicit;
  const nearby = stops.filter(s => distance(s.marker) <= 24);
  if (nearby.length !== 1) return;
  const stop = nearby[0], gap = distance(stop.marker);
  if (!markers.some(p => p !== stop.marker && distance(p) <= gap + 2)) return stop;
}

class CampusTour {
  constructor(catalog) {
    this.catalog = catalog;
    this.web = ['http:', 'https:'].includes(location.protocol);
    this.request = tourRequest(location, catalog);
    this.en = this.request.lang === 'en';
    this.label = this.en ? 'Campus tour' : '校园导览';
    const { origin, lang } = this.request;
    if (origin) {
      txt('departure', this.en ? 'Starting at ' + origin.en : '从' + origin.zh + '出发');
    }
    if (!this.web) return;
    const link = $('guideFallback');
    link.href = tourPath(lang, origin);
    link.textContent = this.en ? 'Back to campus tour' : '返回校园导览';
    link.hidden = false;
    topics.tour = this.label;
    txt('mapTour', this.label);
    txt('guideLabel', this.label + ' ›');
    $('guideLabel').hidden = false;
    $('where').disabled = false;
    // A changed address is a new arrival, not a change of the in-game position.
    window.addEventListener('hashchange', () => location.reload());
  }

  start() {
    this.stops = matchMarkers(this.catalog, points);
    const { origin, invalid } = this.request;
    if (!origin && !invalid) return;
    const stop = this.stops.find(s => s.id === origin?.id);
    if (!stop || !w.action(20, stop.marker.id)) {
      this.warning = this.en ? 'Unknown stop. Choose a destination on the map.' :
        '未能定位，已从默认位置出发。请打开地图选择地点。';
      txt('departure', this.warning);
      return;
    }
    this.selected = stop.marker.id;
    // The normal game starts in third person. Tour arrivals start on foot in first person.
    w.action(2, 0);
  }

  show(container, d) {
    const { lang, origin } = this.request;
    const current = nearbyTour(this.stops, points, d, this.selected);
    const nav = document.createElement('nav');
    const warning = document.createElement('p');
    warning.hidden = true;
    warning.setAttribute('role', 'status');
    nav.addEventListener('click', event => {
      if (!navigator.onLine && event.target.closest('a')) {
        event.preventDefault();
        warning.textContent = this.en ? 'Offline. Reconnect or continue exploring.' :
          '网络已断开，可继续漫游或联网后重试。';
        warning.hidden = false;
      }
    });
    nav.className = 'tour-links';
    nav.lang = lang;
    nav.setAttribute('aria-label', this.label);
    const add = (title, stop, showName = true) => {
      const link = document.createElement('a');
      link.href = tourPath(lang, stop);
      link.textContent = title;
      if (stop && showName) {
        const name = document.createElement('span');
        name.textContent = stop[lang];
        link.append(name);
      }
      nav.append(link);
    };
    if (current) {
      add(this.en ? 'Tour this place' : '查看此处导览', current);
    } else {
      const hint = document.createElement('p');
      hint.textContent = this.en ? 'Choose a tour stop' : '此处暂无明确匹配，请选择导览地点';
      nav.append(hint);
      for (const stop of this.stops) add(stop[lang], stop, false);
    }
    if (origin) add(this.en ? 'Back to start' : '回到出发地', origin);
    add(this.en ? 'Campus overview' : '导览全景');
    const note = document.createElement('p');
    note.textContent = this.en
      ? 'Leaving the game discards your progress. Continue exploring to keep your current position.'
      : '离开游戏后，漫游进度不会保存。选择「继续漫游」可留在当前位置。';
    nav.append(note, warning);
    container.append(nav);
    nav.querySelector('a').focus({ preventScroll: true });
  }
}
