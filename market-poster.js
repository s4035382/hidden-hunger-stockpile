const posterSizes = [[504,680],[640,368],[488,690],[408,625]]
export const posterFont = new FontFace('Bellagia Display', 'url("./assets/BellagiaDisplay-Regular.otf") format("opentype")')
export const fontReady = posterFont.load().then(font => document.fonts.add(font), () => {})

function polygon(context, color, points) {
  context.fillStyle = color
  context.beginPath()
  points.forEach(([x,y], i) => i ? context.lineTo(x,y) : context.moveTo(x,y))
  context.closePath()
  context.fill()
}

function text(context, value, x, y, maxWidth, size, color, align = 'left') {
  context.font = size + 'px "Bellagia Display", Georgia, serif'
  if (context.measureText(value).width > maxWidth) {
    size *= maxWidth / context.measureText(value).width
    context.font = size + 'px "Bellagia Display", Georgia, serif'
  }
  context.textAlign = align
  context.textBaseline = 'alphabetic'
  context.fillStyle = color
  context.fillText(value, x, y)
}

function wrap(context, value, maxWidth, size) {
  context.font = size + 'px "Bellagia Display", Georgia, serif'
  const lines = []
  let line = ''
  for (const word of value.split(' ')) {
    const next = line ? line + ' ' + word : word
    if (line && context.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

function block(context, value, x, y, width, size, color, align = 'left', maxLines = 2) {
  let lines = wrap(context, value, width, size)
  while (lines.length > maxLines && size > 12) {
    size -= 2
    lines = wrap(context, value, width, size)
  }
  lines.forEach((line,i) => text(context,line,x,y+i*size*.98,width,size,color,align))
}

function product(context, image, x, y, width, height, tilt = 0, dropShadow = '#2317208f') {
  if (!image) return
  const scale = Math.min(width/image.width, height/image.height)
  const w = image.width*scale, h = image.height*scale
  context.save()
  context.translate(x+width/2,y+height/2)
  context.rotate(tilt)
  context.shadowColor = dropShadow
  context.shadowBlur = 10
  context.shadowOffsetY = 6
  context.drawImage(image, -w/2, -h/2, w, h)
  context.restore()
}

function printedPanel(context, color, x, y, w, h) {
  context.fillStyle = color
  context.fillRect(x,y,w,h)
}

function finePrint(context, content, x, y, width, color) {
  if (content.length) block(context,content.join('  /  '),x,y,width,27,color,'left',2)
}

export function drawMarketPoster(variant, entry, image) {
  const canvas = document.createElement('canvas')
  const [w,h] = posterSizes[variant]
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  const [first, ...rest] = entry.nutrients
  // Keep qualifiers on the poster without shrinking the headline.
  const featured = (first || 'Check the label').replace(/\s*\(.+\)$/, '')
  const qualifier = first?.slice(featured.length).trim()
  const details = first ? [qualifier, ...rest].filter(Boolean) : [entry.note]
  const name = entry.name
  const red = '#b91e2d', cream = '#fff1d8', yellow = '#ffdc43', ink = '#211c21'

  if (variant === 0) {
    // The diagonal header and the red band follow the vertical produce sign.
    printedPanel(c,cream,0,0,w,h)
    polygon(c,red,[[36,100],[296,34],[322,122],[37,171]])
    polygon(c,'#24255d',[[166,161],[451,88],[463,182],[235,243]])
    c.save()
    c.translate(62,139)
    c.rotate(-.21)
    text(c,'Nutrition',0,0,228,80,cream)
    c.restore()
    c.save()
    c.translate(247,208)
    c.rotate(-.21)
    text(c,'Facts',0,0,203,64,cream)
    c.restore()
    product(c,image,15,205,373,238,-.16)
    block(c,name,458,420,244,42,ink,'right')
    polygon(c,'#24255d',[[0,460],[177,446],[177,482],[0,490]])
    text(c,'Highlight',21,475,140,24,cream)
    printedPanel(c,red,0,483,w,197)
    text(c,featured,26,562,452,78,cream)
    finePrint(c,details,28,600,440,cream)
  } else if (variant === 1) {
    printedPanel(c,yellow,0,0,w,h)
    printedPanel(c,red,0,0,w,78)
    text(c,'Nutrition Facts',320,57,573,51,cream,'center')
    product(c,image,21,96,226,213,-.13)
    block(c,name,27,332,220,31,ink)
    c.save()
    c.translate(273,183)
    c.rotate(-.075)
    block(c,featured,0,0,334,75,ink,'left',2)
    c.restore()
    finePrint(c,details,274,294,337,ink)
  } else if (variant === 2) {
    printedPanel(c,red,0,0,w,h)
    printedPanel(c,'#921e26',12,11,w-24,205)
    text(c,'Nutrition',244,98,434,96,cream,'center')
    text(c,'Facts!',244,190,440,100,cream,'center')
    polygon(c,yellow,[[37,201],[445,216],[172,226]])
    printedPanel(c,'#f5c757',0,237,w,246)
    printedPanel(c,'#dab24d',254,249,2,222)
    product(c,image,10,245,231,220,-.13)
    block(c,name,280,298,183,38,ink,'left',2)
    finePrint(c,details,280,398,181,ink)
    printedPanel(c,'#a91423',13,497,w-26,180)
    text(c,'Contains',28,552,425,39,yellow)
    text(c,featured,28,633,430,79,yellow)
  } else {
    printedPanel(c,'#211b22',0,0,w,h)
    polygon(c,'#d52b24',[[81,252],[46,214],[59,162],[94,134],[118,66],[169,105],[203,35],[226,93],[291,63],[306,131],[353,161],[366,216],[338,272],[294,292],[118,293]])
    polygon(c,'#eb542b',[[93,243],[77,212],[94,161],[133,148],[149,103],[176,142],[209,85],[239,139],[282,108],[282,155],[337,182],[337,218],[314,251],[281,274],[122,270]])
    c.save()
    c.translate(208,185)
    c.rotate(-.13)
    text(c,'Nutrition',0,0,210,62,yellow,'center')
    text(c,'Facts',0,58,213,62,yellow,'center')
    c.restore()
    printedPanel(c,'#f4d455',0,307,w,318)
    product(c,image,7,316,228,184,-.09)
    block(c,name,236,379,160,32,ink,'left',3)
    text(c,featured,24,548,359,74,ink)
    finePrint(c,details,24,583,361,ink)
  }

  // A small eyelet for the single hanging cord.
  c.fillStyle = '#261920'
  c.beginPath()
  c.arc(w/2,10,4.6,0,Math.PI*2)
  c.fill()
  c.strokeStyle = '#e5c791'
  c.lineWidth = 1.4
  c.stroke()
  c.strokeStyle = '#2a18184f'
  c.lineWidth = 4
  c.strokeRect(2,2,w-4,h-4)
  return canvas
}

