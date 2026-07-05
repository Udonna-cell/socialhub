import * as path from 'path';

export function image(url: string) {
  return path.join(process.cwd(), '/src/assets',`${url}`);
}