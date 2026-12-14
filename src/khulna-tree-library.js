/**
 * KHULNA CITY 13-SPECIES BOTANICAL TREE LIBRARY
 * Reusable registry of bespoke Blender 4.5 LTS botanical GLB models covering every iconic
 * tree species found across Khulna streets, campuses, yards, and cemeteries:
 *   raintree   (রেইনট্রি / কড়ই)     · neem       (নিম)         · mango      (আম)
 *   mahogany   (মেহগনি)             · banyan     (বট / পাকুড়)  · kadam      (কদম / বকুল)
 *   jackfruit  (কাঁঠাল)             · coconut    (নারিকেল)     · supari     (সুপারি)
 *   debdaru    (দেবদারু / অশোক)     · banana     (কলা গাছ)    · papaya     (পেঁপে গাছ)
 *   krishnachura (কৃষ্ণচূড়া)
 *
 * Each GLB uses multi-order curved 3D bark skeletons, cambered 3D leaf clusters, transferred
 * smooth radial-upward canopy normals, and only 2-3 GPU-instanced materials (~550-4,500 tris).
 */

export const KHULNA_TREE_SPECIES = {
  raintree:     { url: './assets/khulna_trees/khulna_raintree_koroi.glb',       bn: 'রেইনট্রি / কড়ই', defaultH: 11.4, isKrishnachura: false },
  neem:         { url: './assets/khulna_trees/khulna_neem.glb',                 bn: 'নিম গাছ',        defaultH: 10.2, isKrishnachura: false },
  mango:        { url: './assets/khulna_trees/khulna_mango_aam.glb',            bn: 'আম গাছ',         defaultH: 9.8,  isKrishnachura: false },
  mahogany:     { url: './assets/khulna_trees/khulna_mahogany_mehgoni.glb',     bn: 'মেহগনি গাছ',     defaultH: 12.6, isKrishnachura: false },
  banyan:       { url: './assets/khulna_trees/khulna_banyan_bot.glb',           bn: 'বট / পাকুড়',     defaultH: 11.8, isKrishnachura: false },
  kadam:        { url: './assets/khulna_trees/khulna_kadam_bakul.glb',          bn: 'কদম / বকুল',     defaultH: 11.6, isKrishnachura: false },
  jackfruit:    { url: './assets/khulna_trees/khulna_jackfruit_kanthal.glb',    bn: 'কাঁঠাল গাছ',     defaultH: 9.8,  isKrishnachura: false },
  coconut:      { url: './assets/khulna_trees/khulna_coconut_narikel.glb',      bn: 'নারিকেল গাছ',    defaultH: 12.2, isKrishnachura: false },
  supari:       { url: './assets/khulna_trees/khulna_supari_betel.glb',         bn: 'সুপারি গাছ',     defaultH: 12.4, isKrishnachura: false },
  debdaru:      { url: './assets/khulna_trees/khulna_debdaru_ashok.glb',        bn: 'দেবদারু / অশোক', defaultH: 11.2, isKrishnachura: false },
  banana:       { url: './assets/khulna_trees/khulna_banana_kola.glb',          bn: 'কলা গাছ ঝাড়',    defaultH: 4.2,  isKrishnachura: false },
  papaya:       { url: './assets/khulna_trees/khulna_papaya_pepe.glb',          bn: 'পেঁপে গাছ',      defaultH: 5.2,  isKrishnachura: false },
  krishnachura: { url: './assets/khulna_trees/khulna_krishnachura_natural.glb', bn: 'কৃষ্ণচূড়া',      defaultH: 10.6, isKrishnachura: true  },
};

export function createKhulnaTreeQueue() {
  const q = { shrub: [] };
  for (const key of Object.keys(KHULNA_TREE_SPECIES)) {
    q[key] = [];
  }
  return q;
}
