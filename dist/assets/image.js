import * as path from 'path';
export function image(url) {
    return path.join(process.cwd(), '/src/assets', `${url}`);
}
