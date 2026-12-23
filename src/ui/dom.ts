type Child = Node | string | null | undefined | false;
/** Tiny element builder; text always goes in as text nodes, never as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  return node;
}
export const arabicNumber = (n: number, digits = 0) => n.toLocaleString('ar-OM-u-nu-arab', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const setText = (node: HTMLElement, text: string) => { if (node.textContent !== text) node.textContent = text; };
