(function () {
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
    var observer = new IntersectionObserver(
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
      observer.observe(h);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initGraphs();
    initTocScrollSpy();
  });
})();
