import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { exiftool } from 'exiftool-vendored';

const ORIGINALS_DIR = path.resolve('originals');
const PUBLIC_DIR = path.resolve('public');
const IMAGES_DIR = path.join(PUBLIC_DIR, 'images');
const PHOTOS_DIR = path.join(IMAGES_DIR, 'photos');

fs.mkdirSync(PHOTOS_DIR, { recursive: true });

function getHash(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('md5').update(buf).digest('hex').slice(0, 6);
}

async function generateBlur(filePath) {
  const buf = await sharp(filePath)
    .rotate()
    .resize(24)
    .blur(1.5)
    .jpeg({ quality: 50 })
    .toBuffer();
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

async function sampleCornerGlows(filePath) {
  const size = 64;
  const patch = 12;
  const { data, info } = await sharp(filePath)
    .rotate()
    .resize(size, size, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const ch = info.channels;
  const avgRegion = (x0, y0) => {
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let y = y0; y < y0 + patch; y++) {
      for (let x = x0; x < x0 + patch; x++) {
        const i = (y * size + x) * ch;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        count += 1;
      }
    }
    return rgbToHex(r / count, g / count, b / count);
  };

  return {
    tl: avgRegion(0, 0),
    tr: avgRegion(size - patch, 0),
    bl: avgRegion(0, size - patch),
    br: avgRegion(size - patch, size - patch),
  };
}

async function processPhoto(item) {
  const sourcePath = path.join(ORIGINALS_DIR, item.originalFile);
  const hash = getHash(sourcePath);
  const meta = await sharp(sourcePath).metadata();

  const isPng = item.originalFile.endsWith('.png');
  const fullFileName = `${item.id}.${hash}.jpg`;
  const gridFileName = `${item.id}-grid.${hash}.jpg`;
  const fullDest = path.join(PHOTOS_DIR, fullFileName);
  const gridDest = path.join(PHOTOS_DIR, gridFileName);

  console.log(`Processing Photo ${item.id} (${item.title}) from ${item.originalFile}...`);

  // 1. FULL SIZE (src)
  if (isPng) {
    // Lossless / ultra-high quality conversion to JPEG for PNG originals
    await sharp(sourcePath)
      .rotate()
      .jpeg({
        quality: 97,
        mozjpeg: true,
        chromaSubsampling: '4:4:4',
        progressive: true,
      })
      .toFile(fullDest);
  } else {
    // Lossless copy of original JPEG
    fs.copyFileSync(sourcePath, fullDest);
  }

  // Strip metadata (GPS, XMP, IPTC, thumbnails) while keeping ICC profile and Orientation
  try {
    await exiftool.write(fullDest, {}, [
      '-all=',
      '--icc_profile:all',
      '-tagsfromfile',
      '@',
      '-Orientation:all',
      '-overwrite_original',
    ]);
  } catch (err) {
    console.warn(`Exiftool notice on ${fullDest}:`, err.message);
  }

  const fullMeta = await sharp(fullDest).metadata();

  // 2. GRID VERSION (2000px long side, never upscale, mozjpeg 95, 4:4:4, progressive)
  const isLandscape = (fullMeta.width || 0) >= (fullMeta.height || 0);
  const maxDim = Math.max(fullMeta.width || 0, fullMeta.height || 0);

  let resizeOpts = { withoutEnlargement: true };
  if (maxDim > 2000) {
    if (isLandscape) {
      resizeOpts.width = 2000;
    } else {
      resizeOpts.height = 2000;
    }
  }

  await sharp(sourcePath)
    .rotate()
    .resize(resizeOpts)
    .withMetadata()
    .jpeg({
      quality: 95,
      mozjpeg: true,
      chromaSubsampling: '4:4:4',
      progressive: true,
    })
    .toFile(gridDest);

  try {
    await exiftool.write(gridDest, {}, [
      '-all=',
      '--icc_profile:all',
      '-overwrite_original',
    ]);
  } catch (err) {
    console.warn(`Exiftool notice on ${gridDest}:`, err.message);
  }

  const gridMeta = await sharp(gridDest).metadata();

  // 3. 24px Blur base64 + 4 corner glow colours
  const blur = await generateBlur(sourcePath);
  const glow = await sampleCornerGlows(sourcePath);

  const fullStat = fs.statSync(fullDest);
  const gridStat = fs.statSync(gridDest);

  return {
    ...item,
    src: `/images/photos/${fullFileName}`,
    grid: `/images/photos/${gridFileName}`,
    width: fullMeta.width,
    height: fullMeta.height,
    gridWidth: gridMeta.width,
    gridHeight: gridMeta.height,
    blur,
    glow,
    fullSizeKb: (fullStat.size / 1024).toFixed(1),
    gridSizeKb: (gridStat.size / 1024).toFixed(1),
  };
}

async function buildHero() {
  const heroPath = path.join(ORIGINALS_DIR, 'hero.jpeg');
  const hash = getHash(heroPath);
  const fileName = `hero-sunset.${hash}.webp`;
  const heroDest = path.join(IMAGES_DIR, fileName);

  console.log('Building Hero image (WebP q90, full dimensions)...');

  // Auto-rotate from EXIF, modulate saturation 0.82, keep ICC profile
  await sharp(heroPath)
    .rotate()
    .modulate({ saturation: 0.82 })
    .keepIccProfile()
    .webp({
      quality: 90,
      effort: 6,
    })
    .toFile(heroDest);

  try {
    await exiftool.write(heroDest, {}, [
      '-all=',
      '--icc_profile:all',
      '-overwrite_original',
    ]);
  } catch (err) {
    console.warn('Hero exiftool notice:', err.message);
  }

  const heroMeta = await sharp(heroDest).metadata();
  const blur = await generateBlur(heroDest);
  const stat = fs.statSync(heroDest);

  return {
    src: `/images/${fileName}`,
    width: heroMeta.width,
    height: heroMeta.height,
    sizeKb: (stat.size / 1024).toFixed(1),
    blur,
  };
}

async function buildPortraitPrint() {
  const portraitPath = path.join(ORIGINALS_DIR, 'portrait.png');
  const hash = getHash(portraitPath);
  const fileName = `portrait.${hash}.webp`;
  const portraitDest = path.join(IMAGES_DIR, fileName);

  console.log('Building Light-mode Portrait print (4:5 sharp WebP q94, metadata stripped, no filters)...');

  const srcMeta = await sharp(portraitPath).rotate().metadata();
  const srcW = srcMeta.width || 1086;
  const srcH = srcMeta.height || 1358;
  const targetRatio = 4 / 5;
  const currentRatio = srcW / srcH;

  let pipeline = sharp(portraitPath).rotate();
  if (Math.abs(currentRatio - targetRatio) > 0.005) {
    if (currentRatio > targetRatio) {
      const cropW = Math.round(srcH * targetRatio);
      const cropLeft = Math.round((srcW - cropW) / 2);
      pipeline = pipeline.extract({ left: cropLeft, top: 0, width: cropW, height: srcH });
    } else {
      const cropH = Math.round(srcW / targetRatio);
      const maxTop = Math.max(0, srcH - cropH);
      const extractTop = Math.round(maxTop * 0.72);
      pipeline = pipeline.extract({ left: 0, top: extractTop, width: srcW, height: cropH });
    }
  }

  await pipeline
    .toColorspace('srgb')
    .keepIccProfile()
    .webp({ quality: 94, effort: 6 })
    .toFile(portraitDest);

  try {
    await exiftool.write(portraitDest, {}, [
      '-all=',
      '--icc_profile:all',
      '-overwrite_original',
    ]);
  } catch (err) {
    console.warn('Portrait print exiftool notice:', err.message);
  }

  const meta = await sharp(portraitDest).metadata();
  const stat = fs.statSync(portraitDest);

  return {
    src: `/images/${fileName}`,
    width: meta.width,
    height: meta.height,
    sizeKb: (stat.size / 1024).toFixed(1),
    originalFile: 'portrait.png',
    generatedFileName: fileName,
  };
}

async function buildPortraitCutout() {
  const cutoutPath = path.join(ORIGINALS_DIR, 'portrait-cutout.png');
  const hash = getHash(cutoutPath);
  const fileName = `portrait-cutout.${hash}.webp`;
  const cutoutDest = path.join(IMAGES_DIR, fileName);

  console.log('Building Dark-mode Portrait cutout (1px soft alpha trim, wedge cleanup, WebP q95)...');

  const { data, info } = await sharp(cutoutPath)
    .toColorspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const W = info.width;
  const H = info.height;
  const C = info.channels;

  // 1. Measure opaque vertical bounds & cleanly remove the isolated lower-left warm olive wedge
  let maxOpaqueY = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * C;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a <= 10) continue;

      // Stray wedge lies in lower-left outside sleeve contour (y >= 1438, x <= 212),
      // distinctly darker & warmer (r > b) than the pale neutral striped sleeve.
      if (y >= 1438 && x <= 212) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if ((lum < 118 && r - b >= 8) || (y >= 1485 && x <= 190 && lum < 175)) {
          data[i + 3] = 0;
          continue;
        }
      }
      if (y > maxOpaqueY) maxOpaqueY = y;
    }
  }

  // 2. Soft 1px alpha trim around outer fringe (min of 3x3 cross eroded 1px, slightly feathered)
  const alphaOrig = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) {
    alphaOrig[p] = data[p * C + 3];
  }

  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const p = y * W + x;
      const a = alphaOrig[p];
      if (a === 0) continue;

      const n = alphaOrig[p - W];
      const s = alphaOrig[p + W];
      const l = alphaOrig[p - 1];
      const r = alphaOrig[p + 1];
      const minNb = Math.min(n, s, l, r);

      // Only affect outer boundary pixels (keep interior hair strands untouched!)
      if (minNb < 220) {
        const eroded = Math.min(a, minNb);
        // Gentle blend keeps thin hair tips soft while trimming harsh 1px dark rim
        data[p * C + 3] = Math.round(eroded * 0.85 + a * 0.15);
      }
    }
  }

  const cropH = Math.min(H, maxOpaqueY + 1);
  // Write clean RGBA cropped to opaque torso bottom (no empty 478px dead band)
  const alphaBuf = Buffer.alloc(W * H);
  for (let p = 0; p < W * H; p++) alphaBuf[p] = data[p * C + 3];

  // Very light 0.45px blur solely on edge alpha makes the 1px trim look organic
  const softAlpha = await sharp(alphaBuf, { raw: { width: W, height: H, channels: 1 } })
    .blur(0.45)
    .raw()
    .toBuffer();

  for (let p = 0; p < W * H; p++) {
    if (alphaOrig[p] === 0) {
      data[p * C + 3] = 0;
    } else if (data[p * C + 3] < 245) {
      data[p * C + 3] = Math.min(data[p * C + 3], softAlpha[p]);
    }
  }

  await sharp(data, { raw: { width: W, height: H, channels: C } })
    .extract({ left: 0, top: 0, width: W, height: cropH })
    .webp({ quality: 95, alphaQuality: 100, effort: 6 })
    .toFile(cutoutDest);

  try {
    await exiftool.write(cutoutDest, {}, [
      '-all=',
      '--icc_profile:all',
      '-overwrite_original',
    ]);
  } catch (err) {
    console.warn('Portrait cutout exiftool notice:', err.message);
  }

  const meta = await sharp(cutoutDest).metadata();
  const stat = fs.statSync(cutoutDest);

  return {
    src: `/images/${fileName}`,
    width: meta.width,
    height: meta.height,
    sizeKb: (stat.size / 1024).toFixed(1),
    originalFile: 'portrait-cutout.png',
    generatedFileName: fileName,
  };
}

async function buildOgImage() {
  const heroPath = path.join(ORIGINALS_DIR, 'hero.jpeg');
  const ogDest = path.join(PUBLIC_DIR, 'og-image.jpg');

  console.log('Building OG image (1200x630, centered on tree and power pole)...');
  await sharp(heroPath)
    .rotate()
    .resize(1200, 630, {
      fit: 'cover',
      position: sharp.position.center,
    })
    .jpeg({ quality: 85, mozjpeg: true })
    .toFile(ogDest);

  const stat = fs.statSync(ogDest);
  return {
    src: '/og-image.jpg',
    sizeKb: (stat.size / 1024).toFixed(1),
  };
}

async function main() {
  const photoDefinitions = [
    {
      id: '01',
      originalFile: '07.png',
      title: 'Waterfall',
      alt: 'Waterfall cascading down dark rocky cliff faces surrounded by green foliage',
      caption: 'Randha Waterfall, near Bhandardara',
      year: '2026',
      story: 'During an industrial visit, our bus stopped near the main falls for a short break. I drifted a little away from the crowd and found this smaller drop instead. What held me there was the open green farmland spreading out above the dark rock.',
      light: 'Daylight, open sun on the upper grass',
      lookCloser: 'Two small figures stand under a tree on the grass ridge above the drop, giving scale to the dark rock face below.',
      teaser: true,
    },
    {
      id: '02',
      originalFile: '02.jpeg',
      title: 'Cat in Foliage',
      alt: 'Tabby cat with green eyes looking outward through sunlit green tree leaves',
      caption: 'Malegaon',
      year: '2025',
      story: 'She wandered close to home one day, and I stepped softly, half sure she would bolt at the first movement. Instead, she held her ground right inside the leaves. Calm and unbothered, she stayed long enough to look straight through the green and let me take the frame.',
      light: 'Direct sunlight filtering through leaves',
      lookCloser: "Light passes right through the fur inside the cat's right ear, turning it warm orange against the green leaves.",
      teaser: true,
    },
    {
      id: '03',
      originalFile: '04.jpg',
      title: 'Morning Street',
      alt: 'City street bathed in warm sunrise light with dust haze filtering through tree branches',
      caption: 'Mhasrul, Nashik',
      year: '2025',
      story: 'Winter mornings near college usually give me a good excuse to stay indoors. This one pulled me outside anyway. Before traffic woke the road up, the fog sat low behind the trees and turned an ordinary, busy street into something quiet and slow.',
      light: 'Low winter morning sun through fog',
      lookCloser: 'A single lamppost shadow runs straight down the near lane toward the camera, splitting the bright road in two.',
      teaser: true,
    },
    {
      id: '04',
      originalFile: '03.jpeg',
      title: 'Red Rose',
      alt: 'Close-up of a blooming red rose flower with detailed petals',
      caption: 'Nashik',
      year: '2026',
      story: 'I did not want to pluck it or even brush a petal. Getting in close without touching felt like the only fair way to look at it. The photograph was just a way to keep the flower where it belonged and still spend time with it later.',
      light: 'Hard direct sunlight against dark shadow',
      lookCloser: 'Two upright inner petals carry tiny darkened tips, and there is a small nick near the lower-left fold.',
      teaser: true,
    },
    {
      id: '05',
      originalFile: 'hero.jpeg',
      title: 'Sunset Silhouette',
      alt: 'Silhouette of trees and rooftops against an orange and dark sunset sky with utility power lines',
      caption: 'Malegaon',
      year: '2025',
      story: 'Summer vacations at the farm always give me slow evenings worth watching. I took this from the farm as the sky went orange behind the rooftops, wires, and trees. Everything below fell into pure black, keeping only the outline.',
      light: 'Summer sunset, warm low sky',
      lookCloser: 'One tiny pinpoint of light sits directly beneath the base of the tree trunk in the otherwise solid black foreground.',
      teaser: false,
    },
    {
      id: '06',
      originalFile: '09.jpeg',
      title: 'Gondeshwar Temple',
      alt: 'Carved stone towers and entrance of the ancient Gondeshwar temple complex under a clear blue sky',
      caption: 'Sinnar, Nashik',
      year: '2025',
      story: "We went out to Sinnar just for a casual visit, not expecting to stay very long. Standing in front of one of India's oldest surviving temple complexes changed that quickly. I came looking for a fun afternoon and ended up losing track of time reading the carved stone.",
      light: 'Clear open daylight',
      lookCloser: 'Two visitors stand inside the shadowed left pavilion, dwarfed by the carved stone tower and its flag to their right.',
      teaser: false,
    },
    {
      id: '07',
      originalFile: '05.jpeg',
      title: 'Wild Flower',
      alt: 'Close-up of a yellow wild daisy flower in sunlight',
      caption: 'Malegaon',
      year: '2025',
      story: 'Nobody planted this one or watered it, yet there it was, holding its own beside tangled grass and dry twigs. Garden flowers get all the attention, though a wild bloom has probably fought harder just to open. It felt worth stopping for something small that almost goes unnoticed.',
      light: 'Soft daylight against blurred brush',
      lookCloser: 'A tiny dark speck rests on the tip of the far-right petal, while the center florets spiral tightly inward.',
      teaser: false,
    },
    {
      id: '08',
      originalFile: '06.png',
      title: 'River Bend',
      alt: 'Calm river winding between green forested hills under a blue sky',
      caption: 'Bhandardara',
      year: '2026',
      story: 'From a bench near Bhandardara, I just sat and watched the water curve away between the green banks. Nothing dramatic was happening — no rush, no noise worth mentioning. I took the frame simply to remember how quiet that pause felt.',
      light: 'Open sky, scattered pale clouds',
      lookCloser: 'A pale band of bare rock marks the waterline along the far green bank, tracing the curve before the bend disappears.',
      teaser: false,
    },
    {
      id: '09',
      originalFile: '01.png',
      title: 'Storm Ridge',
      alt: 'Green hill ridge with a footpath leading toward a dramatic stormy sky',
      caption: 'Ramsej Fort, Nashik',
      year: '2026',
      story: 'Ramsej is an easy monsoon trek close to Nashik, though the sky had other ideas that day. Clouds closed in shortly after I started, and rain followed before the trail flattened out. Reaching the top felt earned, with the dark ridge opening across the wet valley below.',
      light: 'Heavy monsoon overcast after rain',
      lookCloser: 'The wet curve of the footpath catches the grey sky above, drawing the eye toward the flat-topped ridge ahead.',
      teaser: false,
    },
    {
      id: '10',
      originalFile: '08.jpeg',
      title: 'Cat on Ledge',
      alt: 'Portrait of a striped cat looking directly at the camera through foliage',
      caption: 'Malegaon',
      year: '2025',
      story: 'Same stray cat from the earlier frame, this time perched out on the ledge instead of tucked inside the leaves. She still held that easy calm, leaning forward to look right back at me. Meeting an animal that trusts the stillness enough to stay never really gets old.',
      light: 'Dappled sunlight along the ledge',
      lookCloser: "Bright curved whiskers stand out clearly across the dark shadowed fur on the right side of the cat's chest.",
      teaser: false,
    },
  ];

  const heroPortraitOnly = process.argv.includes('--hero-portrait');
  const portraitOnly = process.argv.includes('--portrait-only');
  const metaOnly = process.argv.includes('--meta-only');

  let processedPhotos = [];
  if (heroPortraitOnly || portraitOnly || metaOnly) {
    const existing = await import('../src/data/photos.js');
    const defsById = new Map(photoDefinitions.map((d) => [d.id, d]));
    processedPhotos = [];
    for (const p of existing.photos) {
      const def = defsById.get(p.id);
      const gridPath = p.grid ? path.join(PUBLIC_DIR, p.grid.replace(/^\//, '')) : null;
      const glowSource = gridPath && fs.existsSync(gridPath)
        ? gridPath
        : def
        ? path.join(ORIGINALS_DIR, def.originalFile)
        : null;
      const glow = glowSource && fs.existsSync(glowSource)
        ? await sampleCornerGlows(glowSource)
        : p.glow;
      processedPhotos.push({
        ...p,
        ...(def?.story ? { story: def.story } : {}),
        ...(def?.light ? { light: def.light } : {}),
        ...(def?.lookCloser ? { lookCloser: def.lookCloser } : {}),
        ...(glow ? { glow } : {}),
      });
    }
    console.log(
      metaOnly
        ? 'Updating photo metadata and corner glow colours only (--meta-only).'
        : portraitOnly
        ? 'Rebuilding portrait only (--portrait-only).'
        : 'Skipping gallery and OG images (--hero-portrait).'
    );
  } else {
    for (const item of photoDefinitions) {
      const res = await processPhoto(item);
      processedPhotos.push(res);
    }
  }

  let heroData;
  let portraitPrintData;
  let portraitCutoutData;
  let ogData;
  if (metaOnly) {
    const existing = await import('../src/data/photos.js');
    heroData = existing.heroImage;
    portraitPrintData = existing.portraitPrintImage || existing.portraitImage;
    portraitCutoutData = existing.portraitCutoutImage;
    ogData = { src: '/og-image.jpg', sizeKb: 'unchanged' };
  } else if (portraitOnly) {
    const existing = await import('../src/data/photos.js');
    heroData = existing.heroImage;
    portraitPrintData = await buildPortraitPrint();
    portraitCutoutData = await buildPortraitCutout();
    ogData = { src: '/og-image.jpg', sizeKb: 'unchanged' };
  } else {
    heroData = await buildHero();
    portraitPrintData = await buildPortraitPrint();
    portraitCutoutData = await buildPortraitCutout();
    ogData = heroPortraitOnly ? { src: '/og-image.jpg', sizeKb: 'unchanged' } : await buildOgImage();
  }

  await exiftool.end();

  // Generate src/data/photos.js
  const photosCode = `// Generated by scripts/build-photos.mjs — Revision 12
export const heroImage = ${JSON.stringify(heroData, null, 2)};

export const portraitPrintImage = ${JSON.stringify(portraitPrintData, null, 2)};

export const portraitCutoutImage = ${JSON.stringify(portraitCutoutData, null, 2)};

export const portraitImage = portraitPrintImage;

export const photos = [
${processedPhotos
  .map((p) => {
    const optionalLines = [
      p.story ? `    story: ${JSON.stringify(p.story)},` : null,
      p.light ? `    light: ${JSON.stringify(p.light)},` : null,
      p.lookCloser ? `    lookCloser: ${JSON.stringify(p.lookCloser)},` : null,
      p.glow ? `    glow: ${JSON.stringify(p.glow)},` : null,
    ]
      .filter(Boolean)
      .join('\n');
    return `  {
    id: ${JSON.stringify(p.id)},
    title: ${JSON.stringify(p.title)},
    src: ${JSON.stringify(p.src)},
    grid: ${JSON.stringify(p.grid)},
    width: ${p.width},
    height: ${p.height},
    gridWidth: ${p.gridWidth},
    gridHeight: ${p.gridHeight},
    alt: ${JSON.stringify(p.alt)},
    caption: ${JSON.stringify(p.caption)},
    year: ${JSON.stringify(p.year)},${optionalLines ? `\n${optionalLines}` : ''}
    teaser: ${p.teaser},
    blur: ${JSON.stringify(p.blur)}
  }`;
  })
  .join(',\n')}
];
`;

  fs.writeFileSync('src/data/photos.js', photosCode);
  console.log('Successfully generated src/data/photos.js');

  console.log('\n--- Build Summary ---');
  console.log(`Hero: ${heroData.src} (${heroData.width}x${heroData.height}, ${heroData.sizeKb} KB)`);
  console.log(`Portrait Print: ${portraitPrintData.src} (${portraitPrintData.width}x${portraitPrintData.height}, ${portraitPrintData.sizeKb} KB)`);
  console.log(`Portrait Cutout: ${portraitCutoutData.src} (${portraitCutoutData.width}x${portraitCutoutData.height}, ${portraitCutoutData.sizeKb} KB)`);
  console.log(`OG Image: ${ogData.src} (${ogData.sizeKb} KB)`);
  console.log('\nGallery Photos:');
  console.table(
    processedPhotos.map((p) => ({
      id: p.id,
      title: p.title,
      src: p.src,
      dims: `${p.width}x${p.height}`,
      size: `${p.fullSizeKb} KB`,
      gridDims: `${p.gridWidth}x${p.gridHeight}`,
      gridSize: `${p.gridSizeKb} KB`,
    }))
  );
}

main().catch(async (err) => {
  console.error(err);
  try {
    await exiftool.end();
  } catch {}
  process.exit(1);
});
