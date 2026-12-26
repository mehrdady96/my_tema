type Child = Node | string;

/** Small helper: el("p", "note", "text") makes <p class="note">text</p>. Text is always safe. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", ...children: Child[]) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

export const ui = () => document.querySelector<HTMLElement>("#ui")!;

/** Shows a screen with one main button and waits until it is pressed. */
export function showUntilPressed(screen: HTMLElement, button: HTMLButtonElement): Promise<void> {
  ui().replaceChildren(screen);
  button.focus({ preventScroll: true });
  return new Promise((resolve) => {
    button.addEventListener("click", () => {
      screen.remove();
      resolve();
    }, { once: true });
  });
}
