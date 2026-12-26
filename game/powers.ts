// The powers of this game: three skill cards made from data. How to write one is in modules/powers/README.md, and examples/powers is a page to make them on.
import { POWERS, type Content } from '../modules/powers/index';

const { cloudburst, spark, coldring, dread, lullaby, venom, well, collapse } = POWERS;
export const content: Content = { powers: { spark, cloudburst, coldring, dread, lullaby, venom, well, collapse } };
