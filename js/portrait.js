// Cache the ASCII crop once, then draw visible spans directly. Avoid a
// second compositing pass on a masked canvas, which can drop whole tiles.
(() => {
  const panel = document.querySelector(".portrait");
  const photo = panel.querySelector("img");
  const canvas = panel.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const type = new Image();
  const texture = document.createElement("canvas");
  let columns, rows;
  const point = { x: 0, y: 0, power: 0 };
  const target = { x: 0, y: 0, power: 0 };
  let frame,
    bounds,
    visible = false,
    started,
    timer;
  let base, threshold;

  function resize() {
    bounds = panel.getBoundingClientRect();
    const { width, height } = bounds;
    if (!type.naturalWidth || !width || !height) return;
    const scale = Math.min(devicePixelRatio, 2, 2000 / width);
    canvas.width = texture.width = Math.round(width * scale);
    canvas.height = texture.height = Math.round(height * scale);
    const size = Math.max(canvas.width, canvas.height);
    const pos = getComputedStyle(photo)
      .objectPosition.split(" ")
      .map(parseFloat);
    texture
      .getContext("2d")
      .drawImage(
        type,
        ((canvas.width - size) * pos[0]) / 100,
        ((canvas.height - size) * pos[1]) / 100,
        size,
        size,
      );

    // Keep the dissolve aligned with the actual crop of the square image.
    columns = Math.min(160, Math.ceil(width / 7));
    rows = Math.ceil(height / 10);
    base = new Float32Array(columns * rows);
    threshold = new Float32Array(base.length);
    const mobile = matchMedia("(max-width: 700px)").matches;
    for (let i = 0; i < base.length; i++) {
      const x = (i % columns) / columns;
      const y = Math.floor(i / columns) / rows;
      const noise = Math.sin(i * 35.17) * 43758.5453;
      threshold[i] = noise - Math.floor(noise);
      const edge = mobile ? 1 - y : x;
      const along = mobile ? x : y;
      const wave = 0.03 * Math.sin(along * 14) + 0.019 * Math.cos(along * 29);
      base[i] = Math.max(0, Math.min(1, (0.24 + wave - edge) * 7));
    }
    request();
  }

  function request() {
    if (visible && base && !frame) frame = requestAnimationFrame(paint);
  }

  function paint(now) {
    frame = null;
    if (!visible) return;
    if (started === undefined) started = now;
    const sweep = motion.matches ? Math.max(0, 1 - (now - started) / 1150) : 0;
    let moving = false;
    for (const k of ["x", "y", "power"]) {
      const delta = target[k] - point[k];
      const settled = Math.abs(delta) < (k === "power" ? 0.008 : 0.4);
      point[k] = settled ? target[k] : point[k] + delta * 0.2;
      if (!settled) moving = true;
    }
    const w = bounds.width / columns;
    const h = bounds.height / rows;
    const radius = Math.min(178, bounds.width * 0.23);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let row = 0; row < rows; row++) {
      const top = Math.round((row * canvas.height) / rows);
      const height = Math.round(((row + 1) * canvas.height) / rows) - top;
      const dy = ((row + 0.5) * h - point.y) / radius;
      let start = -1;
      // Flush the final run at the right edge, even if the whole row is visible.
      for (let col = 0; col <= columns; col++) {
        const i = row * columns + col;
        const dx = ((col + 0.5) * w - point.x) / radius;
        const strength = Math.max(
          base[i],
          (sweep * 1.3 - col / columns - 0.12) * 3,
          point.power * (1.45 - dx * dx - dy * dy),
        );
        if (col < columns && strength > threshold[i]) {
          if (start < 0) start = Math.round((col * canvas.width) / columns);
        } else if (start >= 0) {
          const width = Math.round((col * canvas.width) / columns) - start;
          ctx.drawImage(
            texture,
            start,
            top,
            width,
            height,
            start,
            top,
            width,
            height,
          );
          start = -1;
        }
      }
    }
    if (moving || sweep) request();
  }

  function leave() {
    target.power = 0;
    request();
  }
  function inspect(e) {
    if (!motion.matches) return;
    const rect = panel.getBoundingClientRect();
    target.x = e.clientX - rect.left;
    target.y = e.clientY - rect.top;
    if (!point.power) Object.assign(point, { x: target.x, y: target.y });
    target.power = 1;
    request();
    clearTimeout(timer);
    if (e.pointerType !== "mouse") timer = setTimeout(leave, 850);
  }
  panel.addEventListener("pointermove", inspect);
  panel.addEventListener("pointerdown", inspect);
  panel.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") leave();
  });
  panel.addEventListener("pointercancel", leave);
  motion.addEventListener("change", () => {
    point.power = 0;
    leave();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) request();
    else {
      target.power = point.power = 0;
    }
  }).observe(panel);
  new ResizeObserver(resize).observe(panel);
  type.onload = resize;
  type.src = "img/portrait-type.svg";
})();
