export const BOXTAL_BASE_URLS = {
  prod: 'https://api.boxtal.com',
  test: 'https://api.boxtal.build',
} as const;

export const BOXTAL_DEFAULT_NETWORKS = [
  'MONR',
  'POFR',
  'CHRP',
  'SOGP',
] as const;

export const BOXTAL_NETWORK_ALIASES: Record<string, string> = {
  MONR: 'MONR',
  MONR_NETWORK: 'MONR',
  POFR: 'POFR',
  POFR_NETWORK: 'POFR',
  COLI_NETWORK: 'POFR',
  COLI: 'POFR',
  CHRP: 'CHRP',
  CHRP_NETWORK: 'CHRP',
  SOGP: 'SOGP',
  SOGP_NETWORK: 'SOGP',
  COPR: 'COPR',
  UPSE: 'UPSE',
  UPSE_NETWORK: 'UPSE',
};

export const BOXTAL_NETWORK_LABELS: Record<string, string> = {
  MONR: 'Mondial Relay',
  MONR_NETWORK: 'Mondial Relay',
  POFR: 'Colissimo',
  POFR_NETWORK: 'Colissimo',
  COLI_NETWORK: 'Colissimo',
  CHRP: 'Chronopost',
  CHRP_NETWORK: 'Chronopost',
  SOGP: 'Relais Colis',
  SOGP_NETWORK: 'Relais Colis',
  COPR: 'Colis Privé',
  UPSE: 'UPS Access Point',
  UPSE_NETWORK: 'UPS Access Point',
};

export const BOXTAL_NETWORK_DEFAULT_OFFER: Record<string, string> = {
  MONR: 'MONR-CpourToi',
  MONR_NETWORK: 'MONR-CpourToi',
  POFR: 'POFR-ColissimoPointRetrait',
  POFR_NETWORK: 'POFR-ColissimoPointRetrait',
  COLI_NETWORK: 'POFR-ColissimoPointRetrait',
  CHRP: 'CHRP-Chrono2ShopDirect',
  CHRP_NETWORK: 'CHRP-Chrono2ShopDirect',
  SOGP: 'SOGP-RelaisColis',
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
