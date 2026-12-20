// Read the three meshes in base, actuator, spring order. Each buffer is
// prefixed with a little-endian byte length. Coordinates use 500 units/mm.
(async function guide() {
  const $ = (id) => document.getElementById(id),
    viewer = $("viewer"),
    canvas = viewer.querySelector("canvas");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let step = -1,
    change,
    stopPress;
  const sections = document.querySelectorAll("#story > section");
  const articles = [
    sections[0],
    sections[1],
    ...document.querySelectorAll("#story .two-col"),
    sections[3],
  ];
  const response = await fetch("./switch.bin");
  if (!response.ok) throw Error("Unable to load switch meshes");
  const buffer = await response.arrayBuffer();
  const header = new DataView(buffer);
  let offset = 0;
  function readBuffer() {
    const size = header.getUint32(offset, true);
    offset += 4;
    const start = offset;
    offset += size;
    return buffer.slice(start, offset);
  }
  const modelData = Array.from({ length: 3 }, () => [
    readBuffer(),
    readBuffer(),
  ]);
  function set(i) {
    if (step === i) return;
    stopPress();
    step = i;
    $("colors").hidden = ![0, 1, 7, 8].includes(i);
    change();
  }
  function follow() {
    let mobile = getComputedStyle($("story").parentElement).display === "flex",
      line = mobile
        ? viewer.getBoundingClientRect().bottom +
          (innerHeight - viewer.getBoundingClientRect().bottom) * 0.35
        : Math.max(132, innerHeight * 0.43);
    let idx = 0;
    articles.forEach((a, i) => {
      if (a.getBoundingClientRect().top <= line) idx = i;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 3)
      idx = 8;
    set(idx);
  }

  init();
  viewer.hidden = false;
  viewer.parentElement.classList.add("interactive");
  articles.forEach((section, i) => {
    if (i === 0 || i === 8) return;
    const replay = document.createElement("button");
    replay.className = "replay";
    Object.assign(replay.dataset, {
      fr: "Revoir l’animation",
      en: "Replay animation",
      ja: "アニメーションを再生",
    });
    replay.textContent =
      replay.dataset[document.documentElement.lang] || replay.dataset.fr;
    replay.onclick = () => {
      section.scrollIntoView({ block: "start", behavior: "instant" });
      set(i);
      change();
    };
    section.append(replay);
  });
  function translate() {
    const lang = document.documentElement.lang;
    const names = {
      fr: ["Rouge", "Bleu", "Vert", "Jaune", "Violet"],
      ja: ["赤", "青", "緑", "黄", "紫"],
      en: ["Red", "Blue", "Green", "Yellow", "Purple"],
    };
    Array.from($("colors").children).forEach((b, i) =>
      b.setAttribute("aria-label", (names[lang] || names.fr)[i]),
    );
    canvas.setAttribute(
      "aria-label",
      { en: "Interactive 3D switch", ja: "3Dスイッチ" }[lang] ||
        "Switch 3D interactive",
    );
  }
  translate();
  new MutationObserver(translate).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });
  window.addEventListener("scroll", follow, { passive: true });
  window.addEventListener("resize", follow);
  new ResizeObserver(follow).observe($("story"));
  follow();
  function init() {
    const T = THREE,
      V = T.Vector3;
    const scene = new T.Scene(),
      cam = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 100),
      r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, devicePixelRatio));
    function texture(w, h, draw) {
      let el = document.createElement("canvas");
      el.width = w;
      el.height = h;
      draw(el.getContext("2d"));
      let t = new T.CanvasTexture(el);
      t.colorSpace = T.SRGBColorSpace;
      return t;
    }
    let env = texture(1024, 512, (c) => {
      c.fillStyle = "#191d24";
      c.fillRect(0, 0, 1024, 512);
      for (let [x, y, w, h] of [
        [40, 80, 300, 50],
        [380, 130, 160, 95],
        [680, 50, 280, 100],
        [910, 185, 32, 210],
        [60, 260, 120, 80],
      ]) {
        c.fillStyle = "white";
        c.fillRect(x, y, w, h);
      }
    });
    env.mapping = T.EquirectangularReflectionMapping;
    scene.environment = env;
    scene.add(new T.HemisphereLight(0xffffff, 0xbac3d2, 1.45));
    function light(x, y, z, p) {
      let l = new T.DirectionalLight(0xffffff, p);
      l.position.set(x, y, z);
      scene.add(l);
    }
    light(-5, 8, 3, 2);
    light(3, 4, -6, 1.55);
    function group(parent = scene) {
      let g = new T.Group();
      parent.add(g);
      return g;
    }
    const base = group(),
      rim = group(),
      cap = group(),
      mechanism = group(),
      wire = group(),
      clip = group(),
      spring = group(),
      parts = [cap, clip, spring, rim, mechanism, base, wire];
    function mat(color, roughness = 0.43, metalness = 0) {
      return new T.MeshStandardMaterial({ color, roughness, metalness });
    }
    const dark = mat(0x242931),
      black = mat(0x0b0e12, 0.65),
      rubber = mat(0x161a20, 0.6),
      steel = mat(0xbbc3c8, 0.28, 0.8),
      gold = mat(0xffbe55, 0.29, 0.72),
      paint = new T.MeshPhysicalMaterial({
        color: 0xe93315,
        roughness: 0.56,
        clearcoat: 0.13,
        clearcoatRoughness: 0.31,
      }),
      led = mat(0x84908f);
    function mesh(p, geo, m, x = 0, y = 0, z = 0) {
      let a = new T.Mesh(geo, m);
      p.add(a);
      a.position.set(x, y, z);
      return a;
    }
    function turn(p, m, pts) {
      return mesh(
        p,
        new T.LatheGeometry(
          pts.map((a) => new T.Vector2(...a)),
          160,
        ),
        m,
      );
    }
    function cyl(p, m, rad, h, y, x = 0, z = 0) {
      return mesh(p, new T.CylinderGeometry(rad, rad, h, 64), m, x, y, z);
    }
    function box(p, m, w, h, d, x, y, z) {
      return mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z);
    }
    function ring(p, m, r, t, y) {
      let a = mesh(p, new T.TorusGeometry(r, t, 12, 160), m, 0, y);
      a.rotation.x = Math.PI / 2;
      return a;
    }

    // Proportions estimated from the Switched Toys standard switch guide.
    const casing = mat(0x15191e),
      frame = mat(0x444950),
      tin = mat(0xcbd3dc, 0.29, 0.57),
      redLead = mat(0xe62117),
      ink = mat(0x101214),
      keyMat = mat(0x393e45);
    function hole(shape, x, y, r) {
      let cut = new T.Path();
      cut.absarc(x, y, r, 0, Math.PI * 2, false);
      shape.holes.push(cut);
    }
    function plate(parent, shape, d, m, x, y, z) {
      return mesh(
        parent,
        new T.ExtrudeGeometry(shape, {
          depth: d,
          bevelEnabled: false,
          curveSegments: 32,
        }),
        m,
        x,
        y,
        z,
      );
    }

    // Triangulated from the neutral base, neutral actuator and PETG spring STEP files.
    function cad(parent, material, i) {
      let [coords, faces] = modelData[i];
      let geo = new T.BufferGeometry();
      geo.setAttribute(
        "position",
        new T.BufferAttribute(
          Float32Array.from(new Int16Array(coords), (v) => v / 10000),
          3,
        ),
      );
      geo.setIndex(new T.BufferAttribute(new Uint16Array(faces), 1));
      geo.computeVertexNormals();
      return mesh(parent, geo, material);
    }
    cad(base, mat(0x1d2026, 0.57), 0);
    cad(cap, paint, 1);
    let leaf = cad(spring, mat(0x414952, 0.47), 2),
      pos = leaf.geometry.attributes.position;
    let rest = pos.array.slice(),
      bend = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      let d = Math.hypot(pos.getX(i), pos.getZ(i));
      let a = T.MathUtils.clamp((2.06 - d) / 1.42, 0, 1);
      bend[i] = a * a * (3 - 2 * a);
    }
    let oldDepth = -1;
    function compress(v) {
      if (v === oldDepth) return;
      oldDepth = v;
      for (let i = 0; i < pos.count; i++)
        pos.setY(i, rest[3 * i + 1] - v * bend[i]);
      pos.needsUpdate = true;
    }
    // The CAD spring and base share a slightly rotated mounting pattern.
    for (let j = 0; j < 4; j++) {
      let a = (j * Math.PI) / 2 + 0.038,
        x = 2.302 * Math.cos(a),
        z = 2.302 * Math.sin(a);
      let nut = group(rim);
      nut.position.set(x, 0, z);
      turn(nut, gold, [
        [0.071, 0.633],
        [0.105, 0.633],
        [0.105, 0.875],
        [0.071, 0.875],
        [0.071, 0.633],
      ]);
      for (let k = 0; k < 6; k++)
        ring(nut, gold, 0.106, 0.007, 0.65 + k * 0.04);
      let screw = group(clip);
      screw.position.set(x, 0, z);
      cyl(screw, steel, 0.07, 0.37, 0.819);
      cyl(screw, steel, 0.141, 0.065, 1.02);
      for (let k = 0; k < 2; k++)
        box(screw, ink, 0.19, 0.006, 0.033, 0, 1.054, 0).rotation.y =
          (k * Math.PI) / 2 + 0.42;
    }
    // Miniature SPDT switch, red actuator at the axis of the printed spring.
    let body = new T.Shape();
    body.moveTo(-0.33, 0.345);
    body.lineTo(0.626, 0.345);
    body.lineTo(0.626, 0.798);
    body.lineTo(-0.33, 0.798);
    body.closePath();
    for (let x of [-0.094, 0.39]) hole(body, x, 0.48, 0.055);
    plate(mechanism, body, 0.307, casing, 0, 0, -0.158);
    box(mechanism, ink, 0.955, 0.021, 0.31, 0.148, 0.359, -0.004);
    let plunger = box(mechanism, redLead, 0.127, 0.125, 0.135, 0, 0.817, 0);
    const solder = [];
    const tabs = [-0.235, 0.147, 0.527];
    for (let i = 0; i < 3; i++) {
      let x = tabs[i];
      let lug = new T.Shape();
      lug.moveTo(-0.06, 0.347);
      lug.lineTo(0.06, 0.347);
      lug.lineTo(0.06, 0.135);
      lug.lineTo(0.035, 0.108);
      lug.lineTo(-0.035, 0.108);
      lug.lineTo(-0.06, 0.135);
      lug.closePath();
      hole(lug, 0, 0.18, 0.032);
      plate(mechanism, lug, 0.027, tin, x, 0, -0.02);
      if (i < 2) {
        let blob = mesh(
          mechanism,
          new T.SphereGeometry(0.047, 24, 16),
          tin,
          x,
          0.187,
          0.016,
        );
        solder.push(blob);
        blob.scale.set(1, 1.15, 1);
      }
    }
    function tube(p, m, pts, rad) {
      return mesh(
        p,
        new T.TubeGeometry(
          new T.CatmullRomCurve3(pts.map((a) => new V(...a))),
          100,
          rad,
          12,
        ),
        m,
      );
    }

    const leads = [
      tube(
        wire,
        ink,
        [
          [0, 0, 0],
          [0, 0, 1],
        ],
        0.018,
      ),
      tube(
        wire,
        ink,
        [
          [0, 0, 0],
          [0, 0, 1],
        ],
        0.018,
      ),
    ];
    let rise = -1;
    function flex(y) {
      if (rise === y + gap * 100) return;
      rise = y + gap * 100;
      leads.forEach((lead, i) => {
        let x = tabs[i],
          t = i ? 0.023 : -0.023;
        let pts = wiring
          ? [
              [x, y + 0.19, 0.035],
              [x + 0.021, y + 0.13, 0.072],
              [x * 0.66, y + 0.053, 0.094],
              [0.015 + t, y - 0.13, 0.09],
              [0.015 + t, y - 0.26, 0.09],
            ]
          : [
              [x, y + 0.188, 0.035],
              [x + 0.035, y + 0.163, 0.062],
              [x + 0.085, y + 0.17, 0.012],
              [x + 0.074, 0.266 + y * 0.93, -0.267],
              [x + 0.032, 0.273 + y * 0.52, -0.52],
              [0.005 + t, 0.28, -0.872],
            ];
        if (wiring) {
          pts[0][1] -= gap;
          pts[1][1] -= gap * 0.77;
          pts[2][1] -= gap * 0.28;
        }
        lead.geometry.dispose();
        lead.geometry = new T.TubeGeometry(
          new T.CatmullRomCurve3(pts.map((v) => new V(...v))),
          55,
          0.016,
          10,
        );
      });
    }
    let jacket = tube(
      wire,
      rubber,
      [
        [0.015, 3.34, 0.09],
        [0.015, 2.83, 0.09],
        [-0.13, 1.2, -0.08],
        [0.005, 0.28, -0.872],
      ],
      0.056,
    );
    jacket.visible = false;
    // Overhand strain relief just inside the cable entry.
    const knot = tube(
      wire,
      rubber,
      [
        [0.005, 0.28, -0.85],
        [0.029, 0.29, -1.23],
        [0.37, 0.29, -1.51],
        [0.46, 0.27, -1.87],
        [0.23, 0.24, -2.05],
        [-0.12, 0.27, -1.87],
        [-0.06, 0.41, -1.54],
        [0.23, 0.45, -1.55],
        [0.28, 0.42, -1.84],
        [0.1, 0.37, -2.18],
        [0.09, 0.27, -2.52],
      ],
      0.061,
    );
    const route = [
      [0.09, 0.27, -2.5],
      [0.09, 0.25, -3.3],
      [0.4, 0.065, -4.12],
      [1.5, 0.065, -4.4],
      [3, 0.065, -3.75],
      [3.48, 0.065, -2.86],
      [3.42, 0.12, -2.1],
    ];
    tube(wire, rubber, route, 0.065);
    let jack = group(wire);
    jack.position.set(...route.at(-1));
    jack.rotation.x = Math.PI / 2;
    jack.rotation.y = 0;
    jack.rotateZ(0.18);
    for (let [a, b, m] of [
      [0.09, 0.27, rubber],
      [0.14, 0.78, dark],
      [0.12, 0.055, black],
      [0.067, 0.42, gold],
      [0.067, 0.045, black],
      [0.076, 0.125, gold],
    ]) {
      let y = jack.userData.y || 0;
      cyl(jack, m, a, b, y + b / 2);
      jack.userData.y = y + b;
    }
    for (let i = 0; i < 6; i++)
      ring(jack, black, 0.138, 0.009, 0.34 + i * 0.048);
    let shadowTex = texture(256, 256, (c) => {
      let g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
      for (let [n, o] of [
        [0, 0.96],
        [0.68, 0.79],
        [0.8, 0.43],
        [0.91, 0.13],
        [1, 0],
      ])
        g.addColorStop(n, "rgba(20,24,32," + o + ")");
      c.fillStyle = g;
      c.fillRect(0, 0, 256, 256);
    });
    let shadows = group();
    function shade(x, z, w, h, a) {
      let q = mesh(
        shadows,
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: a,
          depthWrite: false,
        }),
        x,
        -0.01,
        z,
      );
      q.rotation.x = -Math.PI / 2;
      return q;
    }
    shade(0, 0, 6.1, 6.1, 0.73);
    shade(0.36, -0.14, 7.3, 7, 0.26);
    let track = tube(
      shadows,
      new T.MeshBasicMaterial({
        color: 0x222630,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
      route.map(([x, y, z]) => [x + 0.035, 0, z]),
      0.095,
    );
    track.scale.y = 0.01;
    shade(3.35, -1.24, 0.46, 2.28, 0.29).rotation.z = -0.18;
    for (let g of parts) {
      let mats = new Map();
      g.traverse((a) => {
        if (
          a.material &&
          a.material !== led &&
          !(g === cap && a.material === paint)
        ) {
          if (!mats.has(a.material)) mats.set(a.material, a.material.clone());
          a.material = mats.get(a.material);
        }
      });
    }
    const palette = [
      ["Vermilion", "#f43e21"],
      ["Blue", "#334ed4"],
      ["Green", "#00aa75"],
      ["Yellow", "#ffbd13"],
      ["Purple", "#9253ea"],
    ];

    let yaw,
      pitch,
      zoom,
      started = 0,
      dirty = true,
      wiring = false,
      gap = 0,
      depth = 0,
      until = 0,
      prev = 0,
      auto = !motion.matches,
      manual = false,
      held = new Set(),
      pointers = new Map();
    paint.color.set("#334ed4");
    palette.forEach(([name, col], j) => {
      let b = document.createElement("button");
      b.style.setProperty("--c", col);
      b.setAttribute("aria-label", name);
      b.setAttribute("aria-pressed", j === 1);
      b.onclick = () => {
        paint.color.set(col);
        for (let x of $("colors").children)
          x.setAttribute("aria-pressed", x === b);
        dirty = true;
        b.blur();
      };
      $("colors").append(b);
    });
    function reset() {
      yaw = step === 3 ? -0.07 : step === 2 || step === 5 ? -0.08 : -0.32;
      pitch = [0.64, 0.31, 1.41, 0.09, 1.05, 1.16, 0.85, 0.65, 0.64][step];
      zoom = 1;
      dirty = true;
      manual = false;
    }
    function size() {
      r.setSize(viewer.clientWidth, viewer.clientHeight, false);
      dirty = true;
    }
    new ResizeObserver(size).observe(viewer);
    size();
    function magnify(f) {
      zoom = T.MathUtils.clamp(zoom * f, 0.45, 3.5);
      dirty = true;
    }
    change = () => {
      started = performance.now();
      reset();
      rise = -1;
      until = 0;
      depth = 0;
    };
    let ray = new T.Raycaster(),
      enabled = () => [0, 7, 8].includes(step);
    function hits(e) {
      let b = canvas.getBoundingClientRect();
      ray.setFromCamera(
        {
          x: (2 * (e.clientX - b.left)) / b.width - 1,
          y: 1 - (2 * (e.clientY - b.top)) / b.height,
        },
        cam,
      );
      return enabled() && ray.intersectObject(cap, true).length > 0;
    }
    function press(k) {
      if (!enabled()) return;
      held.add(k);
      until = performance.now() + 180;
      dirty = true;
    }
    function release(k) {
      held.delete(k);
      pointers.delete(k);
      dirty = true;
    }
    stopPress = () => {
      held.clear();
      pointers.clear();
      release("key");
    };
    window.addEventListener("blur", stopPress);
    canvas.ondblclick = reset;
    canvas.onwheel = (e) => {
      if (e.shiftKey) {
        e.preventDefault();
        magnify(Math.exp(-e.deltaY * 0.002));
      }
    };
    canvas.onpointerdown = (e) => {
      if (e.button) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (hits(e)) press(e.pointerId);
      manual = true;
      if (step === 0) {
        auto = false;
      }
    };
    canvas.onpointermove = (e) => {
      let p = pointers.get(e.pointerId);
      if (!p) {
        canvas.style.cursor = hits(e) ? "pointer" : "grab";
        return;
      }
      let dx = e.clientX - p[0],
        dy = e.clientY - p[1];
      if (pointers.size === 2) {
        let q = [...pointers.values()].find((v) => v !== p);
        magnify(
          (Math.hypot(q[0] - e.clientX, q[1] - e.clientY) + 1) /
            (Math.hypot(q[0] - p[0], q[1] - p[1]) + 1),
        );
      } else if (!held.has(e.pointerId)) {
        yaw -= dx * 0.012;
        pitch = T.MathUtils.clamp(pitch + dy * 0.012, -1.53, 1.53);
        dirty = true;
      }
      p[0] = e.clientX;
      p[1] = e.clientY;
    };
    for (let evt of ["pointerup", "pointercancel", "lostpointercapture"])
      window.addEventListener(evt, (e) => release(e.pointerId));
    window.addEventListener("keydown", (e) => {
      if (e.target.matches("select,input,textarea,button,a,summary")) return;
      if (e.target === canvas) {
        if (e.key === "+" || e.key === "=") magnify(1.2);
        if (e.key === "-") magnify(1 / 1.2);
        if (e.key === "0") reset();
      }
      if (e.code === "Space" && enabled()) {
        e.preventDefault();
        if (!e.repeat) press("key");
      }
      if (e.target === canvas && e.key.startsWith("Arrow")) {
        e.preventDefault();
        manual = true;
        let d = ["ArrowLeft", "ArrowDown"].includes(e.key) ? -1 : 1;
        if (["ArrowLeft", "ArrowRight"].includes(e.key)) yaw += d * 0.14;
        else pitch = T.MathUtils.clamp(pitch + d * 0.14, -1.53, 1.53);
        dirty = true;
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") release("key");
    });
    const pulse = ring(
      scene,
      new T.MeshBasicMaterial({ transparent: true, color: 0x0da58c }),
      2.73,
      0.033,
      0.02,
    );
    const limit = (v) => Math.min(1, Math.max(0, v)),
      smooth = (x) => {
        x = limit(x);
        return x * x * (3 - 2 * x);
      };
    function draw(t) {
      requestAnimationFrame(draw);
      if (step < 0 || document.hidden) return;
      const dt = Math.min(0.08, (t - prev) * 0.001);
      prev = t;
      let i = step,
        p = motion.matches
          ? 1
          : limit(
              (t - started) /
                [1, 1350, 2150, 1850, 1850, 2350, 3100, 2400, 1][i],
            ),
        target = held.size || t < until ? 1 : 0;
      if (i === 0 && auto && !manual) {
        yaw += dt * 0.21;
        dirty = true;
      }
      if (!dirty && p >= 1 && depth === target) return;
      dirty = p < 1;
      depth += (target - depth) * (1 - Math.exp(-dt * 32));
      if (Math.abs(target - depth) < 0.002) depth = target;
      let w = viewer.clientWidth,
        h = viewer.clientHeight,
        compact = w < 520 || h < 500,
        clear = [0, 1, 7, 8].includes(i) ? (compact ? 66 : 96) : 24;
      let full = i === 0 || i === 8,
        exp = i === 1,
        spread = exp ? smooth(p) : 0;
      wiring = i === 3;
      cap.visible = full || exp || i === 7;
      spring.visible = clip.visible = full || exp || i >= 6;
      rim.visible = full || exp || i >= 5;
      base.visible = shadows.visible = !wiring;
      mechanism.visible = i !== 2;
      jacket.visible = wiring;
      knot.visible = !wiring;
      let travel = depth * 0.061,
        fall = 1 - smooth(p),
        seat = 1 - smooth((p - 0.08) / 0.83);
      cap.position.y = spread * 5.95 + (i === 7 ? 2.85 * fall : 0) - travel;
      cap.rotation.y = i === 7 ? -Math.PI * 4 * fall : 0;
      rim.position.y = spread * 1.05;
      clip.position.y = spread * 4.76;
      rim.children.forEach(
        (g, j) =>
          (g.position.y =
            i === 5 ? 1.44 * (1 - smooth((p - j * 0.16) / 0.48)) : 0),
      );
      spring.position.y =
        spread * 3.12 + (i === 6 ? 2.21 * (1 - smooth(p / 0.46)) : 0);
      compress(travel);
      clip.children.forEach((g, j) => {
        let a = i === 6 ? 1 - smooth((p - 0.36 - j * 0.063) / 0.44) : 0;
        g.position.y = a * 3.09;
        g.rotation.y = -a * Math.PI * 4;
      });
      mechanism.position.y = wiring
        ? 3.5
        : i === 4
          ? 2.32 * seat
          : spread * 1.37;
      plunger.position.y = 0.817 - travel;
      gap = wiring ? 0.17 * (1 - smooth(p / 0.64)) : 0;
      solder.forEach((o) => (o.visible = !wiring || p > 0.61));
      flex(mechanism.position.y);
      const knotCount = knot.geometry.index.count;
      knot.geometry.setDrawRange(
        i === 2 ? Math.floor((knotCount * (1 - smooth(p / 0.8))) / 72) * 72 : 0,
        knotCount,
      );
      leads.forEach((o) => o.geometry.setDrawRange(0, i === 2 ? 0 : Infinity));
      pulse.visible = !!depth && full && pitch > 0;
      pulse.material.opacity = depth * 0.75;
      const span = wiring
        ? [1.85, 1.72]
        : exp
          ? [7.4, 10.8]
          : i === 2
            ? [6.4, 6.5]
            : i === 4
              ? [6.3, 6.2]
              : i === 5
                ? [6.4, 6.5]
                : i === 6
                  ? [7.1, 7.8]
                  : i === 7
                    ? [7.3, 7.6]
                    : [8.15, 5.95];
      let scale =
        Math.min(w / span[0], Math.max(110, h - clear) / span[1]) * zoom;
      cam.left = -w / 2 / scale;
      cam.right = -cam.left;
      cam.top = h / 2 / scale;
      cam.bottom = -cam.top;
      cam.updateProjectionMatrix();
      let center = wiring
        ? new V(0.11, 3.84, 0)
        : exp
          ? new V(0.12, 0.94 + 2.72 * spread, -0.12)
          : new V(
              full ? 0.23 : 0,
              i === 6 ? 1.74 : i === 7 ? 1.89 : 0.93,
              full ? -0.18 : 0,
            );
      let v = new V(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      );
      cam.position.copy(center).addScaledVector(v, 30);
      cam.lookAt(center);
      cam.translateY(
        -([0, 1, 7, 8].includes(i) ? (compact ? 20 : 32) : 0) / scale,
      );
      r.render(scene, cam);
    }
    requestAnimationFrame(draw);
  }
})().catch((error) => console.warn("3D switch unavailable", error));
