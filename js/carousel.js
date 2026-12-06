(function () {
  var tocObserver = null;
  var pageCache = new Map();
  var navToken = 0;

  function hydrateImage(img) {
    if (!img) return;
    var pendingSrc = img.getAttribute('data-src');
    if (pendingSrc && !img.getAttribute('src')) {
      img.setAttribute('src', pendingSrc);
      img.removeAttribute('data-src');
    }
  }

  function showSlide(carousel, nextIndex) {
    var images = carousel.querySelectorAll('.cw-carousel-image');
    var count = images.length;
    if (!count) return;
    var target = ((nextIndex % count) + count) % count;

    images.forEach(function (img, idx) {
      var active = idx === target;
      img.hidden = !active;
      if (active) {
        hydrateImage(img);
      }
    });

    var dots = carousel.querySelectorAll('.cw-carousel-dot');
    dots.forEach(function (dot, idx) {
      var active = idx === target;
      dot.classList.toggle('cw-carousel-dot--active', active);
      dot.setAttribute('aria-current', active ? 'true' : 'false');
    });

    carousel.setAttribute('data-active-index', String(target));
  }

  function initGraphs() {
    var stacks = document.querySelectorAll('.cw-tabbed-carousel');
    stacks.forEach(function (card) {
      var tabs = card.querySelectorAll('.cw-tabbed-carousel-tab');
      var panels = card.querySelectorAll('.cw-tabbed-carousel-panel');

      tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          var targetIdx = tab.getAttribute('data-tab-index');
          tabs.forEach(function (t) {
            var active = t.getAttribute('data-tab-index') === targetIdx;
            t.classList.toggle('cw-tabbed-carousel-tab--active', active);
            t.setAttribute('aria-selected', active ? 'true' : 'false');
          });
          panels.forEach(function (panel) {
            var active = panel.getAttribute('data-tab-panel') === targetIdx;
            panel.hidden = !active;
            if (active) {
              var carousel = panel.querySelector('.cw-carousel');
              if (carousel) {
                var currentIdx = parseInt(carousel.getAttribute('data-active-index') || '0', 10);
                showSlide(carousel, currentIdx);
              }
            }
          });
        });
      });

      var carousels = card.querySelectorAll('.cw-carousel');
      carousels.forEach(function (carousel) {
        var prevBtn = carousel.querySelector('.cw-carousel-arrow--previous');
        var nextBtn = carousel.querySelector('.cw-carousel-arrow--next');
        var dots = carousel.querySelectorAll('.cw-carousel-dot');

        if (prevBtn) {
          prevBtn.addEventListener('click', function () {
            var current = parseInt(carousel.getAttribute('data-active-index') || '0', 10);
            showSlide(carousel, current - 1);
          });
        }
        if (nextBtn) {
          nextBtn.addEventListener('click', function () {
            var current = parseInt(carousel.getAttribute('data-active-index') || '0', 10);
            showSlide(carousel, current + 1);
          });
        }
        dots.forEach(function (dot) {
          dot.addEventListener('click', function () {
            var idx = parseInt(dot.getAttribute('data-slide-index') || '0', 10);
            showSlide(carousel, idx);
          });
        });
      });
    });
  }

  function initTocScrollSpy() {
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }

    var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc-link'));
    if (!tocLinks.length) return;

    var linkById = new Map();
    var headings = [];

    tocLinks.forEach(function (link) {
      var href = link.getAttribute('href') || '';
      var hashIdx = href.indexOf('#');
      if (hashIdx === -1) return;
      var id = decodeURIComponent(href.slice(hashIdx + 1));
      var target = document.getElementById(id);
      if (target) {
        linkById.set(id, link);
        headings.push(target);
      }
    });

    if (!headings.length) return;

    function setActive(id) {
      tocLinks.forEach(function (l) {
        l.classList.remove('is-active');
      });
      var activeLink = linkById.get(id);
      if (activeLink) {
        activeLink.classList.add('is-active');
      }
    }

    var visible = new Set();
    tocObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            visible.add(entry.target.id);
          } else {
            visible.delete(entry.target.id);
          }
        });

        if (visible.size > 0) {
          for (var i = 0; i < headings.length; i++) {
            if (visible.has(headings[i].id)) {
              setActive(headings[i].id);
              break;
            }
          }
        } else {
          var scrollTop = window.scrollY + 80;
          var current = headings[0].id;
          for (var j = 0; j < headings.length; j++) {
            if (headings[j].offsetTop <= scrollTop) {
              current = headings[j].id;
            } else {
              break;
            }
          }
          setActive(current);
        }
      },
      {
        rootMargin: '-16px 0px -70% 0px',
        threshold: 0
      }
    );

    headings.forEach(function (h) {
      tocObserver.observe(h);
    });
  }

  function normalizePath(pathname) {
    return pathname.endsWith('/') ? pathname : pathname + '/';
  }

  function cacheKeyFor(url) {
    var u = new URL(url, window.location.href);
    return u.origin + normalizePath(u.pathname) + u.search;
  }

  function fetchPageHtml(url) {
    var key = cacheKeyFor(url);
    if (pageCache.has(key)) {
      return pageCache.get(key);
    }
    var req = fetch(url, { credentials: 'same-origin' })
      .then(function (resp) {
        if (!resp.ok) {
          throw new Error('HTTP ' + resp.status);
        }
        return resp.text();
      })
      .catch(function (err) {
        pageCache.delete(key);
        throw err;
      });
    pageCache.set(key, req);
    return req;
  }

  function updateSidebarActive(targetPathname) {
    var normTarget = normalizePath(targetPathname);
    var links = document.querySelectorAll('.sidebar-left a');
    links.forEach(function (link) {
      var linkPath = normalizePath(new URL(link.href, window.location.href).pathname);
      link.classList.toggle('is-active', linkPath === normTarget);
    });
  }

  function navigate(url, pushState) {
    var targetUrl = new URL(url, window.location.href);
    var token = ++navToken;

    fetchPageHtml(targetUrl.href)
      .then(function (html) {
        if (token !== navToken) return;

        var nextDoc = new DOMParser().parseFromString(html, 'text/html');
        var nextMain = nextDoc.querySelector('.main-content');
        var nextRight = nextDoc.querySelector('.sidebar-right');
        var currentMain = document.querySelector('.main-content');
        var currentRight = document.querySelector('.sidebar-right');

        if (!nextMain || !nextRight || !currentMain || !currentRight) {
          window.location.href = targetUrl.href;
          return;
        }

        document.title = nextDoc.title || document.title;
        currentMain.innerHTML = nextMain.innerHTML;
        currentRight.innerHTML = nextRight.innerHTML;
        updateSidebarActive(targetUrl.pathname);

        if (pushState) {
          history.pushState({ url: targetUrl.href }, '', targetUrl.href);
        }

        initGraphs();
        initTocScrollSpy();

        if (targetUrl.hash) {
          var anchor = document.getElementById(decodeURIComponent(targetUrl.hash.slice(1)));
          if (anchor) {
            anchor.scrollIntoView();
            return;
          }
        }
        window.scrollTo(0, 0);
      })
      .catch(function () {
        if (token !== navToken) return;
        window.location.href = targetUrl.href;
      });
  }

  function isSameOriginNavLink(a) {
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return null;
    var url;
    try {
      url = new URL(a.href, window.location.href);
    } catch (_) {
      return null;
    }
    if (url.origin !== window.location.origin) return null;
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url;
  }

  function initNavigation() {
    history.replaceState({ url: window.location.href }, '', window.location.href);

    function prefetchFromEvent(e) {
      if (!e.target || typeof e.target.closest !== 'function') return;
      var a = e.target.closest('.sidebar-left a, .post-card-title a, .read-more-link');
      var url = isSameOriginNavLink(a);
      if (url && normalizePath(url.pathname) !== normalizePath(window.location.pathname)) {
        fetchPageHtml(url.href).catch(function () {});
      }
    }

    document.addEventListener('pointerenter', prefetchFromEvent, true);
    document.addEventListener('focusin', prefetchFromEvent);

    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      if (!e.target || typeof e.target.closest !== 'function') return;
      var a = e.target.closest('a[href]');
      var targetUrl = isSameOriginNavLink(a);
      if (!targetUrl) return;

      if (normalizePath(targetUrl.pathname) === normalizePath(window.location.pathname)) {
        if (targetUrl.hash) {
          return;
        }
        e.preventDefault();
        window.scrollTo(0, 0);
        return;
      }

      e.preventDefault();
      navigate(targetUrl.href, true);
    });

    window.addEventListener('popstate', function () {
      navigate(window.location.href, false);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initGraphs();
    initTocScrollSpy();
    initNavigation();
  });
})();
