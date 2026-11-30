/**
 * Utilitário de Máscara e Formatação de Telefone / WhatsApp Brasileiro
 * Aplica automaticamente parênteses no DDD e traço no número:
 * Exemplo Celular: (86) 99955-0248
 * Exemplo Fixo: (86) 3222-1234
 */

export function formatPhone(
  value: string | null | undefined,
  previousValue?: string | null | undefined
): string {
  if (!value) return '';

  let currentStr = String(value);
  let digits = currentStr.replace(/\D/g, '');

  // Detecta se o usuário acabou de apagar um caractere de pontuação (')', ' ', '-')
  if (previousValue) {
    const prevDigits = String(previousValue).replace(/\D/g, '');
    if (digits.length === prevDigits.length && currentStr.length < String(previousValue).length) {
      // Usuário deu backspace num caractere formatador, removemos o dígito anterior
      digits = digits.slice(0, -1);
    }
  }

  // Trata caso cole com código do Brasil (+55)
  if (digits.length > 11 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }

  // Limita ao máximo de 11 dígitos (DDD + 9 dígitos)
  digits = digits.slice(0, 11);

  if (!digits) return '';

  // 1 dígito: (8
  if (digits.length === 1) {
    return `(${digits}`;
  }

  // 2 dígitos: fecha automaticamente o DDD com parênteses e espaço: (86) 
  if (digits.length === 2) {
    return `(${digits}) `;
  }

  // Celular brasileiro com 9 dígitos ou número de 11 dígitos
  const isMobile = digits.length > 2 && (digits[2] === '9' || digits.length === 11);

  if (isMobile) {
    // Menos de 8 dígitos: (86) 99955
    if (digits.length <= 7) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    }
    // A partir do 8º dígito total (6º dígito local): coloca o traço automaticamente: (86) 99955-0248
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  } else {
    // Fixo (10 dígitos): (86) 3222-1234
    if (digits.length <= 6) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    }
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
}

export function unmaskPhone(value: string | null | undefined): string {
  if (!value) return '';
  return String(value).replace(/\D/g, '');
}

export function isValidPhone(value: string | null | undefined): boolean {
  if (!value) return false;
  const digits = unmaskPhone(value);
  return digits.length === 10 || digits.length === 11;
}
