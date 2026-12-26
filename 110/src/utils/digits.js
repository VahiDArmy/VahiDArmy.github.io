const AR = '٠١٢٣٤٥٦٧٨٩';
export function toArabicDigits(n) {
  return String(n).replace(/\d/g, d => AR[+d]);
}
