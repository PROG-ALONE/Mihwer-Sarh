export type ElementOptions = {
  className?: string;
  text?: string;
  attrs?: Record<string, string | number | boolean | null | undefined>;
  dataset?: Record<string, string>;
};

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: ElementOptions = {},
  children: Array<Node | string> = []
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = options.text;
  for (const [name, value] of Object.entries(options.attrs ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    node.setAttribute(name, value === true ? "" : String(value));
  }
  for (const [name, value] of Object.entries(options.dataset ?? {})) node.dataset[name] = value;
  for (const child of children) node.append(child);
  return node;
}

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function button(options: {
  label: string;
  variant?: ButtonVariant;
  type?: "button" | "submit";
  disabled?: boolean;
  ariaLabel?: string;
  onClick?: (event: MouseEvent) => void;
}): HTMLButtonElement {
  const node = el("button", {
    className: `mihwar-button mihwar-button--${options.variant ?? "secondary"}`,
    text: options.label,
    attrs: {
      type: options.type ?? "button",
      disabled: options.disabled ?? false,
      "aria-label": options.ariaLabel
    }
  });
  if (options.onClick) node.addEventListener("click", options.onClick);
  return node;
}

export function field(options: {
  label: string;
  control: HTMLElement;
  hint?: string;
  error?: string;
  id?: string;
}): HTMLElement {
  const id = options.id ?? options.control.id;
  if (id && !options.control.id) options.control.id = id;
  const hintId = options.hint ? `${id ?? "field"}-hint` : null;
  const errorId = options.error ? `${id ?? "field"}-error` : null;
  if (options.control instanceof HTMLInputElement || options.control instanceof HTMLTextAreaElement ||
      options.control instanceof HTMLSelectElement) {
    if (hintId) options.control.setAttribute("aria-describedby", [hintId, errorId].filter(Boolean).join(" "));
    if (options.error) options.control.setAttribute("aria-invalid", "true");
  }
  const children: Array<Node | string> = [
    el("span", { className: "mihwar-field__label", text: options.label }),
    options.control
  ];
  if (options.hint && hintId) children.push(el("small", { className: "mihwar-field__hint", text: options.hint, attrs: { id: hintId } }));
  if (options.error && errorId) children.push(el("small", { className: "mihwar-field__error", text: options.error, attrs: { id: errorId, role: "alert" } }));
  return el("label", { className: "mihwar-field", attrs: { for: id } }, children);
}

export function dialog(options: {
  title: string;
  content: Node | string;
  onClose?: () => void;
}): { element: HTMLDialogElement; open: () => void; close: () => void } {
  const title = el("h2", { className: "mihwar-dialog__title", text: options.title });
  const closeButton = button({
    label: "×",
    variant: "ghost",
    ariaLabel: "إغلاق",
    onClick: () => element.close()
  });
  const body = el("div", { className: "mihwar-dialog__body" });
  if (typeof options.content === "string") body.textContent = options.content;
  else body.append(options.content);
  const element = el("dialog", { className: "mihwar-dialog" }, [
    el("header", { className: "mihwar-dialog__head" }, [title, closeButton]),
    body
  ]);
  element.addEventListener("close", () => options.onClose?.());
  return {
    element,
    open: () => element.showModal(),
    close: () => element.close()
  };
}

export function toast(message: string, kind: "success" | "error" | "info" = "info", root: HTMLElement = document.body): void {
  let region = root.querySelector<HTMLElement>("[data-mihwar-toasts]");
  if (!region) {
    region = el("div", { className: "mihwar-toasts", dataset: { mihwarToasts: "" }, attrs: { "aria-live": "polite", "aria-atomic": "false" } });
    root.append(region);
  }
  const node = el("div", { className: `mihwar-toast mihwar-toast--${kind}`, text: message, attrs: { role: "status" } });
  region.append(node);
  setTimeout(() => node.remove(), 4500);
}

export function emptyState(options: { title: string; description?: string; action?: HTMLElement }): HTMLElement {
  return el("section", { className: "mihwar-empty" }, [
    el("h2", { className: "mihwar-empty__title", text: options.title }),
    ...(options.description ? [el("p", { className: "mihwar-empty__description", text: options.description })] : []),
    ...(options.action ? [options.action] : [])
  ]);
}

export function skeleton(options: { lines?: number; label?: string } = {}): HTMLElement {
  const node = el("div", { className: "mihwar-skeleton", attrs: { role: "status", "aria-label": options.label ?? "جارٍ التحميل" } });
  for (let i = 0; i < (options.lines ?? 3); i += 1) node.append(el("span", { className: "mihwar-skeleton__line" }));
  return node;
}

export function errorState(options: { message: string; retry?: () => void; retryLabel?: string }): HTMLElement {
  const children: Array<Node | string> = [el("p", { className: "mihwar-error__message", text: options.message })];
  if (options.retry) children.push(button({ label: options.retryLabel ?? "إعادة المحاولة", onClick: options.retry }));
  return el("section", { className: "mihwar-error", attrs: { role: "alert" } }, children);
}

export function segmentedControl(options: {
  label: string;
  items: Array<{ value: string; label: string }>;
  selected: string;
  onChange: (value: string) => void;
}): HTMLElement {
  const group = el("div", { className: "mihwar-segmented", attrs: { role: "group", "aria-label": options.label } });
  for (const item of options.items) {
    const active = item.value === options.selected;
    const node = button({
      label: item.label,
      variant: active ? "primary" : "ghost",
      onClick: () => options.onChange(item.value)
    });
    node.classList.add("mihwar-segmented__item");
    node.setAttribute("aria-pressed", String(active));
    node.dataset.value = item.value;
    group.append(node);
  }
  return group;
}

export function card(options: { title?: string; subtitle?: string; content: Node | string; className?: string }): HTMLElement {
  const children: Array<Node | string> = [];
  if (options.title) children.push(el("h3", { className: "mihwar-card__title", text: options.title }));
  if (options.subtitle) children.push(el("p", { className: "mihwar-card__subtitle", text: options.subtitle }));
  children.push(typeof options.content === "string" ? el("p", { text: options.content }) : options.content);
  return el("section", { className: `mihwar-card ${options.className ?? ""}`.trim() }, children);
}

export function listRow(options: {
  primary: string;
  meta?: string;
  checked?: boolean;
  onToggle?: (checked: boolean) => void;
  actions?: HTMLElement[];
}): HTMLElement {
  const checkbox = el("input", { className: "mihwar-list-row__check", attrs: { type: "checkbox", checked: options.checked ?? false } });
  if (options.onToggle) {
    checkbox.addEventListener("change", () => options.onToggle?.(checkbox.checked));
  }
  return el("div", { className: "mihwar-list-row" }, [
    checkbox,
    el("div", { className: "mihwar-list-row__text" }, [
      el("span", { className: "mihwar-list-row__primary", text: options.primary }),
      ...(options.meta ? [el("small", { className: "mihwar-list-row__meta", text: options.meta })] : [])
    ]),
    ...(options.actions ? [el("div", { className: "mihwar-list-row__actions" }, options.actions)] : [])
  ]);
}
