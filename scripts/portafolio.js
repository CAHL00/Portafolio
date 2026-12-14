"use strict";

// El HTML contiene todo el texto y los enlaces. Sin JavaScript se lee de corrido.
const find = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const pages = all("main article");
const links = all("#indice a");
const main = find("main");
const menu = find(".menu-button");
const shade = find(".scrim");
const smallScreen = matchMedia("(max-width: 990px)");
const searchDialog = find("#buscar");
const viewer = find("#visor");

function icon(name, reverse = false) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true");
  if (reverse) svg.classList.add("back");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#" + name);
  svg.append(use);
  return svg;
}

function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  find("use", menu).setAttribute("href", open ? "#cerrar" : "#menu");
  document.body.classList.toggle("menu-open", open);
  main.inert = open;
  shade.hidden = !open;
  if (open) find("#indice [aria-current]").focus();
}

menu.addEventListener("click", () => toggleMenu(shade.hidden));
shade.addEventListener("click", () => {
  toggleMenu(false);
  menu.focus();
});
smallScreen.addEventListener("change", () => toggleMenu(false));

function adjacentLink(page, previous) {
  const source = links.find(link => link.hash === "#" + page.id);
  const anchor = document.createElement("a");
  anchor.href = source.hash;
  const label = document.createElement("small");
  label.textContent = previous ? "Anterior" : "Siguiente";
  if (previous) label.prepend(icon("flecha", true));
  else label.append(icon("flecha"));
  anchor.append(label, source.lastChild.textContent.trim());
  return anchor;
}

function navigate(focus = true) {
  for (const modal of [viewer, searchDialog]) {
    if (modal.open) modal.close();
  }
  const target = document.getElementById(location.hash.slice(1));
  const page = target?.closest("article") || pages[0];
  const index = pages.indexOf(page);
  toggleMenu(false);
  for (const item of pages) item.classList.toggle("current", item === page);
  for (const link of links) {
    if (link.hash === "#" + page.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const pager = find(".pagination");
  pager.replaceChildren();
  if (index > 0) {
    pager.append(adjacentLink(pages[index - 1], true));
    if (pages[index + 1]) pager.append(adjacentLink(pages[index + 1], false));
  }
  document.title = find("h1", page).textContent + " · " +
    (index === 0 ? "Portafolio de evidencias" : "Cómputo en la Nube");

  const innerTarget = target && target !== page && page.contains(target);
  const destination = innerTarget ? target : main;
  if (focus) {
    destination.tabIndex = -1;
    destination.focus({ preventScroll: true });
  }
  if (innerTarget) target.scrollIntoView({ block: "start" });
  else window.scrollTo(0, 0);
}

window.addEventListener("hashchange", () => navigate());
document.addEventListener("click", event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (searchDialog.open) searchDialog.close();
  if (link.classList.contains("skip")) {
    event.preventDefault();
    main.focus();
  } else if (location.hash === link.hash) {
    event.preventDefault();
    navigate();
  }
});
find(".print-button").addEventListener("click", () => {
  toggleMenu(false);
  window.print();
});

for (const table of all("table")) {
  const labels = all("thead th", table).map(th => th.textContent);
  for (const cell of all("td", table)) cell.dataset.label = labels[cell.cellIndex];
}
for (const link of all('.sources a[href^="https"]')) link.append(icon("externo"));

// Búsqueda local. El índice se deriva de los títulos y párrafos de cada página.
const input = find("#buscar input");
const resultList = find("#resultados");
const statusText = find("#estado-busqueda");
const normalize = value => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function plain(node) {
  const copy = node.cloneNode(true);
  for (const el of all("dt, dd, p, th, td, h3, small, li, div", copy)) {
    el.before(" ");
    el.after(" ");
  }
  return copy.textContent.replace(/\s+/g, " ").trim();
}
const entries = [];
let reference = 0;
for (const page of pages) {
  const heading = plain(find("h1", page));
  const parts = [find("header", page), ...all("section:not(#unidades, #bibliografia, #material), .sources li", page)];
  for (const part of parts) {
    const title = find("h2", part)?.textContent ||
      (part.matches("li") ? "Referencia " + (++reference) : heading);
    const body = plain(part).replace(title, "").trim();
    entries.push({
      id: part.id || page.id, title, body,
      key: normalize(title + " " + body), page: part.matches("header")
    });
  }
}

function search() {
  const query = normalize(input.value.trim());
  const words = query.split(/\s+/);
  const matches = query ? entries.filter(entry => words.every(word => entry.key.includes(word)))
    .sort((a, b) => Number(normalize(b.title).includes(query)) - Number(normalize(a.title).includes(query)))
    : entries.filter(entry => entry.page);
  statusText.textContent = !query ? "Secciones del portafolio" : matches.length ?
    matches.length + (matches.length === 1 ? " resultado" : " resultados") :
    "No se encontraron resultados. Prueba con otro término.";
  resultList.replaceChildren();
  for (const entry of matches) {
    const li = document.createElement("li");
    const anchor = document.createElement("a");
    anchor.href = "#" + entry.id;
    anchor.textContent = entry.title;
    if (query && entry.body) {
      const excerpt = document.createElement("small");
      const start = Math.max(0, normalize(entry.body).indexOf(words[0]) - 42);
      excerpt.textContent = (start ? "…" : "") + entry.body.slice(start, start + 130) +
        (entry.body.length > start + 130 ? "…" : "");
      anchor.append(excerpt);
    }
    li.append(anchor);
    resultList.append(li);
  }
  resultList.scrollTop = 0;
}

function openSearch() {
  toggleMenu(false);
  input.value = "";
  search();
  searchDialog.showModal();
  input.focus();
}

find(".search-button").addEventListener("click", openSearch);
input.addEventListener("input", search);
searchDialog.addEventListener("keydown", event => {
  const active = document.activeElement;
  if (event.key === "Enter" && active === input) {
    event.preventDefault();
    find("a", resultList)?.click();
  }
  if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
  const options = [input, ...all("a", resultList)];
  const index = options.indexOf(active) + (event.key === "ArrowDown" ? 1 : -1);
  if (options[index]) {
    event.preventDefault();
    options[index].focus();
  }
});

// Visor. El factor 1 ajusta la captura completa al espacio disponible.
const previews = all(".preview");
const stage = find(".stage");
const photo = find("img", stage);
let current = 0;
let zoom = 1;

function scale(factor) {
  const x = (stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth;
  const y = (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight;
  zoom = Math.min(5, Math.max(1, factor));
  const source = find("img", previews[current]);
  const width = Number(source.getAttribute("width"));
  const height = Number(source.getAttribute("height"));
  const fit = Math.min((stage.clientWidth - 16) / width, (stage.clientHeight - 16) / height, 1);
  photo.style.width = Math.round(width * fit * zoom) + "px";
  photo.style.height = Math.round(height * fit * zoom) + "px";
  stage.scrollLeft = (zoom === 1 ? .5 : x) * stage.scrollWidth - stage.clientWidth / 2;
  stage.scrollTop = (zoom === 1 ? .5 : y) * stage.scrollHeight - stage.clientHeight / 2;
  stage.classList.toggle("zoomed", zoom > 1);
  find("#less").disabled = zoom === 1;
  find("#more").disabled = zoom === 5;
}

function showEvidence(index) {
  current = (index + previews.length) % previews.length;
  const link = previews[current];
  photo.src = link.href;
  photo.alt = find("img", link).alt;
  find("#titulo-visor").textContent = find("h2", link.closest(".evidence")).textContent;
  find("#position").value = (current + 1) + " / " + previews.length;
  if (!viewer.open) viewer.showModal();
  scale(1);
}

previews.forEach((link, index) => {
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showEvidence(index);
  });
});
find("#prev").addEventListener("click", () => showEvidence(current - 1));
find("#next").addEventListener("click", () => showEvidence(current + 1));
find("#less").addEventListener("click", () => scale(zoom - .5));
find("#more").addEventListener("click", () => scale(zoom + .5));
find("#fit").addEventListener("click", () => scale(1));
window.addEventListener("resize", () => { if (viewer.open) scale(zoom); });

let pan;
photo.addEventListener("pointerdown", event => {
  if (zoom === 1 || event.pointerType !== "mouse" || event.button !== 0) return;
  photo.setPointerCapture(event.pointerId);
  pan = { x: event.clientX + stage.scrollLeft, y: event.clientY + stage.scrollTop };
  stage.classList.add("dragging");
});
photo.addEventListener("pointermove", event => {
  if (!pan) return;
  stage.scrollLeft = pan.x - event.clientX;
  stage.scrollTop = pan.y - event.clientY;
});
photo.addEventListener("lostpointercapture", () => {
  pan = null;
  stage.classList.remove("dragging");
});

for (const dialog of [viewer, searchDialog]) {
  find(".close", dialog).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}

document.addEventListener("keydown", event => {
  if (viewer.open) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "ArrowLeft" && zoom === 1) showEvidence(current - 1);
    if (event.key === "ArrowRight" && zoom === 1) showEvidence(current + 1);
    if (event.key === "+" || event.key === "=") scale(zoom + .5);
    if (event.key === "-") scale(zoom - .5);
    if (event.key === "0") scale(1);
  } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (!searchDialog.open) openSearch();
  } else if (event.key === "Escape" && !shade.hidden) {
    toggleMenu(false);
    menu.focus();
  }
});

document.body.classList.add("enhanced");
navigate(false);
