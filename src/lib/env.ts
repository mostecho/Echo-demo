/** 构建时读取环境变量，空值使用默认值。 */
export const env = (name: string, fallback = ''): string => import.meta.env[name]?.trim() || fallback;
