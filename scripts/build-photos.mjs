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

  // 3. 24px Blur base64
  const blur = await generateBlur(sourcePath);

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

async function buildPortrait() {
  const portraitPath = path.join(ORIGINALS_DIR, 'portrait.png');
  const hash = getHash(portraitPath);
  const fileName = `portrait.${hash}.webp`;
  const portraitDest = path.join(IMAGES_DIR, fileName);

  console.log('Building Portrait print (4:5 sharp WebP q94, metadata stripped, no filters)...');

  const srcMeta = await sharp(portraitPath).rotate().metadata();
  const targetW = srcMeta.width;
  const targetH = Math.round((targetW * 5) / 4);
  const maxTop = Math.max(0, (srcMeta.height || targetH) - targetH);
  // Trim slightly more open sky from top than bottom to preserve full mountains & torso balance
  const extractTop = Math.round(maxTop * 0.72);

  await sharp(portraitPath)
    .rotate()
    .extract({ left: 0, top: extractTop, width: targetW, height: Math.min(targetH, srcMeta.height || targetH) })
    .toColorspace('srgb')
    .keepIccProfile()
    .webp({
      quality: 94,
      effort: 6,
    })
    .toFile(portraitDest);

  // Strip GPS/XMP/IPTC/EXIF location metadata while keeping ICC profile
  try {
    await exiftool.write(portraitDest, {}, [
      '-all=',
      '--icc_profile:all',
      '-overwrite_original',
    ]);
  } catch (err) {
    console.warn('Portrait exiftool notice:', err.message);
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
    processedPhotos = existing.photos.map((p) => {
      const def = defsById.get(p.id);
      return {
        ...p,
        ...(def?.story ? { story: def.story } : {}),
        ...(def?.light ? { light: def.light } : {}),
        ...(def?.lookCloser ? { lookCloser: def.lookCloser } : {}),
      };
    });
    console.log(
      metaOnly
        ? 'Updating photo metadata only (--meta-only).'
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
  let portraitData;
  let ogData;
  if (metaOnly) {
    const existing = await import('../src/data/photos.js');
    heroData = existing.heroImage;
    portraitData = existing.portraitImage;
    ogData = { src: '/og-image.jpg', sizeKb: 'unchanged' };
  } else if (portraitOnly) {
    const existing = await import('../src/data/photos.js');
    heroData = existing.heroImage;
    portraitData = await buildPortrait();
    ogData = { src: '/og-image.jpg', sizeKb: 'unchanged' };
  } else {
    heroData = await buildHero();
    portraitData = await buildPortrait();
    ogData = heroPortraitOnly ? { src: '/og-image.jpg', sizeKb: 'unchanged' } : await buildOgImage();
  }

  await exiftool.end();

  // Generate src/data/photos.js
  const photosCode = `// Generated by scripts/build-photos.mjs — Revision 11
export const heroImage = ${JSON.stringify(heroData, null, 2)};

export const portraitImage = ${JSON.stringify(portraitData, null, 2)};

export const photos = [
${processedPhotos
  .map((p) => {
    const optionalLines = [
      p.story ? `    story: ${JSON.stringify(p.story)},` : null,
      p.light ? `    light: ${JSON.stringify(p.light)},` : null,
      p.lookCloser ? `    lookCloser: ${JSON.stringify(p.lookCloser)},` : null,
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
  console.log(`Portrait: ${portraitData.src} (${portraitData.width}x${portraitData.height}, ${portraitData.sizeKb} KB)`);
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
