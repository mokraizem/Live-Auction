import {
  ACESFilmicToneMapping, Box3, DirectionalLight, Group, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer, type Mesh, type MeshStandardMaterial,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** Where the eye is: turned `az`, raised `el` (radians), looking at `at`, seeing `tall` from top to bottom.
 * Counted from the object's center, with its longest side 2 long. */
export type View = { az: number; el: number; tall: number; at: [number, number, number] };

const FOV = 20;
const SHAPE = 1; // on a canvas narrower than a square, step back so the object is never cut at the sides
const flat = (v: View) => [v.az, v.el, v.tall, ...v.at];

/** Draws only while the view is still moving. `onDraw` gets a function that turns a model point into canvas pixels. */
export async function createViewer(
  canvas: HTMLCanvasElement,
  src: string,
  home: View,
  lift: number, // px at the bottom to leave for the people in front
  onDraw: (project: (point: View["at"]) => { x: number; y: number }, az: number) => void,
) {
  const object = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(src)).scene;
  // The models come in every size, from a 2 cm toy to a 26 m post. Make them all the same.
  const box = new Box3().setFromObject(object);
  const size = box.getSize(new Vector3());
  object.position.sub(box.getCenter(new Vector3()));
  const model = new Group().add(object);
  model.scale.setScalar(2 / Math.max(size.x, size.y, size.z));
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.02);
  scene.environment = room.texture;
  scene.environmentIntensity = 0.75;
  const eye = new PerspectiveCamera(FOV, 1, 0.1, 50);
  const light = new DirectionalLight(0xffffff, 1.2);
  light.position.set(-3, 5, 4);
  eye.add(light); // the light follows the eye, so every side is lit the same
  scene.add(model, eye);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const now = flat(home);
  let goal = structuredClone(home);
  let width = 1;
  let height = 1;
  let last = 0;
  let queued = 0;

  function draw(time: number) {
    queued = 0;
    const blend = still.matches ? 1 : 1 - Math.exp(-Math.min(time - last, 50) / 130);
    last = time;
    let moving = false;
    flat(goal).forEach((to, i) => {
      const gap = to - now[i]!;
      now[i] = Math.abs(gap) < 0.0005 ? to : now[i]! + gap * blend;
      moving ||= now[i] !== to;
    });

    const [az, el, tall, x, y, z] = now as [number, number, number, number, number, number];
    const distance = (tall * Math.max(1, SHAPE / eye.aspect)) / (2 * Math.tan((FOV * Math.PI) / 360));
    eye.position.set(
      x + distance * Math.sin(az) * Math.cos(el),
      y + distance * Math.sin(el),
      z + distance * Math.cos(az) * Math.cos(el),
    );
    eye.lookAt(x, y, z);
    renderer.render(scene, eye);
    onDraw((point) => {
      const p = new Vector3(...point).project(eye);
      return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
    }, az);
    if (moving) queue();
  }

  function queue() {
    queued ||= requestAnimationFrame((time) => {
      if (time - last > 100) last = time - 16;
      draw(time);
    });
  }

  const resize = new ResizeObserver(() => {
    if (!canvas.clientWidth) return;
    ({ clientWidth: width, clientHeight: height } = canvas);
    renderer.setSize(width, height, false);
    eye.aspect = width / (height - lift);
    eye.setViewOffset(width, height - lift, 0, 0, width, height); // draws on below the framed part
    draw(performance.now()); // in the same frame, or the resized canvas flashes empty
  });
  resize.observe(canvas);

  return {
    turn(az: number, el: number) {
      goal.az += az;
      goal.el = Math.min(1.1, Math.max(-0.15, goal.el + el));
      queue();
    },
    show(view: View) {
      goal = structuredClone(view);
      // Take the short way round.
      goal.az += Math.round((now[0]! - goal.az) / (2 * Math.PI)) * 2 * Math.PI;
      queue();
    },
    destroy() {
      cancelAnimationFrame(queued);
      resize.disconnect();
      model.traverse((node) => {
        const { geometry, material } = node as Mesh<Mesh["geometry"], MeshStandardMaterial>;
        geometry?.dispose();
        material?.map?.dispose();
        material?.normalMap?.dispose();
        material?.roughnessMap?.dispose();
        material?.metalnessMap?.dispose();
        material?.dispose();
      });
      room.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
