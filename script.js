(() => {
  const body = document.body;
  const hero = document.querySelector('.hero');
  const frame = document.querySelector('.hero-frame');
  const image = document.querySelector('.main-image');
  const shade = document.querySelector('.hero-shade');
  const copy = document.querySelector('.hero-copy');
  const caption = document.querySelector('.hero-caption');
  const scrollDown = document.querySelector('.scroll-down');

  const burstCards = Array.from(
    document.querySelectorAll('.burst-card')
  );

  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  if (!hero || !frame || !image) {
    body.classList.add('hero-ready');
    return;
  }


  /* =======================================================
     ESTADO ESTÁTICO (sin GSAP o con motion reducido)
     ======================================================= */

  function revealStatic() {
    clearTimeout(window.__heroFallbackTimer);

    body.classList.add('hero-ready');

    if (window.gsap) {
      gsap.set(
        [frame, image, shade, copy, caption, scrollDown, ...burstCards],
        { clearProps: 'all' }
      );

      gsap.set(burstCards, { autoAlpha: 0 });
    }
  }


  if (
    reducedMotion ||
    !window.gsap ||
    !window.ScrollTrigger
  ) {
    revealStatic();
    return;
  }


  gsap.registerPlugin(ScrollTrigger);

  ScrollTrigger.config({
    ignoreMobileResize: true
  });


  /* =======================================================
     BREAKPOINTS Y GEOMETRÍA
     Un único punto de verdad por valor, replicando el CSS.
     ======================================================= */

  const mqMobile = window.matchMedia('(max-width: 650px)');

  const clampValue = (value, min, max) =>
    Math.min(max, Math.max(min, value));

  /*
    Separo total del marco respecto al viewport.
    Espeja el CSS: calc(100% - 24px) en <=760px y
    calc(100% - 2 * clamp(14px, 1.5vw, 24px)) en desktop.
  */
  function frameGap() {
    if (window.matchMedia('(max-width: 760px)').matches) {
      return 24;
    }

    return 2 * clampValue(window.innerWidth * 0.015, 14, 24);
  }

  /* Ancho inicial: coincide con el render CSS, sin salto. */
  function getInitialWidth() {
    return hero.clientWidth - frameGap();
  }

  /* Ancho final: tarjeta 9:16 con la altura intacta. */
  function getFinalWidth() {
    const height = frame.offsetHeight;
    const availableWidth = hero.clientWidth - (mqMobile.matches ? 24 : 48);
    const portraitWidth = height * (9 / 16);

    return Math.min(portraitWidth, availableWidth);
  }


  /* =======================================================
     DISTRIBUCIÓN DE LAS IMÁGENES
     ======================================================= */

  const burstTargets = [
    { x: -330, y: -245, s: .58 },
    { x:  330, y: -220, s: .52 },
    { x: -430, y:   10, s: .43 },
    { x:  430, y:   30, s: .39 },
    { x: -285, y:  255, s: .31 },
    { x:  285, y:  270, s: .25 }
  ];


  /* =======================================================
     ESTADO INICIAL
     Se aplica UNA sola vez al construir la animación.
     Ningún refresco vuelve a escribirlo a mitad de vuelo:
     los tweens fromTo llevan los valores de origen grabados.
     ======================================================= */

  function applyInitialState() {
    gsap.set(frame, {
      left: '50%',
      xPercent: -50,
      x: 0,
      y: 0,
      width: getInitialWidth(),
      autoAlpha: 1
    });

    gsap.set(image, {
      scale: 1.035,
      transformOrigin: '50% 50%'
    });

    gsap.set(shade, {
      opacity: 1
    });

    gsap.set(copy, {
      autoAlpha: 1,
      xPercent: -50,
      yPercent: -50,
      x: 0,
      y: 0
    });

    gsap.set(caption, {
      autoAlpha: 1
    });

    gsap.set(scrollDown, {
      autoAlpha: 1,
      y: 0
    });

    gsap.set(burstCards, {
      x: 0,
      y: 0,
      scale: .08,
      autoAlpha: 0,
      xPercent: -50,
      yPercent: -50,
      transformOrigin: '50% 50%'
    });
  }


  /* =======================================================
     CONSTRUCCIÓN DE LA ANIMACIÓN
     Todos los tweens son fromTo con valores explícitos:
     reversibles por construcción, inmunes a los refresh.
     ======================================================= */

  function buildAnimation() {
    applyInitialState();

    const tl = gsap.timeline({
      defaults: {
        ease: 'none'
      },

      scrollTrigger: {
        id: 'hero-burst',

        trigger: hero,
        start: 'top top',

        /*
          La duración adicional crea espacio para que las
          tarjetas asciendan antes de liberar el pin.
        */
        end: () => '+=' + Math.round(window.innerHeight * 1.8),

        pin: true,
        pinSpacing: true,
        scrub: 1.2,
        anticipatePin: 1,
        invalidateOnRefresh: true

        /*
          Sin onRefreshInit: escribir estado aquí obligaba a
          ScrollTrigger a medir con el layout mutado y corrompía
          la posición de inicio del trigger.
        */
      }
    });


    /* -------------------------------------------------------
       1. TRANSFORMACIÓN DEL BANNER
       ------------------------------------------------------- */

    tl.fromTo(frame, {
      width: () => getInitialWidth()
    }, {
      width: () => getFinalWidth(),
      duration: 1,
      ease: 'power2.inOut',
      immediateRender: false
    }, 0);


    /* La fotografía también reduce ligeramente su escala. */

    tl.fromTo(image, {
      scale: 1.035
    }, {
      scale: .96,
      duration: 1,
      ease: 'power2.inOut',
      immediateRender: false
    }, 0);


    /* La capa oscura desaparece progresivamente. */

    tl.fromTo(shade, {
      opacity: 1
    }, {
      opacity: 0,
      duration: .75,
      ease: 'power1.out',
      immediateRender: false
    }, .05);


    /* El texto se desvanece. */

    tl.fromTo(copy, {
      autoAlpha: 1,
      y: 0
    }, {
      autoAlpha: 0,
      y: -22,
      duration: .30,
      ease: 'power2.out',
      immediateRender: false
    }, .20);


    /* -------------------------------------------------------
       2. EXPANSIÓN DE LAS TARJETAS
       Fase 1: salen hacia su posición. Fase 2: ascienden.
       ------------------------------------------------------- */

    burstCards.forEach((card, i) => {
      const target = burstTargets[i];

      const burstX = () => target.x * (mqMobile.matches ? .62 : 1);
      const burstY = () => target.y * (mqMobile.matches ? .62 : 1);

      tl.fromTo(card, {
        x: 0,
        y: 0,
        scale: .08,
        autoAlpha: 0
      }, {
        x: burstX,
        y: burstY,
        scale: target.s,
        autoAlpha: 1,
        duration: .72,
        ease: 'power3.out',
        immediateRender: false
      }, .22 + i * .055);


      /* Indicadores inferiores, una sola vez. */

      if (i === 0) {
        tl.fromTo([caption, scrollDown], {
          autoAlpha: 1
        }, {
          autoAlpha: 0,
          duration: .20,
          ease: 'power1.out',
          immediateRender: false
        }, .82);
      }


      /* -----------------------------------------------------
         3. SALIDA ASCENDENTE
         Las tarjetas continúan hacia arriba y el header las
         oculta al pasar. El origen de esta fase es la posición
         final de la fase 1, así el recorrido es exacto en
         ambas direcciones del scroll.
         ----------------------------------------------------- */

      tl.fromTo(card, {
        x: burstX,
        y: burstY,
        scale: target.s,
        autoAlpha: 1
      }, {
        y: () => -window.innerHeight * 1.35,
        autoAlpha: 0,
        duration: .58,
        ease: 'power2.in',
        immediateRender: false
      }, 1.24 + i * .035);
    });


    /*
      La imagen principal también asciende y desaparece.
      Así no queda una imagen aislada al terminar el efecto.
    */

    tl.fromTo(frame, {
      y: 0,
      autoAlpha: 1
    }, {
      y: () => -window.innerHeight * .90,
      autoAlpha: 0,
      duration: .58,
      ease: 'power2.in',
      immediateRender: false
    }, 1.24);


    /* -------------------------------------------------------
       FINALIZACIÓN
       ------------------------------------------------------- */

    clearTimeout(window.__heroFallbackTimer);
    body.classList.add('hero-ready');

    ScrollTrigger.refresh();
  }


  buildAnimation();


  /* =======================================================
     REFRESCOS EXTERNOS
     ScrollTrigger ya refresca solo ante `load` y resize.
     El listener manual y el ResizeObserver del build anterior
     provocaban refrescos a mitad del pin: eliminados.
     ======================================================= */


  /* =======================================================
     DESPLAZAMIENTO SUAVE DE LOS ANCLAJES
     El `scroll-behavior: smooth` de CSS se retiró porque
     vuelve animados los scrolls internos de ScrollTrigger y
     corrompe las mediciones del pin al refrescar. Aquí se
     aplica solo a los clics del usuario, que no interfieren
     con ninguna medición.
     ======================================================= */

  const reducedForScroll = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const targetId = link.getAttribute('href').slice(1);

      if (!targetId) {
        return;
      }

      const target = document.getElementById(targetId);

      if (!target) {
        return;
      }

      event.preventDefault();

      target.scrollIntoView({
        behavior: reducedForScroll ? 'auto' : 'smooth',
        block: 'start'
      });

      history.pushState(null, '', '#' + targetId);
    });
  });

})();
