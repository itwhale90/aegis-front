const framed = window.frameElement?.id === 'battle-screen';
if (window === window.top && matchMedia('(pointer: coarse) and (max-width: 1100px), (any-pointer: coarse) and (max-width: 600px)').matches) {
  // Keep browser hit testing, gestures and modal dialogs in landscape coordinates.
  const screen = document.createElement('iframe');
  screen.id = 'battle-screen';
  screen.title = '아이기스 프론트 전장';
  const url = new URL(location.href);
  url.searchParams.set('screen', 'battle');
  screen.src = url;
  document.body.replaceChildren(screen);
} else {
  if (framed) {
    const base = document.createElement('base');
    base.target = '_top';
    document.head.append(base);
  }
  await import('./app.mjs');
}
