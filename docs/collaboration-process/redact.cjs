/* Covers sensitive text with solid boxes (not blur, which can be reversed), optionally cropping first.
   Job: [src, dst, crop|null, rects]; rect: [x1, y1, x2, y2]. */
const sharp = require('sharp')
const dir = process.argv[2]
const jobs = JSON.parse(process.argv[3])
;(async () => {
  for (const [src, dst, crop, rects] of jobs) {
    let img = sharp(`${dir}/${src}`)
    if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] })
    const buf = await img.png().toBuffer()
    const { width, height } = await sharp(buf).metadata()
    const boxes = rects.map(([x1, y1, x2, y2]) =>
      `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" rx="6" fill="#D1D5DB"/>`).join('')
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${boxes}</svg>`)
    await sharp(buf).composite([{ input: svg }]).png().toFile(`${dir}/${dst}`)
    console.log(dst, width, height)
  }
})()
