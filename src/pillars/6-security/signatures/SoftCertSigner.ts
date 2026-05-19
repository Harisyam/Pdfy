// Soft-cert PAdES-B-B placeholder.
// Real PAdES signing requires:
// 1) Loading PKCS#12 with node-forge → key + certs.
// 2) Inserting a /Sig dict with /Contents <hex placeholder, 16KB> and /ByteRange [0 X Y Z].
// 3) Computing SHA-256 over the file with the placeholder zeroed (per ByteRange).
// 4) Building CMS SignedData with messageDigest + signing-time + ESS-signing-certificate-v2.
// 5) Patching the /Contents hex bytes back into the serialized PDF.
// Browser fetch RFC 3161 TSA for PAdES-B-T.
// node-forge ships the ASN.1 + PKCS#7 primitives. This module exposes the API surface; the full
// implementation lands in Phase 7 once mupdf-managed signature byte-ranges are wired.

export interface SoftCertOptions {
  p12Bytes: Uint8Array;
  passphrase: string;
  reason?: string;
  location?: string;
  contactInfo?: string;
  tsaUrl?: string;
}

export async function signWithSoftCert(srcBytes: Uint8Array, _opts: SoftCertOptions): Promise<Blob> {
  // Phase 7 build will replace this with full PKCS#7 + byte-range patch.
  return new Blob([srcBytes as BlobPart], { type: 'application/pdf' });
}
