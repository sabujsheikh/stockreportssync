/**
 * Mirage ERP — Owner Dashboard Utilities & Localization
 */

export function formatTaka(amount: number, isBn: boolean = false): string {
  const num = Math.round((Number(amount) || 0) * 100) / 100;
  const isNeg = num < 0;
  const abs = Math.abs(num);

  const parts = abs.toFixed(0).split('.');
  let lastThree = parts[0].substring(parts[0].length - 3);
  const otherNumbers = parts[0].substring(0, parts[0].length - 3);
  if (otherNumbers !== '') lastThree = ',' + lastThree;
  const formatted = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  const result = `${isNeg ? '−' : ''}৳${formatted}`;

  return isBn ? toBanglaDigits(result) : result;
}

export function formatCompactTaka(amount: number, isBn: boolean = false): string {
  const num = Math.round(Number(amount) || 0);
  const isNeg = num < 0;
  const abs = Math.abs(num);

  let str = '';
  if (abs >= 10000000) str = `${isNeg ? '−' : ''}৳${(abs / 10000000).toFixed(1)}Cr`;
  else if (abs >= 100000) str = `${isNeg ? '−' : ''}৳${(abs / 100000).toFixed(1)}L`;
  else str = `${isNeg ? '−' : ''}৳${abs.toLocaleString('en-US')}`;

  return isBn ? toBanglaDigits(str) : str;
}

export function toBanglaDigits(str: string | number): string {
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(str).replace(/[0-9]/g, (w) => bnDigits[+w]);
}

export function formatPct(val: number | null | undefined, isBn: boolean = false): string {
  if (val === null || val === undefined || isNaN(val)) return '—';
  const rounded = (Math.round(Number(val) * 10) / 10).toFixed(1);
  const str = `${rounded}%`;
  return isBn ? toBanglaDigits(str) : str;
}

export function formatDeltaPct(val: number | null | undefined, isBn: boolean = false): {
  text: string;
  tone: 'up' | 'down' | 'flat';
} {
  if (val === null || val === undefined || isNaN(val)) {
    return { text: isBn ? 'পূর্বের ডাটা নেই' : 'No prior baseline', tone: 'flat' };
  }
  const rounded = Math.round(Number(val) * 10) / 10;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  const abs = Math.abs(rounded).toFixed(1);
  const label = `${sign}${abs}%`;
  return {
    text: isBn ? toBanglaDigits(label) : label,
    tone: rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat',
  };
}

export const BANGLA_LABELS: Record<string, string> = {
  'Owner Overview': 'মালিকানা ওভারভিউ',
  'Needs your attention': 'আজকের জরুরি সিদ্ধান্তসমূহ',
  'Executive Financial Performance': 'ব্যবসার আর্থিক পারফরম্যান্স',
  'Financial Position & Liquidity': 'তাৎক্ষণিক নগদ ও আর্থিক অবস্থান',
  'Sales, Channels & Payment Mix': 'বিক্রয়, চ্যানেল ও পেমেন্ট বিশ্লেষণ',
  'Wholesale & B2B': 'পাইকারি ব্যবসা',
  'Customer Receivables & Credit': 'গ্রাহক পাওনা ও ক্রেডিট নিয়ন্ত্রণ (A/R)',
  'Supplier Payables, Imports & FX': 'সাপ্লায়ার দেনা, আমদানি ও বৈদেশিক মুদ্রা',
  'Courier & COD Control': 'কুরিয়ার সিওডি ও ডেলিভারি নিয়ন্ত্রণ',
  'Cash Flow & Working Capital': 'নগদ প্রবাহ ও ওয়ার্কিং ক্যাপিটাল',
  'Expenses, Margins & Budgets': 'খরচ, লাভের হার ও বাজেট',
  'Inventory & Perfume Controls': 'মজুত পণ্য, টেস্টার, ড্যামেজ ও ব্যাচ',
  'Customer, Supplier & Seasonality Intelligence': 'গ্রাহক, ব্র্যান্ড, সাপ্লায়ার ও সিজনালিটি',
  'Financial Data Trust & Integrity': 'হিসাব ও ডাটা শুদ্ধতা যাচাই',
  'Net sales': 'নিট বিক্রয়',
  'Gross profit': 'মোট লাভ (গ্রস প্রফিট)',
  'Operating profit': 'পরিচালন লাভ (অপারেটিং প্রফিট)',
  'Net profit': 'নিট লাভ (নেট প্রফিট)',
  'Total orders': 'মোট অর্ডার',
  'Average order value': 'গড় অর্ডার মূল্য (AOV)',
  'Cash & equivalents': 'নগদ ও ব্যাংক ব্যালেন্স',
  'Customer receivables': 'গ্রাহকের নিকট মোট পাওনা',
  'Courier COD awaiting': 'কুরিয়ারে আটকে থাকা সিওডি',
  'Supplier payables': 'সাপ্লায়ারকে প্রদেয় দেনা',
  'Inventory at cost': 'মজুত পণ্যের মোট ক্রয়মূল্য',
  'FORECAST': 'পূর্বাভাস (FORECAST)',
  'Refresh': 'রিফ্রেশ',
  'Close': 'বন্ধ করুন',
};

export function t(key: string, isBn: boolean): string {
  if (!isBn) return key;
  return BANGLA_LABELS[key] || key;
}

export const formatBDT = (amount: number, lang: 'en' | 'bn' = 'en'): string =>
  formatTaka(amount, lang === 'bn');

export const formatCompactBDT = (amount: number, lang: 'en' | 'bn' = 'en'): string =>
  formatCompactTaka(amount, lang === 'bn');
