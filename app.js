(function () {
      const grid = document.getElementById('product-grid');
      const prevBtn = document.getElementById('carousel-prev');
      const nextBtn = document.getElementById('carousel-next');
      if (!grid || !prevBtn || !nextBtn) return;

      // Animate the cards from their old positions to their new grid positions.
      function moveCards(update) {
        const cards = [...grid.querySelectorAll('.product-card')];
        const before = new Map(cards.map(card => [card, card.getBoundingClientRect()]));

        update();

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        grid.querySelectorAll('.product-card').forEach(card => {
          const oldRect = before.get(card);
          if (!oldRect) return;
          const newRect = card.getBoundingClientRect();
          const deltaX = oldRect.left - newRect.left;
          const deltaY = oldRect.top - newRect.top;
          if (!deltaX && !deltaY) return;

          card.animate(
            [
              { transform: `translate(${deltaX}px, ${deltaY}px)` },
              { transform: 'translate(0, 0)' }
            ],
            { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        });
      }

      nextBtn.addEventListener('click', () => {
        const first = grid.querySelector('.product-card');
        if (first) moveCards(() => grid.appendChild(first));
      });

      prevBtn.addEventListener('click', () => {
        const cards = grid.querySelectorAll('.product-card');
        if (cards.length > 1) moveCards(() => grid.insertBefore(cards[cards.length - 1], cards[0]));
      });
    })();

(function () {
      const indicator = document.querySelector('.nav-indicator');
      if (!indicator) return;
      const nav = indicator.closest('nav');
      if (!nav) return;
      const links = nav.querySelectorAll('a');

      function setActive(link) {
        links.forEach(function (l) {
          var s = l.querySelector('span');
          if (s) s.style.color = '#000';
        });
        var s = link.querySelector('span');
        if (s) s.style.color = '#fff';
        var rect = link.getBoundingClientRect();
        var navRect = nav.getBoundingClientRect();
        indicator.style.width = rect.width + 'px';
        indicator.style.height = rect.height + 'px';
        indicator.style.transform = 'translate(' + (rect.left - navRect.left) + 'px, ' + (rect.top - navRect.top) + 'px)';
        indicator.style.backgroundColor = '#16141F';
      }

      links.forEach(function (link) {
        link.addEventListener('mouseenter', function () {
          setActive(link);
        });
      });

      nav.addEventListener('mouseleave', function () {
        if (links.length) setActive(links[0]);
      });

      if (links.length) setActive(links[0]);
    })();
