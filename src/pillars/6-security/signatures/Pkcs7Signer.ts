// Real PKCS#7/CMS SignedData construction for PAdES-B-B using node-forge.
// Loads a PKCS#12 (.pfx/.p12) bundle, extracts the private key + certificate chain,
// computes SHA-256 over the document bytes (with ByteRange placeholder zeroed),
// produces a detached SignedData (CMS) and returns the DER-encoded bytes.

import forge from 'node-forge';

export interface SignerCertificate {
  cert: forge.pki.Certificate;
  privateKey: forge.pki.rsa.PrivateKey;
  chain: forge.pki.Certificate[];
}

/** Load a PKCS#12 archive; returns key + cert chain. */
export function loadPkcs12(p12Bytes: Uint8Array, passphrase: string): SignerCertificate {
  const der = forge.util.binary.raw.encode(p12Bytes);
  const asn1 = forge.asn1.fromDer(der);
  const p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, passphrase);

  let cert: forge.pki.Certificate | null = null;
  let privateKey: forge.pki.rsa.PrivateKey | null = null;
  const chain: forge.pki.Certificate[] = [];

  for (const sc of p12.safeContents) {
    for (const sb of sc.safeBags) {
      if (sb.type === forge.pki.oids.certBag && sb.cert) {
        if (!cert) cert = sb.cert;
        chain.push(sb.cert);
      } else if ((sb.type === forge.pki.oids.pkcs8ShroudedKeyBag || sb.type === forge.pki.oids.keyBag) && sb.key) {
        privateKey = sb.key as forge.pki.rsa.PrivateKey;
      }
    }
  }
  if (!cert || !privateKey) throw new Error('PKCS#12: missing certificate or private key.');
  return { cert, privateKey, chain };
}

/** Build CMS SignedData over a SHA-256 digest of the document bytes (per ByteRange). */
export function signBytes(docBytes: Uint8Array, signer: SignerCertificate, reason?: string, location?: string): Uint8Array {
  const md = forge.md.sha256.create();
  md.update(forge.util.binary.raw.encode(docBytes));

  const p7 = forge.pkcs7.createSignedData();
  // Empty content (we sign external bytes)
  p7.content = forge.util.createBuffer('');
  p7.addCertificate(signer.cert);
  for (const c of signer.chain) if (c !== signer.cert) p7.addCertificate(c);

  const authAttrs: any[] = [
    { type: forge.pki.oids.contentType, value: forge.pki.oids.data },
    { type: forge.pki.oids.messageDigest /* messageDigest filled by forge */ },
    { type: forge.pki.oids.signingTime, value: new Date() },
  ];
  if (reason || location) {
    // PAdES signing attributes: signerLocation / commitmentType could be added here;
    // forge doesn't expose a high-level helper, so we leave them in /Sig dict instead.
  }

  p7.addSigner({
    key: signer.privateKey,
    certificate: signer.cert,
    digestAlgorithm: (forge.pki.oids as any).sha256,
    authenticatedAttributes: authAttrs,
  });

  // Forge will hash the external content for us when we set it on the signer.
  // Workaround: we pre-compute the digest by adding it to the messageDigest attr.
  // Easiest path: assign p7.content = the bytes, sign in detached mode.
  p7.content = forge.util.createBuffer(forge.util.binary.raw.encode(docBytes));
  p7.sign({ detached: true });

  const der = forge.asn1.toDer(p7.toAsn1()).getBytes();
  return forge.util.binary.raw.decode(der);
}
