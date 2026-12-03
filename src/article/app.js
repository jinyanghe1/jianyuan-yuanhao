(function () {
  var bar = document.getElementById('progress-bar');
  var ticking = false;

  function update() {
    var doc = document.documentElement;
    var scrollable = doc.scrollHeight - window.innerHeight;
    var ratio = scrollable > 0 ? window.scrollY / scrollable : 0;
    bar.style.width = Math.max(0, Math.min(1, ratio)) * 100 + '%';
    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      window.requestAnimationFrame(update);
      ticking = true;
    }
  }, { passive: true });
  window.addEventListener('resize', update);
  update();

  var anchors = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  var sections = anchors
    .map(function (link) {
      return { link: link, target: document.querySelector(link.getAttribute('href')) };
    })
    .filter(function (item) { return item.target; });

  if ('IntersectionObserver' in window && sections.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        sections.forEach(function (item) {
          item.link.style.color = item.target === entry.target ? 'var(--accent)' : '';
          item.link.style.fontWeight = item.target === entry.target ? '600' : '';
        });
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    sections.forEach(function (item) { observer.observe(item.target); });
  }
})();
