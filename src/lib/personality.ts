export interface Personality {
  type: string;
  name?: string;
  description?: string;
  image?: string;
  url?: string;
}

// 16Personalities 的人物图使用各自的英文称呼和角色版本。
const analyst = '#9565ad';
const diplomat = '#29976b';
const sentinel = '#3587ae';
const explorer = '#d19a22';
const profiles: Record<string, [name: string, illustration: string, color: string]> = {
  INTJ: ['建筑师', 'architect-male', analyst],
  INTP: ['逻辑学家', 'logician-female', analyst],
  ENTJ: ['指挥官', 'commander-female', analyst],
  ENTP: ['辩论家', 'debater-male', analyst],
  INFJ: ['提倡者', 'advocate-male', diplomat],
  INFP: ['调停者', 'mediator-female', diplomat],
  ENFJ: ['主人公', 'protagonist-male', diplomat],
  ENFP: ['竞选者', 'campaigner-female', diplomat],
  ISTJ: ['物流师', 'logistician-male', sentinel],
  ISFJ: ['守卫者', 'defender-female', sentinel],
  ESTJ: ['总经理', 'executive-female', sentinel],
  ESFJ: ['执政官', 'consul-male', sentinel],
  ISTP: ['鉴赏家', 'virtuoso-male', explorer],
  ISFP: ['探险家', 'adventurer-female', explorer],
  ESTP: ['企业家', 'entrepreneur-male', explorer],
  ESFP: ['表演者', 'entertainer-female', explorer],
};

export function resolvePersonality(input?: Personality | null) {
  if (!input?.type.trim()) return null;
  const type = input.type.trim().toUpperCase();
  const code = type.replace(/-[AT]$/, '');
  const profile = profiles[code];
  if (!profile) return { ...input, color: undefined };

  const [name, illustration, color] = profile;
  const id = code.toLowerCase();
  const site = 'https://www.16personalities.com';
  return {
    ...input, type, color,
    name: input.name ?? name,
    image: input.image ?? `${site}/static/images/personality-types/avatars/${id}-${illustration}.svg?v=3`,
    url: input.url ?? `${site}/ch/${id}-人格`,
  };
}
