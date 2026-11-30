export type VoiceGender = "feminina" | "masculina";

type NamedBrowserVoice = Pick<SpeechSynthesisVoice, "name" | "lang">;

// SpeechSynthesisVoice exposes no gender property. Match only voices whose
// displayed names identify their gender; never rely on their list position.
const feminineNames = /\b(female|feminina|feminino|woman|maria|francisca|luciana|camila|carolina|isabela|isabella|mariana|raquel|bruna|yara|thais|tais|helena|sofia|leticia|ana|fernanda|luiza|vitoria|vitoria|juliana|clara|alice|gabriela)\b/i;
const masculineNames = /\b(male|masculina|masculino|man|antonio|daniel|fabio|felipe|ricardo|carlos|joao|paulo|pedro|thiago|diego|marcos|lucas|rodrigo|rafael|gustavo)\b/i;

function normalized(input: string) {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function selectPortugueseVoice<T extends NamedBrowserVoice>(voices: readonly T[], gender: VoiceGender): T | undefined {
  const matches = gender === "feminina" ? feminineNames : masculineNames;
  // Prefer Brazilian Portuguese and only consider European Portuguese second.
  const portuguese = voices.filter(v => /^pt(?:-|$)/i.test(v.lang.replace(/_/g, "-")));
  portuguese.sort((a, b) => Number(/^pt-br$/i.test(b.lang.replace(/_/g, "-"))) - Number(/^pt-br$/i.test(a.lang.replace(/_/g, "-"))));
  return portuguese.find(v => matches.test(normalized(v.name)));
}
