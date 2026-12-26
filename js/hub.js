    const ARTICLES = {
      tunnels: {
        title: "2.4 km of brick tunnels, mapped",
        meta: "October 2026 • 5 min read • Official NSBE RIT Research",
        quote: "RIT’s subterranean tunnel network is a thermal lifeline shielding students from sub-zero Rochester blizzards.",
        takeaways: [
          "2.4 km of heated subterranean concourses mapped with sub-meter coordinate precision.",
          "Temperature contrast: -15°C outside vs +22°C inside concourses.",
          "Integrated IoT sensor beacons provide density and accessibility metrics."
        ],
        body: [
          "During Rochester winter months, surface transit across the Quarter Mile exposes pedestrians to intense lake-effect wind chills. Built in 1968, RIT’s underground utility concourses connect residential dormitories with academic complexes.",
          "NSBE student engineers surveyed the subterranean grid, cataloging seven key vertical portal shafts that link ground-level building atriums directly to heated basement corridors."
        ]
      },
      research: {
        title: "Routing that weighs the elevator",
        meta: "October 2026 • 8 min read • Technical Paper",
        quote: "Accessibility requires optimizing for human comfort rather than raw geometric distance.",
        takeaways: [
          "Dijkstra graph weights adapted for ADA-compliant ramps, automated doors, and elevators.",
          "Zero stair transitions for mobility-assisted users.",
          "Validated across 40 campus topological nodes and 49 bidirectional edges."
        ],
        body: [
          "Standard algorithmic navigation computes shortest paths by minimizing Euclidean distance. However, for a student in a motorized wheelchair, a route through heated hallways is vastly superior to traversing icy surface brickways.",
          "Our routing algorithm models edge penalties dynamically based on surface condition, elevator status, and climate exposure."
        ]
      },
      industry: {
        title: "Live campus GIS",
        meta: "October 2026 • 4 min read • Professional Brief",
        quote: "Collegiate engineering leadership is accelerated when student chapters partner directly with industry pioneers.",
        takeaways: [
          "Partnership with Google Geo and Microsoft Azure engineering teams.",
          "Integration of high-resolution satellite photography with Leaflet vector topology.",
          "Mentorship and internship pathways established for NSBE scholars."
        ],
        body: ["Through a joint initiative with industry leaders, NSBE RIT students gained access to high-resolution aerial mapping telemetry, building a responsive spatial system tailored to collegiate life."]
      },
      cleanroom: {
        title: "Cleanroom microfabrication",
        meta: "October 2026 • 6 min read • Lab Showcase",
        quote: "Training future semiconductor engineers directly on the ground floor of Kate Gleason Hall.",
        takeaways: [
          "182,000 GSF engineering facility equipped with class 1000 microfabrication cleanrooms.",
          "Undergraduate research in photolithography, wafer etching, and quantum silicon devices.",
          "Direct talent pipeline to national semiconductor and nanotechnology initiatives."
        ],
        body: ["The Kate Gleason College of Engineering houses one of the premier university cleanrooms in the country. NSBE undergraduates work directly with faculty on CMOS fabrication and novel sensor development."]
      }
    };

    function openReader(key) {
      const art = ARTICLES[key];
      if (!art) return;
      document.getElementById('readerTitle').textContent = art.title;
      document.getElementById('readerMeta').textContent = art.meta;
      document.getElementById('readerPullquote').textContent = `“${art.quote}”`;
      const body = document.getElementById('readerBody');
      body.replaceChildren(...art.body.map(text => {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        return paragraph;
      }));
      const takeawaysList = document.getElementById('readerTakeawaysList');
      takeawaysList.replaceChildren(...art.takeaways.map(text => {
        const item = document.createElement('li');
        item.textContent = text;
        return item;
      }));
      const modal = document.getElementById('articleReaderModal');
      modal.classList.add('active');
    }

    function closeReader() {
      const modal = document.getElementById('articleReaderModal');
      modal.classList.remove('active');
    }

    function closeReaderOnBackdrop(e) {
      if (e.target.id === 'articleReaderModal') {
        closeReader();
      }
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeReader();
    });

    let currentPlatform = 'macOS Universal';

    function selectPlatform(el, name, size, version) {
      document.querySelectorAll('.platform-card').forEach(c => {
        c.classList.remove('active');
        c.setAttribute('aria-checked', 'false');
      });
      el.classList.add('active');
      el.setAttribute('aria-checked', 'true');
      currentPlatform = name;
      document.getElementById('activePlatformName').textContent = name;
      document.getElementById('activePlatformSize').textContent = size;
      document.getElementById('activePlatformVersion').textContent = version;
      document.getElementById('downloadBtnLabel').textContent = `Download ${name} Package`;
    }

    function executeDownload() {
      const btn = document.getElementById('primaryDownloadBtn');
      const label = document.getElementById('downloadBtnLabel');
      btn.classList.add('downloading');
      label.textContent = `Preparing ${currentPlatform} bundle...`;

      setTimeout(() => {
        const mockData = {
          package: "NSBEMAPS-Campus-Bundle",
          version: "0.9.4",
          platform: currentPlatform,
          chapter: "NSBE RIT Chapter #103",
          university: "Rochester Institute of Technology",
          buildTimestamp: new Date().toISOString()
        };

        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(mockData, null, 2));
        const a = document.createElement('a');
        a.setAttribute("href", dataStr);
        a.setAttribute("download", `NSBEMAPS-RIT-${currentPlatform.replace(/\s+/g, '-')}.json`);
        document.body.appendChild(a);
        a.click();
        a.remove();

        btn.classList.remove('downloading');
        label.textContent = `Downloaded ${currentPlatform} Package`;
        setTimeout(() => {
          label.textContent = `Download ${currentPlatform} Package`;
        }, 2200);
      }, 400);
    }

    function selectSlot(el) {
      document.querySelectorAll('.slot-pill').forEach(s => {
        s.classList.remove('active');
        s.setAttribute('aria-checked', 'false');
      });
      el.classList.add('active');
      el.setAttribute('aria-checked', 'true');
    }

    function clearFormError() {
      const err = document.getElementById('formErrorMsg');
      if (err) err.style.display = 'none';
    }

    function confirmAppointment() {
      const name = document.getElementById('userName').value.trim();
      const email = document.getElementById('userEmail').value.trim();
      const err = document.getElementById('formErrorMsg');

      if (!name || name.length > 100 || !email || email.length > 254) {
        if (err) {
          err.style.display = 'block';
          err.textContent = "Please enter your name and RIT email address.";
        }
        return;
      }

      if (!/^[^\s@]+@rit\.edu$/i.test(email)) {
        if (err) {
          err.style.display = 'block';
          err.textContent = "Please enter a valid RIT email address.";
        }
        return;
      }

      clearFormError();
      const conf = 'NSBE-RIT-' + Math.floor(1000 + Math.random() * 9000);
      document.getElementById('reservationDetails').textContent = `Folio ID: ${conf} • Student: ${name} (${email})`;
      const card = document.getElementById('reservationNotice');
      card.style.display = 'block';
      setTimeout(() => card.classList.add('revealed'), 10);
    }

    /* ═══════════════════════════════════════════════════════════════
       MOTION + CHAPTER NAVIGATION
       ═══════════════════════════════════════════════════════════════ */
    (function () {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      /* ── Mark every section's parts for a staggered reveal ───────── */
      /* Done in JS so the markup stays clean and, more importantly, so the
         page renders fully visible if this script never runs. */
      document.querySelectorAll('.content-section').forEach(section => {
        const header = section.querySelector('.section-header');
        if (header) header.setAttribute('data-mask', '');

        const items = section.querySelectorAll(
          '.bento-card, .platform-card, .pipeline-step, .roster-card, .appointment-panel'
        );
        items.forEach((el, i) => {
          el.setAttribute('data-rise', '');
          /* 70ms between items: enough to read as a cascade, short enough
             that the last item is not left waiting. */
          el.style.setProperty('--rise-delay', Math.min(i * 70, 420) + 'ms');
        });
      });

      /* Only now hide them — after the attributes exist, in one paint. */
      document.documentElement.classList.add('js-motion');

      const revealer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          revealer.unobserve(entry.target);   /* reveal once, never replay */
        });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });

      const animated = [...document.querySelectorAll('[data-rise], [data-mask]')];

      /* Anything already on screen at load reveals straight away, on the
         next frame. Waiting for a scroll that never comes would leave the
         headline invisible; waiting out a 1.6s observer callback would
         leave the first screen blank while the reader is looking at it. */
      const onScreenAtLoad = animated.filter(el => {
        const r = el.getBoundingClientRect();
        return r.top < window.innerHeight && r.bottom > 0;
      });

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          onScreenAtLoad.forEach(el => el.classList.add('is-in'));
        });
      });

      /* Everything else waits for the scroll. */
      animated
        .filter(el => !onScreenAtLoad.includes(el))
        .forEach(el => revealer.observe(el));

      /* Safety net: if anything is still hidden after the reveal window,
         show it. A missing headline is far worse than a missed animation. */
      setTimeout(() => {
        animated.forEach(el => el.classList.add('is-in'));
      }, 3000);

      /* ── Chapter navigation: the nav reports where the reader is ── */
      const navLinks = [...document.querySelectorAll('.nav-pill-btn')]
        .filter(a => (a.getAttribute('href') || '').startsWith('#'));

      const sections = navLinks
        .map(a => document.querySelector(a.getAttribute('href')))
        .filter(Boolean);

      const progress = document.querySelector('.read-progress');

      function setCurrent(id) {
        navLinks.forEach(a => {
          const match = a.getAttribute('href') === '#' + id;
          /* aria-current carries the state; CSS reads it. No extra class,
             and a screen reader gets the same information as the eye. */
          if (match) a.setAttribute('aria-current', 'true');
          else a.removeAttribute('aria-current');
        });
      }

      /* The active chapter is the last one whose top has passed the
         reading line (a third down the viewport). Using scroll position
         rather than intersection avoids two sections both claiming the
         nav when one is short. */
      let ticking = false;
      function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const line = window.innerHeight / 3;
          const max = document.documentElement.scrollHeight - window.innerHeight;

          let current = null;
          for (const s of sections) {
            if (s.getBoundingClientRect().top <= line) current = s.id;
          }

          /* The last chapter is short enough that its top never crosses the
             reading line before the page runs out of scroll. Once the reader
             is at the bottom, they are in the last chapter by definition. */
          if (max > 0 && window.scrollY >= max - 2 && sections.length) {
            current = sections[sections.length - 1].id;
          }

          setCurrent(current);

          if (progress) {
            progress.style.setProperty('--progress', max > 0 ? window.scrollY / max : 0);
          }
          ticking = false;
        });
      }

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      onScroll();

      /* Anchor clicks: honour reduced-motion by jumping instead of gliding. */
      navLinks.forEach(a => {
        a.addEventListener('click', e => {
          const target = document.querySelector(a.getAttribute('href'));
          if (!target) return;
          e.preventDefault();
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          history.replaceState(null, '', a.getAttribute('href'));
        });
      });
    })();

    document.querySelectorAll('[data-reader]').forEach(button => {
      button.addEventListener('click', () => openReader(button.dataset.reader));
    });
    document.querySelectorAll('.platform-card').forEach(card => {
      const choose = () => selectPlatform(
        card, card.dataset.platform, card.dataset.size, card.dataset.version
      );
      card.addEventListener('click', choose);
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          choose();
        }
      });
    });
    document.querySelectorAll('.slot-pill').forEach(slot => {
      slot.addEventListener('click', () => selectSlot(slot));
      slot.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectSlot(slot);
        }
      });
    });
    document.getElementById('primaryDownloadBtn')?.addEventListener('click', executeDownload);
    document.getElementById('confirmApptBtn')?.addEventListener('click', confirmAppointment);
    ['userName', 'userEmail'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', clearFormError);
    });
    document.getElementById('articleReaderModal')?.addEventListener('click', closeReaderOnBackdrop);
    document.querySelectorAll('[data-close-reader]').forEach(button => {
      button.addEventListener('click', closeReader);
    });
