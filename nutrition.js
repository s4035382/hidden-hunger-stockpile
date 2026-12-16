// Nutrient references: USDA FoodData Central and the FDA nutrition label guide.
// https://fdc.nal.usda.gov/food-search/
// https://www.fda.gov/food/nutrition-facts-label/how-understand-and-use-nutrition-facts-label

const food = (name, nutrients, note) => ({name, nutrients, note})
const fresh = (name, nutrients) => food(name, nutrients, 'Fresh, unprocessed food.')
const formula = 'Amounts vary with the recipe and serving size.'
const label = 'Check the product label for amounts.'
const byAsset = {
  bread: food('Plain baguette', ['Carbohydrate', 'Protein'], 'Other nutrients vary with the flour and recipe.'),
  apple: fresh('Apple', ['Fiber', 'Vitamin C', 'Carbohydrate']),
  'hanh-la': fresh('Scallions', ['Vitamin K', 'Vitamin C', 'Folate']),
  'cai-thia': fresh('Bok choy', ['Vitamin C', 'Vitamin K', 'Calcium']),
  'cai-thao': fresh('Napa cabbage', ['Vitamin C', 'Vitamin K', 'Folate']),
  'cu-cai-do': fresh('Red radish', ['Vitamin C', 'Fiber', 'Potassium']),
  'ca-rot': fresh('Carrot', ['Beta-carotene (provitamin A)', 'Fiber', 'Potassium']),
  'ca-tim': fresh('Eggplant', ['Fiber', 'Potassium', 'Manganese']),
  'ca-chua': fresh('Tomato', ['Vitamin C', 'Potassium', 'Fiber']),
  toi: fresh('Garlic', ['Carbohydrate', 'Vitamin B6', 'Manganese']),
  'bi-do': fresh('Pumpkin', ['Beta-carotene (provitamin A)', 'Vitamin C', 'Potassium']),
  'ot-chuong': fresh('Bell pepper', ['Vitamin C', 'Fiber', 'Folate']),
  bottle: food('Cola', ['Carbohydrate', 'Added sugar (regular varieties)'], label),
  corona: food('Corona beer', ['Carbohydrate', 'Alcohol'], 'Amounts vary by product and bottle size.'),
  chivas: food('Chivas whisky', ['Alcohol'], 'Alcohol provides energy. Strength varies by product.'),
  papaya: fresh('Shredded papaya', ['Vitamin C', 'Fiber', 'Carbohydrate']),
  'crab-soup': food('Crab soup', ['Protein from crab', 'Carbohydrate from starch, if used', 'Sodium from seasoning'], formula),
  'beef-salad': food('Dried beef salad', ['Protein from beef', 'Fiber from vegetables', 'Sodium from seasoning'], formula)
}

const tins = {
  catita: 'Catita', electrico: 'Eléctrico', graciete: 'Graciete', 'minerva-azul': 'Minerva Blue',
  'minerva-cafe': 'Minerva Brown', 'minerva-verde': 'Minerva Green', minhota: 'Minhota',
  ortiz: 'Ortiz', 'santa-catarina': 'Santa Catarina', sumaco: 'Sumaco'
}
const candy = food('Candy', ['Carbohydrate', 'Added sugar (regular varieties)'], label)
const chocolate = food('Chocolate', ['Fat', 'Carbohydrate', 'Sugar (varies by type)'], label)
const chips = food('Savory snack', ['Carbohydrate', 'Fat', 'Sodium'], label)
const cereal = food('Breakfast cereal', ['Carbohydrate', 'Fiber (varies by type)'], 'Vitamins and minerals vary by cereal and fortification.')
const softDrink = food('Soft drink', ['Carbohydrate', 'Added sugar (regular varieties)'], label)
const unknown = food('Packaged food', [], 'Nutrition data unavailable for this illustrated package.')

function packagedFood(product) {
  const [brand, variety = ''] = product.replace(/\.\d{3}$/, '').split(/\s*\|\s*/)
  if (brand === 'SPRING') return food(variety === 'Mineral' ? 'Mineral water' : 'Drinking water', [], 'Plain water provides no calories. Mineral content varies by source.')
  if (brand === 'LIME') return food('Lime sparkling water', [], 'Sugar and calories vary by recipe.')
  if (brand === 'STEEP') return food('Bottled tea', ['Added sugar (if sweetened)'], label)
  if (brand === 'ORCHARD' || brand === 'SODA') return {...softDrink, name: 'Orange soda'}
  if (brand === 'GREEN') return {...softDrink, name: 'Lemon-lime soda'}
  if (brand === 'COLA') return {...softDrink, name: 'Cola'}
  if (brand === 'FIZZ' && variety === 'Grape') return {...softDrink, name: 'Grape soda'}
  if (brand === 'TONIC') return {...softDrink, name: 'Tonic water'}
  if (brand === 'QUICK') return food('Instant noodles', ['Carbohydrate', 'Fat (varies by type)', 'Sodium'], label)
  if (brand === 'PANTRY') return food('Roasted nuts', ['Fat', 'Protein', 'Fiber'], 'Sodium depends on the amount of salt added.')
  if (brand === 'GRAIN') return {...cereal, name: 'Corn flakes'}
  if (brand === 'HONEY') return {...cereal, name: 'Honey-flavored cereal'}
  if (brand === 'OATS') return {...cereal, name: 'Toasted oats'}
  if (brand === 'GOLDEN') return {...chips, name: 'Corn chips'}
  if (['CRUNCH', 'KETTLE', 'RIPPLE'].includes(brand)) return chips
  if (['CREAM', 'MELT'].includes(brand)) return chocolate
  if (brand === 'WAFER') return {...candy, name: 'Vanilla wafer', nutrients: ['Carbohydrate', 'Fat', 'Sugar']}
  if (['COOL', 'FIZZ', 'POP!'].includes(brand)) return food('Chewing gum', ['Sugar (regular varieties)'], 'Available in sugared and sugar-free varieties.')
  if (brand === 'MINT') return {...candy, name: 'Mints'}
  if (['SNAP', 'TANG'].includes(brand)) return {...candy, name: 'Gummies'}
  if (['KICK', 'ZING'].includes(brand)) return {...candy, name: 'Fruit chews'}
  return unknown
}

export function nutritionFor(asset, part = '', material = '') {
  if (Object.hasOwn(byAsset, asset)) return byAsset[asset]
  if (Object.hasOwn(tins, asset)) return food('Canned fish · ' + tins[asset], ['Protein', 'Vitamin B12'], 'Sodium and fat vary by fish, oil, and sauce.')
  if (['cold', 'pantry', 'candy'].includes(asset)) return packagedFood(part)
  if (asset === 'full' && /merchandise/i.test(part)) return unknown
  if (asset === 'shop' && /Packet strip|candy card/i.test(part)) {
    return /candy card/i.test(part) ? candy : {...unknown, name: 'Packaged snack'}
  }
  if (asset === 'jars') {
    if (/01 \||twist sweets/i.test(part)) return {...candy, name: 'Twist-wrapped candy'}
    if (/02 \||stick/i.test(part)) return {...unknown, name: 'Snack sticks'}
    if (/03 \||snack/i.test(part)) return {...unknown, name: 'Packaged snack'}
    return unknown
  }
  if (asset === 'vendor' && /Baguette|Score/.test(part)) return byAsset.bread
  if (asset === 'soup') {
    if (/Đu đủ/i.test(part) || material === 'Papaya') return byAsset.papaya
    if (/súp/i.test(part) || material === 'Broth') return byAsset['crab-soup']
    if (/bò|gỏi/i.test(part)) return byAsset['beef-salad']
  }
  return null
}
