export const DAO3_API_BASE = 'https://code-api-pc.dao3.fun/';
export const DAO3_BASE = 'https://dao3.fun/';
export const STATIC_URL = 'https://static.dao3.fun/block/';

export interface IDao3Response<T = unknown> {
  code: number;
  msg?: string;
  data: T;
}
