(() => {
  'use strict';

  const tabletView = 'tablet';
  if (new URLSearchParams(location.search).get('view') !== tabletView) return;

  const script = document.currentScript;
  const game = script.dataset.game;
  const styles = document.createElement('link');
  styles.rel = 'stylesheet';
  styles.href = new URL(game + '.css', script.src).href;
  styles.setAttribute('blocking', 'render');
  document.head.append(styles);

  document.addEventListener('DOMContentLoaded', () => {
    const back = document.querySelector('a.back');
    back.href = new URL('index.html', script.src).href;
    back.querySelector('span').textContent = '平板大厅';
    back.setAttribute('aria-label', '返回平板大厅');
    document.title += ' · 平板版';

    if (game === 'gravity-ring') {
      document.getElementById('controls').append(document.getElementById('accelerate'));

      const speedRow = document.createElement('div');
      speedRow.className = 'pause-speed';
      const speedLabel = document.createElement('span');
      speedLabel.textContent = '来词速度';
      speedRow.append(speedLabel, document.getElementById('game-speed'));
      document.getElementById('continue').before(speedRow);
      return;
    }

    const sister = document.querySelector('a.sister');
    const sisterUrl = new URL(sister.href);
    sisterUrl.searchParams.set('view', tabletView);
    sister.href = sisterUrl.href;
    sister.setAttribute('aria-label', '打开平板版六角引力环');

    const actions = document.createElement('div');
    actions.className = 'tablet-star-actions';
    const response = document.getElementById('response');
    response.before(actions);
    actions.append(document.querySelector('.sound-tools'), response);

    const hintText = document.createElement('span');
    hintText.textContent = '拼写';
    document.getElementById('hint').append(hintText);
  });
})();
