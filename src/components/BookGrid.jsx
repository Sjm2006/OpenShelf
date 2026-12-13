import { motion } from 'motion/react';
import BookCard from './BookCard.jsx';
import { useReducedMotion } from '../hooks/useOnline.js';

export default function BookGrid({ books, progressById, footer }) {
  const reduce = useReducedMotion();
  return (
    <div className="book-grid">
      {books.map((b, i) => (
        <motion.div
          key={b.id}
          className="flex flex-col gap-2"
          initial={reduce ? false : { y: 28 }}
          whileInView={{ y: 0 }}
          viewport={{ once: true, margin: '0px 0px -30px 0px' }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1], delay: (i % 6) * 0.05 }}
        >
          <BookCard book={b} progress={progressById?.[b.id]} />
          {footer?.(b)}
        </motion.div>
      ))}
    </div>
  );
}
