export const HTML = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aske Stream · Panel</title>
<link rel="stylesheet" href="/admin/app.css">
<script src="/admin/chart.js" defer></script>
<script src="/admin/core.js" defer></script>
<script src="/admin/tabs.js" defer></script>
</head>
<body>
<header class="top">
  <div class="logo">Aske <span>Stream</span><small>Panel</small></div>
  <div id="controls" class="controls" hidden>
    <label class="month"><span>Mes</span><input id="month" type="month"></label>
    <span id="updated" class="updated"></span>
    <button id="logout" type="button">Salir</button>
  </div>
</header>
<nav id="tabs" class="tabs" aria-label="Secciones" hidden>
  <a href="#resumen" data-tab="resumen">Resumen</a>
  <a href="#usuarios" data-tab="usuarios">Usuarios</a>
  <a href="#musica" data-tab="musica">Música</a>
  <a href="#funciones" data-tab="funciones">Funciones</a>
  <a href="#errores" data-tab="errores">Errores</a>
</nav>
<form id="login" class="login card" hidden>
  <label for="key">Clave de administrador</label>
  <input id="key" type="password" autocomplete="off" required>
  <button type="submit">Entrar</button>
</form>
<p id="status" class="status" role="status"></p>
<main id="content"></main>
<dialog id="user" class="sheet" aria-labelledby="user-title">
  <div class="sheet-head">
    <h2 id="user-title"></h2>
    <button id="user-close" type="button">Cerrar</button>
  </div>
  <div id="user-body"></div>
</dialog>
</body>
</html>
`;
