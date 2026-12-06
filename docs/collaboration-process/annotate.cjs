/* Draws numbered boxes on screenshots. Job: [src, dst, crop|null, boxes]; box: [x1, y1, x2, y2, label, color]. */
const sharp = require('sharp')
const dir = process.argv[2]
const jobs = JSON.parse(process.argv[3])
;(async () => {
  for (const [src, dst, crop, boxes] of jobs) {
    let img = sharp(`${dir}/${src}`)
    if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] })
    const buf = await img.png().toBuffer()
    const { width, height } = await sharp(buf).metadata()
    const shapes = boxes.map(([x1, y1, x2, y2, label, c]) => { const color = c || '#dc2626'
      const badge = label
        ? `<circle cx="${x1}" cy="${y1}" r="17" fill="${color}"/><text x="${x1}" y="${y1 + 7}" font-family="Helvetica, Arial, sans-serif" font-size="20" font-weight="700" fill="#fff" text-anchor="middle">${label}</text>`
        : ''
      return `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" rx="8" fill="none" stroke="${color}" stroke-width="4"/>${badge}`
    }).join('')
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${shapes}</svg>`)
    await sharp(buf).composite([{ input: svg }]).png().toFile(`${dir}/${dst}`)
    console.log(dst, width, height)
  }
})()
