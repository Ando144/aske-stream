// Browser code shipped as text, appended to tabs.js. It must not contain backticks.
export const USERS_TAB = String.raw`
(() => {
  const A = window.AskeAdmin;
  const { el, card, table, fmt } = A;
  const { counts } = A.tabs;
  delete A.tabs.counts;

  const profileValue = (read, missing) => (u) => (u.profile ? read(u.profile) : missing);
  const errorTotal = (u) => Object.values(u.errors30d).reduce((sum, n) => sum + n, 0);

  function userColumns() {
    return [
      { label: 'Usuario', value: (u) => u.label, render: (u) => 'Usuario ' + u.label },
      { label: 'Alta', value: (u) => u.firstSeen, render: (u) => fmt.date(u.firstSeen) },
      { label: 'Último envío', value: (u) => u.lastSeen, render: (u) => fmt.date(u.lastSeen) },
      { label: 'Plataforma', value: (u) => fmt.value(u.platform) },
      { label: 'Versión', value: (u) => u.appVersion },
      { label: 'Dispositivo', value: profileValue((p) => A.deviceName(p.device), '—') },
      { label: 'Idioma', value: profileValue((p) => fmt.value(p.language), '—') },
      { label: 'Minutos', num: true, value: (u) => u.minutes.current, render: (u) => {
        const cell = el('span', fmt.num(u.minutes.current));
        cell.append(A.compareBadge(u.minutes));
        return cell;
      } },
      { label: 'Reproducciones', num: true, value: (u) => u.plays.current },
      { label: 'Canciones', num: true, value: profileValue((p) => p.tracks, -1),
        render: profileValue((p) => fmt.num(p.tracks), '—') },
      { label: 'Fallos 30 d', num: true, value: errorTotal },
    ];
  }

  const columnsText = (u) => ['Usuario ' + u.label, fmt.value(u.platform), u.appVersion,
    u.profile ? A.deviceName(u.profile.device) + ' ' + fmt.value(u.profile.language) : '',
  ].join(' ').toLocaleLowerCase('es');

  function userList(users) {
    const body = el('div');
    const search = el('input', null, 'search');
    search.type = 'search';
    search.placeholder = 'Buscar por número, dispositivo, versión…';
    search.setAttribute('aria-label', 'Buscar usuarios');
    const list = table(userColumns(), users, A.openUser);
    search.addEventListener('input', () => {
      const query = search.value.trim().toLocaleLowerCase('es');
      list.setRows(users.filter((u) => columnsText(u).includes(query)));
    });
    body.append(search, list);
    return body;
  }

  A.tabs.usuarios = (stats, box) => {
    const d = stats.devices;
    box.append(
      card('Sistema operativo', counts('doughnut', d.os, fmt.value)),
      card('Navegador', counts('doughnut', d.browsers, fmt.value)),
      card('Versiones de Android', counts('bar', d.androidVersions, (v) => 'Android ' + v)),
      card('Modelos más usados', table([
        { label: 'Modelo', value: (r) => r.name },
        { label: 'Personas', value: (r) => r.installs, num: true },
      ], d.models)),
      card('Usuarios', userList(stats.users), 'wide'),
    );
  };
})();
`;
