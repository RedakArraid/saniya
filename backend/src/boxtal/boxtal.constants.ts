export const BOXTAL_BASE_URLS = {
  prod: 'https://api.boxtal.com',
  test: 'https://api.boxtal.build',
} as const;

export const BOXTAL_DEFAULT_NETWORKS = [
  'MONR_NETWORK',
  'COLI_NETWORK',
  'CHRP_NETWORK',
  'SOGP_NETWORK',
] as const;

export const BOXTAL_NETWORK_LABELS: Record<string, string> = {
  MONR_NETWORK: 'Mondial Relay',
  COLI_NETWORK: 'Colissimo',
  POFR_NETWORK: 'Colissimo',
  CHRP_NETWORK: 'Chronopost',
  SOGP_NETWORK: 'Relais Colis',
  UPSE_NETWORK: 'UPS Access Point',
};

export const BOXTAL_NETWORK_DEFAULT_OFFER: Record<string, string> = {
  MONR_NETWORK: 'MONR-CpourToi',
  COLI_NETWORK: 'POFR-ColissimoPointRetrait',
  POFR_NETWORK: 'POFR-ColissimoPointRetrait',
  CHRP_NETWORK: 'CHRP-Chrono2ShopDirect',
  SOGP_NETWORK: 'SOGP-RelaisColis',
};

export interface BoxtalOfferPreset {
  code: string;
  label: string;
  deliveryType: 'RELAY' | 'HOME';
  carrier: string;
}

export const BOXTAL_OFFER_PRESETS: BoxtalOfferPreset[] = [
  {
    code: 'MONR-CpourToi',
    label: 'Mondial Relay — Point Relais & Locker',
    deliveryType: 'RELAY',
    carrier: 'Mondial Relay',
  },
  {
    code: 'POFR-ColissimoPointRetrait',
    label: 'Colissimo — Point Retrait & Bureau de Poste',
    deliveryType: 'RELAY',
    carrier: 'Colissimo',
  },
  {
    code: 'CHRP-Chrono2ShopDirect',
    label: 'Chronopost — Shop2Shop Relais',
    deliveryType: 'RELAY',
    carrier: 'Chronopost',
  },
  {
    code: 'SOGP-RelaisColis',
    label: 'Relais Colis — Point Relais',
    deliveryType: 'RELAY',
    carrier: 'Relais Colis',
  },
  {
    code: 'POFR-ColissimoAccess',
    label: 'Colissimo — Domicile sans signature',
    deliveryType: 'HOME',
    carrier: 'Colissimo',
  },
  {
    code: 'POFR-ColissimoExpert',
    label: 'Colissimo — Domicile avec signature',
    deliveryType: 'HOME',
    carrier: 'Colissimo',
  },
  {
    code: 'CHRP-Chrono18',
    label: 'Chronopost — Express Domicile',
    deliveryType: 'HOME',
    carrier: 'Chronopost',
  },
];
