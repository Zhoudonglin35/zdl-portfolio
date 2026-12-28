// This local prototype compares two button rules against one departure event.
// It never connects to a robot or records interactions.
(() => {
  'use strict';
  const trigger = document.getElementById('show-departure');
  const dialog = document.getElementById('departure');
  if (!trigger || !dialog?.showModal) return;
  const slider = dialog.querySelector('input');
  const play = dialog.querySelector('.dp-play');
  const clock = dialog.querySelector('.dp-clock b');
  const status = dialog.querySelector('[role="status"]');
  const cards = [...dialog.querySelectorAll('.dp-card')];
  const end = Number(slider.max);
  const step = Number(slider.step);
  let frame = 0, ms = 0, confirmed;

  function render(value) {
    ms = Math.max(0, Math.min(value, end));
    const tick = Math.floor(ms / step) * step;
    slider.value = tick;
    const seconds = (tick / 1000).toFixed(1);
    clock.textContent = seconds;
    slider.setAttribute('aria-valuetext', seconds + ' 秒');
    slider.style.setProperty('--played', tick / end * 100 + '%');
    const arrived = ms === end;
    if (confirmed === arrived) return;
    confirmed = arrived;
    status.textContent = arrived ? '已收到 Ani 的出发确认' : '等待 Ani 回应';
    cards[0].querySelector('strong').textContent = arrived ? '已出发' : '指令已发送';
    cards[1].querySelector('strong').textContent = arrived ? '已出发' : '等待回应';
    cards[1].querySelector('small').textContent = arrived ? '客厅 → 书房' : '已发送「去书房」。';
    cards[1].querySelector('.dp-action').textContent = arrived ? '暂停' : '取消';
    dialog.classList.toggle('dp-confirmed', arrived);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = ms === end ? '重新播放' : '继续播放';
  }
  function start() {
    if (ms === end) render(0);
    const origin = performance.now() - ms;
    play.textContent = '暂停演示';
    function update() {
      render(performance.now() - origin);
      if (ms === end) stop();
      else frame = requestAnimationFrame(update);
    }
    update();
  }
  trigger.addEventListener('click', () => {
    render(0);
    dialog.showModal();
    start();
  });
  play.addEventListener('click', () => frame ? stop() : start());
  slider.addEventListener('pointerdown', stop);
  slider.addEventListener('input', () => { render(slider.valueAsNumber); stop(); });
  dialog.querySelector('.dp-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden && frame) stop(); });
  trigger.hidden = false;
})();
