import { turnCatalog } from "./your-turn-catalog.js";
import { ELECTRIC_IMPACT } from "./your-turn-themes.js";

type Category = typeof turnCatalog[number]["category"];
const groups: Category[] = ["general", "classes", "elements", "alignments", "badges"];

function searchable(value: string): string {
  return value.normalize("NFKD").toLowerCase().replace(/\p{M}|['’]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** All controls and listeners belong to this editor. Only an explicit choice updates its draft. */
export function bindStyleBrowser(
  form: HTMLElement, assetUrl: (path: string) => string, label: (key: string) => string, onChange: () => void,
): void {
  const field = form.querySelector<HTMLInputElement>("[name=yourTurnStyle]")!;
  const settings = form.querySelector<HTMLElement>(".astillon-yt-settings")!;
  const picker = form.querySelector<HTMLElement>(".astillon-yt-picker")!;
  const current = picker.querySelector<HTMLElement>(".yt-current")!;
  const browse = picker.querySelector<HTMLButtonElement>(".yt-browse")!;
  const library = picker.querySelector<HTMLElement>(".yt-library")!;
  const search = library.querySelector<HTMLInputElement>("input[type=search]")!;
  const status = library.querySelector<HTMLElement>("[role=status]")!;
  const categories = library.querySelector<HTMLElement>(".yt-categories")!;
  const results = library.querySelector<HTMLElement>(".yt-results")!;
  const empty = library.querySelector<HTMLElement>(".yt-empty")!;
  const inherit = library.querySelector<HTMLButtonElement>(".yt-inherit");
  const doc = form.ownerDocument;
  const groupName = (group: Category) => label(group === "badges" ? "BannermanesBadges" : `Categories.${group}`);
  const thumbnail = (id: string) => assetUrl(`thumbnails/${id}.webp`);
  const styleName = (id: string) => label(`Styles.${id}`);
  let category: Category | "all" = "all";
  let options: HTMLButtonElement[] = [];

  // A missing illustration must never remove the text choice or trigger an animation load.
  picker.addEventListener("error", event => {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }, true);

  function updateSelection() {
    const id = field.value || field.dataset.base || ELECTRIC_IMPACT;
    const image = current.querySelector("img")!;
    image.hidden = false;
    image.src = thumbnail(id);
    current.querySelector("strong")!.textContent = styleName(id);
    const group = turnCatalog.find(item => item.id === id)?.category ?? "general";
    current.querySelector("small")!.textContent = field.value ? groupName(group) : label("InheritStyle");
    inherit?.setAttribute("aria-pressed", String(!field.value));
    for (const button of options) button.setAttribute("aria-pressed", String(field.value === button.value));
    setTabStop(options.find(button => button.value === id) ?? options[0]);
  }

  function choose(id: string) {
    if (id === field.value) return;
    field.value = id;
    updateSelection();
    onChange();
  }

  function setTabStop(target?: HTMLButtonElement) {
    for (const button of options) button.tabIndex = button === target ? 0 : -1;
  }

  function createLibrary() {
    const entries = [
      { id: ELECTRIC_IMPACT, category: "general" as const, title: "Electric Impact", keywords: "" },
      ...turnCatalog,
    ].map(entry => {
      const name = styleName(entry.id);
      const terms = searchable([name, entry.id, entry.title, groupName(entry.category), entry.keywords].join(" "));
      return { ...entry, name, terms };
    });
    const filters = (["all", ...groups] as const).map(key => {
      const button = doc.createElement("button");
      button.type = "button";
      button.value = key;
      button.textContent = label(`Categories.${key}`);
      button.addEventListener("click", () => { category = key; filter(); });
      categories.append(button);
      return button;
    });

    const sections = groups.map(group => {
      const section = doc.createElement("section");
      const title = doc.createElement("strong");
      const grid = doc.createElement("div");
      grid.className = "yt-options";
      grid.setAttribute("role", "group");
      grid.setAttribute("aria-label", groupName(group));
      section.append(title, grid);
      results.append(section);
      const members = entries.filter(entry => entry.category === group);
      // Keep the classic alignment rows and Electric Impact first in General.
      if (group === "classes" || group === "badges") members.sort((a, b) => a.name.localeCompare(b.name));
      const choices = members.map(({ id, name, terms }) => {
        const button = doc.createElement("button");
        button.type = "button";
        button.value = id;
        button.title = name;
        button.setAttribute("aria-label", name);
        button.setAttribute("aria-pressed", String(field.value === id));
        const image = doc.createElement("img");
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.width = image.height = 80;
        const caption = doc.createElement("span");
        caption.textContent = name.split(" — ")[0];
        button.append(image, caption);
        button.addEventListener("click", () => choose(id));
        grid.append(button);
        return { button, image, terms };
      });
      return { section, title, choices, group };
    });

    function filter(revealSelection = false) {
      const words = searchable(search.value).split(" ");
      for (const button of filters) button.setAttribute("aria-pressed", String(category === button.value));
      options = [];
      for (const { section, title, choices, group } of sections) {
        const start = options.length;
        for (const { button, image, terms } of choices) {
          button.hidden = (category !== "all" && category !== group) || !words.every(word => terms.includes(word));
          if (button.hidden) continue;
          if (!image.hasAttribute("src")) image.src = thumbnail(button.value);
          options.push(button);
        }
        section.hidden = start === options.length;
        title.textContent = `${groupName(group)} · ${options.length - start}`;
      }
      status.textContent = `${options.length} / ${entries.length}`;
      empty.hidden = options.length !== 0;
      results.hidden = !empty.hidden;
      const id = field.value || field.dataset.base;
      const selected = revealSelection ? options.find(button => button.value === id) : undefined;
      setTabStop(selected ?? options[0]);
      results.scrollTop = selected ? Math.max(0, selected.offsetTop - 36) : 0;
    }

    search.addEventListener("input", () => filter());
    empty.querySelector("button")!.addEventListener("click", () => {
      search.value = "";
      category = "all";
      filter();
      search.focus();
    });
    filter(true);
  }

  function toggleLibrary() {
    const opening = library.hidden;
    library.hidden = !opening;
    settings.hidden = opening;
    browse.setAttribute("aria-expanded", String(opening));
    browse.textContent = label(opening ? "BackToSettings" : "BrowseStyles");
    if (opening && !categories.childElementCount) createLibrary();
    form.scrollTop = 0;
    (opening ? search : browse).focus({ preventScroll: true });
  }

  browse.addEventListener("click", toggleLibrary);
  inherit?.addEventListener("click", () => choose(""));
  // Arrow navigation moves focus only. Enter/Space on a tile chooses it without submitting DialogV2.
  picker.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Escape" && !library.hidden) {
      event.preventDefault();
      event.stopPropagation();
      toggleLibrary();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      if (event.target === search) {
        setTabStop(options[0]);
        options[0]?.focus();
      }
      else if (event.target instanceof HTMLButtonElement) event.target.click();
      return;
    }
    if (!(event.target instanceof HTMLButtonElement)) return;
    const i = options.indexOf(event.target);
    if (i < 0) return;
    const columns = getComputedStyle(event.target.parentElement!).gridTemplateColumns.split(" ").length;
    const targets: Record<string, number> = {
      ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - columns, ArrowDown: i + columns,
      Home: 0, End: options.length - 1,
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    event.stopPropagation();
    const next = options[Math.min(options.length - 1, Math.max(0, targets[event.key]))];
    setTabStop(next);
    next.focus();
  });
  updateSelection();
}
