"use strict";

const media = "media/";
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const sceneLength = 4000;

const scenes = {
  light: {
    background: "fondoblanco.jpg",
    film: "vid1.mp4",
    curtain: "vid2.mp4",
    next: "dark",
    cast: [1, 2, 3],
    crestLabel: "Pasar al escenario dorado"
  },
  dark: {
    background: "fondonegro.jpg",
    film: "vid3.mp4",
    curtain: "vid2-reverse.mp4",
    next: "light",
    cast: [7, 8, 9, 10, 11],
    crestLabel: "Volver al escenario blanco"
  }
};

const details = {
  4: { photo: "photo4.jpg", film: "vidnico1.mp4", alt: "Artista con un megáfono ante un telón violeta" },
  5: { photo: "photo5.jpg", alt: "Retrato de un artista sentado en un salón antiguo" },
  6: { photo: "photo6.jpg", alt: "Retrato de un artista agachado sobre una alfombra" },
  12: { photo: "photo12.jpg", alt: "Artista con un traje de cuadros en pleno salto" },
  13: { photo: "photo13.jpg", film: "vidnico3.mp4", alt: "Retrato de un artista en una escalera azul" },
  14: { photo: "photo14.jpg", film: "vidnico2.mp4", alt: "Retrato de un artista tumbado sobre una alfombra" },
  15: { photo: "photo15.jpg", alt: "Tres artistas bailando en un pasillo" },
  16: { photo: "photo16.jpg", alt: "Artista de rombos haciendo equilibrio con un globo rojo" },
  backstage: { photo: "objectphoto.jpg", alt: "Tocador iluminado entre bastidores" }
};

const stage = document.querySelector(".stage");
const surround = document.querySelector("#stage-surround");
const castLayer = document.querySelector(".cast");
const about = document.querySelector("#about");
const profile = document.querySelector("#profile");
const profileButton = document.querySelector("#profile-button");
const profilePages = [...document.querySelectorAll(".libretto-page")];
const profilePrevious = document.querySelector("#profile-previous");
const profileNext = document.querySelector("#profile-next");
const profilePagination = document.querySelector("#profile-pagination");
const singlePage = matchMedia("(max-width: 600px)");
const rig = document.querySelector("#lighting-rig");
const aboutButton = document.querySelector("#about-button");
const scenery = document.querySelector("#scenery");
const stageFilm = document.querySelector("#stage-film");
const curtainFilm = document.querySelector("#curtain-film");
const cast = [...document.querySelectorAll(".performer")];
const navigation = document.querySelector("#stage-navigation");
const crest = document.querySelector("#crest");
const gallery = document.querySelector("#gallery");
const galleryImage = document.querySelector("#gallery-image");
const galleryFilm = document.querySelector("#gallery-film");
const galleryBack = document.querySelector("#gallery-back");
const backstageProps = [...document.querySelectorAll(".backstage-prop-hit")];
const backstageNote = document.querySelector("#backstage-note");
const typedNote = backstageNote.querySelector(".backstage-note-typed");
const pendingNote = backstageNote.querySelector(".backstage-note-pending");

let scene = "light";
let performerIndex = 2;
let changingScene = false;
let soundEnabled = false;
let castTimer;
let performerDeadline = 0;
let remaining = sceneLength;

const backgrounds = Object.fromEntries(
  Object.entries(scenes).map(([name, config]) => {
    const image = new Image();
    image.src = media + config.background;
    return [name, image];
  })
);

function extendScenery() {
  const context = surround.getContext("2d");
  if (!context) return;

  const theater = surround.parentElement;
  let bounds;
  let previousSource;
  let previousTime;

  const resize = new ResizeObserver(() => {
    const viewport = surround.getBoundingClientRect();
    const frame = stage.getBoundingClientRect();
    const { width, height } = viewport;
    const density = Math.min(devicePixelRatio, 1.5);
    surround.width = Math.round(width * density);
    surround.height = Math.round(height * density);
    if (!width || !height) return;
    context.setTransform(surround.width / width, 0, 0, surround.height / height, 0, 0);
    bounds = {
      width, height,
      x: frame.left - viewport.left, y: frame.top - viewport.top,
      sceneWidth: frame.width, sceneHeight: frame.height
    };
    previousSource = null;
    if (bounds.x < .5 && bounds.y < .5) theater.classList.remove("has-extended-scenery");
  });
  resize.observe(surround);
  resize.observe(stage);

  function drawEdge(source, crop, area, horizontal) {
    const [x, y, w, h] = area;
    context.save();
    context.translate(horizontal ? x + w : x, horizontal ? y : y + h);
    context.scale(horizontal ? -1 : 1, horizontal ? 1 : -1);
    context.drawImage(source, ...crop, 0, 0, w, h);
    context.restore();
  }

  function paint() {
    requestAnimationFrame(paint);
    if (!bounds || (bounds.x < .5 && bounds.y < .5)) return;

    const activeFilm = [curtainFilm, stageFilm].find(film =>
      film.classList.contains("is-playing") && film.readyState >= 2
    );
    const source = activeFilm || scenery;
    const frame = activeFilm ? activeFilm.currentTime : scenery.currentSrc;
    if (source === previousSource && frame === previousTime) return;

    const sourceWidth = activeFilm ? activeFilm.videoWidth : scenery.naturalWidth;
    const sourceHeight = activeFilm ? activeFilm.videoHeight : scenery.naturalHeight;
    if (!sourceWidth || !sourceHeight) return;
    previousSource = source;
    previousTime = frame;

    const {width, height, x, y, sceneWidth, sceneHeight} = bounds;
    if (x >= .5) {
      const strip = Math.min(sourceWidth * .032, x / sceneWidth * sourceWidth);
      const right = x + sceneWidth;
      drawEdge(source, [0, 0, strip, sourceHeight], [0, 0, x + 1, height], true);
      drawEdge(source, [sourceWidth - strip, 0, strip, sourceHeight], [right - 1, 0, width - right + 1, height], true);
    }
    if (y >= .5) {
      const strip = Math.min(sourceHeight * .027, y / sceneHeight * sourceHeight);
      const bottom = y + sceneHeight;
      drawEdge(source, [0, 0, sourceWidth, strip], [0, 0, width, y + 1], false);
      drawEdge(source, [0, sourceHeight - strip, sourceWidth, strip], [0, bottom - 1, width, height - bottom + 1], false);
    }

    // Draw the center and its extensions from the same frame and render surface.
    context.drawImage(source, x, y, sceneWidth, sceneHeight);
    theater.classList.add("has-extended-scenery");
  }

  requestAnimationFrame(paint);
}

function showPerformer(index) {
  performerIndex = index;
  const active = media + "photo" + scenes[scene].cast[index] + ".png";
  cast.forEach(performer => {
    performer.classList.toggle("is-onstage", performer.getAttribute("src") === active);
  });
}

function schedulePerformer(delay = sceneLength) {
  clearTimeout(castTimer);
  performerDeadline = performance.now() + delay;
  castTimer = setTimeout(() => {
    showPerformer((performerIndex + 1) % scenes[scene].cast.length);
    schedulePerformer();
  }, delay);
}

function updateSound() {
  stageFilm.muted = !soundEnabled || gallery.open || about.open || profile.open || changingScene;
  curtainFilm.muted = !soundEnabled;
  galleryFilm.muted = !soundEnabled;
}

function startBackground() {
  if (motion.matches) return;
  stageFilm.play().catch(() => {
    stageFilm.classList.remove("is-playing");
  });
}

function updateLighting(next) {
  document.body.style.setProperty("--darkness", next === "dark" ? "1" : "0");
}

function playCurtain(next) {
  return new Promise(resolve => {
    const exitCue = scene === "light" ? .55 : 1.05;
    const lightingCue = scene === "light" ? 1.65 : 2.45;
    const fallback = setTimeout(finish, 7800);

    function showFilm() {
      curtainFilm.classList.add("is-playing");
    }

    function syncCurtain() {
      if (curtainFilm.currentTime >= exitCue) castLayer.classList.add("is-exiting");
      if (next === "dark" && curtainFilm.currentTime >= 1.4) rig.classList.add("is-fading");
      if (next === "light" && curtainFilm.currentTime >= 2.8) rig.classList.add("is-revealing");
      if (curtainFilm.currentTime >= lightingCue) updateLighting(next);
    }

    function finish() {
      clearTimeout(fallback);
      curtainFilm.removeEventListener("playing", showFilm);
      curtainFilm.removeEventListener("timeupdate", syncCurtain);
      curtainFilm.removeEventListener("ended", finish);
      curtainFilm.removeEventListener("error", finish);
      resolve();
    }

    curtainFilm.addEventListener("playing", showFilm);
    curtainFilm.addEventListener("timeupdate", syncCurtain);
    curtainFilm.addEventListener("ended", finish);
    curtainFilm.addEventListener("error", finish);
    curtainFilm.play().catch(finish);
  });
}

async function changeScene() {
  if (changingScene || gallery.open || about.open || profile.open) return;

  changingScene = true;
  soundEnabled = true;
  clearTimeout(castTimer);
  navigation.inert = true;
  rig.inert = true;
  updateSound();

  stageFilm.pause();
  const next = scenes[scene].next;
  if (!motion.matches) await playCurtain(next);
  await backgrounds[next].decode().catch(() => {});

  scene = next;
  document.body.dataset.scene = scene;
  scenery.src = backgrounds[scene].src;
  updateLighting(scene);
  document.querySelector("#light-hotspots").hidden = scene !== "light";
  document.querySelector("#dark-hotspots").hidden = scene !== "dark";
  crest.setAttribute("aria-label", scenes[scene].crestLabel);

  stageFilm.classList.remove("is-playing");
  stageFilm.src = media + scenes[scene].film;
  curtainFilm.classList.remove("is-playing");
  curtainFilm.src = media + scenes[scene].curtain;
  showPerformer(0);
  navigation.inert = false;
  rig.inert = scene !== "light";
  rig.classList.remove("is-fading", "is-revealing");
  castLayer.classList.remove("is-exiting");
  changingScene = false;
  updateSound();
  startBackground();
  schedulePerformer();
}

function pauseCast() {
  remaining = Math.max(100, performerDeadline - performance.now());
  clearTimeout(castTimer);
}

const audienceToggle = document.querySelector("#audience-toggle");
const audienceDetails = document.querySelector("#audience-details");
const audienceItems = [...audienceDetails.querySelectorAll(
  ".audience-heading > *, .audience-background > h3, .audience-card"
)];

const audienceObserver = new IntersectionObserver(entries => {
  const visible = entries.filter(entry => entry.isIntersecting && entry.intersectionRatio >= .12);
  visible.forEach(({ target }, index) => {
    target.style.setProperty("--audience-delay", Math.min(index, 4) * 90 + "ms");
    target.classList.add("is-visible");
    audienceObserver.unobserve(target);
  });
}, { root: about, rootMargin: "0px 0px -22px", threshold: .12 });

function setAudienceExpanded(expanded) {
  audienceObserver.disconnect();
  audienceToggle.setAttribute("aria-expanded", String(expanded));
  audienceDetails.hidden = !expanded;
  if (!expanded) return;

  const animate = !motion.matches;
  audienceItems.forEach(item => {
    item.classList.remove("is-visible");
    item.classList.toggle("audience-reveal", animate);
    if (animate) audienceObserver.observe(item);
  });
}

audienceToggle.addEventListener("click", () => setAudienceExpanded(audienceDetails.hidden));

aboutButton.addEventListener("click", () => {
  if (changingScene || gallery.open || about.open || profile.open) return;
  pauseCast();
  setAudienceExpanded(false);
  about.showModal();
  about.scrollTop = 0;
  updateSound();
});
about.addEventListener("close", () => {
  audienceObserver.disconnect();
  updateSound();
  schedulePerformer(remaining);
});

let profileIndex = 0;
let pageTurn;

function pagesPerView() {
  return singlePage.matches ? 1 : 2;
}

function showProfilePages() {
  const count = pagesPerView();
  const end = Math.min(profileIndex + count, profilePages.length);
  profilePages.forEach((page, index) => {
    page.hidden = index < profileIndex || index >= end;
    page.classList.toggle("libretto-page--right", count === 2 && index === profileIndex + 1);
  });
  const first = profileIndex + 1;
  profilePagination.textContent = first === end
    ? first + " / " + profilePages.length
    : first + "–" + end + " / " + profilePages.length;
  profilePrevious.setAttribute("aria-disabled", String(first === 1));
  profileNext.setAttribute("aria-disabled", String(end === profilePages.length));
}

async function turnProfilePage(direction) {
  const count = pagesPerView();
  const next = profileIndex + direction * count;
  if (pageTurn || next < 0 || next >= profilePages.length) return;
  if (motion.matches) {
    profileIndex = next;
    showProfilePages();
    return;
  }

  const outgoing = profilePages[profileIndex + (direction > 0 ? count - 1 : 0)];
  const incoming = profilePages[next + (direction > 0 ? 0 : count - 1)];
  const angle = direction > 0 ? -86 : 86;
  try {
    pageTurn = outgoing.animate([
      {transform: "rotateY(0deg)"},
      {transform: "rotateY(" + angle + "deg)", filter: "brightness(.75)"}
    ], {duration: 190, easing: "ease-in", fill: "forwards"});
    await pageTurn.finished;
    pageTurn.cancel();
    profileIndex = next;
    showProfilePages();
    pageTurn = incoming.animate([
      {transform: "rotateY(" + (-angle) + "deg)", filter: "brightness(.75)"},
      {transform: "rotateY(0deg)"}
    ], {duration: 260, easing: "ease-out"});
    await pageTurn.finished;
  } catch {
    // Closing or resizing the dialog can cancel a page turn.
  } finally {
    pageTurn = null;
  }
}

profileButton.addEventListener("click", () => {
  if (changingScene || gallery.open || about.open || profile.open) return;
  pauseCast();
  profileIndex = 0;
  showProfilePages();
  profile.showModal();
  updateSound();
});
profile.addEventListener("close", () => {
  pageTurn?.cancel();
  updateSound();
  schedulePerformer(remaining);
});
profilePrevious.addEventListener("click", () => turnProfilePage(-1));
profileNext.addEventListener("click", () => turnProfilePage(1));
profile.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  turnProfilePage(event.key === "ArrowLeft" ? -1 : 1);
});
singlePage.addEventListener("change", () => {
  pageTurn?.cancel();
  const count = pagesPerView();
  profileIndex -= profileIndex % count;
  showProfilePages();
});

function openDetail(button) {
  if (gallery.open || changingScene) return;
  const detail = details[button.dataset.photo];
  soundEnabled = true;
  pauseCast();
  gallery.classList.toggle("gallery--backstage", button.dataset.photo === "backstage");
  galleryImage.alt = detail.alt;
  galleryImage.src = media + detail.photo;
  galleryImage.hidden = false;
  gallery.showModal();
  updateSound();
  startBackground();

  if (detail.film && !motion.matches) {
    galleryFilm.poster = galleryImage.src;
    galleryFilm.setAttribute("aria-label", detail.alt);
    galleryFilm.src = media + detail.film;
    galleryFilm.play().catch(() => {});
  }
}

function closeDetail() {
  gallery.close();
}

stageFilm.addEventListener("playing", () => stageFilm.classList.add("is-playing"));
stageFilm.addEventListener("error", () => stageFilm.classList.remove("is-playing"));
galleryFilm.addEventListener("playing", () => {
  if (!gallery.open) return;
  galleryFilm.hidden = false;
  galleryImage.hidden = true;
});
galleryFilm.addEventListener("error", () => {
  galleryFilm.hidden = true;
  galleryImage.hidden = false;
});
gallery.addEventListener("close", () => {
  backstageProps.forEach(prop => prop.setAttribute("aria-pressed", "false"));
  hoveredProp = null;
  focusedProp = null;
  updateBackstageNote();
  galleryFilm.pause();
  galleryFilm.hidden = true;
  galleryFilm.removeAttribute("src");
  galleryFilm.removeAttribute("poster");
  galleryFilm.load();
  updateSound();
  schedulePerformer(remaining);
});
let hoveredProp = null;
let focusedProp = null;
let annotatedProp = null;
let noteFrame = 0;

function positionBackstageNote(prop) {
  const panel = gallery.getBoundingClientRect();
  const bounds = prop.getBoundingClientRect();
  const inset = 14;
  const gap = 14;
  const available = panel.width - 2 * inset;
  const idealWidth = Math.min(256, Math.max(180, panel.width * .28), available);
  const objectLeft = bounds.left - panel.left;
  const objectRight = bounds.right - panel.left;
  const roomRight = panel.width - inset - gap - objectRight;
  const roomLeft = objectLeft - gap - inset;
  const minSideWidth = Math.min(150, idealWidth);
  const onRight = roomRight >= minSideWidth || roomRight >= roomLeft;
  const sideRoom = onRight ? roomRight : roomLeft;
  const beside = sideRoom >= minSideWidth;
  const width = beside ? Math.min(idealWidth, sideRoom) : idealWidth;

  backstageNote.style.width = width + "px";
  const height = backstageNote.offsetHeight;
  const objectTop = bounds.top - panel.top;
  const left = beside
    ? (onRight ? objectRight + gap : objectLeft - gap - width)
    : objectRight - width;
  const top = beside
    ? objectTop + (bounds.height - height) / 2
    : objectTop - height - gap;

  backstageNote.style.left = Math.max(inset, Math.min(left, panel.width - inset - width)) + "px";
  backstageNote.style.top = Math.max(inset, Math.min(top, panel.height - inset - height)) + "px";
}

function updateBackstageNote() {
  const selected = gallery.open
    ? hoveredProp || focusedProp || backstageProps.find(prop => prop.getAttribute("aria-pressed") === "true")
    : null;
  if (selected === annotatedProp) return;

  annotatedProp = selected || null;
  cancelAnimationFrame(noteFrame);
  backstageNote.hidden = !selected;
  if (!selected) return;

  const text = selected.getAttribute("aria-description");
  typedNote.textContent = motion.matches ? text : "";
  pendingNote.textContent = motion.matches ? "" : text;
  positionBackstageNote(selected);
  if (motion.matches) return;

  const started = performance.now();
  function writeText(now) {
    const count = Math.max(1, Math.floor((now - started) / 21));
    typedNote.textContent = text.slice(0, count);
    pendingNote.textContent = text.slice(count);
    if (count < text.length) noteFrame = requestAnimationFrame(writeText);
  }
  noteFrame = requestAnimationFrame(writeText);
}

new ResizeObserver(() => {
  if (annotatedProp && gallery.open) positionBackstageNote(annotatedProp);
}).observe(gallery);

backstageProps.forEach(prop => {
  prop.addEventListener("pointerenter", event => {
    if (event.pointerType === "touch") return;
    hoveredProp = prop;
    updateBackstageNote();
  });
  prop.addEventListener("pointerleave", () => {
    if (hoveredProp !== prop) return;
    hoveredProp = null;
    updateBackstageNote();
  });
  prop.addEventListener("focus", () => {
    if (!prop.matches(":focus-visible")) return;
    focusedProp = prop;
    updateBackstageNote();
  });
  prop.addEventListener("blur", () => {
    if (focusedProp !== prop) return;
    focusedProp = null;
    updateBackstageNote();
  });
  prop.addEventListener("click", event => {
    if (event.pointerType === "mouse" && event.detail > 0) return;
    const reveal = prop.getAttribute("aria-pressed") !== "true";
    backstageProps.forEach(other => {
      other.setAttribute("aria-pressed", String(other === prop && reveal));
    });
    updateBackstageNote();
  });
});

galleryBack.addEventListener("click", closeDetail);
crest.addEventListener("click", changeScene);

document.querySelectorAll("[data-photo]").forEach(button => {
  button.addEventListener("click", () => openDetail(button));
});

startBackground();
schedulePerformer();
extendScenery();
