/**
 * What the app does inside a page it tries out. This function is sent into the page as text, so it can use nothing from
 * outside itself. It runs in a world of its own: the page's code can neither see nor replace it.
 */
export type Act = { do: 'type'; text: string; field: string } | { do: 'click'; name: string } | { do: 'see'; text: string };

/** 'ok', 'absent' for text that is not there, or why it could not be done. */
export type Done = 'ok' | 'absent' | 'missing' | 'unclear' | 'blocked';

export function hands(act: Act): Done {
  type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  const plain = (text: string) => text.normalize('NFKC').replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/(?<=\d),(?=\d{3})/g, '').replace(/[‘’]/g, "'").replace(/[“”„]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
  /** Without signs around it, so that "Add" also finds "➕ Add". */
  const bare = (text: string) => plain(text).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const shown = (e: Element) => e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length > 0;
  const labelled = (e: Element) => (e.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => (id && document.getElementById(id)?.textContent) || '').join(' ');
  const labels = (e: Element) => [...((e as Field).labels ?? [])].map((l) => l.innerText);
  const choose = (all: Element[], names: (e: Element) => (string | null | undefined)[], wanted: string): Element[] => {
    const ways = [
      (n: string) => plain(n) === plain(wanted),
      (n: string) => bare(wanted) !== '' && bare(n) === bare(wanted),
      (n: string) => bare(wanted) !== '' && ` ${bare(n)} `.includes(` ${bare(wanted)} `),
    ];
    for (const fits of ways) {
      const found = all.filter((e) => names(e).some((n) => n && fits(n)));
      if (found.length) return found;
    }
    return [];
  };
  /** Two forms may both have an "Amount". As a person would, take the one where you just typed. */
  const nearest = (found: Element[]) => {
    if (found.length < 2) return found;
    for (let place = document.activeElement; place && place !== document.body; place = place.parentElement) {
      const here = found.filter((e) => place?.contains(e));
      if (here.length) return here;
    }
    return found;
  };
  const reachable = (e: Element) => {
    e.scrollIntoView({ block: 'center', behavior: 'instant' });
    const { left, top, width, height } = e.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return Boolean(hit && (e.contains(hit) || hit.contains(e) || [...((e as Field).labels ?? [])].some((l) => l.contains(hit))));
  };

  const fields = [...document.querySelectorAll<Field>('input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=file], [type=hidden]), textarea, select')].filter(shown);
  /** What was typed here proves nothing by itself. Opening the page again empties this list, so then it does. */
  const memory = globalThis as { typed?: WeakSet<Element> };
  const typed = (memory.typed ??= new WeakSet());

  if (act.do === 'see') {
    const text = plain([document.body.innerText, ...fields.filter((e) => !typed.has(e)).map((e) => e.value)].join('\n'));
    const wanted = plain(act.text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![\\p{L}\\p{N}])${wanted}(?![\\p{L}\\p{N}])`, 'u').test(text) ? 'ok' : 'absent';
  }

  if (act.do === 'click') {
    const boxes = [...document.querySelectorAll<HTMLInputElement>('input[type=checkbox], input[type=radio]')].filter((e) => shown(e) || [...(e.labels ?? [])].some(shown));
    const buttons = [...document.querySelectorAll('button, a[href], summary, input[type=button], input[type=submit], input[type=reset], [role=button], [role=tab], [role=option], [role=radio], [role=checkbox], [role=switch], [role=link], [role=menuitem], [onclick]')].filter(shown);
    const found = nearest(choose([...buttons, ...boxes], (e) => [e.getAttribute('aria-label'), labelled(e), (e as HTMLElement).innerText, e.getAttribute('title'), ...labels(e), /^(button|submit|reset)$/.test((e as Field).type) ? (e as Field).value : ''], act.name));
    if (found.length !== 1) return found.length ? 'unclear' : 'missing';
    const target = found[0] as HTMLInputElement;
    const pressed = shown(target) ? target : ([...(target.labels ?? [])].find(shown) as HTMLElement);
    if (target.disabled || target.getAttribute('aria-disabled') === 'true' || !reachable(pressed)) return 'blocked';
    // A field that the steps forgot, not a fault of the page.
    if (target.type === 'submit' && target.form && !target.form.noValidate && !target.form.checkValidity()) return 'blocked';
    if (/^(button|a|input)$/i.test(target.tagName)) target.focus();
    pressed.click();
    return 'ok';
  }

  const found = nearest(choose(fields, (e) => [e.getAttribute('aria-label'), labelled(e), ...labels(e), e.getAttribute('placeholder')], act.field));
  if (found.length !== 1) return found.length ? 'unclear' : 'missing';
  const field = found[0] as Field;
  if (field.disabled || (field as HTMLInputElement).readOnly || !reachable(field)) return 'blocked';
  let value = act.text;
  if (field instanceof HTMLSelectElement) {
    const option = [...field.options].find((o) => plain(o.text) === plain(act.text)) ?? [...field.options].find((o) => o.value === act.text);
    if (!option) return 'missing';
    value = option.value;
  }
  field.focus();
  typed.add(field);
  // The page may watch its own value property, as some libraries do, so the browser's own setter is used.
  const kind = field instanceof HTMLSelectElement ? HTMLSelectElement : field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(kind.prototype, 'value')?.set?.call(field, value);
  // For example a word in a number field, or a date written another way.
  if (field.value !== value) return 'blocked';
  field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
  field.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
  return 'ok';
}
