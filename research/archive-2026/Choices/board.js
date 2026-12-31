"use strict";
const capturePaths = {
  "01-babylon-room": "images/01-babylon-room.png",
  "01-three-room": "images/01-babylon-room.png",
  "apartment-coarse": "../Engine-trials/Apartment/evidence/coarse.png",
  "apartment-exact": "../Engine-trials/Apartment/evidence/exact.png",
  "apartment-overview": "../Engine-trials/Apartment/evidence/reload.png",
  "apartment-zero": "../Engine-trials/Apartment/evidence/zero.png",
  "atelier-coarse": "images/atelier-coarse.png",
  "atelier-exact": "images/atelier-exact.png",
  "babylon-lamp-off": "../Engine-trials/Studio/evidence/babylon-lamp-off.png",
  "babylon-lamp-on": "../Engine-trials/Studio/evidence/babylon-lamp-on.png",
  "focus-1280": "images/focus-1280.png",
  "focus-1366": "images/focus-1366.png",
  "focus-1440": "images/focus-1440.png",
  "hush-1280": "images/hush-1280.png",
  "hush-1366": "images/hush-1366.png",
  "hush-1440": "images/hush-1440.png",
  "lantern-coarse": "../Engine-trials/Apartment/reference-coarse.png",
  "lantern-exact": "../Engine-trials/Apartment/reference-exact.png",
  "lantern-one-room-light-test": "images/lantern-one-room-light-test.png",
  "lantern-overview-1366": "images/lantern-overview-1366.png",
  "lantern-trip-work-1366": "images/lantern-trip-work-1366.png",
  "practical-one-room-light-test": "images/practical-one-room-light-test.png",
  "practical-overview-1366": "images/practical-overview-1366.png",
  "practical-trip-work-1366": "images/practical-trip-work-1366.png",
  "three-lamp-off": "../Engine-trials/Studio/evidence/three-lamp-off.png",
  "three-lamp-on": "../Engine-trials/Studio/evidence/three-lamp-on.png",
  "transit-1280": "images/transit-1280.png",
  "transit-1366": "images/transit-1366.png",
  "transit-1440": "images/transit-1440.png"
};
const byId = id => document.getElementById(id);
function make(tag, text, parent, css) {
  const element = document.createElement(tag);
  if (css) element.className = css;
  element.textContent = text;
  parent.append(element);
  return element;
}
function switcher(host, names, change) {
  host.replaceChildren();
  names.forEach((name, index) => {
    const button = make("button", name, host);
    button.onclick = () => change(index);
  });
  host.onkeydown = event => {
    if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
    event.preventDefault();
    const i = [...host.children].indexOf(event.target);
    const n = names.length;
    const index = event.key === "Home" ? 0 : event.key === "End" ? n - 1 :
      (i + (event.key === "ArrowLeft" ? -1 : 1) + n) % n;
    host.children[index].focus();
    change(index);
  };
}
function press(host, index) {
  [...host.children].forEach((b,i) => b.setAttribute("aria-pressed", String(i === index)));
}
const topics = byId("topics"), views = byId("views"), dialog = byId("lightbox");
let item, view, photo;
const last = choices.map(() => 0);
function showDecision(i) {
  item = choices[i];
  byId("spread").className = item.wide ? "spread wide" : "spread";
  press(topics, i);
  for (const field of ["question","proposal","reason","trade","reverse","caveat"])
    byId(field).textContent = item[field];
  byId("evidence").open = false;
  byId("notes").replaceChildren();
  for (const [title, text] of item.notes) {
    const block = make("section", "", byId("notes"));
    make("h3", title, block);
    make("p", text, block);
  }
  switcher(views, item.views.map(v => v[0]), j => { last[i] = j; showView(j); });
  showView(last[i]);
}
function showView(j) {
  view = item.views[j];
  press(views, j);
  byId("kind").textContent = view[1];
  byId("note").textContent = view[2];
  const pictures = byId("pictures");
  const pair = pins[view[3][0]].format === "pair";
  byId("hint").textContent = pair
    ? "Enlarge a pane, then use ← or → to switch engines. Original pair opens the full capture with controls."
    : "Open an image for the full capture. Compare with ← and →, then press Esc to close.";
  pictures.replaceChildren();
  for (const [i,[name,text]] of item.options.entries()) {
    const key = view[3][i], meta = pins[key];
    const block = make("article","",pictures);
    const button = make("button","",block,"frame " + (view[6] || meta.format) + " side" + i);
    button.setAttribute("aria-label","Enlarge " + name + ", " + view[0] + ". " + view[4]);
    button.setAttribute("aria-haspopup","dialog");
    button.onclick = () => enlarge(i);
    const image = make("img","",button);
    image.alt = name + ". " + view[4];
    image.src = capturePaths[key];
    make("span","↗",button,"expand").setAttribute("aria-hidden","true");
    const label = make("div","",block,"label");
    make("h2", name, label);
    make("small", pair ? meta.label[i] : meta.label, label);
    make("p", view[5]?.[i] || text, block);
  }
  byId("versions").replaceChildren();
  for (const [label,hash] of item.revisions) {
    const row = make("p","",byId("versions"));
    make("b",label,row);
    make("code",hash,row);
  }
  for (const key of new Set(view[3])) {
    const line = make("p","",byId("versions"));
    make("b",pins[key].stamp,line);
    const link = make("a",key + ".png ↗",line);
    link.href = capturePaths[key];
    link.target = "_blank";
    link.rel = "noopener";
  }
}
function enlarge(i) {
  photo = (i + item.options.length) % item.options.length;
  const key = view[3][photo], name = item.options[photo][0];
  const pair = pins[key].format === "pair";
  byId("focusPane").className = pair ? "pair side" + photo : "";
  byId("original").textContent = pair ? "Original pair ↗" : "Original PNG ↗";
  const label = pair ? pins[key].label[photo] : pins[key].label;
  byId("imageTitle").textContent = [name,view[0],view[1],label].join("   /   ");
  byId("zoom").alt = name + ". " + view[4];
  byId("original").href = byId("zoom").src = capturePaths[key];
  if (!dialog.open) dialog.showModal();
}
byId("prev").onclick = () => enlarge(photo-1);
byId("next").onclick = () => enlarge(photo+1);
byId("close").onclick = () => dialog.close();
dialog.onkeydown = event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    enlarge(photo + (event.key === "ArrowLeft" ? -1 : 1));
  }
};
switcher(topics, choices.map((v,i) => String(i+1).padStart(2,"0") + "    " + v.name),showDecision);
showDecision(0);
