import { arts } from "../combat/elements";
import { Fighter, fighters, hits, blocked } from "../combat/fighter";
import { V } from "../physics/world";
import type { CameraController } from "./core";
import { ninjas } from "../combat/ninjas";
const hud = document.getElementById("hud")!;
function add(cls: string) {
  const node = document.createElement("div");
  node.className = cls;
  node.hidden = true;
  hud.append(node);
  return node;
}
const bars = ninjas.map(({ name }) => {
  const node = add("enemy");
  node.innerHTML = "<span>" + name + "<b></b></span><div><i></i></div>";
  return {
    node,
    hp: node.querySelector("b")!,
    fill: node.querySelector("i")!,
    last: -1,
  };
});
const ticker = add("result"),
  marker = add("marker");
const numbers = Array.from({ length: 20 }, () => ({
  node: add("damage"),
  p: new V(),
  age: 2,
  offset: 0,
}));
let index = 0,
  timeout = 0;
export function clearFeedback() {
  for (const item of numbers) {
    item.node.hidden = true;
    item.age = 2;
  }
  timeout = 0;
  ticker.hidden = marker.hidden = true;
}
export function feedback(
  view: CameraController,
  delta: number,
  lock?: Fighter,
) {
  const camera = view.camera;
  const taken: { x: number; y: number }[] = [];
  for (const f of fighters.slice(1)) {
    const { node, hp, fill } = bars[f.id];
    const point = f.rig.root.position.clone().add(new V(0, 1.36, 0)),
      screen = point.clone().project(camera);
    node.hidden =
      !f.hp ||
      screen.z > 1 ||
      screen.z < 0 ||
      Math.abs(screen.x) > 1 ||
      Math.abs(screen.y) > 1.15 ||
      camera.position.distanceTo(point) > 58 ||
      (blocked(camera.position, point) && blocked(camera.position, f.p));
    if (node.hidden) continue;
    const life = Math.ceil(f.hp);
    const title = hp.previousSibling!;
    if (title.nodeValue !== (f.alias || f.ninja.name))
      title.nodeValue = f.alias || f.ninja.name;
    if (life !== bars[f.id].last) {
      hp.textContent = "♥ " + life;
      fill.style.transform = "scaleX(" + f.hp / f.maxHp + ")";
      bars[f.id].last = life;
    }
    node.classList.toggle("target", lock === f);
    const tell = f.guarding
      ? "Guardia"
      : f.charge
        ? "Chakra"
        : f.action === "cast" && !f.fired
          ? arts[f.casting].name
          : "";
    if ((node.dataset.tell ?? "") !== tell) node.dataset.tell = tell;
    let x = Math.min(
        innerWidth - 58,
        Math.max(58, (1 + screen.x) * innerWidth * 0.5),
      ),
      y = (1 - screen.y) * innerHeight * 0.5;
    const top =
      x < Math.max(245, innerWidth * 0.28)
        ? innerHeight * 0.05 + 190
        : x > innerWidth - 205
          ? innerHeight * 0.05 + 116
          : 42;
    y = Math.max(top, y);
    const original = y;
    while (
      y - 38 > top &&
      taken.some((a) => Math.abs(a.x - x) < 117 && Math.abs(a.y - y) < 37)
    )
      y -= 38;
    if (taken.some((a) => Math.abs(a.x - x) < 117 && Math.abs(a.y - y) < 37)) {
      y = original;
      while (
        taken.some((a) => Math.abs(a.x - x) < 117 && Math.abs(a.y - y) < 37)
      )
        y += 38;
    }
    taken.push({ x, y });
    node.style.transform =
      "translate3d(" +
      Math.round(x - 55) +
      "px," +
      Math.round(y - 34) +
      "px,0)";
  }
  timeout -= delta;
  for (const event of hits) {
    const { source, victim, p, label, amount } = event;
    const own = !source.id,
      received = !victim.id;
    const value = Math.round(amount * 10) / 10;
    if (own) {
      timeout = 1.6;
      ticker.textContent =
        label +
        "  −" +
        value +
        "   /   " +
        (victim.alias || victim.ninja.name) +
        "  " +
        (victim.hp ? Math.ceil(victim.hp) + " PS" : "KO");
      marker.textContent = "╳";
      view.pulse = amount >= 20 ? 2.5 : 1;
    }
    if (!received) {
      const item = numbers[index++ % numbers.length];
      item.p.copy(p);
      item.age = 0;
      item.offset = ((index % 3) - 1) * 25;
      item.node.textContent = "−" + value;
      item.node.className =
        "damage " + (own ? (amount >= 20 ? "heavy" : "mine") : "other");
    }
  }
  hits.length = 0;
  ticker.hidden = timeout <= 0;
  marker.hidden = timeout < 1.43;
  if (lock && timeout <= 0) {
    ticker.hidden = false;
    ticker.textContent =
      "◎  " +
      (lock.alias || lock.ninja.name) +
      "   ·   " +
      Math.ceil(lock.hp) +
      " / 100   ·   T para soltar";
  }

  for (const item of numbers) {
    if (item.age >= 1) continue;
    item.age += delta;
    const q = item.p
        .clone()
        .add(new V(0, 0.75, 0))
        .project(camera),
      a = item.age;
    item.node.hidden = q.z > 1 || q.z < 0 || a >= 1;
    if (item.node.hidden) continue;
    item.node.style.opacity = String(Math.min(1, 3 * (1 - a)));
    item.node.style.transform =
      "translate3d(" +
      ((q.x + 1) * innerWidth * 0.5 + item.offset + 30) +
      "px," +
      ((1 - q.y) * innerHeight * 0.5 - 62 * a - 22) +
      "px,0) scale(" +
      (1 + 0.45 * Math.sin(Math.min(1, a * 5) * Math.PI)) +
      ")";
  }
}
