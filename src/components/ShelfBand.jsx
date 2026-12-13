import { palette } from '../utils/spine.js';
import { hash } from '../utils/spine.js';

const N = 44;
const books = Array.from({ length: N }, (_, i) => {
  const c = palette({ id: `band-${i}` });
  const h = hash(`h${i}`);
  return { i, c, w: 16 + (h % 15), h: 56 + ((h >> 4) % 38), lean: i === 17 };
});

/** Purely decorative row of spines standing on the footer's shelf board. */
export default function ShelfBand() {
  return (
    <div className="shelf-band" aria-hidden="true">
      {books.map((b) => (
        <span key={b.i} className={`bk${b.lean ? ' lean' : ''}`} style={{ width: b.w, height: b.h, '--bg': b.c.bg, '--fg': b.c.fg }} />
      ))}
    </div>
  );
}
