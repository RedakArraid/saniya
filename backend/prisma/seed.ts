import {
  ContactSubject,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  PromoType,
  UserRole,
} from '@prisma/client';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

function copySeedAssets() {
  const seedAssetsDir = path.join(process.cwd(), 'prisma', 'seed-assets');
  const uploadsDir = path.join(process.cwd(), 'uploads');
  if (!fs.existsSync(seedAssetsDir)) {
    return;
  }
  const subdirs = ['products', 'ingredients'];
  for (const sub of subdirs) {
    const src = path.join(seedAssetsDir, sub);
    const dst = path.join(uploadsDir, sub);
    if (fs.existsSync(src)) {
      fs.mkdirSync(dst, { recursive: true });
      for (const file of fs.readdirSync(src)) {
        const srcFile = path.join(src, file);
        const dstFile = path.join(dst, file);
        if (fs.statSync(srcFile).isFile()) {
          fs.copyFileSync(srcFile, dstFile);
        }
      }
    }
  }
}

async function main() {
  copySeedAssets();

  // 1. StoreSettings
  await prisma.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      freeShippingThresholdCents: 5900,
      codFeeCents: 190,
      contactEmail: 'contact@saniyabeauty.com',
      contactPhone: '+33 7 82 46 02 61',
      contactHours: 'Du lundi au vendredi, de 9h à 18h',
      contactAddress: 'Saniya Beauty\nFrance',
      bannerLeftText: 'Livraison offerte dès 59 € d\'achat en France',
      bannerRightText: 'Produits naturels | Beurres de Côte d\'Ivoire',
      socialLinks: {
        instagram: 'https://instagram.com/saniyabeauty',
        tiktok: 'https://tiktok.com/@saniyabeauty',
        facebook: 'https://facebook.com/saniyabeauty',
        youtube: 'https://youtube.com/@saniyabeauty',
      },
    },
  });

  // 2. Shipping Methods
  const shippingMethods = [
    {
      code: 'HOME',
      name: 'Livraison à domicile',
      delay: '2 à 5 jours ouvrés',
      priceCents: 490,
      position: 1,
    },
    {
      code: 'RELAY',
      name: 'Point relais',
      delay: '2 à 4 jours ouvrés',
      priceCents: 390,
      position: 2,
    },
  ];
  for (const sm of shippingMethods) {
    await prisma.shippingMethod.upsert({
      where: { code: sm.code },
      update: {},
      create: sm,
    });
  }

  // 3. Promo Codes
  const promos = [
    {
      code: 'BIENVENUE10',
      description: '10 % de réduction sur votre commande',
      type: PromoType.PERCENT,
      value: 10,
      minSubtotalCents: 0,
      isActive: true,
    },
    {
      code: 'LIVRAISON',
      description: 'Livraison offerte dès 30 € d\'achat',
      type: PromoType.FREE_SHIPPING,
      value: 0,
      minSubtotalCents: 3000,
      isActive: true,
    },
  ];
  for (const p of promos) {
    await prisma.promoCode.upsert({
      where: { code: p.code },
      update: {},
      create: p,
    });
  }

  // 4. Ranges (Gammes)
  const rangesData = [
    {
      slug: 'corps',
      name: 'Gamme Corps',
      subtitle: 'Soin corporel nourrissant',
      tagline: 'Soin corporel nourrissant',
      theme: 'pink',
      position: 1,
    },
    {
      slug: 'cheveux',
      name: 'Gamme Cheveux',
      subtitle: 'Soins capillaires enrichis à l\'huile de ricin',
      tagline: 'Soins capillaires enrichis à l\'huile de ricin',
      theme: 'yellow',
      position: 2,
    },
    {
      slug: 'pure',
      name: 'Gamme Pure',
      subtitle: 'Beurres 100 % naturels (peau et cheveux)',
      tagline: 'Beurres 100 % naturels — Peau et cheveux',
      theme: 'green',
      position: 3,
    },
  ];
  const rangeBySlug: Record<string, string> = {};
  for (const r of rangesData) {
    const saved = await prisma.range.upsert({
      where: { slug: r.slug },
      update: r,
      create: r,
    });
    rangeBySlug[r.slug] = saved.id;
  }

  // 5. Needs (Besoins)
  const needsData = [
    { slug: 'hydratation', name: 'Hydratation', position: 1 },
    { slug: 'nutrition', name: 'Nutrition', position: 2 },
    { slug: 'reparation', name: 'Réparation', position: 3 },
    { slug: 'apaisement', name: 'Apaisement', position: 4 },
  ];
  const needBySlug: Record<string, string> = {};
  for (const n of needsData) {
    const saved = await prisma.need.upsert({
      where: { slug: n.slug },
      update: n,
      create: n,
    });
    needBySlug[n.slug] = saved.id;
  }

  // 6. Ingredients
  const ingredientsData = [
    {
      slug: 'beurre-de-karite',
      name: 'Beurre de karité',
      description: 'Protège et répare',
      imageUrl: '/uploads/ingredients/karite.png',
    },
    {
      slug: 'beurre-de-mangue',
      name: 'Beurre de mangue',
      description: 'Nourrit et assouplit',
      imageUrl: '/uploads/ingredients/mangue.png',
    },
    {
      slug: 'huile-de-ricin',
      name: 'Huile de ricin',
      description: 'Renforce et stimule la pousse',
      imageUrl: '/uploads/ingredients/ricin.png',
    },
    {
      slug: 'beurre-de-cacao',
      name: 'Beurre de cacao',
      description: 'Nourrit et gaine intensément',
      imageUrl: '/uploads/ingredients/cacao.png',
    },
    {
      slug: 'extrait-de-vanille',
      name: 'Vanille naturelle',
      description: 'Parfume et adoucit la peau',
      imageUrl: '/uploads/ingredients/vanille.png',
    },
  ];
  const ingredientBySlug: Record<string, string> = {};
  for (const ing of ingredientsData) {
    const saved = await prisma.ingredient.upsert({
      where: { slug: ing.slug },
      update: ing,
      create: ing,
    });
    ingredientBySlug[ing.slug] = saved.id;
  }

  // 7. Products (9 produits exacts)
  const productsData = [
    {
      slug: 'chantilly-karite-vanille-sugar',
      name: 'Chantilly Karité Vanille Sugar',
      rangeSlug: 'corps',
      subtitle: 'Soin corporel nourrissant au karité et vanille douce',
      labelTagline: 'Soin corporel',
      labelTarget: 'Peaux sèches à normales',
      shortDescription:
        'Une chantilly aérienne au beurre de karité de Côte d\'Ivoire et au parfum gourmand de vanille.',
      description:
        'Fouettée avec soin à partir de beurre de karité pur de Côte d\'Ivoire, cette chantilly corporelle fond instantanément au contact de la peau. Elle enveloppe le corps d\'un voile soyeux au parfum délicat de vanille sucrée tout en restaurant le film hydrolipidique.',
      benefits: [
        'Hydrate durablement sans film gras',
        'Adoucit les zones sèches (coudes, jambes, mains)',
        'Laisse un parfum vanillé réconfortant',
        'Convient à toute la famille',
      ],
      usage:
        'Prélevez une noisette de chantilly après la douche sur peau légèrement humide ou sèche, puis massez par mouvements circulaires jusqu\'à absorption complète.',
      highlights: [
        { icon: 'droplet', label: 'Hydrate intensément' },
        { icon: 'leaf', label: 'Karité pur' },
        { icon: 'sparkles', label: 'Texture aérienne' },
        { icon: 'heart', label: 'Peau satinée' },
      ],
      priceCents: 1590,
      volumeMl: 200,
      stock: 100,
      isBestSeller: true,
      salesCount: 142,
      needs: ['hydratation'],
      ingredients: ['beurre-de-karite', 'extrait-de-vanille'],
      imageFile: 'vanille-sugar.png',
      galleryExtras: [
        { url: '/images/editorial/vanille-sugar-lifestyle.png', alt: 'Application soin corporel Vanille Sugar' },
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
        { url: '/uploads/ingredients/vanille.png', alt: 'Gousses et fleur de vanille' },
        { url: '/uploads/ingredients/karite.png', alt: 'Noix de karité de Côte d\'Ivoire' },
      ],
    },
    {
      slug: 'chantilly-karite-coco-fraise',
      name: 'Chantilly Karité Coco Fraise',
      rangeSlug: 'corps',
      subtitle: 'Soin corporel hydratant au parfum fruité coco & fraise',
      labelTagline: 'Soin corporel',
      labelTarget: 'Peaux en quête d\'éclat',
      shortDescription:
        'Un soin corporel velouté associant beurre de karité, huile de coco et notes fraîches de fraise.',
      description:
        'Formulée pour transformer la routine quotidienne en un moment de plaisir, la Chantilly Karité Coco Fraise associe la richesse du karité de Côte d\'Ivoire à la douceur de l\'huile de noix de coco vierge. Sa texture mousseuse hydrate la peau en profondeur et lui laisse un toucher velouté.',
      benefits: [
        'Apporte souplesse et hydratation immédiate',
        'Nourrit grâce à l\'huile de coco vierge',
        'Parfum fruité frais et gourmand',
        'Pénètre rapidement sans coller',
      ],
      usage:
        'Appliquez chaque jour sur l\'ensemble du corps en massant délicatement, en insistant sur les zones déshydratées.',
      highlights: [
        { icon: 'droplet', label: 'Hydrate intensément' },
        { icon: 'leaf', label: 'Huile de coco' },
        { icon: 'sparkles', label: 'Éclat naturel' },
        { icon: 'heart', label: 'Parfum fruité' },
      ],
      priceCents: 1590,
      volumeMl: 200,
      stock: 100,
      isBestSeller: false,
      salesCount: 98,
      needs: ['hydratation'],
      ingredients: ['beurre-de-karite', 'extrait-de-vanille'],
      imageFile: 'coco-fraise.png',
      galleryExtras: [
        { url: '/images/editorial/coco-fraise-campaign.png', alt: 'Soin corporel Chantilly Karité Coco Fraise' },
        { url: '/images/editorial/coco-fraise-editorial.png', alt: 'Texture satinée Coco Fraise' },
        { url: '/images/editorial/coco-fraise-pierre.png', alt: 'Chantilly Karité Coco Fraise sur pierre naturelle' },
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
      ],
    },
    {
      slug: 'chantilly-karite-florale',
      name: 'Chantilly Karité Florale',
      rangeSlug: 'corps',
      subtitle: 'Soin corporel apaisant aux notes florales délicates',
      labelTagline: 'Soin corporel',
      labelTarget: 'Peaux sensibles et délicates',
      shortDescription:
        'Une chantilly douce et apaisante au beurre de karité et aux accords floraux subtils.',
      description:
        'Pensée pour les peaux sensibles ou sujettes aux tiraillements, la Chantilly Karité Florale calme et nourrit l\'épiderme dès la première application. Son bouquet floral léger offre une sensation d\'apaisement durable.',
      benefits: [
        'Apaise les tiraillements et rougeurs',
        'Nourrit intensément les peaux sèches',
        'Préserve la barrière cutanée',
        'Senteur florale légère et élégante',
      ],
      usage:
        'Faites chauffer une petite quantité entre vos mains et appliquez sur peau propre matin ou soir.',
      highlights: [
        { icon: 'heart', label: 'Apaise la peau' },
        { icon: 'leaf', label: 'Formule douce' },
        { icon: 'shield', label: 'Protège du froid' },
        { icon: 'waves', label: 'Peau souple' },
      ],
      priceCents: 1590,
      volumeMl: 200,
      stock: 100,
      isBestSeller: false,
      salesCount: 86,
      needs: ['nutrition', 'apaisement'],
      ingredients: ['beurre-de-karite', 'beurre-de-mangue'],
      imageFile: 'florale.png',
      galleryExtras: [
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
        { url: '/images/editorial/vanille-sugar-lifestyle.png', alt: 'Texture fondante sur la peau' },
        { url: '/images/whipped-cream-texture.png', alt: 'Texture chantilly' },
        { url: '/uploads/ingredients/karite.png', alt: 'Karité pur' },
      ],
    },
    {
      slug: 'chantilly-de-mangue',
      name: 'Chantilly de Mangue',
      rangeSlug: 'cheveux',
      subtitle: 'Soin capillaire enrichi à l\'huile de ricin',
      labelTagline: 'Hydrate en profondeur',
      labelTarget: 'Cheveux secs et cassants',
      shortDescription:
        'Une chantilly onctueuse et nourrissante à base de beurre de mangue et d\'huile de ricin.',
      description:
        'Une chantilly onctueuse et nourrissante à base de beurre de mangue, enrichie à l\'huile de ricin. Elle hydrate en profondeur, renforce la fibre capillaire et redonne souplesse et éclat aux cheveux secs et cassants.',
      benefits: [
        'Hydrate en profondeur',
        'Renforce et nourrit les cheveux',
        'Réduit la casse',
        'Laisse les cheveux souples et brillants',
      ],
      usage:
        'Prélevez une petite quantité, chauffez-la entre vos mains et appliquez sur les longueurs et les pointes, sur cheveux secs ou humides.\n\nPeut s\'utiliser en soin sans rinçage ou en bain d\'huile avant shampooing.',
      highlights: [
        { icon: 'droplet', label: 'Hydrate intensément' },
        { icon: 'leaf', label: 'Renforce les cheveux' },
        { icon: 'sparkles', label: 'Réduit la casse' },
        { icon: 'waves', label: 'Apporte souplesse et brillance' },
      ],
      priceCents: 1890,
      volumeMl: 200,
      stock: 100,
      isBestSeller: true,
      salesCount: 215,
      needs: ['hydratation', 'reparation'],
      ingredients: ['beurre-de-mangue', 'huile-de-ricin', 'beurre-de-karite'],
      imageFile: 'mangue.png',
      galleryExtras: [
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
        { url: '/images/whipped-cream-texture.png', alt: 'Texture chantilly de mangue' },
        { url: '/uploads/ingredients/mangue.png', alt: 'Mangue fraîche' },
        { url: '/uploads/ingredients/ricin.png', alt: 'Graines de ricin' },
      ],
    },
    {
      slug: 'chantilly-de-cacao',
      name: 'Chantilly de Cacao',
      rangeSlug: 'cheveux',
      subtitle: 'Soin capillaire nourrissant au beurre de cacao et ricin',
      labelTagline: 'Nourrit et assouplit',
      labelTarget: 'Cheveux rêches et ternes',
      shortDescription:
        'Un soin capillaire riche en beurre de cacao et huile de ricin pour gainer et assouplir.',
      description:
        'Alliance gourmande du beurre de cacao pur et de l\'huile de ricin, la Chantilly de Cacao scelle l\'hydratation au cœur de la fibre capillaire. Idéale pour les cheveux texturés, bouclés, frisés ou crépus en manque de souplesse.',
      benefits: [
        'Nourrit intensément les cheveux rêches',
        'Scelle l\'hydratation et définit les boucles',
        'Redonne brillance et douceur',
        'Protège les pointes fourchues',
      ],
      usage:
        'Appliquez une noisette sur cheveux humides après votre lait capillaire pour sceller l\'hydratation, ou en masque nourrissant avant lavage.',
      highlights: [
        { icon: 'leaf', label: 'Beurre de cacao' },
        { icon: 'droplet', label: 'Scelle l\'hydratation' },
        { icon: 'sparkles', label: 'Brillance miroir' },
        { icon: 'waves', label: 'Boucles souples' },
      ],
      priceCents: 1690,
      volumeMl: 200,
      stock: 100,
      isBestSeller: true,
      salesCount: 174,
      needs: ['nutrition'],
      ingredients: ['beurre-de-cacao', 'huile-de-ricin', 'beurre-de-karite'],
      imageFile: 'cacao.png',
      galleryExtras: [
        { url: '/images/editorial/cacao-cheveux-campaign.png', alt: 'Soin capillaire Chantilly de Cacao' },
        { url: '/images/editorial/cacao-cheveux-main.png', alt: 'Chantilly de Cacao pour cheveux texturés' },
        { url: '/images/editorial/cacao-epaule.png', alt: 'Rituel beauté Chantilly de Cacao' },
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
      ],
    },
    {
      slug: 'chantilly-de-karite-exotique',
      name: 'Chantilly de Karité Exotique',
      rangeSlug: 'cheveux',
      subtitle: 'Soin réparateur enrichi à l\'huile de ricin et karité',
      labelTagline: 'Nourrit, répare et protège',
      labelTarget: 'Cheveux abîmés et fragilisés',
      shortDescription:
        'Soin capillaire réparateur associant karité, mangue et huile de ricin fortifiante.',
      description:
        'Conçue pour les longueurs fragilisées par les manipulations, la chaleur ou le climat, la Chantilly de Karité Exotique répare la fibre en profondeur grâce à la synergie du beurre de karité et de l\'huile de ricin.',
      benefits: [
        'Répare les pointes fragilisées',
        'Fortifie la fibre capillaire de la racine aux pointes',
        'Protège des agressions extérieures',
        'Facilite le démêlage',
      ],
      usage:
        'Répartissez sur les longueurs avant le coiffage protecteur ou laissez poser 30 minutes sous serviette chaude avant le shampooing.',
      highlights: [
        { icon: 'shield', label: 'Répare et protège' },
        { icon: 'leaf', label: 'Huile de ricin' },
        { icon: 'sparkles', label: 'Anti-casse' },
        { icon: 'waves', label: 'Toucher soyeux' },
      ],
      priceCents: 1690,
      volumeMl: 200,
      stock: 100,
      isBestSeller: false,
      salesCount: 112,
      needs: ['nutrition', 'reparation'],
      ingredients: ['beurre-de-karite', 'huile-de-ricin', 'beurre-de-mangue'],
      imageFile: 'karite-exotique.png',
      galleryExtras: [
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
        { url: '/images/editorial/cacao-cheveux-main.png', alt: 'Soin capillaire naturel' },
        { url: '/uploads/ingredients/ricin.png', alt: 'Huile de ricin' },
        { url: '/uploads/ingredients/karite.png', alt: 'Noix de karité' },
      ],
    },
    {
      slug: 'chantilly-de-karite-pur',
      name: 'Chantilly de Karité Pur',
      rangeSlug: 'pure',
      subtitle: 'Beurre de karité 100 % naturel — peau et cheveux',
      labelTagline: 'Soin nourrissant',
      labelTarget: 'Peau et cheveux',
      shortDescription:
        'Beurre de karité brut de Côte d\'Ivoire fouetté sans parfum ni additif, multi-usage.',
      description:
        'Notre soin signature 100 % pur et naturel, sans parfum ajouté ni conservateur. Issu de coopératives de femmes en Côte d\'Ivoire, il est simplement fouetté pour obtenir une texture chantilly légère qui s\'applique aussi bien sur le visage, le corps que sur les cheveux.',
      benefits: [
        '100 % pur beurre de karité non raffiné',
        'Nourrit et répare les peaux les plus sèches',
        'Idéal pour les peaux sensibles, bébés et femmes enceintes',
        'Protège les pointes et apaise le cuir chevelu',
      ],
      usage:
        'Prélevez une petite quantité, faites fondre entre vos paumes et appliquez sur le corps, le visage, les lèvres ou les longueurs.',
      highlights: [
        { icon: 'leaf', label: '100 % naturel' },
        { icon: 'shield', label: 'Répare et protège' },
        { icon: 'heart', label: 'Multi-usages' },
        { icon: 'sparkles', label: 'Sans parfum' },
      ],
      priceCents: 1290,
      volumeMl: 200,
      stock: 100,
      isBestSeller: true,
      salesCount: 196,
      needs: ['nutrition', 'reparation'],
      ingredients: ['beurre-de-karite'],
      imageFile: 'karite-pur.png',
      galleryExtras: [
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
        { url: '/images/whipped-cream-texture.png', alt: 'Beurre de karité fouetté' },
        { url: '/uploads/ingredients/karite.png', alt: 'Noix de karité de Côte d\'Ivoire' },
        { url: '/images/shea-hands.png', alt: 'Récolte traditionnelle' },
      ],
    },
    {
      slug: 'chantilly-de-mangue-pur',
      name: 'Chantilly de Mangue Pur',
      rangeSlug: 'pure',
      subtitle: 'Beurre pur karité & mangue — peau et cheveux',
      labelTagline: 'Hydrate en profondeur',
      labelTarget: 'Peau et cheveux',
      shortDescription:
        'Synergie 100 % naturelle de beurre de mangue et beurre de karité sans parfum ajouté.',
      description:
        'Un soin minimaliste et ultra-hydratant réunissant exclusivement deux beurres végétaux nobles : mangue sauvage et karité de Côte d\'Ivoire. Parfait pour restaurer l\'élasticité de la peau et assouplir la chevelure naturellement.',
      benefits: [
        'Formule courte à 2 ingrédients bruts',
        'Hydrate et assouplit peau et cheveux',
        'Riche en acides gras essentiels et vitamines',
        'Convient aux peaux réactives',
      ],
      usage:
        'Faites chauffer au creux de la main et appliquez sur peau légèrement humide ou sur cheveux pour préserver l\'hydratation.',
      highlights: [
        { icon: 'droplet', label: 'Hydratation pure' },
        { icon: 'leaf', label: 'Sans additifs' },
        { icon: 'heart', label: 'Peau & cheveux' },
        { icon: 'sparkles', label: 'Riche en vitamines' },
      ],
      priceCents: 1690,
      volumeMl: 200,
      stock: 100,
      isBestSeller: false,
      salesCount: 94,
      needs: ['hydratation'],
      ingredients: ['beurre-de-mangue', 'beurre-de-karite'],
      imageFile: 'mangue-pur.png',
      galleryExtras: [
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
        { url: '/images/whipped-cream-texture.png', alt: 'Texture pure fouettée' },
        { url: '/uploads/ingredients/mangue.png', alt: 'Mangue naturelle' },
        { url: '/uploads/ingredients/karite.png', alt: 'Karité pur' },
      ],
    },
    {
      slug: 'chantilly-de-cacao-pur',
      name: 'Chantilly de Cacao Pur',
      rangeSlug: 'pure',
      subtitle: 'Beurre pur cacao & karité — peau et cheveux',
      labelTagline: 'Soin nourrissant et apaisant',
      labelTarget: 'Peau et cheveux',
      shortDescription:
        'Beurre de cacao brut de Côte d\'Ivoire fouetté avec du karité pur, riche en antioxydants.',
      description:
        'Alliant le cacao ivoirien naturellement riche en polyphénols et le beurre de karité pur, cette chantilly sans aucun ingrédient superflu nourrit, apaise et protège durablement la peau et les cheveux secs.',
      benefits: [
        'Riche en antioxydants naturels',
        'Nourrit et apaise intensément',
        'Aide à prévenir la déshydratation cutanée',
        'Arôme naturel subtil de cacao brut',
      ],
      usage:
        'Chauffez une petite quantité dans la main et massez sur les zones sèches du corps ou les pointes des cheveux.',
      highlights: [
        { icon: 'leaf', label: 'Cacao de Côte d\'Ivoire' },
        { icon: 'heart', label: 'Apaise & nourrit' },
        { icon: 'shield', label: 'Antioxydant' },
        { icon: 'sparkles', label: '100 % brut' },
      ],
      priceCents: 1290,
      volumeMl: 200,
      stock: 100,
      isBestSeller: false,
      salesCount: 103,
      needs: ['nutrition', 'apaisement'],
      ingredients: ['beurre-de-cacao', 'beurre-de-karite'],
      imageFile: 'cacao-pur.png',
      galleryExtras: [
        { url: '/images/editorial/collection-complete.png', alt: 'Collection Saniya Beauty' },
        { url: '/images/whipped-cream-texture.png', alt: 'Texture chantilly' },
        { url: '/uploads/ingredients/cacao.png', alt: 'Fèves de cacao' },
        { url: '/uploads/ingredients/karite.png', alt: 'Noix de karité' },
      ],
    },
  ];

  const productBySlug: Record<string, { id: string; name: string; priceCents: number; imageUrl: string }> = {};

  for (const p of productsData) {
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        name: p.name,
        rangeId: rangeBySlug[p.rangeSlug],
        subtitle: p.subtitle,
        labelTagline: p.labelTagline,
        labelTarget: p.labelTarget,
        shortDescription: p.shortDescription,
        description: p.description,
        benefits: p.benefits,
        usage: p.usage,
        highlights: p.highlights,
        priceCents: p.priceCents,
        volumeMl: p.volumeMl,
        stock: p.stock,
        isBestSeller: p.isBestSeller,
        salesCount: p.salesCount,
      },
    });

    const mainImageUrl = `/uploads/products/${p.imageFile}`;
    productBySlug[p.slug] = {
      id: product.id,
      name: product.name,
      priceCents: product.priceCents,
      imageUrl: mainImageUrl,
    };

    // Images (reset si absentes)
    const existingImages = await prisma.productImage.count({
      where: { productId: product.id },
    });
    if (existingImages === 0) {
      await prisma.productImage.createMany({
        data: [
          {
            productId: product.id,
            url: mainImageUrl,
            alt: p.name,
            position: 0,
          },
          ...p.galleryExtras.map((extra, idx) => ({
            productId: product.id,
            url: extra.url,
            alt: `${p.name} - ${extra.alt}`,
            position: idx + 1,
          })),
        ],
      });
    }

    // Needs (initialisés uniquement si absents pour préserver les éditions admin)
    const existingNeeds = await prisma.productNeed.count({
      where: { productId: product.id },
    });
    if (existingNeeds === 0) {
      await prisma.productNeed.createMany({
        data: p.needs.map((slug) => ({
          productId: product.id,
          needId: needBySlug[slug],
        })),
      });
    }

    // Ingredients (initialisés uniquement si absents pour préserver les éditions admin)
    const existingIngredients = await prisma.productIngredient.count({
      where: { productId: product.id },
    });
    if (existingIngredients === 0) {
      await prisma.productIngredient.createMany({
        data: p.ingredients.map((slug, idx) => ({
          productId: product.id,
          ingredientId: ingredientBySlug[slug],
          position: idx,
        })),
      });
    }
  }

  // 8. Users (Admin + Marie Kouadio)
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@saniyabeauty.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'AdminSaniya2026!';
  const adminHash = await argon2.hash(adminPassword);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      firstName: 'Admin',
      lastName: 'Saniya',
      role: UserRole.ADMIN,
    },
  });

  const seedDemo = process.env.SEED_DEMO !== 'false';

  if (seedDemo) {
    const marieHash = await argon2.hash('Saniya2026!');
  const marie = await prisma.user.upsert({
    where: { email: 'marie.kouadio@email.com' },
    update: {},
    create: {
      email: 'marie.kouadio@email.com',
      passwordHash: marieHash,
      firstName: 'Marie',
      lastName: 'Kouadio',
      phone: '06 00 00 00 00',
      role: UserRole.CUSTOMER,
      newsletterOptIn: true,
    },
  });

  // Marie default address
  const marieAddresses = await prisma.address.count({
    where: { userId: marie.id },
  });
  if (marieAddresses === 0) {
    await prisma.address.create({
      data: {
        userId: marie.id,
        firstName: 'Marie',
        lastName: 'Kouadio',
        line1: '15 Rue des Palmiers',
        postalCode: '75012',
        city: 'Paris',
        country: 'FR',
        phone: '06 00 00 00 00',
        isDefault: true,
      },
    });
  }

  // Marie 3 favorites (Mangue, Karité Pur, Florale)
  const favSlugs = [
    'chantilly-de-mangue',
    'chantilly-de-karite-pur',
    'chantilly-karite-florale',
  ];
  for (const slug of favSlugs) {
    await prisma.favorite.upsert({
      where: {
        userId_productId: {
          userId: marie.id,
          productId: productBySlug[slug].id,
        },
      },
      update: {},
      create: {
        userId: marie.id,
        productId: productBySlug[slug].id,
      },
    });
  }

  // 9. Marie 3 Orders + OrderCounter 2026 = 458
  const demoOrders = [
    {
      number: 'SB2025-00263',
      createdAt: new Date('2025-12-18T10:15:00Z'),
      paidAt: new Date('2025-12-18T10:16:00Z'),
      shippedAt: new Date('2025-12-19T09:00:00Z'),
      deliveredAt: new Date('2025-12-22T14:30:00Z'),
      status: OrderStatus.DELIVERED,
      trackingNumber: 'COLI7730192FR',
      items: [{ slug: 'chantilly-karite-vanille-sugar', quantity: 1 }],
    },
    {
      number: 'SB2026-00397',
      createdAt: new Date('2026-01-02T14:20:00Z'),
      paidAt: new Date('2026-01-02T14:21:00Z'),
      shippedAt: new Date('2026-01-03T11:10:00Z'),
      deliveredAt: null,
      status: OrderStatus.SHIPPED,
      trackingNumber: 'COLI8842109FR',
      items: [
        { slug: 'chantilly-de-karite-pur', quantity: 1 },
        { slug: 'chantilly-karite-florale', quantity: 1 },
      ],
    },
    {
      number: 'SB2026-00458',
      createdAt: new Date('2026-01-12T16:45:00Z'),
      paidAt: new Date('2026-01-12T16:46:00Z'),
      shippedAt: new Date('2026-01-13T10:00:00Z'),
      deliveredAt: new Date('2026-01-15T12:15:00Z'),
      status: OrderStatus.DELIVERED,
      trackingNumber: 'COLI9104827FR',
      items: [
        { slug: 'chantilly-de-mangue', quantity: 1 },
        { slug: 'chantilly-de-cacao', quantity: 1 },
        { slug: 'chantilly-karite-vanille-sugar', quantity: 1 },
      ],
    },
  ];

  for (const ord of demoOrders) {
    const existing = await prisma.order.findUnique({
      where: { number: ord.number },
    });
    if (!existing) {
      const subtotalCents = ord.items.reduce(
        (acc, it) => acc + productBySlug[it.slug].priceCents * it.quantity,
        0,
      );
      const shippingCents = subtotalCents >= 5900 ? 0 : 490;
      const totalCents = subtotalCents + shippingCents;

      const history: { status: OrderStatus; note: string; createdAt: Date }[] = [
        {
          status: OrderStatus.CONFIRMED,
          note: 'Paiement validé par carte bancaire',
          createdAt: ord.paidAt,
        },
        {
          status: OrderStatus.PREPARING,
          note: 'Commande en cours de préparation',
          createdAt: ord.paidAt,
        },
      ];
      if (ord.shippedAt) {
        history.push({
          status: OrderStatus.SHIPPED,
          note: `Colis expédié (${ord.trackingNumber})`,
          createdAt: ord.shippedAt,
        });
      }
      if (ord.deliveredAt) {
        history.push({
          status: OrderStatus.DELIVERED,
          note: 'Colis livré',
          createdAt: ord.deliveredAt,
        });
      }

      await prisma.order.create({
        data: {
          number: ord.number,
          userId: marie.id,
          email: marie.email,
          phone: '06 00 00 00 00',
          status: ord.status,
          paymentMethod: PaymentMethod.CARD,
          paymentStatus: PaymentStatus.PAID,
          shippingMethodCode: 'HOME',
          shippingAddress: {
            firstName: 'Marie',
            lastName: 'Kouadio',
            line1: '15 Rue des Palmiers',
            postalCode: '75012',
            city: 'Paris',
            country: 'FR',
            phone: '06 00 00 00 00',
          },
          subtotalCents,
          shippingCents,
          codFeeCents: 0,
          totalCents,
          trackingNumber: ord.trackingNumber,
          guestAccessToken: crypto.randomBytes(24).toString('hex'),
          paidAt: ord.paidAt,
          shippedAt: ord.shippedAt,
          deliveredAt: ord.deliveredAt,
          createdAt: ord.createdAt,
          items: {
            create: ord.items.map((it) => ({
              productId: productBySlug[it.slug].id,
              productName: productBySlug[it.slug].name,
              volumeMl: 200,
              imageUrl: productBySlug[it.slug].imageUrl,
              unitPriceCents: productBySlug[it.slug].priceCents,
              quantity: it.quantity,
            })),
          },
          statusHistory: {
            create: history,
          },
        },
      });
    }
  }

  await prisma.orderCounter.upsert({
    where: { year: 2026 },
    update: {},
    create: { year: 2026, last: 458 },
  });

  // 10. Reviews (24 sur Mangue + 3 featured pour l'accueil + avis autres produits)
  const totalReviews = await prisma.review.count();
  if (totalReviews === 0) {
    // 3 témoignages featured exacts de la maquette
    await prisma.review.createMany({
      data: [
        {
          productId: productBySlug['chantilly-karite-vanille-sugar'].id,
          authorName: 'Aïcha M.',
          rating: 5,
          comment:
            'Ma peau est plus douce et bien hydratée, j\'adore la texture et le parfum Vanille Sugar !',
          isVerifiedPurchase: true,
          isApproved: true,
          isFeatured: true,
        },
        {
          productId: productBySlug['chantilly-de-mangue'].id,
          authorName: 'Sarah K.',
          rating: 5,
          comment:
            'La chantilly de Mangue a transformé mes cheveux, ils sont plus souples et nourris.',
          isVerifiedPurchase: true,
          isApproved: true,
          isFeatured: true,
        },
        {
          productId: productBySlug['chantilly-de-karite-pur'].id,
          authorName: 'Marc D.',
          rating: 5,
          comment:
            'Des produits naturels de qualité, avec une vraie efficacité. Je recommande !',
          isVerifiedPurchase: true,
          isApproved: true,
          isFeatured: true,
        },
      ],
    });

    // 23 autres avis pour Chantilly de Mangue (total 24 avis comme la maquette !)
    const mangueAuthors = [
      'Inès B.',
      'Fatou N.',
      'Chloé L.',
      'Aminata D.',
      'Léa P.',
      'Nadia T.',
      'Kenza R.',
      'Julie M.',
      'Salimata K.',
      'Camille V.',
      'Rokia S.',
      'Manon G.',
      'Bintou C.',
      'Océane F.',
      'Mariam O.',
      'Laura H.',
      'Yasmine Z.',
      'Eva W.',
      'Kadiatou B.',
      'Clara J.',
      'Assitan T.',
      'Mélanie D.',
      'Marie K.',
    ];
    const mangueComments = [
      'Mes longueurs sont beaucoup moins cassantes depuis que je l\'utilise chaque semaine.',
      'Odeur divine de mangue fraîche, texture légère qui ne laisse pas de résidus.',
      'Mes boucles sont mieux définies et hydratées pendant plusieurs jours.',
      'Un indispensable de ma routine capillaire, l\'huile de ricin fait vraiment la différence.',
      'Très bonne tenue de l\'hydratation sur cheveux crépus, je rachèterai sans hésiter.',
      'Pot généreux de 200 ml qui dure longtemps, une noisette suffit.',
      'Mes pointes sèches sont enfin réparées et douces au toucher.',
      'Livraison rapide et produit d\'excellente qualité, merci Saniya Beauty !',
    ];
    await prisma.review.createMany({
      data: mangueAuthors.map((authorName, i) => ({
        productId: productBySlug['chantilly-de-mangue'].id,
        authorName,
        rating: i % 5 === 0 ? 4 : 5,
        comment: mangueComments[i % mangueComments.length],
        isVerifiedPurchase: true,
        isApproved: true,
        isFeatured: false,
      })),
    });

    // Avis sur les autres produits
    const otherReviews: { slug: string; authorName: string; rating: number; comment: string }[] = [
      {
        slug: 'chantilly-karite-vanille-sugar',
        authorName: 'Sonia L.',
        rating: 5,
        comment: 'Une merveille après la douche, la peau reste douce toute la journée.',
      },
      {
        slug: 'chantilly-karite-vanille-sugar',
        authorName: 'Djeneba T.',
        rating: 5,
        comment: 'Le parfum vanille est subtil et pas écœurant, j\'adore.',
      },
      {
        slug: 'chantilly-karite-vanille-sugar',
        authorName: 'Pauline R.',
        rating: 4,
        comment: 'Très onctueuse, fond rapidement dans les mains.',
      },
      {
        slug: 'chantilly-karite-coco-fraise',
        authorName: 'Nour A.',
        rating: 5,
        comment: 'Parfum frais et gourmand, ma peau sèche adore.',
      },
      {
        slug: 'chantilly-karite-coco-fraise',
        authorName: 'Emma B.',
        rating: 5,
        comment: 'Texture chantilly ultra agréable à appliquer.',
      },
      {
        slug: 'chantilly-karite-florale',
        authorName: 'Hélène M.',
        rating: 5,
        comment: 'Très apaisante pour ma peau sensible, senteur florale très fine.',
      },
      {
        slug: 'chantilly-karite-florale',
        authorName: 'Maïmouna S.',
        rating: 5,
        comment: 'Fini les tiraillements en hiver, un vrai cocon.',
      },
      {
        slug: 'chantilly-de-cacao',
        authorName: 'Oumou K.',
        rating: 5,
        comment: 'Mes cheveux sont brillants et faciles à coiffer, odeur de cacao incroyable.',
      },
      {
        slug: 'chantilly-de-cacao',
        authorName: 'Alicia G.',
        rating: 5,
        comment: 'Scelle parfaitement l\'hydratation sur cheveux bouclés.',
      },
      {
        slug: 'chantilly-de-karite-exotique',
        authorName: 'Naomi D.',
        rating: 5,
        comment: 'Idéale en soin avant shampooing, mes cheveux ont retrouvé leur force.',
      },
      {
        slug: 'chantilly-de-karite-exotique',
        authorName: 'Karine P.',
        rating: 4,
        comment: 'Très nourrissante sur mes pointes abîmées.',
      },
      {
        slug: 'chantilly-de-karite-pur',
        authorName: 'Awa C.',
        rating: 5,
        comment: 'Karité authentique de Côte d\'Ivoire, texture fouettée beaucoup plus facile à appliquer qu\'un bloc dur.',
      },
      {
        slug: 'chantilly-de-karite-pur',
        authorName: 'Thomas V.',
        rating: 5,
        comment: 'Utilisé sur les mains et les lèvres en hiver, efficacité immédiate.',
      },
      {
        slug: 'chantilly-de-mangue-pur',
        authorName: 'Claire N.',
        rating: 5,
        comment: 'Pur et efficace, aussi bien sur mon corps que sur mes cheveux.',
      },
      {
        slug: 'chantilly-de-cacao-pur',
        authorName: 'Yao F.',
        rating: 5,
        comment: 'Beurre de cacao brut d\'une grande qualité, peau nourrie durablement.',
      },
    ];
    await prisma.review.createMany({
      data: otherReviews.map((r) => ({
        productId: productBySlug[r.slug].id,
        authorName: r.authorName,
        rating: r.rating,
        comment: r.comment,
        isVerifiedPurchase: true,
        isApproved: true,
        isFeatured: false,
      })),
    });

    // Recalculer ratingAvg & ratingCount pour tous les produits
    for (const slug of Object.keys(productBySlug)) {
      const agg = await prisma.review.aggregate({
        where: { productId: productBySlug[slug].id, isApproved: true },
        _avg: { rating: true },
        _count: { rating: true },
      });
      await prisma.product.update({
        where: { id: productBySlug[slug].id },
        data: {
          ratingAvg: Number((agg._avg.rating ?? 5).toFixed(1)),
          ratingCount: agg._count.rating,
        },
      });
    }
    }
  } // fin if (seedDemo)

  // 11. Article Categories & Articles
  const categories = [
    { slug: 'soins-de-la-peau', name: 'Soins de la peau', position: 1 },
    { slug: 'soins-capillaires', name: 'Soins capillaires', position: 2 },
    { slug: 'routines-naturelles', name: 'Routines naturelles', position: 3 },
  ];
  const catBySlug: Record<string, string> = {};
  for (const c of categories) {
    const saved = await prisma.articleCategory.upsert({
      where: { slug: c.slug },
      update: c,
      create: c,
    });
    catBySlug[c.slug] = saved.id;
  }

  const articlesData = [
    {
      slug: 'les-bienfaits-du-beurre-de-karite-pour-la-peau',
      title: 'Les bienfaits du beurre de karité pour la peau',
      subtitle:
        'Un soin naturel, nourrissant et protecteur, adapté à tous les types de peau.',
      categorySlug: 'soins-de-la-peau',
      heroImage: '/images/karite-bowl-banner.png',
      coverImage: '/images/skin-application.png',
      excerpt:
        'Riche en vitamines (A, E, F) et en acides gras essentiels, le beurre de karité hydrate, nourrit, protège et aide à régénérer la peau naturellement.',
      content: {
        intro: {
          title: 'Pourquoi utiliser le beurre de karité ?',
          text: 'Riche en vitamines (A, E, F) et en acides gras essentiels, le beurre de karité est un soin naturel reconnu pour ses nombreuses vertus. Il hydrate, nourrit, protège et aide à régénérer la peau, tout en préservant son élasticité.',
          image: '/images/skin-application.png',
        },
        benefitsTitle: 'Les principaux bienfaits pour la peau',
        benefits: [
          {
            icon: 'droplet',
            title: 'Hydrate en profondeur',
            text: 'Nourrit intensément et lutte contre le dessèchement.',
          },
          {
            icon: 'shield',
            title: 'Protège',
            text: 'Renforce la barrière cutanée face aux agressions extérieures (froid, pollution, soleil).',
          },
          {
            icon: 'leaf',
            title: 'Apaise',
            text: 'Calme les irritations, les rougeurs et les sensations d\'inconfort.',
          },
          {
            icon: 'refresh',
            title: 'Régénère',
            text: 'Favorise le renouvellement cellulaire et aide à réparer la peau.',
          },
          {
            icon: 'waves',
            title: 'Améliore l\'élasticité',
            text: 'Contribue à une peau plus souple, douce et éclatante.',
          },
        ],
        stepsTitle: 'Comment l\'utiliser ?',
        steps: [
          'Prélevez une petite quantité de beurre de karité.',
          'Faites-la fondre entre vos mains.',
          'Appliquez sur une peau propre, en massant délicatement jusqu\'à absorption.',
        ],
        stepsImage: '/images/whipped-cream-texture.png',
        skinTypesTitle: 'Pour quels types de peau ?',
        skinTypes: [
          { label: 'Peau sèche', text: 'nourrit intensément.' },
          { label: 'Peau sensible', text: 'apaise et réconforte.' },
          { label: 'Peau mature', text: 'aide à maintenir la fermeté.' },
          { label: 'Peau normale', text: 'protège et maintient l\'hydratation.' },
        ],
        tip: 'Pour une peau encore plus douce, utilisez le beurre de karité le soir, sur une peau légèrement humidifiée (après la douche par exemple).',
        summary:
          'Le beurre de karité est un allié beauté naturel, complet et polyvalent, qui prend soin de votre peau au quotidien, tout en respectant sa nature.',
        ctaLabel: 'Découvrir nos beurres de karité',
        ctaHref: '/boutique',
      },
    },
    {
      slug: 'routine-capillaire-cheveux-secs-huile-de-ricin',
      title: 'Routine capillaire : fortifier les cheveux secs à l\'huile de ricin',
      subtitle:
        'Comment associer chantilly de mangue et huile de ricin pour réduire la casse et stimuler la pousse.',
      categorySlug: 'soins-capillaires',
      heroImage: '/images/editorial/cacao-cheveux-campaign.png',
      coverImage: '/images/editorial/cacao-cheveux-campaign.png',
      excerpt:
        'Découvrez comment sceller l\'hydratation des cheveux bouclés, frisés ou crépus avec nos soins capillaires enrichis à l\'huile de ricin.',
      content: {
        intro: {
          title: 'Pourquoi l\'huile de ricin et le beurre de mangue ?',
          text: 'Les cheveux secs et texturés ont besoin à la fois d\'eau et de lipides pour conserver leur souplesse. L\'alliance du beurre de mangue et de l\'huile de ricin nourrit la fibre tout en limitant la casse.',
          image: '/uploads/ingredients/ricin.png',
        },
        benefitsTitle: 'Les bénéfices d\'une routine ciblée',
        benefits: [
          {
            icon: 'droplet',
            title: 'Scelle l\'hydratation',
            text: 'Maintient l\'eau à l\'intérieur de la fibre capillaire.',
          },
          {
            icon: 'shield',
            title: 'Gaine les pointes',
            text: 'Prévient l\'apparition des fourches.',
          },
          {
            icon: 'leaf',
            title: 'Stimule la pousse',
            text: 'L\'huile de ricin fortifie et dynamise le cuir chevelu.',
          },
          {
            icon: 'waves',
            title: 'Définit les boucles',
            text: 'Apporte brillance et rebond sans alourdir.',
          },
        ],
        stepsTitle: 'La méthode LCO en 3 étapes',
        steps: [
          'Vaporisez de l\'eau ou un soin hydratant léger sur vos longueurs.',
          'Appliquez une noisette de Chantilly de Mangue Saniya Beauty des longueurs aux pointes.',
          'Massez le cuir chevelu pendant 2 minutes pour activer la microcirculation.',
        ],
        stepsImage: '/images/whipped-cream-texture.png',
        skinTypesTitle: 'Pour quelles natures de cheveux ?',
        skinTypes: [
          { label: 'Cheveux secs & cassants', text: 'redonne souplesse et force.' },
          { label: 'Cheveux bouclés & frisés', text: 'définit les boucles sans frisottis.' },
          { label: 'Cheveux crépus', text: 'scelle durablement l\'hydratation.' },
          { label: 'Cheveux ternes', text: 'apporte un éclat naturel.' },
        ],
        tip: 'En bain d\'huile avant shampooing, laissez poser la chantilly 30 minutes sous une serviette chaude.',
        summary:
          'Une routine simple et régulière avec des beurres fouettés enrichis à l\'huile de ricin suffit à transformer la vitalité de vos cheveux.',
        ctaLabel: 'Voir la Gamme Cheveux',
        ctaHref: '/boutique/cheveux',
      },
    },
    {
      slug: 'comment-conserver-et-appliquer-sa-chantilly-de-karite',
      title: 'Comment conserver et appliquer sa chantilly de karité ?',
      subtitle:
        'Nos conseils pratiques pour préserver la texture aérienne de vos soins 100 % naturels.',
      categorySlug: 'routines-naturelles',
      heroImage: '/images/karite-bowl-banner.png',
      coverImage: '/images/shea-hands.png',
      excerpt:
        'Sans conservateur ni stabilisant synthétique, la chantilly de karité réagit à la température. Voici les bons réflexes pour en profiter toute l\'année.',
      content: {
        intro: {
          title: 'Un produit vivant et naturel',
          text: 'Nos chantillys sont fouettées à froid sans cire synthétique ni silicone. Elles gardent une texture mousseuse idéale à température ambiante, et fondent au-dessus de 30 °C.',
          image: '/images/shea-hands.png',
        },
        benefitsTitle: 'Les 4 réflexes de conservation',
        benefits: [
          {
            icon: 'shield',
            title: 'À l\'abri de la chaleur',
            text: 'Conservez votre pot loin des radiateurs et du soleil direct.',
          },
          {
            icon: 'droplet',
            title: 'Mains propres et sèches',
            text: 'Évitez d\'introduire de l\'eau dans le pot pour préserver la pureté.',
          },
          {
            icon: 'refresh',
            title: 'Bien refermer',
            text: 'Vissez le couvercle après chaque utilisation pour garder les arômes.',
          },
          {
            icon: 'leaf',
            title: 'Durée optimale',
            text: 'Utilisez de préférence dans les 12 mois suivant l\'ouverture.',
          },
        ],
        stepsTitle: 'Si votre chantilly a fondu en été',
        steps: [
          'Placez le pot fermé 20 minutes au réfrigérateur pour le solidifier.',
          'Votre soin garde exactement les mêmes propriétés nourrissantes.',
          'Prélevez une plus petite quantité et faites fondre entre vos mains.',
        ],
        stepsImage: '/images/whipped-cream-texture.png',
        skinTypesTitle: 'Dosage recommandé',
        skinTypes: [
          { label: 'Visage', text: 'l\'équivalent d\'un grain de riz suffit.' },
          { label: 'Mains & pieds', text: 'une petite noisette le soir.' },
          { label: 'Corps', text: 'une noix sur peau humide après la douche.' },
          { label: 'Cheveux', text: 'par petites touches sur les longueurs.' },
        ],
        tip: 'Pour une pénétration encore plus rapide, appliquez toujours votre chantilly juste après la sortie du bain ou de la douche.',
        summary:
          'Des gestes simples préservent toute la richesse des beurres bruts de Côte d\'Ivoire.',
        ctaLabel: 'Découvrir la Gamme Pure',
        ctaHref: '/boutique/pure',
      },
    },
  ];

  for (const a of articlesData) {
    await prisma.article.upsert({
      where: { slug: a.slug },
      update: {},
      create: {
        slug: a.slug,
        title: a.title,
        subtitle: a.subtitle,
        categoryId: catBySlug[a.categorySlug],
        heroImage: a.heroImage,
        coverImage: a.coverImage,
        excerpt: a.excerpt,
        content: a.content,
      },
    });
  }

  // 12. FAQ
  const faqCount = await prisma.faqItem.count();
  if (faqCount === 0) {
    await prisma.faqItem.createMany({
      data: [
        {
          question: 'Quels sont les délais de livraison ?',
          answer:
            'Les commandes sont préparées sous 24 heures ouvrées. La livraison en point relais prend 2 à 4 jours ouvrés (3,90 €) et la livraison à domicile 2 à 5 jours ouvrés (4,90 €). Elle est offerte dès 59 € d\'achat en France.',
          category: 'Livraison',
          position: 1,
          showOnContact: true,
        },
        {
          question: 'Livrez-vous à l\'international ?',
          answer:
            'Oui, nous livrons en France métropolitaine, en Europe (Belgique, Suisse, Luxembourg, Allemagne, Espagne, Italie) ainsi qu\'en Côte d\'Ivoire. Les frais et délais s\'adaptent automatiquement lors du passage de commande.',
          category: 'Livraison',
          position: 2,
          showOnContact: true,
        },
        {
          question: 'Comment retourner un produit ?',
          answer:
            'Vous disposez de 14 jours après réception pour nous retourner un produit neuf, non ouvert et dans son emballage d\'origine. Contactez notre service client à contact@saniyabeauty.com avec votre numéro de commande.',
          category: 'Retours',
          position: 3,
          showOnContact: true,
        },
        {
          question: 'Vos produits conviennent-ils aux peaux sensibles et aux enfants ?',
          answer:
            'Oui, nos formules sont sans parabènes, sans silicones et sans ingrédients controversés. La Gamme Pure est 100 % naturelle et sans parfum ajouté, idéale pour les peaux réactives, les femmes enceintes et les jeunes enfants.',
          category: 'Produits',
          position: 4,
          showOnContact: false,
        },
        {
          question: 'D\'où provient votre beurre de karité ?',
          answer:
            'Notre beurre de karité provient directement de coopératives locales de femmes en Côte d\'Ivoire. Il est issu d\'un savoir-faire traditionnel respectueux de l\'environnement et d\'un commerce équitable.',
          category: 'Origine',
          position: 5,
          showOnContact: false,
        },
        {
          question: 'Quels moyens de paiement acceptez-vous ?',
          answer:
            'Vous pouvez régler par carte bancaire (Visa, Mastercard, CB), via PayPal ou par paiement à la livraison (+1,90 € de frais de contre-remboursement).',
          category: 'Paiement',
          position: 6,
          showOnContact: false,
        },
        {
          question: 'Quelle différence entre la Gamme Cheveux et la Gamme Pure ?',
          answer:
            'La Gamme Cheveux est spécialement enrichie à l\'huile de ricin pour fortifier la fibre capillaire et limiter la casse. La Gamme Pure contient uniquement des beurres bruts non parfumés utilisables sur le visage, le corps et les cheveux.',
          category: 'Produits',
          position: 7,
          showOnContact: false,
        },
        {
          question: 'Comment suivre ma commande ?',
          answer:
            'Dès l\'expédition, vous recevez un e-mail avec votre numéro de suivi. Vous pouvez aussi suivre votre colis depuis votre Espace Client ou sur la page Suivi de commande grâce à votre numéro (ex. SB2026-00458) et votre e-mail.',
          category: 'Commandes',
          position: 8,
          showOnContact: false,
        },
      ],
    });
  }

  // 13. Pages légales
  const pages = [
    {
      slug: 'livraison-retours',
      title: 'Livraison et retours',
      content: `## Modes et délais de livraison

Toutes les commandes passées avant 13h sont préparées et expédiées sous **24 heures ouvrées**.

- **Livraison à domicile (2 à 5 jours ouvrés)** : 4,90 € — **Offerte dès 59 € d'achat en France**.
- **Livraison en point relais (2 à 4 jours ouvrés)** : 3,90 € — **Offerte dès 59 € d'achat en France**.

## Paiement à la livraison

Nous proposons également le paiement à la livraison moyennant un supplément de **1,90 €**.

## Politique de retours

Conformément à la législation en vigueur, vous disposez d'un délai de **14 jours** à compter de la réception de votre colis pour exercer votre droit de rétractation. Pour des raisons d'hygiène cosmétique, seuls les pots scellés, non ouverts et non utilisés peuvent être repris et remboursés.

Pour initier un retour, écrivez-nous à **contact@saniyabeauty.com** en précisant votre numéro de commande.`,
    },
    {
      slug: 'cgv',
      title: 'Conditions générales de vente',
      content: `## 1. Objet et vendeur

Les présentes Conditions Générales de Vente (CGV) régissent l'ensemble des ventes de soins cosmétiques naturels conclues sur le site **saniyabeauty.com**, exploité par **Saniya Beauty — Massiratie Bamba** (Entreprise Individuelle), 3 rue du Moulin Fossard, 95140 Garges-lès-Gonesse, France.

## 2. Produits

Saniya Beauty propose des soins capillaires et corporels naturels à base de beurres végétaux (karité, mangue, cacao) originaires de Côte d'Ivoire. Les caractéristiques essentielles de chaque soin sont présentées sur sa fiche produit.

## 3. Prix et TVA

Les prix affichés sur le site sont exprimés en euros (€), hors frais de livraison.  
**TVA non applicable, article 293 B du Code général des impôts (CGI).**  
La livraison est offerte en France métropolitaine dès **59,00 €** d'achat.

## 4. Commandes et paiement sécurisé

Toute commande validée vaut acceptation des prix, descriptions et présentes CGV. Le règlement s'effectue en ligne par carte bancaire via notre prestataire sécurisé **Stripe** (protocole 3D Secure), ou par paiement à la livraison (+1,90 €) lorsque cette option est proposée. En cas d'indisponibilité exceptionnelle d'un produit après commande, le client est informé rapidement et remboursé intégralement.

## 5. Livraison

Les commandes sont préparées sous **24 heures ouvrées**. L'acheminement est assuré via notre partenaire **Boxtal** et ses transporteurs (Mondial Relay, Colissimo, Chronopost, Relais Colis) :
- **Point relais** : 3,90 € (2 à 4 jours ouvrés) — offert dès 59,00 € en France.
- **Livraison à domicile** : 4,90 € (2 à 5 jours ouvrés) — offerte dès 59,00 € en France.

## 6. Droit de rétractation et retours

Le client dispose d'un délai légal de **14 jours** à compter de la réception de sa commande pour exercer son droit de rétractation. Conformément à l'article **L221-28** du Code de la consommation, pour des raisons d'hygiène et de protection de la santé, les produits cosmétiques descellés ou ouverts après la livraison ne peuvent être ni repris ni remboursés. Toute demande de retour doit être adressée à **contact@saniyabeauty.com**.

## 7. Garanties légales

Tous nos produits bénéficient de la garantie légale de conformité (articles L217-3 et suivants du Code de la consommation) ainsi que de la garantie contre les vices cachés (articles 1641 et suivants du Code civil).

## 8. Service client et droit applicable

Pour toute question ou réclamation, contactez-nous à **contact@saniyabeauty.com** ou au **+33 7 82 46 02 61** (du lundi au vendredi, de 9h à 18h). Les présentes CGV sont soumises au droit français.`,
    },
    {
      slug: 'confidentialite',
      title: 'Politique de confidentialité',
      content: `## Protection de vos données personnelles

**Saniya Beauty** s'engage à ce que la collecte et le traitement de vos données soient conformes au Règlement Général sur la Protection des Données (RGPD).

## Données collectées

- Données d'identité et de livraison (nom, prénom, adresse, e-mail, téléphone) nécessaires au traitement de vos commandes.
- Données de navigation strictement nécessaires au maintien de votre panier et de votre session.

## Vos droits

Vous pouvez à tout moment accéder à vos données, les exporter au format JSON ou demander la suppression/anonymisation de votre compte directement depuis votre **Espace Client > Mes informations**, ou en nous écrivant à **contact@saniyabeauty.com**.`,
    },
    {
      slug: 'mentions-legales',
      title: 'Mentions légales',
      content: `## Éditeur du site

**Saniya Beauty** — Boutique en ligne de soins cosmétiques naturels au beurre de karité et beurres végétaux de Côte d'Ivoire  
Exploitée en **Entreprise Individuelle** par **Massiratie Bamba** (responsable de la publication)  
Adresse : 3 rue du Moulin Fossard, 95140 Garges-lès-Gonesse, France  
E-mail : contact@saniyabeauty.com  
Téléphone : +33 7 82 46 02 61 (du lundi au vendredi, de 9h à 18h)  
Régime fiscal : TVA non applicable, article 293 B du Code général des impôts (CGI)

## Hébergement

Le site **saniyabeauty.com** est hébergé par **Hostinger International Ltd**, 61 Lordou Vironos Street, 6023 Larnaca, Chypre (https://www.hostinger.fr).

## Paiements et livraisons

Les paiements par carte bancaire sont traités de manière sécurisée par **Stripe**.  
Les expéditions et la gestion des envois sont assurées via **Boxtal** et ses transporteurs partenaires (Mondial Relay, Colissimo, Chronopost, Relais Colis).

## Propriété intellectuelle

Tous les contenus présents sur ce site (textes, photographies, visuels, packagings, logos, charte graphique) sont la propriété exclusive de Saniya Beauty.

## Données personnelles et cookies

Le traitement des données personnelles respecte le Règlement Général sur la Protection des Données (RGPD). Pour en savoir plus ou exercer vos droits, consultez notre page **Politique de confidentialité** (/confidentialite) ou écrivez à **contact@saniyabeauty.com**.`,
    },
  ];
  for (const page of pages) {
    await prisma.page.upsert({
      where: { slug: page.slug },
      update: {},
      create: page,
    });
  }

  if (seedDemo) {
    // Ensure Marie has a sample newsletter entry
    const marie = await prisma.user.findUnique({
      where: { email: 'marie.kouadio@email.com' },
    });
    if (marie) {
      await prisma.newsletterSubscriber.upsert({
        where: { email: marie.email },
        update: {},
        create: {
          email: marie.email,
          unsubscribeToken: crypto.randomBytes(20).toString('hex'),
        },
      });
    }

    // Sample contact message for admin view
    const contactCount = await prisma.contactMessage.count();
    if (contactCount === 0) {
      await prisma.contactMessage.create({
        data: {
          name: 'Camille Laurent',
          email: 'camille.laurent@example.com',
          subject: ContactSubject.PRODUCT,
          message:
            'Bonjour, pouvez-vous me confirmer si la Chantilly de Karité Pur convient aux bébés ?',
        },
      });
    }
  }

  console.log(`Seed Saniya Beauty completed successfully (seedDemo=${seedDemo}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
