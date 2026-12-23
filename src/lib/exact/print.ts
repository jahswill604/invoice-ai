// Safe area that fits on both A4 and US Letter, in CSS pixels, leaving room for a phone's own margins.
const PAGE_WIDTH = 720;
const PAGE_HEIGHT = 960;

// Shrinks the whole invoice until it fits on one page. Returns a function that undoes it.
export function fitToOnePage(doc: Document): () => void {
  const wrap = doc.querySelector<HTMLElement>('.wrap');
  if (!wrap) return () => {};
  const before = [doc.body.style.cssText, wrap.style.cssText];
  doc.body.style.cssText = 'margin:0;padding:0';
  wrap.style.cssText = `width:${PAGE_WIDTH}px;max-width:none;margin:0 auto`;
  const height = wrap.scrollHeight;
  if (height > PAGE_HEIGHT) wrap.style.zoom = String(PAGE_HEIGHT / height);
  return () => {
    doc.body.style.cssText = before[0];
    wrap.style.cssText = before[1];
  };
}

// Opens the invoice in its own tab and prints it. Falls back to the preview frame if the tab is blocked.
export function printInvoice(html: string, frame: HTMLIFrameElement | null): void {
  const view = window.open('', '_blank');
  if (!view) {
    const target = frame?.contentWindow;
    if (!target) return;
    const undo = fitToOnePage(target.document);
    target.print();
    // Some phones return from print() before the page is captured, so restore a little later.
    window.setTimeout(undo, 60_000);
    return;
  }
  view.document.write(html);
  view.document.close();
  // Fit again whenever this tab is printed, including from the browser's own menu.
  view.addEventListener('beforeprint', () => fitToOnePage(view.document));
  void view.document.fonts.ready.then(() => {
    fitToOnePage(view.document);
    view.print();
  });
}
