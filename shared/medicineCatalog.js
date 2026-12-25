const oneMg = 'https://www.1mg.com/drugs/'
const pharmEasy = 'https://pharmeasy.in/online-medicine-order/'
const nhs = 'https://www.nhs.uk/medicines/'
const item = (brand, generic, strength, text, source, products) => ({ brand, generic, strength, use: { text, ...source }, products })
const source = (url, source) => ({ url, source })
const product = (store, title, url, pack) => ({ store, title, url, pack, cached: true })

export const medicineCatalog = [
  item('ParaCIP', ['paracetamol', 'acetaminophen'], '500 mg', 'Paracetamol is used to relieve pain and reduce fever.', source(nhs + 'paracetamol-for-adults/', 'NHS'), [
    product('Tata 1mg', 'ParaCIP 500 Tablet', oneMg + 'paracip-500mg-tablet-26689', 10),
    product('PharmEasy', 'Paracip 500 Tablet', pharmEasy + 'paracip-500mg-strip-of-10-tablets-6879', 10)
  ]),
  item('Dolo', ['paracetamol', 'acetaminophen'], '650 mg', 'Paracetamol is used to relieve pain and reduce fever.', source(nhs + 'paracetamol-for-adults/', 'NHS'), [
    product('Tata 1mg', 'Dolo 650 Tablet', oneMg + 'dolo-650-tablet-74467', 15),
    product('PharmEasy', 'Dolo 650 Tablet', pharmEasy + 'dolo-650mg-strip-of-15-tablets-44140', 15)
  ]),
  item('Cetzine', ['cetirizine'], '10 mg', 'Cetirizine is an antihistamine used to relieve allergy symptoms.', source(nhs + 'cetirizine/', 'NHS'), [
    product('Tata 1mg', 'Cetzine Tablet', oneMg + 'Cetzine-Tablet-640732', null),
    product('PharmEasy', 'Cetzine 10 mg Tablet', pharmEasy + 'cetzine-10-mg-tablet-100-204807', 100)
  ]),
  item('Glycomet', ['metformin', 'metformin hydrochloride'], '500 mg', 'Metformin is used to help manage type 2 diabetes.', source(pharmEasy + 'glycomet-500mg-strip-of-10-tablets-49207', 'PharmEasy medicine information'), [
    product('Tata 1mg', 'Glycomet Tablet', oneMg + 'glycomet-500mg-tablet-18033', null),
    product('PharmEasy', 'Glycomet 500 mg Tablet', pharmEasy + 'glycomet-500mg-strip-of-10-tablets-49207', 10)
  ]),
  item('Amlong', ['amlodipine'], '5 mg', 'Amlodipine is used to treat high blood pressure and help prevent angina.', source(oneMg + 'amlong-tablet-792551', 'Tata 1mg medicine information'), [
    product('Tata 1mg', 'AMlong Tablet', oneMg + 'amlong-tablet-792551', null)
  ]),
  item('Atorva', ['atorvastatin'], '10 mg', 'Atorvastatin is used to lower cholesterol and reduce cardiovascular risk.', source(nhs + 'atorvastatin/', 'NHS'), [
    product('Tata 1mg', 'Atorva Tablet', oneMg + 'Atorva-Tablet-506170', 15),
    product('PharmEasy', 'Atorva 10 mg Tablet', pharmEasy + 'atorva-10mg-strip-of-15-tablets-222110', 15)
  ]),
  item('Pantocid', ['pantoprazole'], '40 mg', 'Pantoprazole reduces stomach acid and is used for acid reflux and certain stomach ulcers.', source(oneMg + '40-mg-332527', 'Tata 1mg medicine information'), [
    product('Tata 1mg', 'Pantocid Tablet', oneMg + '40-mg-332527', null),
    product('PharmEasy', 'Pantocid 40 Tablet', pharmEasy + 'pantocid-40mg-strip-of-15-tablets-25758', 15)
  ]),
  item('Thyronorm', ['levothyroxine', 'thyroxine'], '50 mcg', 'Levothyroxine replaces thyroid hormone in people with an underactive thyroid.', source(oneMg + 'thyronorm-50mcg-tablet-357013', 'Tata 1mg medicine information'), [
    product('Tata 1mg', 'THYronorm 50 mcg Tablet', oneMg + 'thyronorm-50mcg-tablet-357013', 120),
    product('PharmEasy', 'Thyronorm 50 mcg Tablet', pharmEasy + 'thyronorm-50mcg-bottle-of-120-tablets-175229', 120)
  ]),
  item('Brufen', ['ibuprofen'], '400 mg', 'Ibuprofen is used to relieve pain and inflammation.', source(pharmEasy + 'brufen-400mg-strip-of-20-tablets-4231932', 'PharmEasy medicine information'), [
    product('Tata 1mg', 'Brufen 400 Tablet', oneMg + 'brufen-400-tablet-70206', 20),
    product('PharmEasy', 'Brufen 400 mg Tablet', pharmEasy + 'brufen-400mg-strip-of-20-tablets-4231932', 20)
  ]),
  item('Telma', ['telmisartan'], '40 mg', 'Telmisartan is used to treat high blood pressure.', source(oneMg + 'telma-40-mg-tablet-340679', 'Tata 1mg medicine information'), [
    product('Tata 1mg', 'Telma 40 Tablet', oneMg + 'telma-40-mg-tablet-340679', 30)
  ]),
  item('Augmentin Duo', ['co-amoxiclav', 'amoxicillin clavulanic acid', 'amoxicillin + clavulanic acid'], '500 mg + 125 mg', 'Co-amoxiclav is a prescription antibiotic used for certain bacterial infections.', source(nhs + 'co-amoxiclav/', 'NHS'), [
    product('Tata 1mg', 'Augmentin 625 Duo Tablet', oneMg + 'augmentin-625-duo-tablet-138629', 10),
    product('PharmEasy', 'Augmentin 625 Duo Tablet', pharmEasy + 'augmentin-duo-625mg-strip-of-10-tablets-11551', 10)
  ])
]
