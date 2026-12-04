/**
 * The DOM half of keeping a SkeletonReveal pane that has stopped being the content on screen out
 * of the page's forms, which every renderer shares. React Fuse's `PaneExclusion` and fuse-effect's
 * leaving pane mount call these.
 */
import { isShadowRoot } from "../dom-node";

/** The native radios. HTML matches the `type` attribute without regard to case. */
const RADIOS = 'input[type="radio"]';

/**
 * The listed form controls other than radios, which `RadioIsolation` moves. A listed control
 * takes a form owner and so a `form` attribute.
 */
const LISTED_CONTROLS = 'button, fieldset, input:not([type="radio"]), object, output, select, textarea';

/**
 * Sets `form=""` on every listed control under `fieldset` but its radios. A control whose `form`
 * names no form has no form owner, so it is neither submitted nor validated, nor any form's
 * default button. A leaving pane never comes back, so nothing restores the attribute.
 *
 * @param fieldset - The leaving pane's fieldset.
 */
export function detachListedControls(fieldset: HTMLFieldSetElement): void {
  for (const control of fieldset.querySelectorAll(LISTED_CONTROLS)) control.setAttribute("form", "");
}

/** How many private radio forms this module has made, which numbers the next one's id. */
let radioForms = 0;

/** A private radio form, with the id its radios name. */
type PrivateRadioForm = { readonly element: HTMLFormElement; readonly id: string };

/**
 * Makes an empty form that nobody sees or submits, with an id no other element in `fieldset`'s
 * tree has, and appends it to that tree, which is the shadow root that holds `fieldset` or else the
 * document's body. The id is kept beside the form because a radio named `id` that the form owns
 * would shadow `form.id`.
 */
function privateRadioForm(fieldset: HTMLFieldSetElement): PrivateRadioForm {
  const { ownerDocument } = fieldset;
  const root = fieldset.getRootNode();
  const shadow = isShadowRoot(root) ? root : null;
  let id: string;
  do {
    radioForms += 1;
    id = `fuse-skeleton-reveal-radios-${radioForms}`;
  } while ((shadow ?? ownerDocument).getElementById(id) !== null);
  const form = ownerDocument.createElement("form");
  form.id = id;
  form.hidden = true;
  // An author rule such as `form { display: grid }` would otherwise give it a box.
  form.style.display = "none";
  form.setAttribute("aria-hidden", "true");
  // A `dialog` form outside a dialog submits nowhere, and the listener also cancels the submit
  // event that `requestSubmit()` fires, so a consumer's autosave on a leaving radio never navigates.
  form.method = "dialog";
  form.addEventListener("submit", (event) => event.preventDefault());
  (shadow ?? ownerDocument.body).append(form);
  return { element: form, id };
}

/**
 * Moves a leaving pane's native radios into groups of their own. Radios share a group only when
 * they share a tree, a name and a form owner, and a `form` attribute makes the form with that id
 * in the radio's tree the owner. So for each form owner the pane's radios have, none included, it
 * makes one private form and points those radios at it. Radios that shared a group still share
 * one, apart from the rest of the page, and they keep their `name`, so author styles still match.
 * A mutation observer on the fieldset moves radios that mount in the pane later.
 *
 * The radios are still connected when the pane goes, and removing the private forms would put them
 * back in a live group. So `release` unchecks them first, which fires no event. A pane that was
 * about to leave and stays calls `restore` instead, which puts each radio back in its own group.
 */
export class RadioIsolation {
  /** The leaving pane's fieldset, from the moment it starts leaving. */
  private fieldset: HTMLFieldSetElement | null = null;
  /** The private form for each form owner the pane's radios had, with `null` for none. */
  private readonly forms = new Map<HTMLFormElement | null, PrivateRadioForm>();
  /** The `form` attribute each moved radio had before it moved, `null` for none. */
  private readonly owners = new Map<HTMLInputElement, string | null>();
  private observer: MutationObserver | null = null;

  /**
   * Starts isolating the radios under `fieldset`. A second call does nothing.
   *
   * @param fieldset - The leaving pane's fieldset.
   */
  start(fieldset: HTMLFieldSetElement): void {
    if (this.fieldset !== null) return;
    this.fieldset = fieldset;
    this.claim(fieldset);
    this.observer = new MutationObserver(() => this.claim(fieldset));
    this.observer.observe(fieldset, { childList: true, subtree: true });
  }

  /** Unchecks the isolated radios and removes the private forms, as the pane goes. */
  release(): void {
    this.observer?.disconnect();
    if (this.fieldset !== null && this.forms.size > 0) {
      for (const radio of this.fieldset.querySelectorAll<HTMLInputElement>(RADIOS)) radio.checked = false;
    }
    this.removeForms();
  }

  /**
   * Puts each moved radio back under the `form` attribute it had and removes the private forms,
   * for a pane that stays. Its radios keep their checked state. `start` may then run again.
   */
  restore(): void {
    this.observer?.disconnect();
    this.observer = null;
    for (const [radio, owner] of this.owners) {
      if (owner === null) radio.removeAttribute("form");
      else radio.setAttribute("form", owner);
    }
    this.owners.clear();
    this.removeForms();
    this.fieldset = null;
  }

  private removeForms(): void {
    // A radio named `remove` that the form owns shadows `form.remove`.
    for (const { element } of this.forms.values()) Element.prototype.remove.call(element);
    this.forms.clear();
  }

  /** Points each radio in `fieldset` that has not moved yet at the private form for its form owner. */
  private claim(fieldset: HTMLFieldSetElement): void {
    const moved = new Set([...this.forms.values()].map(({ element }) => element));
    for (const radio of fieldset.querySelectorAll<HTMLInputElement>(RADIOS)) {
      const owner = radio.form;
      if (owner !== null && moved.has(owner)) continue;
      let form = this.forms.get(owner);
      if (form === undefined) {
        form = privateRadioForm(fieldset);
        this.forms.set(owner, form);
        moved.add(form.element);
      }
      if (!this.owners.has(radio)) this.owners.set(radio, radio.getAttribute("form"));
      radio.setAttribute("form", form.id);
    }
  }
}
