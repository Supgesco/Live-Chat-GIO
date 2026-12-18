export interface SplitContractRef {
  sei: string | null;
  contrato: string | null;
}

/**
 * Separa um campo combinado (ex.: "SEI-330001/001275/2024 (012/2025)") em
 * Processo SEI e Número do Contrato distintos, mantendo compatibilidade com registros antigos.
 */
export function splitSeiAndContract(
  rawProcessoSei?: string | null,
  rawNumeroContrato?: string | null
): SplitContractRef {
  const directContract = (rawNumeroContrato ?? '').trim();
  const raw = (rawProcessoSei ?? '').trim();

  if (directContract !== '') {
    return {
      sei: raw !== '' ? raw : null,
      contrato: directContract,
    };
  }

  if (raw === '') {
    return { sei: null, contrato: null };
  }

  // Formato combinado: "SEI-330001/001275/2024 (012/2025)"
  const parenMatch = raw.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (parenMatch) {
    const left = parenMatch[1].trim();
    const inside = parenMatch[2].trim();
    return {
      sei: left !== '' ? left : null,
      contrato: inside !== '' ? inside : null,
    };
  }

  // Se parece número de processo SEI (começa com SEI ou tem padrão NN/NNNNNN/NNNN)
  if (/^SEI[-\s]/i.test(raw) || /^\d{5,6}\/\d{4,7}\/\d{4}$/.test(raw) || /^E-\d+/i.test(raw)) {
    return { sei: raw, contrato: null };
  }

  // Caso contrário trata como número de contrato (ex.: "012/2025")
  return { sei: null, contrato: raw };
}

/**
 * Combina Processo SEI e Número do Contrato para armazenamento compatível no campo `processo_sei`.
 */
export function combineSeiAndContract(sei: string, contrato: string): string {
  const s = sei.trim();
  const c = contrato.trim();
  if (s && c) return `${s} (${c})`;
  return s || c;
}
