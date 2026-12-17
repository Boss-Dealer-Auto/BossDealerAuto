// Public surface used by the app from the MIT-licensed Project Nayuki encoder.
type ErrorCorrection = { readonly ordinal: number; readonly formatBits: number };
type QrMatrix = {
  readonly size: number;
  readonly version: number;
  readonly mask: number;
  readonly errorCorrectionLevel: ErrorCorrection;
  getModule(x: number, y: number): boolean;
};
export const qrcodegen: {
  QrCode: {
    encodeText(text: string, level: ErrorCorrection): QrMatrix;
    Ecc: { LOW: ErrorCorrection; MEDIUM: ErrorCorrection; QUARTILE: ErrorCorrection; HIGH: ErrorCorrection };
  };
};
