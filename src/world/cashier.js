import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, collisionBox, cylinder, makeCanvas, mesh, sign, standard } from './geometry.js';

function ellipsoid(parent, material, x, y, z, width, height, depth, segments = 20) {
  const part = mesh(parent, new T.SphereGeometry(1, segments, Math.max(12, Math.floor(segments * 0.75))), material, x, y, z);
  part.scale.set(width / 2, height / 2, depth / 2);
  return part;
}

function garment(parent, material, profile, depthScale, segments = 28) {
  const geometry = new T.LatheGeometry(profile.map(([radius, y]) => new T.Vector2(radius, y)), segments);
  const part = mesh(parent, geometry, material);
  part.scale.z = depthScale;
  return part;
}

function roundedPart(parent, material, x, y, z, width, height, depth, radius) {
  return mesh(parent, new RoundedBoxGeometry(width, height, depth, 2, radius), material, x, y, z);
}

function capsuleSegment(parent, material, x, y, z, radius, length) {
  return mesh(parent, new T.CapsuleGeometry(radius, length, 8, 16), material, x, y, z);
}

function createSculptedHeadGeometry() {
  // Equirectangular UV with front (+Z) centered at u = 0.5 and seam hidden at back (-Z).
  const geometry = new T.SphereGeometry(1, 36, 28, -Math.PI / 2, Math.PI * 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    let x = position.getX(i);
    let y = position.getY(i);
    let z = position.getZ(i);

    // Subtle cranial elongation (slightly deeper back of skull, gentle forehead taper).
    if (z < 0) z *= 1.05;
    if (y > 0.35) {
      const crownTaper = 1 - (y - 0.35) * 0.10;
      x *= crownTaper;
    }

    // Fuller warm cheeks & soft rounded jawline matching William's facial structure.
    if (y < 0.05 && y > -0.68 && z > 0) {
      const cheekFactor = Math.sin(((y + 0.68) / 0.73) * Math.PI);
      x *= 1 + 0.055 * cheekFactor * z;
      z *= 1 + 0.03 * cheekFactor;
    }

    // Softly tapered chin at the bottom front.
    if (y < -0.58) {
      const chinT = Math.min(1, (-0.58 - y) / 0.42);
      x *= 1 - 0.18 * chinT;
      if (z > 0) z *= 1 + 0.04 * (1 - chinT);
    }

    position.setXYZ(i, x, y, z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function createPhotoBlendedFaceTexture() {
  const width = 1024;
  const height = 512;

  const paintBaseSkin = (ctx) => {
    const cx = width * 0.5;
    ctx.fillStyle = '#d39f7e';
    ctx.fillRect(0, 0, width, height);

    // Gentle warm skin shading from front center toward nape/temples.
    const grad = ctx.createRadialGradient(cx, height * 0.52, 24, cx, height * 0.52, width * 0.34);
    grad.addColorStop(0, '#deb090');
    grad.addColorStop(0.55, '#d39f7e');
    grad.addColorStop(1, '#ba8566');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Short black hairline at crown and back of skull so 3D hair blends cleanly.
    ctx.fillStyle = '#171618';
    ctx.fillRect(0, 0, width, height * 0.24);
    ctx.fillRect(0, height * 0.24, width * 0.26, height * 0.44);
    ctx.fillRect(width * 0.74, height * 0.24, width * 0.26, height * 0.44);
  };

  const canvas = makeCanvas(width, height, paintBaseSkin);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;

  if (typeof Image !== 'undefined') {
    const photo = new Image();
    photo.decoding = 'async';
    photo.onload = () => {
      const ctx = canvas.getContext('2d');
      paintBaseSkin(ctx);

      // Crop William's real face cleanly from ref/william.jpeg (1024x681), excluding background.
      const faceW = 224;
      const faceH = 264;
      const temp = makeCanvas(faceW, faceH, (tctx) => {
        tctx.drawImage(photo, 430, 142, 102, 144, 0, 0, faceW, faceH);

        // Soft elliptical feather mask so the photo blends invisibly into the 3D skin tone.
        tctx.globalCompositeOperation = 'destination-in';
        tctx.save();
        tctx.translate(faceW * 0.5, faceH * 0.5);
        tctx.scale(1, faceH / faceW);
        const mask = tctx.createRadialGradient(0, 0, faceW * 0.28, 0, 0, faceW * 0.49);
        mask.addColorStop(0, 'rgba(0, 0, 0, 1)');
        mask.addColorStop(0.68, 'rgba(0, 0, 0, 0.96)');
        mask.addColorStop(0.88, 'rgba(0, 0, 0, 0.45)');
        mask.addColorStop(1, 'rgba(0, 0, 0, 0)');
        tctx.fillStyle = mask;
        tctx.fillRect(-faceW, -faceH, faceW * 2, faceH * 2);
        tctx.restore();
      });

      // Place feathered real face squarely on front (+Z) UV center (u = 0.5).
      ctx.drawImage(temp, (width - faceW) * 0.5, height * 0.255, faceW, faceH);
      texture.needsUpdate = true;
    };
    photo.src = import.meta.env.BASE_URL + 'textures/william-ref.jpeg';
  }

  return texture;
}

function chestLogoTexture() {
  return canvasTexture(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#132531';
    ctx.strokeStyle = '#d8734d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(8, 12, w - 16, h - 24, 14);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f4f1e8';
    ctx.lineWidth = 5;
    ctx.strokeRect(28, 42, 42, 34);
    ctx.beginPath();
    ctx.arc(49, 59, 9.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e8825a';
    ctx.beginPath();
    ctx.arc(49, 59, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f4f1e8';
    ctx.font = '700 24px sans-serif';
    ctx.fillText('PRO-VISION', 84, 59);
    ctx.fillStyle = '#e8825a';
    ctx.font = '700 18px monospace';
    ctx.fillText('CCTV SHOWROOM', 84, 86);
  });
}

function nameTagTexture() {
  return canvasTexture(256, 112, (ctx, w, h) => {
    ctx.fillStyle = '#0f1b24';
    ctx.strokeStyle = '#d8d2c5';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(6, 6, w - 12, h - 12, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d8734d';
    ctx.fillRect(10, 10, 14, h - 20);

    ctx.fillStyle = '#f6f3eb';
    ctx.font = '700 34px sans-serif';
    ctx.fillText('WILLIAM', 38, 56);
    ctx.fillStyle = '#a8bcc8';
    ctx.font = '600 20px monospace';
    ctx.fillText('KASIR CCTV', 38, 86);
  });
}

function tabletScreenTexture() {
  return canvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#101c25';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b3140';
    ctx.fillRect(12, 12, w - 24, 42);
    ctx.fillStyle = '#e8825a';
    ctx.fillRect(12, 12, 8, 42);
    ctx.fillStyle = '#f4f1e8';
    ctx.font = '700 18px sans-serif';
    ctx.fillText('PRO-VISION', 30, 39);

    for (let row = 0; row < 3; row++) {
      const y = 70 + row * 76;
      ctx.fillStyle = '#172733';
      ctx.beginPath();
      ctx.roundRect(14, y, w - 28, 62, 8);
      ctx.fill();
      ctx.fillStyle = '#284354';
      ctx.fillRect(24, y + 12, 44, 38);
      ctx.fillStyle = '#e6e2d8';
      ctx.fillRect(80, y + 16, 118, 10);
      ctx.fillStyle = '#7e99aa';
      ctx.fillRect(80, y + 34, 82, 8);
    }
  });
}

function cashierMarkerTexture() {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#162b3a';
    ctx.strokeStyle = '#f5f2e9';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(35, 35, 58, 58, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f5f2e9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(47, 48, 34, 24, 5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(56, 72);
    ctx.lineTo(52, 81);
    ctx.lineTo(64, 72);
    ctx.stroke();

    ctx.fillStyle = '#e8825a';
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.arc(64 + dx, 60, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function addCashierHair(headGroup, hairMaterial) {
  // Base sculpted hair cap covering crown, sides, and nape while exposing forehead cleanly.
  const capGeometry = new T.SphereGeometry(1, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const { position, normal } = capGeometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const radial = Math.hypot(x, z);
    if (radial < 1e-5) continue;
    const factor = 1 - 0.20 * (z / radial);
    const angle = Math.acos(position.getY(i)) * factor;
    const scale = Math.sin(angle) / radial;
    position.setXYZ(i, x * scale, Math.cos(angle), z * scale);
    normal.setXYZ(i, x * scale, Math.cos(angle), z * scale);
  }
  const cap = mesh(headGroup, capGeometry, hairMaterial, 0, 0.010, -0.008);
  cap.scale.set(0.104, 0.123, 0.109);

  // Neat side-swept top volume matching William's hairstyle in ref/william.jpeg.
  const topSweep = ellipsoid(headGroup, hairMaterial, 0.015, 0.098, 0.012, 0.158, 0.056, 0.152, 22);
  topSweep.rotation.z = -0.14;
  topSweep.rotation.x = 0.07;

  const frontSweep = ellipsoid(headGroup, hairMaterial, -0.020, 0.093, 0.044, 0.118, 0.042, 0.090, 20);
  frontSweep.rotation.z = 0.10;
  frontSweep.rotation.y = 0.18;

  // Tapered side fades & nape contour.
  for (const side of [-1, 1]) {
    const temple = ellipsoid(headGroup, hairMaterial, side * 0.091, 0.032, -0.012, 0.028, 0.090, 0.116, 16);
    temple.rotation.z = side * -0.08;
  }
  ellipsoid(headGroup, hairMaterial, 0, -0.018, -0.078, 0.142, 0.105, 0.068, 18);
}

function createHand(parent, skinMaterial, side, curl = 0.34) {
  const hand = new T.Group();
  parent.add(hand);

  // Sculpted palm & wrist transition.
  ellipsoid(hand, skinMaterial, 0, -0.006, 0, 0.050, 0.034, 0.038, 14);
  roundedPart(hand, skinMaterial, 0, -0.048, 0.002, 0.068, 0.076, 0.026, 0.011);

  // Thumb angled naturally inward.
  const thumb = new T.Group();
  thumb.position.set(side * -0.033, -0.036, 0.012);
  thumb.rotation.z = side * -0.52;
  thumb.rotation.x = 0.25;
  hand.add(thumb);
  capsuleSegment(thumb, skinMaterial, 0, -0.018, 0, 0.0085, 0.020);
  const thumbTip = new T.Group();
  thumbTip.position.set(0, -0.034, 0);
  thumbTip.rotation.x = 0.28;
  thumb.add(thumbTip);
  capsuleSegment(thumbTip, skinMaterial, 0, -0.012, 0, 0.0075, 0.014);

  // Four articulated fingers (index, middle, ring, pinky) with natural curve.
  const fingerSpecs = [
    { x: side * -0.022, len: 0.032, tip: 0.024, r: 0.0072, extraCurl: 0.0 },
    { x: side * -0.007, len: 0.036, tip: 0.026, r: 0.0074, extraCurl: 0.05 },
    { x: side * 0.008, len: 0.033, tip: 0.024, r: 0.0070, extraCurl: 0.10 },
    { x: side * 0.022, len: 0.026, tip: 0.019, r: 0.0062, extraCurl: 0.16 },
  ];
  for (const spec of fingerSpecs) {
    const finger = new T.Group();
    finger.position.set(spec.x, -0.082, 0.002);
    finger.rotation.x = curl + spec.extraCurl;
    hand.add(finger);
    capsuleSegment(finger, skinMaterial, 0, -spec.len * 0.5, 0, spec.r, spec.len * 0.55);

    const lower = new T.Group();
    lower.position.set(0, -spec.len, 0);
    lower.rotation.x = curl * 0.85 + spec.extraCurl;
    finger.add(lower);
    capsuleSegment(lower, skinMaterial, 0, -spec.tip * 0.5, 0, spec.r * 0.88, spec.tip * 0.5);
  }
  return hand;
}

function createDetailedShoe(parent, shoeMat, soleMat, trimMat) {
  const foot = new T.Group();
  parent.add(foot);

  // Rubber outsole resting flush at y = 0.
  roundedPart(foot, soleMat, 0, 0.014, 0.044, 0.104, 0.026, 0.258, 0.010);
  // Main shoe upper & heel cup.
  roundedPart(foot, shoeMat, 0, 0.052, 0.018, 0.096, 0.068, 0.172, 0.026);
  // Rounded toe box tapering slightly at front.
  ellipsoid(foot, shoeMat, 0, 0.046, 0.118, 0.094, 0.054, 0.118, 16);
  // Ankle collar & subtle tongue accent.
  cylinder(foot, shoeMat, 0, 0.086, -0.012, 0.045, 0.049, 0.036, 16);
  roundedPart(foot, trimMat, 0, 0.078, 0.048, 0.056, 0.018, 0.054, 0.006);
  return foot;
}

function createArticulatedLeg(parent, trousersMat, shoeMat, soleMat, trimMat, hipPose) {
  const hip = new T.Group();
  hip.position.set(hipPose.x, hipPose.y, hipPose.z);
  hip.rotation.set(hipPose.hipX, hipPose.hipY, hipPose.hipZ);
  parent.add(hip);

  // Anatomically tapered thigh (hip -> knee).
  garment(hip, trousersMat, [
    [0, -0.415], [0.064, -0.415], [0.069, -0.34], [0.079, -0.22],
    [0.091, -0.10], [0.096, -0.01], [0.082, 0.035], [0, 0.045],
  ], 1.08, 22);

  // Knee joint.
  const knee = new T.Group();
  knee.position.set(0, -0.415, 0);
  knee.rotation.x = hipPose.kneeX;
  hip.add(knee);
  ellipsoid(knee, trousersMat, 0, 0, 0.008, 0.126, 0.116, 0.128, 16);

  // Tapered lower leg / calf -> trouser cuff above ankle.
  garment(knee, trousersMat, [
    [0, -0.385], [0.056, -0.385], [0.059, -0.32], [0.068, -0.20],
    [0.073, -0.10], [0.067, -0.02], [0, 0.01],
  ], 1.06, 22);

  // Ankle & shoe leveled flat against floor.
  const ankle = new T.Group();
  ankle.position.set(0, -0.455, 0);
  ankle.rotation.set(-(hipPose.hipX + hipPose.kneeX), hipPose.footYaw, -hipPose.hipZ);
  knee.add(ankle);
  createDetailedShoe(ankle, shoeMat, soleMat, trimMat);
  return { hip, knee, ankle };
}

export function createCashierNPC(scene, obstacles) {
  const x = 0;
  const z = -2.2;

  const root = new T.Group();
  root.position.set(x, 0, z);
  root.rotation.y = 0;
  scene.add(root);

  const polo = standard('#1b3140', { roughness: 0.89 });
  const poloDark = standard('#13232e', { roughness: 0.92 });
  const poloTrim = standard('#d8734d', { roughness: 0.84 });
  const apron = standard('#121e28', { roughness: 0.94 });
  const apronPocket = standard('#182834', { roughness: 0.94 });
  const trousers = standard('#23272e', { roughness: 0.93 });
  const shoe = standard('#1b1d22', { roughness: 0.82 });
  const sole = standard('#d8d5cc', { roughness: 0.92 });
  const shoeTrim = standard('#2d333c', { roughness: 0.88 });
  const skin = standard('#d39f7e', { roughness: 0.80 });
  const hair = standard('#171618', { roughness: 0.90 });
  const buttonMat = standard('#ebe7de', { roughness: 0.5 });

  // Contrapposto pelvis: shifted slightly over right supporting leg (-X), subtle tilt.
  const pelvis = new T.Group();
  pelvis.position.set(-0.015, 0.87, 0);
  pelvis.rotation.z = -0.032;
  pelvis.rotation.y = 0.05;
  root.add(pelvis);

  ellipsoid(pelvis, trousers, 0, 0.01, 0, 0.365, 0.215, 0.228, 22);

  // Articulated legs in natural contrapposto:
  // Right leg (-X) bears weight straight & grounded; left leg (+X) relaxes slightly forward & outward.
  createArticulatedLeg(root, trousers, shoe, sole, shoeTrim, {
    x: -0.104, y: 0.870, z: -0.012,
    hipX: 0.01, hipY: -0.04, hipZ: 0.012,
    kneeX: 0.01, footYaw: -0.05,
  });
  createArticulatedLeg(root, trousers, shoe, sole, shoeTrim, {
    x: 0.108, y: 0.865, z: 0.032,
    hipX: -0.11, hipY: 0.08, hipZ: -0.032,
    kneeX: 0.16, footYaw: 0.16,
  });

  // Upper torso with natural counter-rotation & counter-tilt against the pelvis.
  const upperTorso = new T.Group();
  upperTorso.position.set(0, 0.04, 0);
  upperTorso.rotation.z = 0.045;
  upperTorso.rotation.y = -0.075;
  pelvis.add(upperTorso);

  // Anatomically contoured chest, waist & trapezius slope (7.5-head proportions).
  garment(upperTorso, polo, [
    [0, -0.04], [0.184, -0.04], [0.186, 0.04], [0.182, 0.15],
    [0.194, 0.27], [0.214, 0.39], [0.224, 0.48], [0.208, 0.54],
    [0.156, 0.578], [0.090, 0.606], [0, 0.610],
  ], 0.64, 30);

  // Subtle sculpted chest & trapezius shoulder fullness.
  for (const side of [-1, 1]) {
    const trap = ellipsoid(upperTorso, polo, side * 0.115, 0.545, -0.005, 0.155, 0.082, 0.145, 16);
    trap.rotation.z = side * -0.28;
    ellipsoid(upperTorso, polo, side * 0.082, 0.405, 0.082, 0.162, 0.175, 0.115, 18);
  }

  // Polo placket & buttons on front (+Z).
  roundedPart(upperTorso, poloDark, 0, 0.455, 0.132, 0.036, 0.215, 0.014, 0.004);
  for (const by of [0.515, 0.465, 0.415]) {
    ellipsoid(upperTorso, buttonMat, 0, by, 0.141, 0.011, 0.011, 0.006, 10);
  }

  // Tailored polo collar with terracotta edge accent.
  garment(upperTorso, polo, [[0.068, 0.584], [0.081, 0.598], [0.073, 0.630], [0.060, 0.634]], 0.94, 24);
  for (const side of [-1, 1]) {
    const collar = roundedPart(upperTorso, polo, side * 0.050, 0.576, 0.068, 0.064, 0.094, 0.020, 0.008);
    collar.rotation.x = 0.46;
    collar.rotation.z = side * -0.44;
    const trim = roundedPart(upperTorso, poloTrim, side * 0.052, 0.578, 0.079, 0.060, 0.012, 0.008, 0.003);
    trim.rotation.x = 0.46;
    trim.rotation.z = side * -0.44;
  }

  // Pro-Vision chest logo (left chest, +X) & William name tag (right chest, -X).
  sign(upperTorso, 0.088, 0.044, [0.094, 0.442, 0.142], chestLogoTexture(), { transparent: true });
  roundedPart(upperTorso, poloDark, -0.094, 0.442, 0.138, 0.082, 0.037, 0.008, 0.002);
  sign(upperTorso, 0.078, 0.034, [-0.094, 0.442, 0.143], nameTagTexture());

  // Wrapped dark-slate cashier half-apron around waist with belt & front pocket.
  roundedPart(pelvis, apron, 0, -0.01, 0.094, 0.368, 0.42, 0.056, 0.020);
  roundedPart(pelvis, apronPocket, 0, -0.01, 0.124, 0.242, 0.148, 0.016, 0.006);
  roundedPart(pelvis, poloTrim, 0, 0.192, 0.096, 0.376, 0.022, 0.058, 0.006);

  // Muscular neck transitioning smoothly into head.
  cylinder(upperTorso, skin, 0, 0.625, 0.004, 0.054, 0.064, 0.122, 20);

  // Sculpted head with blended real photo texture from ref/william.jpeg.
  const head = new T.Group();
  head.position.set(0, 0.735, 0.008);
  head.rotation.z = -0.025;
  upperTorso.add(head);

  const headMaterial = new T.MeshStandardMaterial({
    map: createPhotoBlendedFaceTexture(),
    roughness: 0.78,
  });
  const cranium = mesh(head, createSculptedHeadGeometry(), headMaterial, 0, 0, 0);
  cranium.scale.set(0.096, 0.114, 0.098);

  // Subtle 3D nose contour & sculpted ears.
  ellipsoid(head, skin, 0, -0.008, 0.096, 0.024, 0.028, 0.020, 14);
  for (const side of [-1, 1]) {
    const ear = ellipsoid(head, skin, side * 0.096, -0.004, -0.006, 0.022, 0.048, 0.026, 14);
    ear.rotation.y = side * -0.22;
  }
  addCashierHair(head, hair);

  // Left arm (+X): relaxed naturally by his side with soft elbow bend & articulated 5-finger hand.
  const leftShoulder = new T.Group();
  leftShoulder.position.set(0.224, 0.495, 0.002);
  leftShoulder.rotation.set(0.06, 0, 0.11);
  upperTorso.add(leftShoulder);

  ellipsoid(leftShoulder, polo, 0, 0.004, 0, 0.126, 0.118, 0.122, 18);
  garment(leftShoulder, polo, [
    [0, -0.22], [0.055, -0.22], [0.060, -0.14], [0.068, -0.04], [0.062, 0.02], [0, 0.04],
  ], 0.94, 22);
  cylinder(leftShoulder, poloTrim, 0, -0.218, 0, 0.057, 0.056, 0.016, 20);
  capsuleSegment(leftShoulder, skin, 0, -0.255, 0, 0.046, 0.045);

  const leftElbow = new T.Group();
  leftElbow.position.set(0, -0.290, 0);
  leftElbow.rotation.set(-0.24, 0, -0.08);
  leftShoulder.add(leftElbow);

  ellipsoid(leftElbow, skin, 0, 0, 0, 0.086, 0.084, 0.086, 14);
  cylinder(leftElbow, skin, 0, -0.125, 0, 0.044, 0.033, 0.245, 18);

  const leftWrist = new T.Group();
  leftWrist.position.set(0, -0.252, 0);
  leftWrist.rotation.set(0.05, -0.25, -0.06);
  leftElbow.add(leftWrist);
  createHand(leftWrist, skin, 1, 0.36);

  // Right arm (-X): bent politely forward holding a slim Pro-Vision catalog tablet.
  const rightShoulder = new T.Group();
  rightShoulder.position.set(-0.224, 0.495, 0.004);
  rightShoulder.rotation.set(-0.22, 0, -0.12);
  upperTorso.add(rightShoulder);

  ellipsoid(rightShoulder, polo, 0, 0.004, 0, 0.126, 0.118, 0.122, 18);
  garment(rightShoulder, polo, [
    [0, -0.22], [0.055, -0.22], [0.060, -0.14], [0.068, -0.04], [0.062, 0.02], [0, 0.04],
  ], 0.94, 22);
  cylinder(rightShoulder, poloTrim, 0, -0.218, 0, 0.057, 0.056, 0.016, 20);
  capsuleSegment(rightShoulder, skin, 0, -0.255, 0, 0.046, 0.045);

  const rightElbow = new T.Group();
  rightElbow.position.set(0, -0.290, 0);
  rightElbow.rotation.set(-1.02, 0.18, 0.26);
  rightShoulder.add(rightElbow);

  ellipsoid(rightElbow, skin, 0, 0, 0, 0.086, 0.084, 0.086, 14);
  cylinder(rightElbow, skin, 0, -0.125, 0, 0.044, 0.033, 0.245, 18);

  const rightWrist = new T.Group();
  rightWrist.position.set(0, -0.252, 0);
  rightWrist.rotation.set(0.28, 0.35, 0.12);
  rightElbow.add(rightWrist);
  createHand(rightWrist, skin, -1, 0.52);

  // Slim Pro-Vision showroom catalog tablet held in William's right hand.
  const tablet = new T.Group();
  tablet.position.set(0.028, -0.058, 0.030);
  tablet.rotation.set(-0.35, -0.22, -0.15);
  rightWrist.add(tablet);
  roundedPart(tablet, standard('#1c242b', { metalness: 0.45, roughness: 0.4 }), 0, 0, 0, 0.175, 0.235, 0.012, 0.005);
  sign(tablet, 0.158, 0.215, [0, 0, 0.007], tabletScreenTexture(), { toneMapped: false });

  // Collision box around William in the center of the store (below sightline height so canSee() is not self-blocked).
  collisionBox(obstacles, x, z, 0.64, 0.56, 1.05);

  // Invisible raycast hit volume covering William's body & head.
  const center = new T.Vector3(x, 1.48, z + 0.06);
  const target = new T.Mesh(
    new T.BoxGeometry(0.76, 1.35, 0.64),
    new T.MeshBasicMaterial({ visible: false }),
  );
  target.position.copy(center);
  target.userData.cashier = true;
  scene.add(target);

  // Floating chat bubble marker sprite above William's head.
  const icon = new T.Sprite(
    new T.SpriteMaterial({ map: cashierMarkerTexture(), transparent: true, depthWrite: false, toneMapped: false }),
  );
  icon.position.set(x, 2.04, z + 0.02);
  icon.scale.setScalar(0.36);
  icon.userData.cashier = true;
  scene.add(icon);

  let idleTime = 0;
  function update(dt, playerPosition) {
    idleTime += dt;

    // Gentle living breathing & subtle contrapposto weight sway.
    upperTorso.position.y = 0.04 + Math.sin(idleTime * 1.85) * 0.006;
    upperTorso.rotation.x = Math.sin(idleTime * 1.85) * 0.012;
    pelvis.rotation.z = -0.032 + Math.sin(idleTime * 0.9) * 0.008;
    leftShoulder.rotation.z = 0.11 + Math.sin(idleTime * 1.85 + 0.4) * 0.014;
    rightElbow.rotation.x = -1.02 + Math.sin(idleTime * 1.5) * 0.018;

    // Smoothly turn William's head toward the visitor when nearby.
    let desiredYaw = 0.05;
    if (playerPosition) {
      const dx = playerPosition.x - x;
      const dz = playerPosition.z - z;
      const distSq = dx * dx + dz * dz;
      if (distSq < 7.5 ** 2 && dz > -0.6) {
        desiredYaw = T.MathUtils.clamp(Math.atan2(dx, dz) + 0.075, -0.78, 0.78);
      }
    }
    head.rotation.y = T.MathUtils.lerp(head.rotation.y, desiredYaw, Math.min(1, dt * 4.5));
  }

  return {
    name: 'William',
    role: 'Kasir Pro-Vision',
    root,
    target,
    icon,
    center,
    viewPosition: [x, 0, z + 1.85],
    viewYaw: 0,
    update,
  };
}
