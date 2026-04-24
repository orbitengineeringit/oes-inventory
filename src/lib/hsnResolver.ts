/**
 * Automatic HSN Code resolver
 * Priority order:
 *  1. Material's own hsn_code (if user explicitly set it)
 *  2. Category's default_hsn_code (if category has a default mapped)
 *  3. Keyword-based fallback by matching material name + category name
 */

// Common electrical / industrial HSN codes for keyword matching.
// Order matters: more specific keywords first.
const HSN_KEYWORD_MAP: Array<{ keywords: string[]; hsn: string; label: string }> = [
  { keywords: ['mcb', 'miniature circuit'], hsn: '85362020', label: 'MCB' },
  { keywords: ['rccb', 'rcbo', 'elcb'], hsn: '85363010', label: 'RCCB/ELCB' },
  { keywords: ['contactor'], hsn: '85364900', label: 'Contactor' },
  { keywords: ['relay'], hsn: '85364100', label: 'Relay' },
  { keywords: ['fuse'], hsn: '85361000', label: 'Fuse' },
  { keywords: ['ferrule'], hsn: '85389000', label: 'Ferrule' },
  { keywords: ['lug', 'lugs'], hsn: '85369090', label: 'Lugs' },
  { keywords: ['connector'], hsn: '85366990', label: 'Connector' },
  { keywords: ['terminal block', 'terminal'], hsn: '85369010', label: 'Terminal Block' },
  { keywords: ['cable gland', 'gland'], hsn: '85389000', label: 'Cable Gland' },
  { keywords: ['cable tie', 'zip tie'], hsn: '39269099', label: 'Cable Tie' },
  { keywords: ['cable', 'wire'], hsn: '85444900', label: 'Cable / Wire' },
  { keywords: ['ups', 'uninterruptible'], hsn: '85044040', label: 'UPS' },
  { keywords: ['smps', 'switching power', 'power supply'], hsn: '85044030', label: 'SMPS' },
  { keywords: ['transformer'], hsn: '85043100', label: 'Transformer' },
  { keywords: ['controller', 'plc'], hsn: '85371000', label: 'PLC / Controller' },
  { keywords: ['hmi', 'touch panel'], hsn: '85371000', label: 'HMI' },
  { keywords: ['vfd', 'drive', 'inverter'], hsn: '85044090', label: 'VFD / Drive' },
  { keywords: ['sensor', 'proximity'], hsn: '90328990', label: 'Sensor' },
  { keywords: ['capacitor'], hsn: '85322500', label: 'Capacitor' },
  { keywords: ['resistor'], hsn: '85332100', label: 'Resistor' },
  { keywords: ['diode'], hsn: '85411000', label: 'Diode' },
  { keywords: ['led', 'indicator lamp'], hsn: '85414100', label: 'LED' },
  { keywords: ['push button', 'pushbutton', 'switch'], hsn: '85365090', label: 'Switch / Push Button' },
  { keywords: ['development board', 'arduino', 'raspberry'], hsn: '85423900', label: 'Dev Board' },
  { keywords: ['sticker', 'label'], hsn: '48211090', label: 'Sticker / Label' },
  { keywords: ['printer'], hsn: '84433100', label: 'Printer' },
  { keywords: ['laptop', 'notebook computer'], hsn: '84713010', label: 'Laptop' },
  { keywords: ['cabinet', 'enclosure', 'panel box'], hsn: '85389000', label: 'Enclosure' },
];

interface ResolveInput {
  materialHsnCode?: string | null;
  categoryDefaultHsn?: string | null;
  materialName?: string | null;
  categoryName?: string | null;
}

/**
 * Resolve the best HSN code for a material.
 * Returns null if nothing matches.
 */
export function resolveHsnCode(input: ResolveInput): string | null {
  // 1. Explicit material HSN
  if (input.materialHsnCode && input.materialHsnCode.trim()) {
    return input.materialHsnCode.trim();
  }

  // 2. Category default HSN
  if (input.categoryDefaultHsn && input.categoryDefaultHsn.trim()) {
    return input.categoryDefaultHsn.trim();
  }

  // 3. Keyword fallback - match against material name + category name combined
  const haystack = `${input.materialName || ''} ${input.categoryName || ''}`.toLowerCase();
  if (!haystack.trim()) return null;

  for (const entry of HSN_KEYWORD_MAP) {
    for (const kw of entry.keywords) {
      if (haystack.includes(kw)) return entry.hsn;
    }
  }

  return null;
}
