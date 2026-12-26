// Written by tools/letters.cjs from the words of this language. Do not change it by hand.
import type { Letters } from '../../lang';
import f0 from '../../../fonts/letters/ru-body.woff2';
import f1 from '../../../fonts/letters/ru-tiny.woff2';

const letters: Letters = {
  chars: "АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюяё",
  bold: ["head"],
  files: { body: [f0, 12, 11], head: [f0, 12, 13], tiny: [f1, 8, 7], big: [f0, 24, 22], logo: [f0, 48, 44] },
};
export default letters;
