/* YoSoyElOtro — comportamiento compartido. Sin dependencias. */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- cabecera ---------- */
  var cab = $('.cab');
  if (cab) {
    var marcar = function () { cab.setAttribute('data-desplazada', window.scrollY > 8 ? 'si' : 'no'); };
    marcar();
    window.addEventListener('scroll', marcar, { passive: true });
  }

  /* ---------- menú móvil ---------- */
  var botonMenu = $('.hamburguesa');
  var nav = $('#nav-principal');
  if (botonMenu && nav) {
    var esMovil = function () { return window.matchMedia('(max-width:1060px)').matches; };
    var sincronizar = function () {
      if (esMovil()) {
        if (botonMenu.getAttribute('aria-expanded') !== 'true') nav.hidden = true;
      } else {
        nav.hidden = false;
        botonMenu.setAttribute('aria-expanded', 'false');
      }
    };
    botonMenu.addEventListener('click', function () {
      var abierto = botonMenu.getAttribute('aria-expanded') === 'true';
      botonMenu.setAttribute('aria-expanded', String(!abierto));
      nav.hidden = abierto;
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a') && esMovil()) {
        botonMenu.setAttribute('aria-expanded', 'false');
        nav.hidden = true;
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && botonMenu.getAttribute('aria-expanded') === 'true') {
        botonMenu.setAttribute('aria-expanded', 'false');
        nav.hidden = true;
        botonMenu.focus();
      }
    });
    window.addEventListener('resize', sincronizar);
    sincronizar();
  }

  /* ---------- filtros ---------- */
  $$('[data-filtros]').forEach(function (grupo) {
    var clave = grupo.getAttribute('data-filtros');
    var lista = $('[data-lista="' + clave + '"]');
    if (!lista) return;
    var elementos = $$('[data-cats]', lista);
    var conteo = $('[data-conteo="' + clave + '"]');
    var vacio = $('[data-vacio="' + clave + '"]');

    var aplicar = function (valor) {
      var visibles = 0;
      elementos.forEach(function (el) {
        var cats = (el.getAttribute('data-cats') || '').split(/\s+/);
        var ok = valor === 'todos' || cats.indexOf(valor) !== -1;
        el.hidden = !ok;
        if (ok) visibles++;
      });
      if (conteo) {
        var unidad = conteo.getAttribute('data-unidad') || 'resultados';
        conteo.textContent = visibles + ' ' + unidad;
      }
      if (vacio) vacio.hidden = visibles > 0;
    };

    grupo.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-valor]');
      if (!b) return;
      $$('button[data-valor]', grupo).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      aplicar(b.getAttribute('data-valor'));
    });

    var activo = $('button[aria-pressed="true"]', grupo);
    aplicar(activo ? activo.getAttribute('data-valor') : 'todos');
  });

  /* ---------- catálogo: la imagen sigue a la fila señalada ---------- */
  $$('[data-catalogo]').forEach(function (cat) {
    var img = $('[data-visor-img]', cat);
    var pie = $('[data-visor-pie]', cat);
    if (!img) return;
    var mostrar = function (obra) {
      var src = obra.getAttribute('data-img');
      if (!src || img.getAttribute('src') === src) return;
      img.style.opacity = '0';
      var previa = new Image();
      previa.onload = function () {
        img.src = src;
        img.style.opacity = '1';
        if (pie) pie.textContent = obra.getAttribute('data-pie') || '';
      };
      previa.src = src;
    };
    $$('.obra', cat).forEach(function (obra) {
      obra.addEventListener('mouseenter', function () { mostrar(obra); });
      obra.addEventListener('focusin', function () { mostrar(obra); });
    });
  });

  /* ---------- visor de imágenes, con ampliación graduable ----------
     Antes la ampliación era de golpe al tamaño real: en un cartel de
     3508x4961 eso equivale a un salto enorme. Ahora va por pasos.    */
  var visor = $('#visor');
  if (visor) {
    var vImg = $('#visor-img');
    var vPie = $('#visor-pie');
    var vPos = $('#visor-pos');
    var vLienzo = $('.visor__lienzo', visor);
    var vNivel = $('#visor-nivel');
    var lista = [];
    var indice = 0;
    var zoom = 1;
    var ultimoFoco = null;

    var fotos = $$('.foto');
    fotos.forEach(function (f) {
      var im = $('img', f);
      lista.push({ src: im.getAttribute('src'), alt: im.getAttribute('alt') || '',
        pie: f.getAttribute('data-pie') || im.getAttribute('alt') || '', nodo: f });
    });
    $$('.obra[data-img]').forEach(function (o) {
      lista.push({ src: o.getAttribute('data-img'), alt: o.getAttribute('data-pie') || '',
        pie: o.getAttribute('data-pie') || '', nodo: o });
    });

    var PASOS = [1, 1.5, 2, 3, 4, 6];

    var aplicarZoom = function (centrar) {
      if (zoom <= 1) {
        visor.classList.remove('visor--ampliado');
        vImg.style.width = '';
        vImg.style.height = '';
      } else {
        visor.classList.add('visor--ampliado');
        // el ancho base es el que ocupa la imagen ajustada al lienzo
        var cajaW = vLienzo.clientWidth, cajaH = vLienzo.clientHeight;
        var r = vImg.naturalWidth / vImg.naturalHeight;
        var baseW = Math.min(cajaW, cajaH * r);
        vImg.style.width = Math.round(baseW * zoom) + 'px';
        vImg.style.height = 'auto';
      }
      if (vNivel) vNivel.textContent = zoom <= 1 ? "Ajustada" : ("\u00d7" + String(zoom).replace(".", ","));
      var menos = $('#visor-menos'), mas = $('#visor-mas');
      if (menos) menos.disabled = zoom <= PASOS[0];
      if (mas) mas.disabled = zoom >= PASOS[PASOS.length - 1];
      if (centrar) {
        vLienzo.scrollTop = (vLienzo.scrollHeight - vLienzo.clientHeight) / 2;
        vLienzo.scrollLeft = (vLienzo.scrollWidth - vLienzo.clientWidth) / 2;
      }
    };

    var pasoZoom = function (d) {
      var i = PASOS.indexOf(zoom);
      if (i === -1) { i = 0; }
      i = Math.min(PASOS.length - 1, Math.max(0, i + d));
      zoom = PASOS[i];
      aplicarZoom(true);
    };

    var pintar = function () {
      var it = lista[indice];
      if (!it) return;
      zoom = 1;
      vImg.src = it.src;
      vImg.alt = it.alt;
      vPie.textContent = it.pie;
      vPos.textContent = (indice + 1) + ' / ' + lista.length;
      vImg.onload = function () { aplicarZoom(false); };
      aplicarZoom(false);
      vLienzo.scrollTop = vLienzo.scrollLeft = 0;
    };

    var abrir = function (i) {
      indice = i; ultimoFoco = document.activeElement;
      pintar();
      visor.classList.add('abierto');
      visor.removeAttribute('aria-hidden');
      document.body.style.overflow = 'hidden';
      $('#visor-cerrar').focus();
    };
    var cerrar = function () {
      visor.classList.remove('abierto', 'visor--ampliado');
      visor.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (ultimoFoco) ultimoFoco.focus();
    };
    var visibles = function () {
      return lista.filter(function (it) { return !it.nodo.hidden && !it.nodo.closest('[hidden]'); });
    };
    var mover = function (d) {
      var vis = visibles();
      if (!vis.length) return;
      var pos = vis.indexOf(lista[indice]);
      if (pos === -1) pos = 0;
      pos = (pos + d + vis.length) % vis.length;
      indice = lista.indexOf(vis[pos]);
      pintar();
    };

    window.abrirVisorPorSrc = function (src) {
      var i = lista.findIndex(function (it) { return it.src === src; });
      abrir(i === -1 ? 0 : i);
    };

    fotos.forEach(function (f) {
      f.addEventListener('click', function () {
        abrir(lista.findIndex(function (it) { return it.nodo === f; }));
      });
    });
    $$('[data-visor-abrir]').forEach(function (b) {
      b.addEventListener('click', function () {
        var im = $('img', b);
        window.abrirVisorPorSrc(im ? im.getAttribute('src') : '');
      });
    });

    vImg.addEventListener('click', function () { pasoZoom(1); });
    if ($('#visor-mas')) $('#visor-mas').addEventListener('click', function (e) { e.stopPropagation(); pasoZoom(1); });
    if ($('#visor-menos')) $('#visor-menos').addEventListener('click', function (e) { e.stopPropagation(); pasoZoom(-1); });
    if ($('#visor-ajustar')) $('#visor-ajustar').addEventListener('click', function (e) {
      e.stopPropagation(); zoom = 1; aplicarZoom(false); vLienzo.scrollTop = vLienzo.scrollLeft = 0;
    });

    vLienzo.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && zoom === 1) return;
      e.preventDefault();
      pasoZoom(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });

    // arrastrar para moverse cuando está ampliada
    var arrastrando = false, x0 = 0, y0 = 0, sx = 0, sy = 0;
    vLienzo.addEventListener('mousedown', function (e) {
      if (zoom <= 1) return;
      arrastrando = true; x0 = e.clientX; y0 = e.clientY;
      sx = vLienzo.scrollLeft; sy = vLienzo.scrollTop;
      vLienzo.style.cursor = 'grabbing'; e.preventDefault();
    });
    window.addEventListener('mousemove', function (e) {
      if (!arrastrando) return;
      vLienzo.scrollLeft = sx - (e.clientX - x0);
      vLienzo.scrollTop = sy - (e.clientY - y0);
    });
    window.addEventListener('mouseup', function () {
      if (!arrastrando) return;
      arrastrando = false; vLienzo.style.cursor = '';
    });

    $('#visor-cerrar').addEventListener('click', cerrar);
    $('#visor-ant').addEventListener('click', function () { mover(-1); });
    $('#visor-sig').addEventListener('click', function () { mover(1); });
    visor.addEventListener('click', function (e) {
      if (e.target === visor || (e.target === vLienzo && zoom === 1)) cerrar();
    });
    document.addEventListener('keydown', function (e) {
      if (!visor.classList.contains('abierto')) return;
      if (e.key === 'Escape') { e.preventDefault(); if (zoom > 1) { zoom = 1; aplicarZoom(false); } else cerrar(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); }
      if (e.key === '+' || e.key === '=') { e.preventDefault(); pasoZoom(1); }
      if (e.key === '-') { e.preventDefault(); pasoZoom(-1); }
    });
    window.addEventListener('resize', function () { if (zoom > 1) aplicarZoom(false); });
  }

  /* ---------- ficha de proyecto ---------- */
  var detalle = $('#detalle');
  if (detalle && window.PROYECTOS) {
    var dImg = $('#detalle-img');
    var abrirDetalle = function (obra) {
      var id = obra.getAttribute('id');
      var d = window.PROYECTOS[id] || {};
      var tit = $('.obra__tit', obra);
      $('#detalle-tit').innerHTML = tit ? tit.innerHTML : '';
      $('#detalle-meta').innerHTML = ($('.obra__cat', obra) || {}).innerHTML || '';
      dImg.src = obra.getAttribute('data-img') || '';
      dImg.alt = obra.getAttribute('data-pie') || '';

      var cuerpo = $('#detalle-texto');
      cuerpo.textContent = '';
      var parrafos = [];
      if (d.intro) parrafos.push(d.intro);
      (d.body || []).forEach(function (p) { parrafos.push(p); });
      if (!parrafos.length) {
        var pie = $('.obra__pie p', obra);
        if (pie) parrafos.push(pie.childNodes[0] ? pie.childNodes[0].textContent : '');
      }
      parrafos.forEach(function (t) {
        if (!t) return;
        var el = document.createElement('p');
        el.textContent = t;
        cuerpo.appendChild(el);
      });

      var ul = $('#detalle-bullets');
      ul.textContent = '';
      if ((d.bullets || []).length) {
        d.bullets.forEach(function (t) {
          var li = document.createElement('li');
          var s = document.createElement('span');
          s.textContent = t; li.appendChild(s); ul.appendChild(li);
        });
        ul.hidden = false;
      } else { ul.hidden = true; }

      var fichas = $('#detalle-fichas');
      fichas.textContent = '';
      var anio = $('.obra__anio', obra);
      var filas = [];
      if (anio && anio.textContent.trim() !== '—') filas.push(['Años', anio.textContent.trim()]);
      var cred = $('.obra__pie .creditos', obra);
      if (cred) filas.push(['Créditos', cred.textContent.trim()]);
      filas.forEach(function (f) {
        var p = document.createElement('p');
        var b = document.createElement('b'); b.textContent = f[0] + ': ';
        p.appendChild(b); p.appendChild(document.createTextNode(f[1]));
        fichas.appendChild(p);
      });

      var acc = $('#detalle-acciones');
      acc.textContent = '';
      var disparador = $('.obra__a', obra);
      var url = disparador ? disparador.getAttribute("data-url") : null;
      if (url) {
        var a = document.createElement('a');
        a.className = 'vinculo';
        a.href = url;
        if (url.indexOf('http') === 0) a.rel = 'noopener';
        a.textContent = disparador.getAttribute('data-url-tit') || 'Ver más';
        acc.appendChild(a);
      }
      if (typeof detalle.showModal === 'function') detalle.showModal();
    };

    $$('.obra__a').forEach(function (b) {
      b.addEventListener('click', function () { abrirDetalle(b.closest('.obra')); });
    });
    $$('[data-cerrar-detalle]').forEach(function (b) {
      b.addEventListener('click', function () { detalle.close(); });
    });
    detalle.addEventListener('click', function (e) {
      var r = detalle.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) detalle.close();
    });
    var botonImg = $('#detalle-img-boton');
    if (botonImg) botonImg.addEventListener('click', function () {
      detalle.close();
      if (window.abrirVisorPorSrc) window.abrirVisorPorSrc(dImg.getAttribute('src'));
    });

    // llegar con #id abre su ficha
    if (location.hash.length > 1) {
      var obj = document.getElementById(location.hash.slice(1));
      if (obj && obj.classList.contains('obra')) setTimeout(function () { abrirDetalle(obj); }, 120);
    }
  }

  /* ---------- fichas del equipo ---------- */
  var ficha = $('#ficha');
  if (ficha) {
    $$('.persona').forEach(function (p) {
      p.addEventListener('click', function () {
        $('#ficha-img').src = p.getAttribute('data-img');
        $('#ficha-img').alt = '';
        $('#ficha-nombre').textContent = p.getAttribute('data-nombre');
        $('#ficha-rol').textContent = p.getAttribute('data-rol');
        var cuerpo = $('#ficha-bio');
        cuerpo.textContent = '';
        (p.getAttribute('data-bio') || '').split('\n').forEach(function (t) {
          if (!t.trim()) return;
          var el = document.createElement('p');
          el.textContent = t.trim();
          cuerpo.appendChild(el);
        });
        if (typeof ficha.showModal === 'function') ficha.showModal();
      });
    });
    $$('[data-cerrar-ficha]').forEach(function (b) {
      b.addEventListener('click', function () { ficha.close(); });
    });
    ficha.addEventListener('click', function (e) {
      var r = ficha.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) ficha.close();
    });
  }

  /* ---------- copiar al portapapeles ---------- */
  $$('[data-copiar]').forEach(function (b) {
    b.addEventListener('click', function () {
      var texto = b.getAttribute('data-copiar');
      var fin = function () {
        var antes = b.textContent;
        b.textContent = 'Copiado';
        setTimeout(function () { b.textContent = antes; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(texto).then(fin, fin);
      } else { fin(); }
    });
  });

  /* ---------- índice lateral ---------- */
  var indiceEnlaces = $$('.indice a[href^="#"]');
  if (indiceEnlaces.length && 'IntersectionObserver' in window) {
    var mapa = {};
    indiceEnlaces.forEach(function (a) {
      var s = document.getElementById(a.getAttribute('href').slice(1));
      if (s) mapa[s.id] = a;
    });
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) {
        if (en.isIntersecting) {
          indiceEnlaces.forEach(function (a) { a.removeAttribute('aria-current'); });
          if (mapa[en.target.id]) mapa[en.target.id].setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    Object.keys(mapa).forEach(function (id) { obs.observe(document.getElementById(id)); });
  }

  /* ---------- formularios: abren el cliente de correo ---------- */
  $$('form[data-correo]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var datos = new FormData(f);
      var lineas = [];
      datos.forEach(function (v, k) {
        if (k.charAt(0) === '_') return;
        lineas.push(k + ': ' + v);
      });
      var asunto = f.getAttribute('data-asunto') || 'Contacto desde la web';
      window.location.href = 'mailto:' + f.getAttribute('data-correo') +
        '?subject=' + encodeURIComponent(asunto) +
        '&body=' + encodeURIComponent(lineas.join('\n'));
    });
  });
})();
